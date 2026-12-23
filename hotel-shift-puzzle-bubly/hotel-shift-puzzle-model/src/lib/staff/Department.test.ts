import { describe, expect, it } from "vitest";
import { Department, REMOVED_DEPARTMENT_NAME } from "./Department.js";
import { Staff } from "./Staff.js";

describe("Department（部署）", () => {
  const ward = Department.create({ id: "d1", name: "8A病棟" });

  it("名前を直すと新しい部署を返す。空・同じ名前なら自分自身", () => {
    expect(ward.rename("8B病棟").name).toBe("8B病棟");
    expect(ward.rename("  ")).toBe(ward);
    expect(ward.rename("8A病棟")).toBe(ward);
  });

  it("記録の無い id は名前が id のまま、削除した id は「削除された部署」", () => {
    expect(Department.resolve([ward], "d1").name).toBe("8A病棟");
    expect(Department.resolve([ward], "フロント").name).toBe("フロント");
    expect(Department.resolve([ward], "x", new Set(["x"])).name).toBe(REMOVED_DEPARTMENT_NAME);
  });

  it("選べる部署は、記録された部署＋スタッフが指す記録の無い部署（削除済み・未所属は除く）", () => {
    const list = Department.listFor([ward], ["フロント", "d1", "", "フロント", "gone"], new Set(["gone"]));
    expect(list.map((d) => d.id)).toEqual(["d1", "フロント"]);
  });

  it("★ 独立させる前のスタッフ（部署の名前を持つ）は、その文字列を id として読み、保存形は変わらない", () => {
    const plain = { id: "a", name: "相田", department: "フロント" };
    const staff = Staff.fromPlain(plain);
    expect(staff.departmentId).toBe("フロント");
    expect(staff.toPlain()).toEqual(plain);
    // その id で部署を記録して名前を直せば、スタッフに触らずに表示が変わる
    const renamed = Department.fallback(staff.departmentId).rename("フロント課");
    expect(Department.resolve([renamed], staff.departmentId).name).toBe("フロント課");
  });
});
