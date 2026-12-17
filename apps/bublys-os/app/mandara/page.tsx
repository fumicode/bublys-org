"use client";
/**
 * 曼荼羅UI（bubble-mandara-ui）を、本物のバブリの画面で動かすページ。
 *
 * どの泡も 3×3 の 9 マスを持つ。中心は自分の中身、周りの 8 マスは子。
 * テンキー：1〜9 で送る／5 で入る・膜を開く／0 で閉じる・出る。
 * 既存のバブリの画面は 1 文字も変えずに載せる（`MandaraSea` が旧の口を橋渡しする）。
 */
import { useEffect, useMemo } from "react";
import { MandaraSea, type MandaraSeed } from "@bublys-org/bubble-mandara-feature";
import { FocusedObjectProvider, matchBubbleRoute, type BubbleRoute } from "@bublys-org/bubbles-ui";
import { ShellManagerProvider } from "@bublys-org/object-shell";
import { DomainRegistryProvider } from "@bublys-org/domain-registry";
import { registerShellTypes } from "../counter/registerShellTypes";
import { APP_DOMAIN_REGISTRY } from "../appDomainRegistry";
import { bubbleRoutes } from "../bubble-ui/BubblesUI/registration/bubbleRoutes";

/** はじめから開いておくもの（載っているバブリだけ） */
const TRY: MandaraSeed[] = [
  { url: "users", cell: 4 },
  { url: "memos", cell: 6 },
  { url: "tasks", cell: 2 },
  { url: "igo-games", cell: 8 },
];

export default function MandaraPage() {
  const seeds = useMemo(
    () => TRY.filter((s) => matchBubbleRoute(bubbleRoutes as BubbleRoute[], typeof s === "string" ? s : s.url)),
    [],
  );
  useEffect(() => {
    registerShellTypes();
  }, []);
  return (
    <FocusedObjectProvider>
    <ShellManagerProvider>
    <DomainRegistryProvider registry={APP_DOMAIN_REGISTRY}>
    <div style={{ position: "fixed", inset: 0 }}>
      {/* /mandara というパスはこのページのものなので、節は # の側に書く（#universe@<節>） */}
      <MandaraSea routes={bubbleRoutes} seeds={seeds} worldLine={{ scopeId: "mandara-demo", address: "hash" }} />
    </div>
    </DomainRegistryProvider>
    </ShellManagerProvider>
    </FocusedObjectProvider>
  );
}
