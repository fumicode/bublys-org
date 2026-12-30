'use client';

/**
 * 現在の Organization を世界線から取得し、なければデフォルトを作る。
 *
 * .env → Organization への橋渡し。最終的には .env を外して
 * UI から Organization を選ぶようになる。
 */
import { useEffect, useRef } from "react";
import { Organization, Format, type FormatId } from "@bublys-org/shiftonton-model";
import { useObject, useObjectRepo, useObjectsPending } from "../objects/repository.js";
import { ORGANIZATION_TYPE } from "../objects/shiftontonObjects.js";

const DEFAULT_ORG_ID = "default-org";

const DEFAULT_ORG_NAMES: Record<FormatId, string> = {
  hotel: "ホテル組織",
  government: "行政組織",
  hospital: "病院組織",
};

/**
 * 現在の Organization を返す。世界線に保存されていなければ、
 * デフォルトの Format で自動作成して保存する。
 */
export function useOrganization(defaultFormats: readonly Format[]): Organization | undefined {
  const defaultFormat = defaultFormats[0] ?? Format.of("hotel");
  const org = useObject<Organization>(ORGANIZATION_TYPE, DEFAULT_ORG_ID);
  const pending = useObjectsPending();
  const repo = useObjectRepo<Organization>(ORGANIZATION_TYPE);
  const created = useRef(false);

  useEffect(() => {
    if (pending || created.current) return;
    if (org !== undefined) return;
    created.current = true;
    repo.save(
      Organization.create({
        id: DEFAULT_ORG_ID,
        name: DEFAULT_ORG_NAMES[defaultFormat.id] ?? defaultFormat.label,
        format: defaultFormat,
      })
    );
  }, [pending, org, repo, defaultFormat]);

  return org;
}
