import { render } from "@testing-library/react";
import { AttendanceSlot, WorkShift } from "@bublys-org/hotel-shift-puzzle-model";
import { CellFace } from "./CellFace.js";
import type { WishEntry } from "./wishSummary.js";

/**
 * セルの中央は主役（実際の値・唯一の提案の破線・詰みの ×）が使い、主役が居れば
 * 希望の円は左上へ退避する（#153）。
 */
describe("CellFace の希望の円", () => {
  const early = WorkShift.of("early", "早番", { hour: 7 });
  const wishes: WishEntry[] = [
    { key: "day-off", label: "休み", char: "休", pref: "want", color: "#757575" },
    { key: "work:early", label: "早番", char: "7", pref: "want", shiftId: "early", color: "#1565c0" },
  ];

  const marksOf = (container: HTMLElement) => {
    const marks = container.querySelector(".e-wish-marks");
    return {
      corner: marks?.classList.contains("is-corner"),
      chars: Array.from(container.querySelectorAll(".e-wish-char")).map((e) => e.textContent),
    };
  };

  it("未定で提案も無いセルは、希望の円をすべて中央に並べる", () => {
    const { container } = render(
      <CellFace slot={AttendanceSlot.empty()} wishEntries={wishes} />
    );
    expect(marksOf(container)).toEqual({ corner: false, chars: ["休", "7"] });
  });

  it("唯一の提案（破線）があるセルは、希望を左上へ退避し、提案に対応する円を1つ残す", () => {
    const { container } = render(
      <CellFace
        slot={AttendanceSlot.empty()}
        wishEntries={wishes}
        forcedCandidate={{ kind: "work", shiftId: "early" }}
        forcedShift={early}
      />
    );
    expect(container.querySelector(".e-forced-value")?.textContent).toBe("7");
    expect(marksOf(container)).toEqual({ corner: true, chars: ["7"] });
  });

  it("詰みのセルも、× と重ならないよう希望を左上へ退避する", () => {
    const { container } = render(
      <CellFace slot={AttendanceSlot.empty()} wishEntries={wishes} dead />
    );
    expect(marksOf(container).corner).toBe(true);
  });
});

describe("CellFace の中身（勤務と休みを併せ持てる）", () => {
  const early = WorkShift.of("early", "早番", { hour: 7 });
  const labelOf = (id: string | undefined) => (id === "am-annual-leave" ? "AM年" : undefined);
  const linesOf = (container: HTMLElement) =>
    Array.from(container.querySelectorAll(".e-line")).map((e) => e.textContent);

  it("★ 上の段に勤務、下の段に休みを出す。title でも両方読める", () => {
    const { container } = render(
      <CellFace
        slot={AttendanceSlot.work("early").addDayOffOrLeave("am-annual-leave")}
        shift={early}
        wishEntries={[]}
        dayOffLabelOf={labelOf}
      />
    );
    expect(linesOf(container)).toEqual(["7", "AM年"]);
    const cell = container.querySelector<HTMLElement>(".e-cell");
    expect(cell?.className).toContain("e-work");
    expect(cell?.title).toBe("早番（7:00）＋AM年");
  });

  it("種別の無い休み（ホテル版）は「休」", () => {
    const { container } = render(
      <CellFace slot={AttendanceSlot.work("early").addDayOffOrLeave()} shift={early} wishEntries={[]} />
    );
    expect(linesOf(container)).toEqual(["7", "休"]);
  });

  it("1つだけなら段に分けない（今までどおり）", () => {
    const { container } = render(
      <CellFace slot={AttendanceSlot.dayOff("am-annual-leave")} wishEntries={[]} dayOffLabelOf={labelOf} />
    );
    expect(linesOf(container)).toEqual([]);
    expect(container.querySelector(".e-cell.e-off")?.textContent).toBe("AM年");
  });

  it("併せ持つセルの角には、どちらかに対応する希望の円を残す", () => {
    const wishes: WishEntry[] = [
      { key: "work:late", label: "遅番", char: "13", pref: "want", shiftId: "late", color: "#000" },
      { key: "day-off:am-annual-leave", label: "AM年", char: "A", pref: "want", color: "#757575" },
    ];
    const { container } = render(
      <CellFace
        slot={AttendanceSlot.work("early").addDayOffOrLeave("am-annual-leave")}
        shift={early}
        wishEntries={wishes}
      />
    );
    expect(container.querySelector(".e-wish-char")?.textContent).toBe("A");
  });
});
