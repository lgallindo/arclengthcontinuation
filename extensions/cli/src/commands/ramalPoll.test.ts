/**
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

vi.mock("../util/ramalClient.js", () => ({
  getDefaultRamalBaseUrl: vi.fn(() => "http://127.0.0.1:8787"),
  ramalRequest: vi.fn(async () => ({ ok: true, peers: ["vps"] })),
}));

import { runRamalPollOnce, writeForwardPacket } from "./ramalPoll.js";

describe("runRamalPollOnce", () => {
  let tmp: string;

  afterEach(async () => {
    if (tmp) {
      await rm(tmp, { recursive: true, force: true });
    }
    vi.unstubAllEnvs();
  });

  it("writes a poll file under drop root", async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), "arclen-poll-"));
    // Avoid spawning real ramal listen in unit test
    vi.stubEnv("RAMAL_BIN", "/bin/false");

    const { outPath, classification } = await runRamalPollOnce({
      dropRoot: tmp,
      id: "test-arclen",
      requireEnvEnable: false,
    });

    expect(outPath).toContain(path.join(tmp, "poll"));
    const raw = await readFile(outPath, "utf8");
    const doc = JSON.parse(raw);
    expect(doc.ramal_id).toBe("test-arclen");
    expect(doc.health).toEqual({ ok: true, peers: ["vps"] });
    expect(classification.action).toBe("ignore");
  });

  it("writes a deterministic forward packet", async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), "arclen-fwd-"));
    const pollPath = path.join(tmp, "poll", "x.json");
    const fwd = await writeForwardPacket({
      dropRoot: tmp,
      pollPath,
      doc: { hello: "world" },
      classification: { action: "forward_oneshot", reason: "test" },
    });
    const text = await readFile(fwd, "utf8");
    expect(text).toContain("forward_oneshot");
    expect(text).toContain('"hello": "world"');
  });
});
