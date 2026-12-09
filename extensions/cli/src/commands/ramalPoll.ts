/**
 * Opt-in Ramal poll worker (default off). Writes drop-box JSON; classifies listen.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

import { getDefaultRamalBaseUrl, ramalRequest } from "../util/ramalClient.js";
import {
  classifyRamalPollEnvelope,
  getRamalPollEnabled,
  type RamalPollEnvelope,
} from "../util/ramalPollRouter.js";

export interface RamalPollOnceOptions {
  baseUrl?: string;
  id?: string;
  dropRoot?: string;
  json?: boolean;
  /** When true, refuse unless ARCLEN_RAMAL_POLL is enabled (CLI can pass force for --once explicit). */
  requireEnvEnable?: boolean;
}

export function defaultDropRoot(): string {
  return (
    process.env.ARCLEN_RAMAL_DROP_ROOT?.trim() ||
    "/mnt/d/code/_archives/arclength-ramal-dropbox"
  );
}

export function defaultPollerScript(): string {
  return path.join(defaultDropRoot(), "arclen_ramal_poll_1m.sh");
}

function utcStamp(): string {
  return new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

export async function runRamalPollOnce(
  options: RamalPollOnceOptions = {},
): Promise<{
  outPath: string;
  classification: { action: string; reason: string };
  listen: unknown;
}> {
  if (options.requireEnvEnable && !getRamalPollEnabled()) {
    throw new Error(
      "Ramal poll is opt-in. Set ARCLEN_RAMAL_POLL=1 or pass an explicit one-shot without requireEnvEnable.",
    );
  }

  const baseUrl = options.baseUrl || getDefaultRamalBaseUrl();
  const ramalId = options.id?.trim() || "arclen";
  const dropRoot = options.dropRoot || defaultDropRoot();
  const pollDir = path.join(dropRoot, "poll");
  const inboxDir = path.join(dropRoot, "inbox");
  await mkdir(pollDir, { recursive: true });
  await mkdir(inboxDir, { recursive: true });

  let health: unknown = null;
  try {
    health = await ramalRequest(baseUrl, "/health");
  } catch (err) {
    health = { ok: false, error: String(err) };
  }

  // Prefer HTTP listen via short SSE is heavy; use /health + optional despacho drain via CLI binary if present.
  // For unit-testability we only record health here unless RAMAL_BIN listen is available — see runListenRaw.
  const listen = await tryListenRaw(baseUrl, ramalId);

  const doc = {
    ts: new Date().toISOString(),
    ramal_id: ramalId,
    health,
    listen,
    source: "arclen-ramal-poll-once",
  };

  const outPath = path.join(pollDir, `poll-${utcStamp()}-once.json`);
  await writeFile(outPath, JSON.stringify(doc, null, 2) + "\n", "utf8");

  const envelope = extractEnvelope(listen);
  const classification = classifyRamalPollEnvelope(envelope);

  let forwardPath: string | undefined;
  if (
    classification.action === "forward_oneshot" ||
    classification.action === "escalate_human"
  ) {
    const inboxPath = path.join(inboxDir, path.basename(outPath));
    await writeFile(inboxPath, JSON.stringify(doc, null, 2) + "\n", "utf8");
    forwardPath = await writeForwardPacket({
      dropRoot,
      pollPath: outPath,
      doc,
      classification,
    });
  }

  // Mirror under repo .local when possible
  try {
    const mirror = path.join(
      process.cwd(),
      "..",
      "..",
      ".local",
      "ramal-dropbox",
      "poll",
    );
    // When cwd is extensions/cli, repo root is ../..
    await mkdir(mirror, { recursive: true });
    await writeFile(
      path.join(mirror, path.basename(outPath)),
      JSON.stringify(doc, null, 2) + "\n",
      "utf8",
    );
  } catch {
    // best-effort
  }

  if (options.json) {
    console.log(
      JSON.stringify({ outPath, forwardPath, classification, doc }, null, 2),
    );
  } else {
    console.log(`Ramal poll once → ${outPath}`);
    console.log(
      `Classification: ${classification.action} (${classification.reason})`,
    );
    if (forwardPath) {
      console.log(`Forward packet → ${forwardPath}`);
    }
  }

  return { outPath, classification, listen };
}

/**
 * Deterministic forward for the main conversation. Optional external one-shot:
 * set ARCLEN_POLL_ONESHOT_CMD to a command that receives the packet path as $1.
 */
export async function writeForwardPacket(args: {
  dropRoot: string;
  pollPath: string;
  doc: unknown;
  classification: { action: string; reason: string };
}): Promise<string> {
  const forwardedDir = path.join(args.dropRoot, "forwarded");
  await mkdir(forwardedDir, { recursive: true });
  const stamp = utcStamp();
  const forwardPath = path.join(forwardedDir, `forward-${stamp}.md`);
  const rawJson = JSON.stringify(args.doc, null, 2);
  const body = [
    `# Ramal poll forward — ${stamp}`,
    "",
    `Action: **${args.classification.action}**`,
    `Reason: \`${args.classification.reason}\``,
    `Poll file: \`${args.pollPath}\``,
    "",
    "## For main conversation",
    "",
    "Deterministic packet (no model). Optional one-shot may append below.",
    "",
    "```json",
    rawJson.slice(0, 60000),
    "```",
    "",
  ].join("\n");
  await writeFile(forwardPath, body, "utf8");

  const oneshot = process.env.ARCLEN_POLL_ONESHOT_CMD?.trim();
  if (oneshot) {
    const { spawnSync } = await import("node:child_process");
    const r = spawnSync("bash", ["-lc", `${oneshot} "$1"`, "_", forwardPath], {
      encoding: "utf8",
      timeout: 120000,
    });
    const appendix = [
      "",
      "## One-shot LLM output",
      "",
      "```",
      (r.stdout || r.stderr || `(exit ${r.status})`).slice(0, 40000),
      "```",
      "",
    ].join("\n");
    await writeFile(forwardPath, body + appendix, "utf8");
  }
  return forwardPath;
}

function extractEnvelope(listen: unknown): RamalPollEnvelope | null {
  if (!listen || typeof listen !== "object") {
    return null;
  }
  const L = listen as Record<string, unknown>;
  if (L.envelope && typeof L.envelope === "object") {
    return L.envelope as RamalPollEnvelope;
  }
  if (typeof L.type === "string") {
    return L as RamalPollEnvelope;
  }
  if (Array.isArray(L.events) && L.events[0]) {
    const ev = L.events[0] as Record<string, unknown>;
    if (ev.envelope && typeof ev.envelope === "object") {
      return ev.envelope as RamalPollEnvelope;
    }
    if (typeof ev.type === "string") {
      return ev as RamalPollEnvelope;
    }
  }
  return null;
}

async function tryListenRaw(
  baseUrl: string,
  ramalId: string,
): Promise<unknown> {
  const bin =
    process.env.RAMAL_BIN?.trim() ||
    "/home/lugatj/code/research/ramal/ramal-rs/target/release/ramal";
  try {
    const { spawnSync } = await import("node:child_process");
    // register + heartbeat best-effort
    spawnSync(bin, ["--base-url", baseUrl, "register", ramalId], {
      encoding: "utf8",
      timeout: 5000,
    });
    spawnSync(bin, ["--base-url", baseUrl, "heartbeat", ramalId], {
      encoding: "utf8",
      timeout: 5000,
    });
    const listened = spawnSync(
      bin,
      ["--base-url", baseUrl, "listen", ramalId],
      { encoding: "utf8", timeout: 9000 },
    );
    const raw = (listened.stdout || "").trim();
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return { raw: raw.slice(0, 50000) };
    }
  } catch {
    return null;
  }
}

export async function ramalPollStatus(
  options: {
    dropRoot?: string;
    json?: boolean;
  } = {},
): Promise<void> {
  const dropRoot = options.dropRoot || defaultDropRoot();
  const enabled = getRamalPollEnabled();
  let latest: string | null = null;
  try {
    const { readdir } = await import("node:fs/promises");
    const files = (await readdir(path.join(dropRoot, "poll")))
      .filter((f) => f.startsWith("poll-") && f.endsWith(".json"))
      .sort();
    latest = files.length ? files[files.length - 1] : null;
  } catch {
    latest = null;
  }

  const externalRunning = await isExternalPollerRunning();

  const payload = {
    ARCLEN_RAMAL_POLL: enabled,
    dropRoot,
    externalPollerRunning: externalRunning,
    latestPollFile: latest,
  };

  if (options.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  console.log(`ARCLEN_RAMAL_POLL enabled: ${enabled}`);
  console.log(`Drop root: ${dropRoot}`);
  console.log(`External 1m poller running: ${externalRunning}`);
  console.log(`Latest poll file: ${latest ?? "(none)"}`);
}

async function isExternalPollerRunning(): Promise<boolean> {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync("pgrep", ["-f", "arclen_ramal_poll_1m.sh"], {
    encoding: "utf8",
  });
  return r.status === 0 && Boolean((r.stdout || "").trim());
}

export async function startExternalRamalPoller(): Promise<void> {
  const script = defaultPollerScript();
  const child = spawn("bash", [script], {
    detached: true,
    stdio: "ignore",
    env: process.env,
  });
  child.unref();
  console.log(`Started external poller: ${script} (pid ${child.pid})`);
}

export async function stopExternalRamalPoller(): Promise<void> {
  const { spawnSync } = await import("node:child_process");
  spawnSync("pkill", ["-f", "arclen_ramal_poll_1m.sh"], { encoding: "utf8" });
  console.log("Signaled stop for arclen_ramal_poll_1m.sh (if running).");
}

export async function handleRamalSlashPoll(
  args: string[],
): Promise<{ output: string }> {
  const sub = (args[0] || "status").toLowerCase();
  if (sub === "status") {
    const chunks: string[] = [];
    const log = console.log;
    console.log = (...a: unknown[]) => {
      chunks.push(a.map(String).join(" "));
    };
    try {
      await ramalPollStatus({});
    } finally {
      console.log = log;
    }
    return { output: chunks.join("\n") || "poll status unavailable" };
  }
  if (sub === "once") {
    process.env.ARCLEN_RAMAL_POLL = process.env.ARCLEN_RAMAL_POLL || "1";
    const result = await runRamalPollOnce({ requireEnvEnable: false });
    return {
      output: `poll once → ${result.outPath}\n${result.classification.action}: ${result.classification.reason}`,
    };
  }
  if (sub === "on") {
    process.env.ARCLEN_RAMAL_POLL = "1";
    if (!(await isExternalPollerRunning())) {
      await startExternalRamalPoller();
    }
    return { output: "ARCLEN_RAMAL_POLL=1; external poller ensured running." };
  }
  if (sub === "off") {
    delete process.env.ARCLEN_RAMAL_POLL;
    await stopExternalRamalPoller();
    return {
      output: "ARCLEN_RAMAL_POLL cleared; external poller stop signaled.",
    };
  }
  return {
    output: "Usage: /ramal poll [status|once|on|off]",
  };
}

/** Exported for tests — read a poll file classification */
export async function classifyPollFile(
  filePath: string,
): Promise<{ action: string; reason: string }> {
  const raw = await readFile(filePath, "utf8");
  const doc = JSON.parse(raw) as { listen?: unknown };
  return classifyRamalPollEnvelope(extractEnvelope(doc.listen));
}
