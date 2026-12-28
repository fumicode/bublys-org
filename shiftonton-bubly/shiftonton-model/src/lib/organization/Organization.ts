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

export type OrganizationState = {
  id: string;
  name: string;
  format: Format;
};

export type OrganizationPlain = {
  id: string;
  name: string;
  formatId: FormatId;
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

  rename(name: string): Organization {
    return new Organization({ ...this.state, name });
  }

  toPlain(): OrganizationPlain {
    return {
      id: this.state.id,
      name: this.state.name,
      formatId: this.state.format.id,
    };
  }

  static fromPlain(plain: OrganizationPlain): Organization {
    return new Organization({
      id: plain.id,
      name: plain.name,
      format: Format.of(plain.formatId),
    });
  }
}
