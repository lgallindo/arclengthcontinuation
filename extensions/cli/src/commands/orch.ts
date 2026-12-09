/**
 * Orchestration CLI: Atomic Prompt workflow runner.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { readFile } from "node:fs/promises";

import {
  orderAtomicPromptItems,
  rootsAndLeaves,
  validateAtomicPromptWorkflow,
  type AtomicPromptWorkflow,
} from "../orch/atomicPrompt.js";

export async function orchOrderFromFile(
  filePath: string,
  options: { json?: boolean } = {},
): Promise<void> {
  const raw = await readFile(filePath, "utf8");
  const wf = JSON.parse(raw) as AtomicPromptWorkflow;
  const errors = validateAtomicPromptWorkflow(wf);
  if (errors.length) {
    throw new Error(`Invalid workflow: ${errors.join(", ")}`);
  }
  const order = orderAtomicPromptItems(wf);
  const { roots, leaves } = rootsAndLeaves(wf);
  const payload = { order, roots, leaves, errors };
  if (options.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  console.log(`Roots: ${roots.join(", ") || "(none)"}`);
  console.log(`Leaves: ${leaves.join(", ") || "(none)"}`);
  console.log("Order:");
  for (const id of order) {
    const item = wf.items.find((i) => i.id === id)!;
    console.log(`- ${id} [${item.class}] ${item.description}`);
  }
}

/** Slash: `/orch order <path>` */
export async function handleOrchSlash(
  args: string[],
): Promise<{ output: string }> {
  const sub = (args[0] || "").toLowerCase();
  if (sub !== "order" || !args[1]) {
    return { output: "Usage: /orch order <workflow.json>" };
  }
  const chunks: string[] = [];
  const log = console.log;
  console.log = (...a: unknown[]) => {
    chunks.push(a.map(String).join(" "));
  };
  try {
    await orchOrderFromFile(args[1], { json: false });
  } finally {
    console.log = log;
  }
  return { output: chunks.join("\n") || "ok" };
}
