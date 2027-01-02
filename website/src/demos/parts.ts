// Everything on a docs page that moves or can be pressed. A page still reads well without it.
import type { Rect } from './px.ts';
import { SCENE, write, type Scene, type SceneName, type Values } from './scenes.ts';
import { H, SCENES, W } from './story.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const all = <T extends Element>(root: ParentNode, what: string) => [...root.querySelectorAll<T>(what)];

/** A pen for one canvas, so that every picture pixel is a sharp square. */
function pen(canvas: HTMLCanvasElement, w: number, h: number): Rect {
	const k = Math.max(2, Math.min(6, Math.ceil((canvas.clientWidth * Math.min(devicePixelRatio, 2)) / w)));
	if (canvas.width !== w * k) {
		canvas.width = w * k;
		canvas.height = h * k;
	}
	const c = canvas.getContext('2d')!;
	return (color, x, y, rw, rh) => {
		c.fillStyle = color;
		c.fillRect(Math.round(x) * k, Math.round(y) * k, Math.round(rw) * k, Math.round(rh) * k);
	};
}

/** Calls `draw` about 30 times a second, only while the element is on the screen. */
abstract class Moving extends HTMLElement {
	#frame = 0;
	#last = 0;
	#seen = false;
	#watch?: IntersectionObserver;
	playing = !calm.matches;
	connectedCallback() {
		if (!this.#watch) this.start();
		this.#watch = new IntersectionObserver(([one]) => {
			this.#seen = one!.isIntersecting;
			this.go();
		}, { threshold: 0.35 });
		this.#watch.observe(this);
	}
	disconnectedCallback() {
		this.#watch?.disconnect();
		cancelAnimationFrame(this.#frame);
		this.#frame = 0;
	}
	abstract start(): void;
	/** Moves on by some seconds. Answers false when nothing moves any more. */
	abstract tick(seconds: number): boolean;
	go() {
		cancelAnimationFrame(this.#frame);
		this.#frame = 0;
		if (!this.#seen || !this.playing) return;
		this.#last = 0;
		const step = (now: number) => {
			this.#frame = requestAnimationFrame(step);
			if (this.#last && now - this.#last < 30) return;
			const seconds = this.#last ? Math.min(0.1, (now - this.#last) / 1000) : 0;
			this.#last = now;
			if (this.#seen && this.playing && this.tick(seconds)) return;
			cancelAnimationFrame(this.#frame);
			this.#frame = 0;
		};
		this.#frame = requestAnimationFrame(step);
	}
	/** The play and pause button. */
	button(press: () => void) {
		const button = this.querySelector<HTMLButtonElement>('[data-play]');
		if (!button) return;
		button.hidden = false;
		button.addEventListener('click', () => {
			press();
			this.show();
			this.go();
		});
		this.show();
	}
	show(end = false) {
		const button = this.querySelector<HTMLButtonElement>('[data-play]');
		if (!button) return;
		const { againWord, pauseWord, playWord } = button.dataset;
		const word = (end ? againWord : this.playing ? pauseWord : playWord)!;
		if (button.getAttribute('aria-label') === word) return;
		button.setAttribute('aria-label', word);
		button.dataset.play = end ? 'again' : this.playing ? 'pause' : 'play';
	}
}

/** One small picture with buttons or a slider. */
class PixelScene extends Moving {
	#scene!: Scene;
	#values: Values = {};
	#lines: string[] = [];
	#time = 0;
	#canvas!: HTMLCanvasElement;
	start() {
		this.#scene = SCENE[this.dataset.scene as SceneName];
		this.#canvas = this.querySelector('canvas')!;
		if (this.dataset.lines) this.#lines = JSON.parse(this.dataset.lines);
		if (this.dataset.values) this.#values = JSON.parse(this.dataset.values);
		if (this.dataset.hover !== undefined) {
			const link = this.closest('a') ?? this;
			const play = (on: boolean) => () => {
				this.playing = on && !calm.matches;
				this.go();
			};
			this.playing = false;
			for (const [event, on] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]] as const) link.addEventListener(event, play(on));
		}
		const inputs = all<HTMLInputElement>(this, 'input');
		const read = () => {
			for (const one of inputs) if (one.type === 'range' || one.checked) this.#values[one.dataset.key!] = Number(one.value);
			const say = this.querySelector('[data-say]');
			if (say && this.#scene.say) say.textContent = write(this.#lines, this.#scene.say(this.#values), document.documentElement.lang);
		};
		read();
		for (const one of inputs)
			one.addEventListener('input', () => {
				read();
				if (one.dataset.keep === undefined) this.#time = 0;
				this.paint();
				this.go();
			});
		if (!this.#scene.ends) this.button(() => (this.playing = !this.playing));
		new ResizeObserver(() => this.paint()).observe(this.#canvas);
	}
	paint() {
		if (this.#canvas.clientWidth) this.#scene.draw(pen(this.#canvas, this.#scene.w, this.#scene.h), this.playing ? this.#time : this.#time || this.#scene.still, this.#values);
	}
	tick(seconds: number) {
		this.#time += seconds;
		this.paint();
		return !this.#scene.ends || this.#time < this.#scene.ends;
	}
}

/** Steps with a text each, that can play by themselves: the film, the closer looks and the choosers. */
class StepPlayer extends Moving {
	steps: HTMLButtonElement[] = [];
	at = 0;
	time = 0;
	over = false;
	start() {
		this.steps = all<HTMLButtonElement>(this, '[data-step]');
		this.playing = this.dataset.auto !== undefined && !calm.matches;
		this.steps.forEach((step, i) =>
			step.addEventListener('click', () => {
				this.playing = this.dataset.film !== undefined && !calm.matches;
				this.over = false;
				this.turn(i);
				this.show();
				this.go();
			})
		);
		if (this.dataset.auto !== undefined)
			this.button(() => {
				if (this.over) this.turn(0);
				this.over = false;
				this.playing = !this.playing || this.time === 0;
			});
		this.dataset.ready = '';
		this.turn(0);
	}
	turn(to: number) {
		this.at = to;
		this.time = 0;
		this.steps.forEach((step, i) => {
			step.setAttribute('aria-pressed', String(i === to));
			step.style.setProperty('--done', i < to ? '1' : '0');
		});
		all<HTMLElement>(this, '[data-text]').forEach((text, i) => (text.hidden = i !== to));
		this.change();
	}
	change() {}
	paint() {}
	seconds() {
		return Number(this.dataset.auto) || 5;
	}
	tick(seconds: number) {
		this.time += seconds;
		const length = this.seconds();
		this.steps[this.at]!.style.setProperty('--done', String(Math.min(1, this.time / length)));
		this.paint();
		if (this.time < length) return true;
		if (this.at < this.steps.length - 1) {
			this.turn(this.at + 1);
			return true;
		}
		this.playing = false;
		this.over = true;
		this.show(true);
		return false;
	}
}

class FactoryFilm extends StepPlayer {
	#canvas!: HTMLCanvasElement;
	start() {
		this.#canvas = this.querySelector('canvas')!;
		super.start();
		new ResizeObserver(() => this.paint()).observe(this.#canvas);
	}
	seconds() {
		return SCENES[this.at]!.seconds;
	}
	change() {
		this.paint();
	}
	paint() {
		const scene = SCENES[this.at]!;
		if (this.#canvas?.clientWidth) scene.draw(pen(this.#canvas, W, H), this.playing || this.time > 0 ? this.time : scene.still);
	}
}

/** A real window of the app, with a camera that moves to the part the text is about. */
class LookCloser extends StepPlayer {
	change() {
		const step = this.steps[this.at]!;
		const [x, y, w, h] = step.dataset.area!.split(' ').map(Number) as [number, number, number, number];
		const zoom = Math.max(1, Math.min(this.clientWidth < 520 ? 3.4 : 2.4, 94 / w, 94 / h));
		const place = (from: number, size: number) => Math.min(0, Math.max(100 - 100 * zoom, 50 - (from + size / 2) * zoom));
		this.style.setProperty('--zoom', String(zoom));
		this.style.setProperty('--x', `${place(x, w)}%`);
		this.style.setProperty('--y', `${place(y, h)}%`);
		for (const [name, value] of Object.entries({ x, y, w, h })) this.style.setProperty(`--mark-${name}`, `${value}%`);
		this.toggleAttribute('data-whole', w > 95);
		for (const one of all<HTMLElement>(this, '[data-screen]')) one.toggleAttribute('data-on', one.dataset.screen === step.dataset.on);
	}
}

/** A list to tick off, with a bar that fills. */
class TickList extends HTMLElement {
	connectedCallback() {
		const boxes = all<HTMLInputElement>(this, 'input');
		const count = () => {
			const done = boxes.filter((one) => one.checked).length;
			this.style.setProperty('--done', String(done / boxes.length));
			this.querySelector('[data-say]')!.textContent = done === boxes.length ? this.dataset.end! : this.dataset.count!.replace('{done}', String(done)).replace('{all}', String(boxes.length));
		};
		for (const one of boxes) one.onchange = count;
		count();
	}
}

customElements.define('pixel-scene', PixelScene);
customElements.define('factory-film', FactoryFilm);
customElements.define('look-closer', LookCloser);
customElements.define('step-player', StepPlayer);
customElements.define('tick-list', TickList);

/** The line drawings of the lessons draw themselves when they come into view. */
if (!calm.matches) {
	const watch = new IntersectionObserver((list) => {
		for (const one of list) if (one.isIntersecting) one.target.classList.add('seen');
	}, { threshold: 0.4 });
	for (const one of all(document, '.drawing')) {
		one.classList.add('waits');
		watch.observe(one);
	}
}
