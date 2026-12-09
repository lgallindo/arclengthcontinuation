/**
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../util/prompt.js", () => ({
  questionWithChoices: vi.fn(),
}));

vi.mock("../util/ramalClient.js", () => ({
  getDefaultRamalBaseUrl: vi.fn(() => "http://127.0.0.1:8787"),
  getDefaultRamalStatusBaseUrl: vi.fn(() => "http://127.0.0.1:8877"),
  ramalRequest: vi.fn(),
}));

import {
  confirmSensitiveDispatch,
  extractDispatchIds,
  getRamalJobStatus,
  listRamalJobs,
  parseTtlSecs,
} from "./ramal.js";
import { questionWithChoices } from "../util/prompt.js";
import { ramalRequest } from "../util/ramalClient.js";

describe("ramal command helpers", () => {
  const originalIsTTY = process.stdin.isTTY;
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleLogSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    (process.stdin as any).isTTY = originalIsTTY;
    vi.clearAllMocks();
    consoleLogSpy.mockRestore();
  });

  describe("parseTtlSecs", () => {
    it("returns default ttl when omitted", () => {
      expect(parseTtlSecs()).toBe(1800);
    });

    it("parses a valid ttl", () => {
      expect(parseTtlSecs("90")).toBe(90);
    });

    it("rejects invalid ttl values", () => {
      expect(() => parseTtlSecs("0")).toThrow("Invalid ttl seconds");
      expect(() => parseTtlSecs("abc")).toThrow("Invalid ttl seconds");
    });
  });

  describe("confirmSensitiveDispatch", () => {
    it("allows --yes without prompting", async () => {
      await expect(
        confirmSensitiveDispatch({ yes: true }, "do dangerous thing"),
      ).resolves.toBeUndefined();
      expect(questionWithChoices).not.toHaveBeenCalled();
    });

    it("requires --yes in non-interactive mode", async () => {
      (process.stdin as any).isTTY = false;
      await expect(
        confirmSensitiveDispatch({ yes: false }, "do dangerous thing"),
      ).rejects.toThrow("requires --yes");
    });

    it("accepts interactive confirmation", async () => {
      (process.stdin as any).isTTY = true;
      vi.mocked(questionWithChoices).mockResolvedValue("y");
      await expect(
        confirmSensitiveDispatch({ yes: false }, "do dangerous thing"),
      ).resolves.toBeUndefined();
    });

    it("rejects cancellation", async () => {
      (process.stdin as any).isTTY = true;
      vi.mocked(questionWithChoices).mockResolvedValue("n");
      await expect(
        confirmSensitiveDispatch({ yes: false }, "do dangerous thing"),
      ).rejects.toThrow("cancelled");
    });
  });

  describe("extractDispatchIds", () => {
    it("prefers the requested job id and reads the despacho id", () => {
      expect(
        extractDispatchIds(
          {
            envelope: {
              id: "despacho-1",
              body: { job_id: "from-body" },
            },
          },
          "requested-job",
        ),
      ).toEqual({ despachoId: "despacho-1", jobId: "requested-job" });
    });
  });

  describe("listRamalJobs", () => {
    it("prints open and closed summaries", async () => {
      vi.mocked(ramalRequest).mockResolvedValue({
        worker: {
          open_count: 1,
          closed_count: 1,
          open: [{ job_id: "job-open", status: "running" }],
          closed: [{ job_id: "job-closed", status: "done" }],
        },
      });

      await listRamalJobs({});
      expect(consoleLogSpy).toHaveBeenCalledWith("Open jobs: 1; closed: 1");
      expect(consoleLogSpy).toHaveBeenCalledWith(
        "- [open] job-open status=running",
      );
    });
  });

  describe("getRamalJobStatus", () => {
    it("reads a job from the worker snapshot", async () => {
      vi.mocked(ramalRequest).mockResolvedValue({
        worker: {
          open: [],
          closed: [
            {
              job_id: "job-123",
              status: "done",
              runtime: "arclength",
              owner: "tester",
              exit_code: 0,
            },
          ],
        },
      });

      await getRamalJobStatus("job-123", {});

      expect(ramalRequest).toHaveBeenCalledWith(
        "http://127.0.0.1:8877",
        "/status/api.json",
      );
      expect(consoleLogSpy).toHaveBeenCalledWith("Job: job-123");
      expect(consoleLogSpy).toHaveBeenCalledWith("Status: done");
    });

    it("throws when the job is absent", async () => {
      vi.mocked(ramalRequest).mockResolvedValue({
        worker: { open: [], closed: [] },
      });

      await expect(getRamalJobStatus("job-missing", {})).rejects.toThrow(
        "Ramal job not found",
      );
    });
  });
});
