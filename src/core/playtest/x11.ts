import { connect, type Socket } from "node:net";
import type { Picture } from "./picture";

/**
 * The few X11 requests a playtest needs (docs/playtest.md, "Linux games"),
 * spoken straight to the hidden screen's socket so nothing extra is
 * installed: find the game's window, press keys and the pointer through
 * XTEST, copy the window's pixels, and hear from DAMAGE each time it is
 * drawn. Only ever connected to the screen the playtest started.
 */

type Reply = { data: Buffer };
type Waiting = { resolve: (reply: Reply) => void; reject: (error: Error) => void };

const padded = (length: number): number => (length + 3) & ~3;

export type Window = { id: number; x: number; y: number; width: number; height: number };

export class X11 {
  private sequence = 0;
  private readonly waiting = new Map<number, Waiting>();
  private pending: Buffer[] = [];
  private size = 0;
  private need = 32;
  private closed = false;
  private nextId = 0;
  private keycodes = new Map<number, number>();
  private xtest = 0;
  private damage = { opcode: 0, event: -1 };
  private readonly drawn = new Map<number, (area: Window, whole: Window) => void>();

  private constructor(
    private readonly socket: Socket,
    private readonly idBase: number,
    readonly root: Window,
    private readonly keys: { first: number; last: number },
    rest: Buffer,
  ) {
    socket.on("data", (chunk: Buffer) => this.read(chunk));
    const gone = () => {
      this.closed = true;
      for (const each of this.waiting.values())
        each.reject(new Error("The hidden screen is gone."));
      this.waiting.clear();
    };
    socket.on("close", gone);
    socket.on("error", gone);
    if (rest.length > 0) this.read(rest);
  }

  static async open(display: number): Promise<X11> {
    const socket = connect(`/tmp/.X11-unix/X${display}`);
    const setup = await new Promise<Buffer>((resolve, reject) => {
      let got = Buffer.alloc(0);
      const hear = (chunk: Buffer) => {
        got = Buffer.concat([got, chunk]);
        if (got.length < 8 || got.length < 8 + got.readUInt16LE(6) * 4) return;
        socket.off("data", hear);
        socket.off("error", reject);
        resolve(got);
      };
      socket.on("data", hear);
      socket.once("error", reject);
      const hello = Buffer.alloc(12);
      hello[0] = 0x6c; // little-endian
      hello.writeUInt16LE(11, 2);
      socket.write(hello);
    });
    if (setup[0] !== 1) {
      socket.destroy();
      throw new Error("The hidden screen refused the connection.");
    }
    const vendor = setup.readUInt16LE(24);
    const formats = setup[29] ?? 0;
    const screen = 40 + padded(vendor) + formats * 8;
    const root: Window = {
      id: setup.readUInt32LE(screen),
      x: 0,
      y: 0,
      width: setup.readUInt16LE(screen + 20),
      height: setup.readUInt16LE(screen + 22),
    };
    const x = new X11(
      socket,
      setup.readUInt32LE(12),
      root,
      { first: setup[34] ?? 8, last: setup[35] ?? 255 },
      setup.subarray(8 + setup.readUInt16LE(6) * 4),
    );
    await x.prepare();
    return x;
  }

  private async prepare(): Promise<void> {
    const count = this.keys.last - this.keys.first + 1;
    const [xtest, damage, mapping] = await Promise.all([
      this.extension("XTEST"),
      this.extension("DAMAGE"),
      this.ask(101, 0, Buffer.from([this.keys.first, count, 0, 0])),
    ]);
    this.xtest = xtest.opcode;
    this.damage = damage;
    const each = mapping.data[1] ?? 1;
    for (let key = 0; key < count; key++) {
      const symbol = mapping.data.readUInt32LE(32 + key * each * 4);
      if (symbol && !this.keycodes.has(symbol)) this.keycodes.set(symbol, this.keys.first + key);
    }
    const version = Buffer.alloc(8);
    version.writeUInt32LE(1, 0);
    version.writeUInt32LE(1, 4);
    await this.ask(damage.opcode, 0, version);
  }

  private async extension(name: string): Promise<{ opcode: number; event: number }> {
    const body = Buffer.alloc(4 + padded(name.length));
    body.writeUInt16LE(name.length, 0);
    body.write(name, 4, "latin1");
    const { data } = await this.ask(98, 0, body);
    if (data[8] !== 1) throw new Error(`The hidden screen has no ${name}.`);
    return { opcode: data[9] ?? 0, event: data[10] ?? 0 };
  }

  /** The biggest window drawn on the screen now, or null. */
  async biggestWindow(): Promise<Window | null> {
    const id = Buffer.alloc(4);
    id.writeUInt32LE(this.root.id);
    const tree = (await this.ask(15, 0, id)).data;
    const found = await Promise.all(
      Array.from({ length: tree.readUInt16LE(16) }, async (_, index) => {
        const child = tree.readUInt32LE(32 + index * 4);
        try {
          return (await this.shown(child)) ? await this.geometry(child) : null;
        } catch {
          return null; // It closed between the two questions.
        }
      }),
    );
    const real = found.filter((each): each is Window => each !== null && each.width > 50);
    return real.sort((a, b) => b.width * b.height - a.width * a.height)[0] ?? null;
  }

  private async shown(window: number): Promise<boolean> {
    const body = Buffer.alloc(4);
    body.writeUInt32LE(window);
    return (await this.ask(3, 0, body)).data[26] === 2;
  }

  async geometry(window: number): Promise<Window> {
    const body = Buffer.alloc(4);
    body.writeUInt32LE(window);
    const { data } = await this.ask(14, 0, body);
    return {
      id: window,
      x: data.readInt16LE(12),
      y: data.readInt16LE(14),
      width: data.readUInt16LE(16),
      height: data.readUInt16LE(18),
    };
  }

  /** Keys go to this window: no window manager runs here to choose one. */
  focus(window: number): void {
    const body = Buffer.alloc(8);
    body.writeUInt32LE(window, 0);
    this.send(42, 1, body);
  }

  async picture(window: Window): Promise<Picture> {
    const x = Math.max(0, window.x);
    const y = Math.max(0, window.y);
    const width = Math.min(window.width, this.root.width - x);
    const height = Math.min(window.height, this.root.height - y);
    if (width <= 0 || height <= 0) throw new Error("The window is off the screen.");
    const body = Buffer.alloc(16);
    body.writeUInt32LE(this.root.id, 0);
    body.writeInt16LE(x, 4);
    body.writeInt16LE(y, 6);
    body.writeUInt16LE(width, 8);
    body.writeUInt16LE(height, 10);
    body.writeUInt32LE(0xffffffff, 12);
    const { data } = await this.ask(73, 2, body);
    const rgb = Buffer.alloc(width * height * 3);
    for (let from = 32, to = 0; to < rgb.length; from += 4, to += 3) {
      rgb[to] = data[from + 2] ?? 0;
      rgb[to + 1] = data[from + 1] ?? 0;
      rgb[to + 2] = data[from] ?? 0;
    }
    return { width, height, rgb };
  }

  key(symbol: number, down: boolean): void {
    const code = this.keycodes.get(symbol);
    if (code === undefined) throw new Error("The hidden screen has no such key.");
    this.fake(down ? 2 : 3, code);
  }

  pointer(x: number, y: number): void {
    this.fake(6, 0, x, y);
  }

  button(down: boolean): void {
    this.fake(down ? 4 : 5, 1);
  }

  private fake(type: number, detail: number, x = 0, y = 0): void {
    const body = Buffer.alloc(32);
    body[0] = type;
    body[1] = detail;
    body.writeInt16LE(x, 20);
    body.writeInt16LE(y, 22);
    this.send(this.xtest, 2, body);
  }

  /** Told each time part of the window is drawn again. */
  watch(window: number, listener: (area: Window, whole: Window) => void): void {
    this.drawn.set(window, listener);
    const body = Buffer.alloc(12);
    body.writeUInt32LE(this.idBase + ++this.nextId, 0);
    body.writeUInt32LE(window, 4);
    this.send(this.damage.opcode, 1, body);
  }

  close(): void {
    this.socket.destroy();
  }

  private send(opcode: number, detail: number, body: Buffer): number {
    if (this.closed) throw new Error("The hidden screen is gone.");
    const head = Buffer.alloc(4);
    head[0] = opcode;
    head[1] = detail;
    head.writeUInt16LE(1 + body.length / 4, 2);
    this.socket.write(Buffer.concat([head, body]));
    this.sequence = (this.sequence + 1) & 0xffff;
    return this.sequence;
  }

  private ask(opcode: number, detail: number, body: Buffer): Promise<Reply> {
    return new Promise((resolve, reject) => {
      this.waiting.set(this.send(opcode, detail, body), { resolve, reject });
    });
  }

  private read(chunk: Buffer): void {
    this.pending.push(chunk);
    this.size += chunk.length;
    while (this.size >= this.need) {
      const all = this.pending.length === 1 ? this.pending[0]! : Buffer.concat(this.pending);
      const length = all[0] === 1 ? 32 + all.readUInt32LE(4) * 4 : 32;
      if (all.length < length) {
        this.pending = [all];
        this.need = length;
        return;
      }
      this.pending = all.length > length ? [all.subarray(length)] : [];
      this.size = all.length - length;
      this.need = 32;
      this.take(all.subarray(0, length));
    }
  }

  private take(message: Buffer): void {
    const kind = message[0] ?? 0;
    if (kind <= 1) {
      const sequence = message.readUInt16LE(2);
      const waiting = this.waiting.get(sequence);
      this.waiting.delete(sequence);
      if (kind === 1) waiting?.resolve({ data: message });
      else waiting?.reject(new Error(`The hidden screen answered with error ${message[1]}.`));
      return;
    }
    if ((kind & 0x7f) !== this.damage.event) return;
    const rectangle = (at: number, id: number): Window => ({
      id,
      x: message.readInt16LE(at),
      y: message.readInt16LE(at + 2),
      width: message.readUInt16LE(at + 4),
      height: message.readUInt16LE(at + 6),
    });
    const window = message.readUInt32LE(4);
    this.drawn.get(window)?.(rectangle(16, window), rectangle(24, window));
  }
}
