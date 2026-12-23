/**
 * Department — 部署（スタッフの所属先）
 *
 * ルール：**スタッフは部署を id で指す。部署の名前は部署が持つ。**
 * だから名前を直すと、そこに所属する全員の表示が変わる。スタッフが指せる部署は 1 つなので、
 * 所属は排他（2 つの部署に同時には居られない）。
 *
 * 部署を独立させる前は、スタッフが部署の名前そのものを持っていた。その文字列は**そのまま id として
 * 読む**（スタッフの保存形は変えない＝勤務表に焼き付いた名簿も、内容ハッシュも動かない）。
 * 記録の無い id は、名前が id のままの部署として読む（店舗の `Store.fallback` と同じ読み方）。
 *
 * 不変。更新メソッドは新しいインスタンスを返す。
 */
export type DepartmentState = {
  id: string;
  name: string;
};

/** 削除した部署の名前 */
export const REMOVED_DEPARTMENT_NAME = "（削除された部署）";

const NO_IDS: ReadonlySet<string> = new Set();

export class Department {
  constructor(readonly state: DepartmentState) {}

  static create(params: { id: string; name: string }): Department {
    return new Department({ id: params.id, name: params.name });
  }

  /** 記録の無い id の読み方：名前は id のまま（部署を独立させる前の名前がこれに当たる） */
  static fallback(id: string): Department {
    return new Department({ id, name: id });
  }

  /** 削除した部署の読み方 */
  static removed(id: string): Department {
    return new Department({ id, name: REMOVED_DEPARTMENT_NAME });
  }

  /** id から部署を引く。見つからなければ、削除した部署なら {@link removed}、記録が無ければ {@link fallback} */
  static resolve(
    departments: readonly Department[],
    id: string,
    removedIds: ReadonlySet<string> = NO_IDS
  ): Department {
    return (
      departments.find((d) => d.id === id) ??
      (removedIds.has(id) ? Department.removed(id) : Department.fallback(id))
    );
  }

  /**
   * いま選べる部署 ── 記録された部署と、スタッフが指しているのに記録の無い部署（独立させる前の名前）。
   * 削除した部署は入れない。並びは記録された順 → 指されている順。
   */
  static listFor(
    recorded: readonly Department[],
    referencedIds: Iterable<string>,
    removedIds: ReadonlySet<string> = NO_IDS
  ): Department[] {
    const list = [...recorded];
    const known = new Set(recorded.map((d) => d.id));
    for (const id of referencedIds) {
      if (!id || known.has(id) || removedIds.has(id)) continue;
      known.add(id);
      list.push(Department.fallback(id));
    }
    return list;
  }

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  /** 名前を直す。空にはしない（見出しが消える）。変わらなければ自分自身 */
  rename(name: string): Department {
    const trimmed = name.trim();
    if (!trimmed || trimmed === this.state.name) return this;
    return new Department({ ...this.state, name: trimmed });
  }
}
