/**
 * Orca ADE control-plane slice (ARC-ORCA R2).
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export interface OrcaCommandOptions {
  host?: string;
  json?: boolean;
  path?: string;
  workspace?: string;
  sensitive?: boolean;
  yes?: boolean;
  /** Test seam: fake status JSON */
  stubStatus?: OrcaStatusPayload;
}

export interface OrcaStatusPayload {
  reachable: boolean;
  runtime?: string;
  daemon?: string;
  detail?: string;
  workspaces?: Array<{ id: string; path: string; title?: string }>;
}

export function resolveOrcaIdeBin(): string {
  return process.env.ORCA_IDE_BIN?.trim() || "orca-ide";
}

export async function getOrcaStatus(
  options: OrcaCommandOptions = {},
): Promise<OrcaStatusPayload> {
  if (options.host?.trim()) {
    // Remote requires explicit host; first slice only probes via SSH dry message.
    if (!options.host.includes("@") && !options.host.startsWith("ramal:")) {
      throw new Error(
        "Remote Orca --host must look like user@machine or ramal:<id>",
      );
    }
  }

  if (options.stubStatus) {
    return options.stubStatus;
  }
  if (process.env.ORCA_STUB === "1") {
    return {
      reachable: true,
      runtime: "stub",
      daemon: "stub-daemon",
      detail: "ORCA_STUB=1",
      workspaces: [
        {
          id: "stub-ws",
          path: process.cwd(),
          title: "stub",
        },
      ],
    };
  }

  const bin = resolveOrcaIdeBin();
  const probed = spawnSync(bin, ["status", "--json"], {
    encoding: "utf8",
    timeout: 8000,
  });
  if (probed.status === 0 && probed.stdout?.trim()) {
    try {
      const parsed = JSON.parse(probed.stdout) as Record<string, unknown>;
      return {
        reachable: true,
        runtime: String(parsed.runtime ?? parsed.status ?? "orca-ide"),
        daemon: String(parsed.daemon ?? "unknown"),
        detail: probed.stdout.trim().slice(0, 2000),
      };
    } catch {
      return {
        reachable: true,
        runtime: "orca-ide",
        detail: probed.stdout.trim().slice(0, 2000),
      };
    }
  }

  return {
    reachable: false,
    runtime: "unavailable",
    detail:
      probed.stderr?.trim() ||
      `orca-ide status failed (exit ${probed.status ?? "n/a"})`,
  };
}

export async function listOrcaWorkspaces(
  options: OrcaCommandOptions = {},
): Promise<OrcaStatusPayload["workspaces"]> {
  const status = await getOrcaStatus(options);
  if (status.workspaces?.length) {
    return status.workspaces;
  }
  // Best-effort: Orca usage history on this workstation
  const historyPath = path.join(
    os.homedir(),
    ".config/orca/orca-usage-worktree-history.json",
  );
  try {
    const raw = await readFile(historyPath, "utf8");
    const data = JSON.parse(raw) as {
      worktrees?: Array<[string, string]>;
    };
    const rows = (data.worktrees || []).slice(-30).map(([key, title]) => {
      const parts = key.split("::");
      const p = parts[1] || key;
      return {
        id: parts[0]?.slice(0, 8) || "wt",
        path: p,
        title: title || undefined,
      };
    });
    return rows;
  } catch {
    return [];
  }
}

export async function openOrcaWorkspace(
  options: OrcaCommandOptions = {},
): Promise<void> {
  if (options.sensitive && !options.yes) {
    throw new Error(
      "Sensitive Orca open requires --yes in non-interactive mode.",
    );
  }
  const target = options.path?.trim() || options.workspace?.trim();
  if (!target) {
    throw new Error("orca open requires --path or --workspace");
  }
  if (options.host?.trim()) {
    throw new Error(
      "Remote orca open is not implemented in this slice; omit --host for local.",
    );
  }
  if (process.env.ORCA_STUB === "1") {
    console.log(`ORCA_STUB open → ${target}`);
    return;
  }
  const bin = resolveOrcaIdeBin();
  const r = spawnSync(bin, ["open", target], {
    encoding: "utf8",
    timeout: 15000,
  });
  if (r.status !== 0) {
    throw new Error(
      r.stderr?.trim() || `orca-ide open failed (exit ${r.status})`,
    );
  }
  console.log(r.stdout?.trim() || `Opened: ${target}`);
}

export async function printOrcaStatus(
  options: OrcaCommandOptions = {},
): Promise<void> {
  const status = await getOrcaStatus(options);
  if (options.json) {
    console.log(JSON.stringify(status, null, 2));
    return;
  }
  console.log(`Reachable: ${status.reachable}`);
  if (status.runtime) console.log(`Runtime: ${status.runtime}`);
  if (status.daemon) console.log(`Daemon: ${status.daemon}`);
  if (status.detail) console.log(`Detail: ${status.detail}`);
}

export async function printOrcaWorkspaces(
  options: OrcaCommandOptions = {},
): Promise<void> {
  const list = (await listOrcaWorkspaces(options)) || [];
  if (options.json) {
    console.log(JSON.stringify(list, null, 2));
    return;
  }
  console.log(`Workspaces: ${list.length}`);
  for (const w of list.slice(0, 40)) {
    console.log(`- ${w.id} ${w.path}${w.title ? ` (${w.title})` : ""}`);
  }
}

export async function handleOrcaSlash(
  args: string[],
): Promise<{ output: string }> {
  const sub = (args[0] || "status").toLowerCase();
  const rest = args.slice(1);
  const chunks: string[] = [];
  const log = console.log;
  console.log = (...a: unknown[]) => {
    chunks.push(a.map(String).join(" "));
  };
  try {
    if (sub === "status") {
      await printOrcaStatus({ stubStatus: undefined });
    } else if (sub === "workspaces" || sub === "list") {
      await printOrcaWorkspaces({});
    } else if (sub === "open") {
      const p = rest.join(" ").trim() || ".";
      await openOrcaWorkspace({ path: p });
    } else {
      return { output: "Usage: /orca status|workspaces|open [path]" };
    }
  } finally {
    console.log = log;
  }
  return { output: chunks.join("\n") || "ok" };
}
