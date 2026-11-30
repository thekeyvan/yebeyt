import { describe, expect, it, vi } from "vitest";
import { poemMetadata, siteCanonical } from "../lib/reader/metadata";

const poem = { title: "غزل شمارهٔ ۳", couplets: [{ m1: "الف", m2: "ب" }] };
vi.mock("../lib/poetry/server", () => ({
  serverStore: async () => ({ poem: async (path: string) => (path === "/hafez/ghazal/sh3" ? poem : Promise.reject(new Error("missing"))), poetOf: () => ({ nickname: "حافظ" }) }),
}));

describe("the reader's canonical address", () => {
  it("is the twin of the poem on yebeyt.com, without the couplet or the mode", async () => {
    const metadata = await poemMetadata({ path: "/hafez/ghazal/sh3", couplet: 2, mode: "scroll" } as never);
    expect(metadata.alternates?.canonical).toBe("https://yebeyt.com/hafez/ghazal/sh3");
    expect(metadata.title).toBe("حافظ · غزل ۳");
  });

  it("is there even when the poem cannot be read", async () => {
    const metadata = await poemMetadata({ path: "/nobody/x", couplet: 0 } as never);
    expect(metadata.alternates?.canonical).toBe("https://yebeyt.com/nobody/x");
  });

  it("writes the address of a page", () => {
    expect(siteCanonical("/poets")).toBe("https://yebeyt.com/poets");
  });
});
