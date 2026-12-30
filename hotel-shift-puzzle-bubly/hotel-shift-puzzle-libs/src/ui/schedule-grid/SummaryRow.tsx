import { FC, type MouseEvent } from "react";
import { ObjectView } from "@bublys-org/bubbles-ui";
import type { WorkingDay } from "../../domain/index.js";
import type { SummaryRow as SummaryRowModel } from "./summaryModel.js";
import type { CellSelection, EditingRequired } from "./types.js";
import { demandCellKey, requiredCellKey } from "./constants.js";
import { PrecedingFiller } from "./PrecedingCells.js";

type SummaryRowProps = {
  row: SummaryRowModel;
  days: WorkingDay[];
  /** 前月の末尾の列数（集計は今月の話なので、その列は跨ぐだけ） */
  precedingCount?: number;
  /** 集計ブロック内での行番号（先頭行だけ区切り罫線） */
  rowIndex: number;
  /** 必要人数を編集できる行か（勤務帯行のみ） */
  editable: boolean;
  /**
   * 選択モード中で、この行がフォーカス対象外（減光＝blur でぼかす）。
   * スタッフ行と同じ扱い: 責任者ルールにフォーカスしているとき、そのルールの行だけを
   * はっきり見せ、他の集計行は後ろへ退かせる。
   */
  dimmed?: boolean;
  /** 必要人数編集メニューを開く */
  onEditRequired: (params: EditingRequired) => void;
  /** キーボードのカーソル。この行の必要人数のセル（または見出し）にいれば枠を出す */
  selection?: CellSelection | null;
  /** カーソルのいる必要人数のセルで打ち込み中の数字（null は非入力） */
  inputBuffer?: string | null;
  /** Shift／Ctrl/Cmd＋クリック：範囲・飛び地の操作だけをする（メニューは開かない） */
  onPressCell?: (cell: CellSelection, mods: { shiftKey: boolean; additive: boolean }) => void;
  /** セルが範囲選択に入っているか */
  isInRange?: (cell: CellSelection) => boolean;
  /**
   * 責任者行の未充足 ✕ から違反バブルを開くための URL を作る（ロールキー×稼働日）。
   * 違反が無い日は undefined。ダブルクリックで違反バブルを開く（ObjectView）。
   */
  leaderViolationUrl?: (ruleKey: string, day: WorkingDay) => string | undefined;
  /** 休・早の2列＋タリー列を跨ぐ数（既定は2＝休＋早のみ） */
  trailingSpan?: number;
};

/**
 * 集計行 1 行（勤務帯ごと or 休み）。
 * 勤務帯行は「現在/必要」を分母付きで表示し、充足率を背景バーで描く（達成=緑/不足=赤）。
 * 必要数なしの行は人数のみ。
 *
 * 右端の「休」「早」はスタッフ行専用の月間負荷列なので、ここには置かない。
 * CSS grid の自動配置が崩れないよう、右2列分は見た目のないプレースホルダで跨ぐ（案A）。
 */
export const SummaryRow: FC<SummaryRowProps> = ({
  row,
  days,
  precedingCount = 0,
  rowIndex,
  editable,
  dimmed,
  onEditRequired,
  selection,
  inputBuffer = null,
  onPressCell,
  isInRange,
  leaderViolationUrl,
  trailingSpan = 2,
}) => {
  const isFirst = rowIndex === 0;
  // この行の必要人数のセル（dayKey が null なら見出し）にカーソルがいるか
  const isCursorAt = (dayKey: string | null) =>
    editable &&
    selection?.kind === "required" &&
    selection.shiftName === row.label &&
    (selection.day?.key ?? null) === dayKey;
  /** カーソルのいるセルに重ねる、打ち込み中の数字 */
  const typed = (dayKey: string | null) =>
    isCursorAt(dayKey) && inputBuffer !== null ? (
      <span className="e-input">{inputBuffer}</span>
    ) : null;
  const selectedCls = (dayKey: string | null) => (isCursorAt(dayKey) ? " is-selected" : "");
  const here = (day: WorkingDay): CellSelection => ({ kind: "required", shiftName: row.label, day });
  const rangeCls = (day: WorkingDay) =>
    editable && isInRange?.(here(day)) ? " is-in-range" : "";
  /**
   * 修飾キー付きのクリックは範囲・飛び地の操作だけにする（true を返す）。
   * 修飾無しは false を返し、今までどおりメニューを開く
   */
  const pressOrEdit = (e: MouseEvent, day: WorkingDay): boolean => {
    const additive = e.ctrlKey || e.metaKey;
    if (!onPressCell || !(e.shiftKey || additive)) return false;
    onPressCell(here(day), { shiftKey: e.shiftKey, additive });
    return true;
  };
  const firstCls = isFirst ? " is-first" : "";
  // 行は grid の直接の子（見出し＋各日セル＋右レール跨ぎ）なので、各セルへ同じクラスを付ける
  const dimCls = dimmed ? " is-dimmed" : "";

  return (
    <>
      <div
        className={`e-sum-head${firstCls}${dimCls}${editable ? " is-editable" : ""}${selectedCls(null)}`}
        style={{ background: row.bg, color: row.fg }}
        role={editable ? "button" : undefined}
        data-required-key={editable ? requiredCellKey(row.label, null) : undefined}
        title={editable ? `${row.label}の必要人数を全日まとめて設定` : undefined}
        onClick={
          editable
            ? (e) =>
                onEditRequired({
                  anchor: e.currentTarget,
                  shiftName: row.label,
                  day: null,
                  current: row.required?.(0) ?? 0,
                })
            : undefined
        }
      >
        {row.label}
        {typed(null)}
      </div>

      <PrecedingFiller
        count={precedingCount}
        className={`e-sum-prev${firstCls}${dimCls}`}
      />

      {days.map((day, i) => {
        // 責任者行: 担当勤務帯に責任者が入っていれば ◯（緑）、いなければ ✕（赤）。
        // 未充足（✕）は違反なので、URL があればダブルクリックで違反バブルを開ける。
        if (row.leaderPresent) {
          const present = row.leaderPresent(i);
          if (present === undefined) {
            return (
              <div
                key={`sum:${row.key}:${day.key}`}
                className={`e-sum-cell is-leader${firstCls}${dimCls}`}
                title={`${row.label} ${day.label}: この日は不要`}
              />
            );
          }
          const url =
            !present && row.ruleKey
              ? leaderViolationUrl?.(row.ruleKey, day)
              : undefined;
          return (
            <div
              key={`sum:${row.key}:${day.key}`}
              className={`e-sum-cell is-leader${firstCls}${dimCls}${
                present ? " is-present" : " is-absent"
              }${url ? " is-clickable" : ""}`}
              title={`${row.label} ${day.label}: ${
                present ? "責任者あり" : "責任者なし"
              }${url ? "（ダブルクリックで違反を開く）" : ""}`}
            >
              {url ? (
                <ObjectView
                  url={url}
                  openingPosition="origin-side"
                  draggable={false}
                  fullWidth
                >
                  <span className="e-leader-mark">✕</span>
                </ObjectView>
              ) : present ? (
                "◯"
              ) : (
                "✕"
              )}
            </div>
          );
        }

        const n = row.count(i);
        const req = row.required?.(i) ?? 0;

        // 必要数あり: 「現在/必要」を分母付きで表示。色は勤務帯ではなく「満たされているか」で
        // 決める（達成=緑 / 不足=赤）。背景バーは充足率ぶんを下から上に伸ばす。
        if (req > 0) {
          const pct = Math.min(100, Math.round((n / req) * 100));
          const met = n >= req;
          const fill = met ? "#c8e6c9" : "#ffcdd2"; // 達成=緑 / 不足=赤
          const track = "#f7f7f7"; // 未充足ぶん（上側）
          return (
            <div
              key={`sum:${row.key}:${day.key}`}
              className={`e-sum-cell is-ratio${firstCls}${dimCls}${met ? " is-met" : " is-under"}${
                editable ? " is-editable" : ""
              }${selectedCls(day.key)}${rangeCls(day)}`}
              style={{
                background: `linear-gradient(to top, ${fill} ${pct}%, ${track} ${pct}%)`,
              }}
              title={`${row.label} ${day.label}: ${n}/${req}名（${
                met ? "達成" : "不足"
              }）${editable ? " — クリックで必要人数を変更" : ""}`}
              role={editable ? "button" : undefined}
              data-cell-key={
                !met && row.shiftId ? demandCellKey(row.shiftId, day.key) : undefined
              }
              data-required-key={editable ? requiredCellKey(row.label, day.key) : undefined}
              onClick={
                editable
                  ? (e) =>
                      pressOrEdit(e, day) ||
                      onEditRequired({
                        anchor: e.currentTarget,
                        shiftName: row.label,
                        day,
                        current: req,
                      })
                  : undefined
              }
            >
              <span className="e-cur">{n}</span>
              <span className="e-den">/{req}</span>
              {typed(day.key)}
            </div>
          );
        }

        // 必要数なし: 人数のみ（時間帯色は付けない）。
        // 休み行などで warnOver を超えた日は赤く警告する（1日の休み上限）。
        // 勤務帯行（editable）なら、まだ必要数 0 の日もクリックで設定できる。
        const over = row.warnOver !== undefined && n > row.warnOver;
        return (
          <div
            key={`sum:${row.key}:${day.key}`}
            className={`e-sum-cell${firstCls}${dimCls}${n === 0 ? " is-zero" : ""}${
              over ? " is-over" : ""
            }${editable ? " is-editable" : ""}${selectedCls(day.key)}${rangeCls(day)}`}
            role={editable ? "button" : undefined}
            data-required-key={editable ? requiredCellKey(row.label, day.key) : undefined}
            title={
              over
                ? `${row.label} ${day.label}: ${n}人（上限${row.warnOver}人を超過）`
                : editable
                ? `${row.label} ${day.label}: 必要人数を設定`
                : undefined
            }
            onClick={
              editable
                ? (e) =>
                    pressOrEdit(e, day) ||
                    onEditRequired({
                      anchor: e.currentTarget,
                      shiftName: row.label,
                      day,
                      current: 0,
                    })
                : undefined
            }
          >
            {n}
            {typed(day.key)}
          </div>
        );
      })}

      {/* 休・早（＋タリー）はスタッフ帯専用。集計行は日列で終わり、grid 配置だけ右の列を跨ぐ */}
      {trailingSpan > 0 && (
        <div
          className={`e-sum-rail-end${firstCls}${dimCls}`}
          style={{ gridColumn: `span ${trailingSpan}` }}
          aria-hidden
        />
      )}
    </>
  );
};
