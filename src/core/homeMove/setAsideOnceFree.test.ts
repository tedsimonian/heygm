import { expect, it } from "vitest";
import { setAsideRecordOnceFree } from "./record";

const held = (code: string) => Object.assign(new Error(code), { code });

it("tries a record another program holds again until it is let go", async () => {
  const waits: number[] = [];
  let tries = 0;
  const aside = await setAsideRecordOnceFree("/data", "m1", [], {
    setAside: () => {
      tries += 1;
      if (tries < 3) throw held("EBUSY");
      return "/data/moved-away/m1";
    },
    wait: async (ms) => {
      waits.push(ms);
    },
  });
  expect(aside).toBe("/data/moved-away/m1");
  expect(waits).toHaveLength(2);
});

it("gives a record nobody lets go up, and any other failure at once", async () => {
  const failing = async (code: string) => {
    let waits = 0;
    const failed = setAsideRecordOnceFree("/data", "m1", [], {
      setAside: () => {
        throw held(code);
      },
      wait: async () => {
        waits += 1;
      },
    });
    await expect(failed).rejects.toThrow(code);
    return waits;
  };
  expect(await failing("EBUSY")).toBe(59);
  expect(await failing("ENOSPC")).toBe(0);
});
