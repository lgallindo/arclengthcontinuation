import { describe, expect, it } from "vitest";

import {
  orderAtomicPromptItems,
  rootsAndLeaves,
  validateAtomicPromptWorkflow,
  type AtomicPromptWorkflow,
} from "./atomicPrompt.js";

describe("atomicPrompt orchestration", () => {
  const diamond: AtomicPromptWorkflow = {
    items: [
      {
        id: "A",
        description: "gather facts",
        class: "Information_Provenance",
      },
      {
        id: "B",
        description: "plan work",
        class: "Planning_Step",
        dependsOn: ["A"],
      },
      {
        id: "C",
        description: "do thing",
        class: "Call_to_Action",
        dependsOn: ["A"],
      },
      {
        id: "D",
        description: "finish",
        class: "Call_to_Action",
        dependsOn: ["B", "C"],
      },
    ],
  };

  it("validates clean workflows", () => {
    expect(validateAtomicPromptWorkflow(diamond)).toEqual([]);
  });

  it("orders with IP before CTA among ready siblings", () => {
    const order = orderAtomicPromptItems(diamond);
    expect(order[0]).toBe("A");
    // B is Planning_Step, C is Call_to_Action — C before B when both ready
    expect(order.indexOf("C")).toBeLessThan(order.indexOf("B"));
    expect(order[order.length - 1]).toBe("D");
  });

  it("detects cycles", () => {
    expect(() =>
      orderAtomicPromptItems({
        items: [
          {
            id: "X",
            description: "x",
            class: "Call_to_Action",
            dependsOn: ["Y"],
          },
          {
            id: "Y",
            description: "y",
            class: "Call_to_Action",
            dependsOn: ["X"],
          },
        ],
      }),
    ).toThrow(/cycle/);
  });

  it("finds roots and leaves", () => {
    const { roots, leaves } = rootsAndLeaves(diamond);
    expect(roots).toEqual(["A"]);
    expect(leaves).toEqual(["D"]);
  });
});
