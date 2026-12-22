import { describe, it, expect, vi } from "vitest";
import type { WorldNode } from "@bublys-org/world-line-graph";
import {
  createDefaultFoldState,
  getFoldLevel,
  toggleFold,
  foldAll,
  buildFoldedGraphData,
  buildFoldedChildrenMap,
  foldGroupOfApex,
  moveToFoldedSibling,
  moveToFoldedParent,
  moveToFoldedChild,
} from "./commandFold";

function node(
  id: string,
  parentId: string | null,
  worldLineId: string,
  opts?: Partial<WorldNode>
): WorldNode {
  return {
    id,
    parentId,
    timestamp: parseInt(id.replace(/\D/g, ""), 10) || 0,
    changedRefs: [],
    worldLineId,
    ...opts,
  };
}

describe("FoldState", () => {
  it("defaults to command level", () => {
    const s = createDefaultFoldState();
    expect(getFoldLevel(s, "g1")).toBe("command");
  });

  it("toggles command → step → cell → command", () => {
    let s = createDefaultFoldState();
    s = toggleFold(s, "g1");
    expect(getFoldLevel(s, "g1")).toBe("step");
    s = toggleFold(s, "g1");
    expect(getFoldLevel(s, "g1")).toBe("cell");
    s = toggleFold(s, "g1");
    expect(getFoldLevel(s, "g1")).toBe("command");
  });

  it("foldAll resets all groups to default", () => {
    let s = createDefaultFoldState();
    s = toggleFold(s, "g1");
    s = toggleFold(s, "g2");
    s = foldAll(s);
    expect(getFoldLevel(s, "g1")).toBe("command");
    expect(getFoldLevel(s, "g2")).toBe("command");
  });
});

describe("buildFoldedGraphData", () => {
  const nodes: Record<string, WorldNode> = {
    root: node("root", null, "wl1"),
    a1: node("a1", "root", "wl1", {
      commandGroupId: "cmd1",
      commandStepIndex: 0,
      intentLabel: "希望を叶える",
      timestamp: 10,
    }),
    a2: node("a2", "a1", "wl1", {
      commandGroupId: "cmd1",
      commandStepIndex: 0,
      timestamp: 20,
    }),
    a3: node("a3", "a2", "wl1", {
      commandGroupId: "cmd1",
      commandStepIndex: 1,
      intentLabel: "責任者を配置",
      timestamp: 30,
    }),
    a4: node("a4", "a3", "wl1", {
      commandGroupId: "cmd1",
      commandStepIndex: 1,
      timestamp: 40,
    }),
    result: node("result", "a4", "wl1", { timestamp: 50 }),
  };

  const childrenMap: Record<string, string[]> = {
    root: ["a1"],
    a1: ["a2"],
    a2: ["a3"],
    a3: ["a4"],
    a4: ["result"],
  };

  it("command level: collapses entire group to last node", () => {
    const foldState = createDefaultFoldState("command");
    const data = buildFoldedGraphData(nodes, childrenMap, foldState);

    expect(data.visibleNodeIds).toContain("root");
    expect(data.visibleNodeIds).toContain("a4");
    expect(data.visibleNodeIds).toContain("result");
    expect(data.visibleNodeIds).not.toContain("a1");
    expect(data.visibleNodeIds).not.toContain("a2");
    expect(data.visibleNodeIds).not.toContain("a3");

    expect(data.nodeToRepresentative.get("a1")).toBe("a4");
    expect(data.nodeToRepresentative.get("a2")).toBe("a4");
    expect(data.nodeToRepresentative.get("a3")).toBe("a4");

    const info = data.groupInfoByRepId.get("a4");
    expect(info).toBeDefined();
    expect(info!.foldKey).toBe("cmd1:wl1");
    expect(info!.nodeCount).toBe(4);
    expect(info!.intentLabel).toBe("希望を叶える");
  });

  it("step level: collapses within each step", () => {
    let foldState = createDefaultFoldState("command");
    foldState = toggleFold(foldState, "cmd1:wl1");
    const data = buildFoldedGraphData(nodes, childrenMap, foldState);

    // step 0: a1, a2 → representative a2
    // step 1: a3, a4 → representative a4
    expect(data.visibleNodeIds).toContain("root");
    expect(data.visibleNodeIds).toContain("a2");
    expect(data.visibleNodeIds).toContain("a4");
    expect(data.visibleNodeIds).toContain("result");
    expect(data.visibleNodeIds).not.toContain("a1");
    expect(data.visibleNodeIds).not.toContain("a3");

    expect(data.nodeToRepresentative.get("a1")).toBe("a2");
    expect(data.nodeToRepresentative.get("a3")).toBe("a4");

    expect(data.groupInfoByRepId.get("a2")!.nodeCount).toBe(2);
    expect(data.groupInfoByRepId.get("a4")!.nodeCount).toBe(2);

    // step reps have step-specific foldKeys
    expect(data.groupInfoByRepId.get("a2")!.foldKey).toBe("cmd1:wl1#0");
    expect(data.groupInfoByRepId.get("a4")!.foldKey).toBe("cmd1:wl1#1");
  });

  it("step level: expanding one step to cell does not expand the other", () => {
    let foldState = createDefaultFoldState("command");
    foldState = toggleFold(foldState, "cmd1:wl1"); // command → step
    // expand only step 0 to cell (step keys toggle binary: command ↔ cell)
    foldState = toggleFold(foldState, "cmd1:wl1#0"); // → cell
    const data = buildFoldedGraphData(nodes, childrenMap, foldState);

    // step 0 (a1, a2) all visible
    expect(data.visibleNodeIds).toContain("a1");
    expect(data.visibleNodeIds).toContain("a2");
    // step 1 (a3, a4) still collapsed
    expect(data.visibleNodeIds).not.toContain("a3");
    expect(data.visibleNodeIds).toContain("a4");
    expect(data.nodeToRepresentative.get("a3")).toBe("a4");
  });

  it("cell level: all nodes visible", () => {
    let foldState = createDefaultFoldState("command");
    foldState = toggleFold(foldState, "cmd1:wl1");
    foldState = toggleFold(foldState, "cmd1:wl1");
    const data = buildFoldedGraphData(nodes, childrenMap, foldState);

    expect(data.visibleNodeIds.size).toBe(Object.keys(nodes).length);
    expect(data.nodeToRepresentative.size).toBe(0);
    expect(data.groupInfoByRepId.size).toBe(0);
  });
});

describe("buildFoldedChildrenMap", () => {
  it("rewires edges to skip folded nodes", () => {
    const nodes: Record<string, WorldNode> = {
      root: node("root", null, "wl1"),
      a1: node("a1", "root", "wl1", {
        commandGroupId: "cmd1",
        commandStepIndex: 0,
        timestamp: 10,
      }),
      a2: node("a2", "a1", "wl1", {
        commandGroupId: "cmd1",
        commandStepIndex: 0,
        timestamp: 20,
      }),
      tip: node("tip", "a2", "wl1", { timestamp: 30 }),
    };
    const childrenMap: Record<string, string[]> = {
      root: ["a1"],
      a1: ["a2"],
      a2: ["tip"],
    };

    const foldState = createDefaultFoldState("command");
    const data = buildFoldedGraphData(nodes, childrenMap, foldState);
    const folded = buildFoldedChildrenMap(childrenMap, data);

    expect(folded["root"]).toEqual(["a2"]);
    expect(folded["a2"]).toEqual(["tip"]);
    expect(folded["a1"]).toBeUndefined();
  });

  it("handles branching with separate command groups", () => {
    const nodes: Record<string, WorldNode> = {
      root: node("root", null, "wl1"),
      b1: node("b1", "root", "wl1", {
        commandGroupId: "cmd-a",
        timestamp: 10,
      }),
      b2: node("b2", "b1", "wl1", {
        commandGroupId: "cmd-a",
        timestamp: 20,
      }),
      c1: node("c1", "root", "wl2", {
        commandGroupId: "cmd-b",
        timestamp: 10,
      }),
      c2: node("c2", "c1", "wl2", {
        commandGroupId: "cmd-b",
        timestamp: 20,
      }),
    };
    const childrenMap: Record<string, string[]> = {
      root: ["b1", "c1"],
      b1: ["b2"],
      c1: ["c2"],
    };

    const foldState = createDefaultFoldState("command");
    const data = buildFoldedGraphData(nodes, childrenMap, foldState);
    const folded = buildFoldedChildrenMap(childrenMap, data);

    expect(folded["root"]).toEqual(expect.arrayContaining(["b2", "c2"]));
    expect(folded["root"]!.length).toBe(2);
  });

  it("same commandGroupId on different branches folds independently", () => {
    const nodes: Record<string, WorldNode> = {
      root: node("root", null, "wl1"),
      b1: node("b1", "root", "wl1", {
        commandGroupId: "cmd-same",
        timestamp: 10,
      }),
      b2: node("b2", "b1", "wl1", {
        commandGroupId: "cmd-same",
        timestamp: 20,
      }),
      c1: node("c1", "root", "wl2", {
        commandGroupId: "cmd-same",
        timestamp: 30,
      }),
      c2: node("c2", "c1", "wl2", {
        commandGroupId: "cmd-same",
        timestamp: 40,
      }),
    };
    const childrenMap: Record<string, string[]> = {
      root: ["b1", "c1"],
      b1: ["b2"],
      c1: ["c2"],
    };

    // both branches folded → two representative nodes (b2, c2)
    let foldState = createDefaultFoldState("command");
    let data = buildFoldedGraphData(nodes, childrenMap, foldState);
    expect(data.visibleNodeIds).toContain("b2");
    expect(data.visibleNodeIds).toContain("c2");
    expect(data.visibleNodeIds).not.toContain("b1");
    expect(data.visibleNodeIds).not.toContain("c1");

    // unfold wl1 to cell level → b1,b2 both visible, c1 still hidden
    foldState = toggleFold(foldState, "cmd-same:wl1"); // command → step
    foldState = toggleFold(foldState, "cmd-same:wl1"); // step → cell
    data = buildFoldedGraphData(nodes, childrenMap, foldState);
    expect(data.visibleNodeIds).toContain("b1");
    expect(data.visibleNodeIds).toContain("b2");
    expect(data.visibleNodeIds).not.toContain("c1");
    expect(data.visibleNodeIds).toContain("c2");
  });
});

// ---------------------------------------------------------------------------
// Fold-aware navigation
// ---------------------------------------------------------------------------

function makeScope(
  nodes: Record<string, WorldNode>,
  apexNodeId: string | null
) {
  const moveTo = vi.fn();
  const graphState = { nodes, rootNodeId: "root", apexNodeId };
  let childrenMapCache: Record<string, string[]> | undefined;
  const graph = {
    state: graphState,
    getApex: () => (apexNodeId ? nodes[apexNodeId] ?? null : null),
    getChildrenMap: () => {
      if (!childrenMapCache) {
        const m: Record<string, string[]> = {};
        for (const n of Object.values(nodes)) {
          if (n.parentId) {
            (m[n.parentId] ??= []).push(n.id);
          }
        }
        childrenMapCache = m;
      }
      return childrenMapCache;
    },
  };
  return { graph, moveTo } as any;
}

describe("foldGroupOfApex", () => {
  const nodes: Record<string, WorldNode> = {
    root: node("root", null, "wl1"),
    a1: node("a1", "root", "wl1", {
      commandGroupId: "cmd1",
      commandStepIndex: 0,
      timestamp: 10,
    }),
    a2: node("a2", "a1", "wl1", {
      commandGroupId: "cmd1",
      commandStepIndex: 0,
      timestamp: 20,
    }),
    a3: node("a3", "a2", "wl1", {
      commandGroupId: "cmd1",
      commandStepIndex: 1,
      timestamp: 30,
    }),
  };

  it("returns group key at command level", () => {
    const scope = makeScope(nodes, "a2");
    const foldState = createDefaultFoldState("command");
    expect(foldGroupOfApex(scope, foldState)).toBe("cmd1:wl1");
  });

  it("returns step-specific key at step level", () => {
    const scope = makeScope(nodes, "a2");
    let foldState = createDefaultFoldState("command");
    foldState = toggleFold(foldState, "cmd1:wl1"); // → step
    expect(foldGroupOfApex(scope, foldState)).toBe("cmd1:wl1#0");
  });

  it("returns step-specific key for different step index", () => {
    const scope = makeScope(nodes, "a3");
    let foldState = createDefaultFoldState("command");
    foldState = toggleFold(foldState, "cmd1:wl1"); // → step
    expect(foldGroupOfApex(scope, foldState)).toBe("cmd1:wl1#1");
  });
});

describe("moveToFoldedSibling", () => {
  // root → b2(rep of cmd-a) + c2(rep of cmd-b)  — two folded branches
  const nodes: Record<string, WorldNode> = {
    root: node("root", null, "wl1"),
    b1: node("b1", "root", "wl1", { commandGroupId: "cmd-a", timestamp: 10 }),
    b2: node("b2", "b1", "wl1", { commandGroupId: "cmd-a", timestamp: 20 }),
    c1: node("c1", "root", "wl2", { commandGroupId: "cmd-b", timestamp: 10 }),
    c2: node("c2", "c1", "wl2", { commandGroupId: "cmd-b", timestamp: 20 }),
  };
  const foldState = createDefaultFoldState("command");

  it("moves down to next folded sibling", () => {
    const scope = makeScope(nodes, "b2");
    moveToFoldedSibling(scope, foldState, 1);
    expect(scope.moveTo).toHaveBeenCalledWith("c2");
  });

  it("moves up to previous folded sibling", () => {
    const scope = makeScope(nodes, "c2");
    moveToFoldedSibling(scope, foldState, -1);
    expect(scope.moveTo).toHaveBeenCalledWith("b2");
  });

  it("does nothing at boundary", () => {
    const scope = makeScope(nodes, "b2");
    moveToFoldedSibling(scope, foldState, -1);
    expect(scope.moveTo).not.toHaveBeenCalled();
  });

  it("resolves apex inside a folded group to its representative", () => {
    // apex is b1 (hidden, representative is b2). sibling down → c2
    const scope = makeScope(nodes, "b1");
    moveToFoldedSibling(scope, foldState, 1);
    expect(scope.moveTo).toHaveBeenCalledWith("c2");
  });
});

describe("moveToFoldedParent", () => {
  const nodes: Record<string, WorldNode> = {
    root: node("root", null, "wl1"),
    a1: node("a1", "root", "wl1", { commandGroupId: "cmd1", timestamp: 10 }),
    a2: node("a2", "a1", "wl1", { commandGroupId: "cmd1", timestamp: 20 }),
    tip: node("tip", "a2", "wl1", { timestamp: 30 }),
  };
  const foldState = createDefaultFoldState("command");

  it("moves to folded parent", () => {
    const scope = makeScope(nodes, "tip");
    moveToFoldedParent(scope, foldState);
    expect(scope.moveTo).toHaveBeenCalledWith("a2");
  });

  it("does nothing at root", () => {
    const scope = makeScope(nodes, "root");
    moveToFoldedParent(scope, foldState);
    expect(scope.moveTo).not.toHaveBeenCalled();
  });
});

describe("moveToFoldedChild", () => {
  const nodes: Record<string, WorldNode> = {
    root: node("root", null, "wl1"),
    a1: node("a1", "root", "wl1", { commandGroupId: "cmd1", timestamp: 10 }),
    a2: node("a2", "a1", "wl1", { commandGroupId: "cmd1", timestamp: 20 }),
    tip: node("tip", "a2", "wl1", { timestamp: 30 }),
  };
  const foldState = createDefaultFoldState("command");

  it("moves to first folded child", () => {
    const scope = makeScope(nodes, "root");
    moveToFoldedChild(scope, foldState);
    expect(scope.moveTo).toHaveBeenCalledWith("a2");
  });

  it("does nothing at leaf", () => {
    const scope = makeScope(nodes, "tip");
    moveToFoldedChild(scope, foldState);
    expect(scope.moveTo).not.toHaveBeenCalled();
  });
});
