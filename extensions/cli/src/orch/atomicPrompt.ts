/**
 * Deterministic Atomic Prompt Items workflow (NONTRIVIAL-000…004).
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export type AtomicPromptClass =
  | "Information_Provenance"
  | "Call_to_Action"
  | "Planning_Step";

export interface AtomicPromptItem {
  id: string;
  description: string;
  class: AtomicPromptClass;
  /** IDs this item depends on */
  dependsOn?: string[];
}

export interface AtomicPromptWorkflow {
  items: AtomicPromptItem[];
  leafIntents?: Record<string, string>;
  adversarial?: Record<string, string>;
  results?: Record<
    string,
    { status: string; result?: string; evidence?: string }
  >;
}

const CLASS_PRIORITY: Record<AtomicPromptClass, number> = {
  Information_Provenance: 0,
  Call_to_Action: 1,
  Planning_Step: 2,
};

export function validateAtomicPromptWorkflow(
  wf: AtomicPromptWorkflow,
): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const item of wf.items) {
    if (!item.id || !item.description || !item.class) {
      errors.push(`invalid_item:${item.id || "?"}`);
      continue;
    }
    if (ids.has(item.id)) {
      errors.push(`duplicate_id:${item.id}`);
    }
    ids.add(item.id);
    if (!(item.class in CLASS_PRIORITY)) {
      errors.push(`bad_class:${item.id}`);
    }
  }
  for (const item of wf.items) {
    for (const dep of item.dependsOn || []) {
      if (!ids.has(dep)) {
        errors.push(`missing_dep:${item.id}->${dep}`);
      }
    }
  }
  return errors;
}

/** Kahn topo-sort with priority among ready nodes: IP → CTA → PS, then id. */
export function orderAtomicPromptItems(wf: AtomicPromptWorkflow): string[] {
  const errors = validateAtomicPromptWorkflow(wf);
  if (errors.length) {
    throw new Error(`Invalid workflow: ${errors.join(", ")}`);
  }
  const byId = new Map(wf.items.map((i) => [i.id, i]));
  const indeg = new Map<string, number>();
  const children = new Map<string, string[]>();
  for (const item of wf.items) {
    indeg.set(item.id, 0);
    children.set(item.id, []);
  }
  for (const item of wf.items) {
    for (const dep of item.dependsOn || []) {
      indeg.set(item.id, (indeg.get(item.id) || 0) + 1);
      children.get(dep)!.push(item.id);
    }
  }

  const ready = [...indeg.entries()]
    .filter(([, d]) => d === 0)
    .map(([id]) => id);

  const sortReady = (ids: string[]) =>
    ids.sort((a, b) => {
      const ca = CLASS_PRIORITY[byId.get(a)!.class];
      const cb = CLASS_PRIORITY[byId.get(b)!.class];
      if (ca !== cb) return ca - cb;
      return a.localeCompare(b);
    });

  sortReady(ready);
  const out: string[] = [];
  while (ready.length) {
    const id = ready.shift()!;
    out.push(id);
    for (const ch of children.get(id) || []) {
      const next = (indeg.get(ch) || 0) - 1;
      indeg.set(ch, next);
      if (next === 0) {
        ready.push(ch);
        sortReady(ready);
      }
    }
  }
  if (out.length !== wf.items.length) {
    throw new Error("Invalid workflow: cycle detected");
  }
  return out;
}

export function rootsAndLeaves(wf: AtomicPromptWorkflow): {
  roots: string[];
  leaves: string[];
} {
  const hasDep = new Set(
    wf.items.flatMap((i) => i.dependsOn || []).filter(Boolean),
  );
  const isDependedOn = new Set(wf.items.flatMap((i) => i.dependsOn || []));
  const roots = wf.items
    .filter((i) => !(i.dependsOn && i.dependsOn.length))
    .map((i) => i.id);
  const leaves = wf.items
    .filter((i) => !isDependedOn.has(i.id) || !hasDep.has(i.id))
    .filter((i) => {
      // leaf = no dependents
      return !wf.items.some((o) => (o.dependsOn || []).includes(i.id));
    })
    .map((i) => i.id);
  return { roots, leaves };
}
