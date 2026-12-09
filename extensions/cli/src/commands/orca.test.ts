/**
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";

import { getOrcaStatus, openOrcaWorkspace } from "./orca.js";

describe("orca control plane", () => {
  it("returns stub status when ORCA_STUB=1", async () => {
    const prev = process.env.ORCA_STUB;
    process.env.ORCA_STUB = "1";
    try {
      const s = await getOrcaStatus({});
      expect(s.reachable).toBe(true);
      expect(s.runtime).toBe("stub");
    } finally {
      if (prev === undefined) delete process.env.ORCA_STUB;
      else process.env.ORCA_STUB = prev;
    }
  });

  it("fail-closes bad remote host shape", async () => {
    await expect(getOrcaStatus({ host: "not-a-host" })).rejects.toThrow(
      /user@machine|ramal:/,
    );
  });

  it("opens under stub without throwing", async () => {
    const prev = process.env.ORCA_STUB;
    process.env.ORCA_STUB = "1";
    try {
      await openOrcaWorkspace({ path: "/tmp" });
    } finally {
      if (prev === undefined) delete process.env.ORCA_STUB;
      else process.env.ORCA_STUB = prev;
    }
  });
});
