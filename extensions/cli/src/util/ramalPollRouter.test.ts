/**
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";

import {
  classifyRamalPollEnvelope,
  getRamalPollEnabled,
} from "./ramalPollRouter.js";

describe("getRamalPollEnabled", () => {
  it("is off when unset", () => {
    expect(getRamalPollEnabled({})).toBe(false);
  });

  it("is off when blank", () => {
    expect(getRamalPollEnabled({ ARCLEN_RAMAL_POLL: "" })).toBe(false);
    expect(getRamalPollEnabled({ ARCLEN_RAMAL_POLL: "  " })).toBe(false);
  });

  it("is on for 1/true/on", () => {
    expect(getRamalPollEnabled({ ARCLEN_RAMAL_POLL: "1" })).toBe(true);
    expect(getRamalPollEnabled({ ARCLEN_RAMAL_POLL: "true" })).toBe(true);
    expect(getRamalPollEnabled({ ARCLEN_RAMAL_POLL: "on" })).toBe(true);
  });
});

describe("classifyRamalPollEnvelope", () => {
  it("ignores empty", () => {
    expect(classifyRamalPollEnvelope(null).action).toBe("ignore");
  });

  it("ignores presence", () => {
    expect(
      classifyRamalPollEnvelope({ type: "presence.heartbeat" }).action,
    ).toBe("ignore");
  });

  it("escalates P0/stop", () => {
    expect(classifyRamalPollEnvelope({ type: "agent.stop" }).action).toBe(
      "escalate_human",
    );
  });

  it("forwards messages", () => {
    expect(classifyRamalPollEnvelope({ type: "message" }).action).toBe(
      "forward_oneshot",
    );
  });
});
