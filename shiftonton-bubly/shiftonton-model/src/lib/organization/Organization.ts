/**
 * Organization — 組織
 *
 * シフトントン統合版のルート集約。業界（Format）と 1:1 で対応し、
 * その組織に属するスタッフ・テンプレート（勤怠区分セット・制約セット・勤務帯セット）を束ねる。
 *
 * .env での業界切り替えを廃止し、Organization がモデル上で業界を切り分ける。
 * 組織を切り替えれば、テンプレートもスタッフも勤務表もすべてその組織のものに切り替わる。
 *
 * 世界線では external（勤務表の世界に属さない）。
 * スタッフは Organization に属し、勤務表が生まれるときに pinned で焼き付く。
 *
 * 不変。
 */
import { Format, type FormatId } from "./Format.js";
import { Store, type StorePlain } from "./Store.js";
import type { PeriodRule } from "./PeriodRule.js";
import type { WorkingDay } from "../period/WorkingDay.js";

export type OrganizationState = {
  id: string;
  name: string;
  format: Format;
  stores: Store[];
};

export type OrganizationPlain = {
  id: string;
  name: string;
  formatId: FormatId;
  stores: StorePlain[];
};

export class Organization {
  constructor(readonly state: OrganizationState) {}

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  get format(): Format {
    return this.state.format;
  }

  get formatId(): FormatId {
    return this.state.format.id;
  }

  get stores(): readonly Store[] {
    return this.state.stores;
  }

  get storeNoun(): string {
    return this.state.format.storeNoun;
  }

  static create(params: { id: string; name: string; format: Format }): Organization {
    return new Organization({ ...params, stores: [] });
  }

  rename(name: string): Organization {
    return new Organization({ ...this.state, name });
  }

  addStore(params: { id: string; name: string; today: WorkingDay; periodRule?: PeriodRule }): Organization {
    const store = Store.create({ ...params, format: this.state.format });
    return new Organization({ ...this.state, stores: [...this.state.stores, store] });
  }

  removeStore(storeId: string): Organization {
    return new Organization({
      ...this.state,
      stores: this.state.stores.filter((s) => s.id !== storeId),
    });
  }

  updateStore(updated: Store): Organization {
    return new Organization({
      ...this.state,
      stores: this.state.stores.map((s) => (s.id === updated.id ? updated : s)),
    });
  }

  findStore(storeId: string): Store | undefined {
    return this.state.stores.find((s) => s.id === storeId);
  }

  toPlain(): OrganizationPlain {
    return {
      id: this.state.id,
      name: this.state.name,
      formatId: this.state.format.id,
      stores: this.state.stores.map((s) => s.toPlain()),
    };
  }

  static fromPlain(plain: OrganizationPlain): Organization {
    return new Organization({
      id: plain.id,
      name: plain.name,
      format: Format.of(plain.formatId),
      stores: plain.stores.map((s) => Store.fromPlain(s)),
    });
  }
}
