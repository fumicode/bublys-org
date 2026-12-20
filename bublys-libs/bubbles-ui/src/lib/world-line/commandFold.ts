import type { WorldNode, CasScopeValue } from "@bublys-org/world-line-graph";

export type FoldLevel = "command" | "step" | "cell";

export type FoldState = {
  readonly levels: ReadonlyMap<string, FoldLevel>;
  readonly defaultLevel: FoldLevel;
};

export type FoldGroupInfo = {
  readonly foldKey: string;
  readonly commandGroupId: string;
  readonly nodeCount: number;
  readonly intentLabel?: string;
};

export function createDefaultFoldState(
  defaultLevel: FoldLevel = "command"
): FoldState {
  return { levels: new Map(), defaultLevel };
}

export function getFoldLevel(
  state: FoldState,
  commandGroupId: string
): FoldLevel {
  return state.levels.get(commandGroupId) ?? state.defaultLevel;
}

export function toggleFold(
  state: FoldState,
  commandGroupId: string
): FoldState {
  const current = getFoldLevel(state, commandGroupId);
  const isStepKey = commandGroupId.includes("#");
  const next: FoldLevel = isStepKey
    ? current === "cell" ? "command" : "cell"
    : current === "command" ? "step" : current === "step" ? "cell" : "command";
  const levels = new Map(state.levels);
  levels.set(commandGroupId, next);
  return { ...state, levels };
}


export function foldAll(state: FoldState): FoldState {
  return { ...state, levels: new Map() };
}

export type FoldedGraphData = {
  readonly visibleNodeIds: Set<string>;
  readonly nodeToRepresentative: ReadonlyMap<string, string>;
  readonly groupInfoByRepId: ReadonlyMap<string, FoldGroupInfo>;
};

export function buildFoldedGraphData(
  nodes: Record<string, WorldNode>,
  childrenMap: Record<string, string[]>,
  foldState: FoldState
): FoldedGraphData {
  const nodeToRepresentative = new Map<string, string>();
  const groupInfoByRepId = new Map<string, FoldGroupInfo>();

  const groups = new Map<string, WorldNode[]>();
  for (const node of Object.values(nodes)) {
    if (node.commandGroupId) {
      const key = `${node.commandGroupId}:${node.worldLineId}`;
      const list = groups.get(key) ?? [];
      list.push(node);
      groups.set(key, list);
    }
  }

  for (const [foldKey, groupNodes] of groups) {
    const level = getFoldLevel(foldState, foldKey);
    if (level === "cell") continue;

    const sorted = [...groupNodes].sort((a, b) => a.timestamp - b.timestamp);
    const commandGroupId = sorted[0].commandGroupId!;

    if (level === "command") {
      const representative = sorted[sorted.length - 1];
      for (const n of sorted) {
        if (n.id !== representative.id) {
          nodeToRepresentative.set(n.id, representative.id);
        }
      }
      groupInfoByRepId.set(representative.id, {
        foldKey,
        commandGroupId,
        nodeCount: groupNodes.length,
        intentLabel: sorted.find((n) => n.intentLabel)?.intentLabel,
      });
    } else if (level === "step") {
      const byStep = new Map<number, WorldNode[]>();
      for (const n of sorted) {
        const step = n.commandStepIndex ?? 0;
        const list = byStep.get(step) ?? [];
        list.push(n);
        byStep.set(step, list);
      }
      for (const [stepIdx, stepNodes] of byStep) {
        const stepKey = `${foldKey}#${stepIdx}`;
        const stepLevel = getFoldLevel(foldState, stepKey);
        if (stepLevel === "cell") continue;

        if (stepNodes.length <= 1) continue;
        const stepSorted = [...stepNodes].sort(
          (a, b) => a.timestamp - b.timestamp
        );
        const representative = stepSorted[stepSorted.length - 1];
        for (const n of stepSorted) {
          if (n.id !== representative.id) {
            nodeToRepresentative.set(n.id, representative.id);
          }
        }
        groupInfoByRepId.set(representative.id, {
          foldKey: stepKey,
          commandGroupId,
          nodeCount: stepNodes.length,
          intentLabel: stepSorted.find((n) => n.intentLabel)?.intentLabel,
        });
      }
    }
  }

  const visibleNodeIds = new Set<string>();
  for (const id of Object.keys(nodes)) {
    if (!nodeToRepresentative.has(id)) {
      visibleNodeIds.add(id);
    }
  }

  return { visibleNodeIds, nodeToRepresentative, groupInfoByRepId };
}

export function buildFoldedChildrenMap(
  childrenMap: Record<string, string[]>,
  foldedData: FoldedGraphData
): Record<string, string[]> {
  const { visibleNodeIds, nodeToRepresentative } = foldedData;
  const resolve = (id: string) => nodeToRepresentative.get(id) ?? id;

  const result: Record<string, string[]> = {};
  for (const [parentId, children] of Object.entries(childrenMap)) {
    const resolvedParent = resolve(parentId);
    if (!visibleNodeIds.has(resolvedParent)) continue;

    const resolvedChildren = [
      ...new Set(
        children
          .map(resolve)
          .filter((id) => id !== resolvedParent && visibleNodeIds.has(id))
      ),
    ];

    if (resolvedChildren.length > 0) {
      const existing = result[resolvedParent] ?? [];
      result[resolvedParent] = [
        ...new Set([...existing, ...resolvedChildren]),
      ];
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Fold-aware navigation
// ---------------------------------------------------------------------------

function buildFoldedParentMap(
  foldedChildrenMap: Record<string, string[]>
): Map<string, string> {
  const parentMap = new Map<string, string>();
  for (const [parentId, children] of Object.entries(foldedChildrenMap)) {
    for (const childId of children) {
      parentMap.set(childId, parentId);
    }
  }
  return parentMap;
}

function resolveFoldedApex(
  scope: CasScopeValue,
  foldState: FoldState
): {
  repId: string;
  foldedChildren: Record<string, string[]>;
  foldedParentMap: Map<string, string>;
} | null {
  const graph = scope.graph;
  const apex = graph.getApex();
  if (!apex) return null;

  const childrenMap = graph.getChildrenMap();
  const foldedData = buildFoldedGraphData(
    graph.state.nodes,
    childrenMap,
    foldState
  );
  const foldedChildren = buildFoldedChildrenMap(childrenMap, foldedData);
  const repId = foldedData.nodeToRepresentative.get(apex.id) ?? apex.id;
  const foldedParentMap = buildFoldedParentMap(foldedChildren);

  return { repId, foldedChildren, foldedParentMap };
}

/**
 * apex が属する折りたたみグループの foldKey を返す。
 * foldKey は `commandGroupId:worldLineId` で、ブランチごとに独立して折りたためる。
 */
export function foldGroupOfApex(
  scope: CasScopeValue,
  foldState: FoldState
): string | undefined {
  const graph = scope.graph;
  const apex = graph.getApex();
  if (!apex) return undefined;

  if (apex.commandGroupId) {
    const groupKey = `${apex.commandGroupId}:${apex.worldLineId}`;
    const level = getFoldLevel(foldState, groupKey);
    if (level === "step") {
      const stepIdx = apex.commandStepIndex ?? 0;
      return `${groupKey}#${stepIdx}`;
    }
    return groupKey;
  }

  const childrenMap = graph.getChildrenMap();
  const foldedData = buildFoldedGraphData(graph.state.nodes, childrenMap, foldState);
  const groupInfo = foldedData.groupInfoByRepId.get(apex.id);
  return groupInfo?.foldKey;
}

/**
 * 折りたたみ後のグラフ上で兄弟ノードへ delta だけ移動する。
 * fold が効いていないときは生グラフの兄弟で動く（moveToSiblingBranch と同じ）。
 */
export function moveToFoldedSibling(
  scope: CasScopeValue,
  foldState: FoldState,
  delta: number
): void {
  const resolved = resolveFoldedApex(scope, foldState);
  if (!resolved) return;

  const { repId, foldedChildren, foldedParentMap } = resolved;
  const parentId = foldedParentMap.get(repId);
  if (!parentId) return;

  const siblings = foldedChildren[parentId] ?? [];
  const idx = siblings.indexOf(repId);
  if (idx < 0) return;
  const next = siblings[idx + delta];
  if (next) scope.moveTo(next);
}

/**
 * 折りたたみ後のグラフ上で親ノードへ移動する。
 */
export function moveToFoldedParent(
  scope: CasScopeValue,
  foldState: FoldState
): void {
  const resolved = resolveFoldedApex(scope, foldState);
  if (!resolved) return;

  const { repId, foldedParentMap } = resolved;
  const parentId = foldedParentMap.get(repId);
  if (parentId) scope.moveTo(parentId);
}

/**
 * 折りたたみ後のグラフ上で最初の子ノードへ移動する。
 */
export function moveToFoldedChild(
  scope: CasScopeValue,
  foldState: FoldState
): void {
  const resolved = resolveFoldedApex(scope, foldState);
  if (!resolved) return;

  const { repId, foldedChildren } = resolved;
  const children = foldedChildren[repId];
  if (children?.[0]) scope.moveTo(children[0]);
}
