/**
 * Deterministic classifier for Ramal poll ticks (opt-in poller).
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export type RamalPollAction =
  | "ignore"
  | "ack"
  | "forward_oneshot"
  | "escalate_human";

export interface RamalPollEnvelope {
  type?: string;
  from?: string;
  to?: string;
  body?: unknown;
}

export interface RamalPollRouterResult {
  action: RamalPollAction;
  reason: string;
}

export function getRamalPollEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const raw = env.ARCLEN_RAMAL_POLL;
  if (raw === undefined) {
    return false;
  }
  const trimmed = raw.trim();
  if (trimmed === "") {
    return false;
  }
  return (
    trimmed === "1" || trimmed.toLowerCase() === "true" || trimmed === "on"
  );
}

export function classifyRamalPollEnvelope(
  envelope: RamalPollEnvelope | null | undefined,
): RamalPollRouterResult {
  if (!envelope || !envelope.type) {
    return { action: "ignore", reason: "empty_or_typeless" };
  }

  const type = envelope.type.toLowerCase();

  if (
    type.includes("p0") ||
    type === "stop" ||
    type.endsWith(".stop") ||
    type.includes("emergency")
  ) {
    return { action: "escalate_human", reason: `priority_type:${type}` };
  }

  if (type.startsWith("presence.") || type === "presence.heartbeat") {
    return { action: "ignore", reason: "presence_noise" };
  }

  if (
    type === "message" ||
    type.startsWith("worker.") ||
    type.includes("sync")
  ) {
    return { action: "forward_oneshot", reason: `contentful:${type}` };
  }

  if (type.includes("ack") || type.endsWith(".ack")) {
    return { action: "ack", reason: `ack:${type}` };
  }

  return { action: "forward_oneshot", reason: `default_forward:${type}` };
}
