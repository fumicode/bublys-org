import { FC } from "react";
import PersonIcon from "@mui/icons-material/Person";
import { ObjectView } from "@bublys-org/bubbles-ui";
import type {
  Staff,
  SchedulingTable,
  WorkShift,
  WorkingDay,
  ConstraintViolation,
  ShiftCell,
  StarEntry,
  PrecedingPeriodTail,
  StaffProfile,
} from "../../domain/index.js";
import { MIN_MONTHLY_DAY_OFF_CONSTRAINT, formatTallyValue } from "../../domain/index.js";
import { SHIFT_WISH_MISMATCH } from "../shiftWishOptions.js";
import { ScheduleDataCell } from "./ScheduleDataCell.js";
import { PrecedingStaffCells } from "./PrecedingCells.js";
import { violationMarksOf } from "./violationMarkPlacement.js";
import { isDayOffSecured, runMarksOf } from "./runMarkPlacement.js";
import { dayOffStyleMarksOf } from "./dayOffStyleMarkPlacement.js";
import { ProfileMarkGroups } from "../ProfileMarks.js";
import type { WishEntry } from "./wishSummary.js";
import type { CellSelection } from "./types.js";

type SchedulingTableRowProps = {
  staff: Staff;
  days: WorkingDay[];
  /** 前月の確定版から写し取った末尾。あれば今月1日の左に読み取り専用で並べる */
  precedingTail?: PrecedingPeriodTail;
  schedule: SchedulingTable;
  /** 勤務帯ID → WorkShift の解決マップ */
  shiftMap: Map<string, WorkShift>;
  violations: ConstraintViolation[];
  /** スタッフ×日 → 希望エントリ */
  getWishEntries: (staffId: string, day: WorkingDay) => WishEntry[];
  /** キーボード操作でフォーカス中のセル（無ければ null） */
  selection: CellSelection | null;
  /** 選択セルで入力中のバッファ（Enter 確定前の文字列。null は非入力） */
  inputBuffer: string | null;
  /** セルをシングルクリックで選択 */
  /** セルを押した（選択。Shift で範囲・Ctrl/Cmd で飛び地） */
  onPressCell: (cell: CellSelection, mods: { shiftKey: boolean; additive: boolean }) => void;
  /** 押したままセルに入った（ドラッグで範囲を広げる） */
  onDragToCell?: (cell: CellSelection) => void;
  /** セルが範囲選択に入っているか */
  isInRange?: (cell: CellSelection) => boolean;
  /** カット中の元のセルか（#166） */
  isCutSource?: (staffId: string, day: WorkingDay) => boolean;
  /** セルをダブルクリックで候補ドロップダウンを開く */
  onOpenEditor: (staffId: string, day: WorkingDay) => void;
  /** 違反バブルの URL を作る。ObjectView がこれで開く（origin-side でマーカーの近くに出す） */
  violationUrl?: (violation: ConstraintViolation) => string;
  /** セルが名乗る URL（右クリックでコメントを付けられる）。無ければ名乗らない */
  cellUrl?: (staffId: string, day: WorkingDay) => string;
  /** このスタッフが抽出対象に選択されているか（onToggleSelected があるときだけ表示） */
  selected?: boolean;
  /** スタッフの選択をトグルする。渡されたときだけ名前左にチェックボックスを出す */
  onToggleSelected?: (staffId: string) => void;
  /**
   * この人のスタッフプロファイル（#236）。記号のある値（🔰・責任者・休みの形…）を
   * 名前の横に分類の順で出す（ui/ProfileMarks）
   */
  profile?: StaffProfile;
  /** 責任者の記号をクリックしたときに、そのルールの関係者を選択させるコールバック */
  onSelectRule?: (staffIds: string[]) => void;
  /** 絵文字タグをクリックしたときに、同じタグの人を選択させるコールバック */
  onSelectTag?: (emoji: string) => void;
  /** 🧲をクリックしたときに、相性ペアの人を選択させるコールバック */
  onSelectAffinity?: (staffId: string) => void;
  /** 前月の確定版から引き継いだ★。この人にスコアがあれば名前の横に出す（自動シフトで休みを優先する順） */
  inheritedScores?: readonly StarEntry[];
  /** 名前から開くバブルの URL。省略時はスタッフの正規 URL */
  staffUrl?: string;
  /** 選択モード中で、この行が選択対象（強調＝少し浮かせる） */
  focused?: boolean;
  /** 選択モード中で、この行が対象外（減光＝blur でぼかす） */
  dimmed?: boolean;
  /** 月の最低休日数。これ未満なら右端の休み合計を赤くする（制約の可視化） */
  minDayOff?: number;
  /** 連勤の上限。選択中の行に連勤・連休の線を引くときの色の基準（無ければ線を引かない） */
  maxConsecutive?: number;
  /** 月の休みの目標日数。これだけ休みが入った人は、連勤・連休の線で未定を出勤とみなす（試行中） */
  dayOffTarget?: number;
  /** 早番として数える勤務帯 ID 集合（名前「早番」に属する ID） */
  earlyShiftIds: ReadonlySet<string>;
  /** 未定セルの候補集合の説明文（title に添える）。確定済みセルには何も返さない。 */
  candidateHintOf?: (staffId: string, day: WorkingDay) => string | undefined;
  /** 休みのセルの役目の説明（休みでないセルには undefined） */
  dayOffReasonOf?: (staffId: string, day: WorkingDay) => string | undefined;
  /** 休みの理由（勤怠区分の id）→ セルに出す短い文字 */
  dayOffLabelOf?: (reason: string | undefined) => string | undefined;
  /**
   * 候補が1つに絞られた未定セルの、その値（確定提案）。無ければ undefined。
   * 渡された値は薄く描かれ、Enter / Tab で承認できる。
   */
  forcedCellOf?: (staffId: string, day: WorkingDay) => ShiftCell | undefined;
  /** そのセルが詰み（候補が1つも無い＝何を入れても制約に反する）か。 */
  isDeadCell?: (staffId: string, day: WorkingDay) => boolean;
  /** 勤怠区分ベースのカテゴリ別集計値（行政用）。カテゴリ名 → 寄与量 */
  tallyCounts?: ReadonlyMap<string, number>;
  /** 「計」列の値（countsTowardTotal なカテゴリの合算） */
  tallyTotal?: number;
  /** 表示するカテゴリ名の一覧（列の順番を揃える） */
  tallyCategories?: readonly { name: string }[];
  /** 「計」列を表示するか */
  showTallyTotal?: boolean;
  /** 日の列（前月の末尾も）を描くか。人ごとの集計だけの泡では描かない（既定は描く） */
  showDays?: boolean;
  /** 右の集計の列を描くか。集計を別の泡に出したシフト表では描かない（既定は描く） */
  showRight?: boolean;
};

/**
 * スタッフ 1 人ぶんの行。
 * 左ヘッダ（名前）＋各日のセル＋休み合計＋早番日数。grid の直接の子になるよう Fragment で並べる。
 * 希望は各セルの円で読めるので、行を展開して希望行を出す機能は持たない。
 */
export const SchedulingTableRow: FC<SchedulingTableRowProps> = ({
  staff,
  days,
  precedingTail,
  schedule,
  shiftMap,
  violations,
  getWishEntries,
  selection,
  inputBuffer,
  onPressCell,
  onDragToCell,
  isInRange,
  isCutSource,
  onOpenEditor,
  violationUrl,
  cellUrl,
  selected,
  onToggleSelected,
  profile,
  onSelectRule,
  onSelectTag,
  onSelectAffinity,
  inheritedScores,
  staffUrl,
  focused,
  dimmed,
  minDayOff,
  maxConsecutive,
  dayOffTarget,
  earlyShiftIds,
  candidateHintOf,
  dayOffReasonOf,
  dayOffLabelOf,
  forcedCellOf,
  isDeadCell,
  tallyCounts,
  tallyTotal,
  tallyCategories,
  showTallyTotal,
  showDays = true,
  showRight = true,
}) => {
  // 選択モード中の行の見た目：選択対象は強調（浮かせる）、対象外は減光（blur）。
  // 行は grid の直接の子（名前セル＋各日セル＋休合計＋早番日数）なので、各セルに同じクラスを付ける。
  const rowMod = focused ? " is-focused" : dimmed ? " is-dimmed" : "";
  const earlyCount = schedule.countWorkingForStaff(staff.id, earlyShiftIds);
  // 違反の印（連勤の赤帯・1セルの違反の角・勤務間インターバルの境目の印）は、違反が覆う範囲の末尾のセルに置く
  const marks = violationMarksOf(violations, staff.id, days);
  // 連勤・連休の細い線は、選択中のスタッフの行にだけ引く（案を見比べる人を絞って読む）
  const runMarks =
    selected && maxConsecutive !== undefined
      ? runMarksOf(schedule, staff.id, days, maxConsecutive, dayOffTarget)
      : [];
  const dayOffStyleMarks = selected
    ? dayOffStyleMarksOf(violations, staff.id, days)
    : [];
  const priority = inheritedScores?.find((s) => s.staffId === staff.id);
  return (
    <>
      {/* スタッフ名（行ヘッダ）: ObjectView でダブルクリック展開（bubble-side-left）/ ドラッグ。
          左に抽出用チェックボックス（任意）。 */}
      {/* この行が誰かを名乗る（別の泡に出した人ごとの集計と、海が糸でつなぐ） */}
      <div className={`e-staff-cell${rowMod}`} data-tie={`schedule:${schedule.id}/staff:${staff.id}`} data-tie-axis="y">
        {onToggleSelected && (
          <input
            type="checkbox"
            className="e-staff-check"
            checked={!!selected}
            title="抽出対象として選択"
            onChange={() => onToggleSelected(staff.id)}
            onClick={(e) => e.stopPropagation()}
          />
        )}
        <ObjectView
          object={staff}
          url={staffUrl}
          label={staff.name}
          draggable={true}
          openingPosition="bubble-side-left"
          fullWidth={true}
          // 名前を押しても選択できる（チェックボックスと同じ切り替え）。
          // バッジは自分で stopPropagation しているので、押しても選択は変わらない
          onClick={onToggleSelected && (() => onToggleSelected(staff.id))}
        >
          <div
            className="e-staff"
            title={
              onToggleSelected
                ? "クリックで選択・ダブルクリックでスタッフ詳細を開く"
                : "ダブルクリックでスタッフ詳細を開く"
            }
          >
            <PersonIcon fontSize="small" className="e-staff-icon" />
            <span className="e-staff-name">{staff.name}</span>
            {/* 人ごとの集計の泡（日の列を描かない）では、名前だけ。印は勤務表の側で読む */}
            {showDays && <span className="e-staff-badges">
              {profile && <ProfileMarkGroups profile={profile} onSelectRule={onSelectRule} onSelectTag={onSelectTag} onSelectAffinity={onSelectAffinity} />}
              {priority && priority.score > 0 && (
                <span
                  className="e-priority-badge"
                  aria-label={`星${priority.score}`}
                  title={`${schedule.period.words.previous}の確定版から引き継いだ★${priority.score}（譲歩${priority.compromiseCount}件・繁忙日${priority.busyDayCount}日）。高い人ほど自動シフトで休みを優先して取れます`}
                >
                  ★{priority.score}
                </span>
              )}
            </span>}
          </div>
        </ObjectView>
      </div>

      {/* 前月の末尾（読み取り専用）。同じ人の前月末が今月1日の左にそのまま続く */}
      {showDays && precedingTail && (
        <PrecedingStaffCells
          tail={precedingTail}
          staffId={staff.id}
          staffName={staff.name}
          previous={schedule.period.words.previous}
          shiftMap={shiftMap}
          className={rowMod.trim() || undefined}
          runMarks={runMarks}
        />
      )}

      {/* 各稼働日のセル */}
      {showDays && days.map((day) => {
        const slot = schedule.slotOf(staff.id, day);
        const shift = slot.workDayRole && shiftMap.get(slot.workDayRole.kindId);
        const forced = slot.isUndecided ? forcedCellOf?.(staff.id, day) : undefined;
        const dead = slot.isUndecided ? isDeadCell?.(staff.id, day) : undefined;
        // 希望の食い違いだけはセルの中＝希望の円で表す。
        // それ以外の違反（連勤・1セルの違反・勤務間インターバル）は marks（末尾のセルに置く印）が受け持つ。
        const wishViolation = violations.find(
          (v) => v.coversCell(staff.id, day) && v.constraintType === SHIFT_WISH_MISMATCH
        );
        const isSelected =
          selection?.kind === "staff" &&
          selection.staffId === staff.id &&
          selection.day.equals(day);
        const here: CellSelection = { kind: "staff", staffId: staff.id, day };
        return (
          <ScheduleDataCell
            key={`${staff.id}:${day.key}`}
            slot={slot}
            shift={shift}
            wishEntries={getWishEntries(staff.id, day)}
            violationMarks={marks.filter((m) => m.anchorDay.equals(day))}
            runMarks={runMarks.filter((m) => m.anchorDay.equals(day))}
            dayOffStyleMarks={dayOffStyleMarks.filter((m) => m.anchorDay.equals(day))}
            wishViolation={wishViolation}
            cellKey={`${staff.id}:${day.key}`}
            url={cellUrl?.(staff.id, day)}
            selected={isSelected}
            inputBuffer={isSelected ? inputBuffer : null}
            inRange={isInRange?.(here) ?? false}
            cutSource={isCutSource?.(staff.id, day) ?? false}
            onPress={(e) =>
              onPressCell(here, { shiftKey: e.shiftKey, additive: e.ctrlKey || e.metaKey })
            }
            onDragEnter={onDragToCell ? () => onDragToCell(here) : undefined}
            onOpenEditor={() => onOpenEditor(staff.id, day)}
            candidateHint={candidateHintOf?.(staff.id, day)}
            dayOffReason={
              slot.isOffAllDay ? dayOffReasonOf?.(staff.id, day) : undefined
            }
            dayOffLabelOf={dayOffLabelOf}
            forcedCandidate={forced}
            dead={dead}
            forcedShift={
              forced?.kind === "work" ? shiftMap.get(forced.shiftId) : undefined
            }
            violationUrl={violationUrl}
            cellClassName={rowMod.trim() || undefined}
          />
        );
      })}

      {/* 右端の列: 行政版（tallyCategories あり）ならカテゴリ別集計、ホテル版なら休み合計＋早番日数 */}
      {!showRight ? null : tallyCategories ? (
        <>
          {tallyCategories.map((cat) => {
            const val = tallyCounts?.get(cat.name) ?? 0;
            return (
              <div
                key={`tally:${cat.name}`}
                className={`e-tally-total${rowMod}`}
                title={`${staff.name} の${cat.name} ${formatTallyValue(val)}`}
              >
                {val > 0 ? formatTallyValue(val) : ""}
              </div>
            );
          })}
          {showTallyTotal && (() => {
            const total = tallyTotal ?? 0;
            const underMin = minDayOff !== undefined && total < minDayOff;
            return (
              <div
                className={`e-tally-total is-total${underMin ? " is-under-min" : ""}${rowMod}`}
                title={
                  underMin
                    ? `${staff.name} の計 ${formatTallyValue(total)}（最低${minDayOff}日）`
                    : `${staff.name} の計 ${formatTallyValue(total)}`
                }
              >
                {total > 0 ? formatTallyValue(total) : ""}
              </div>
            );
          })()}
        </>
      ) : (
        <>
          {/* 休み合計。最低休日数未満なら赤くし、違反バブルを開ける。
              休みの目標日数に届いていれば緑にする */}
          {(() => {
            const offCount = schedule.countDayOffForStaff(staff.id);
            const underMin = minDayOff !== undefined && offCount < minDayOff;
            const secured = !underMin && isDayOffSecured(schedule, staff.id, dayOffTarget);
            const violation = underMin
              ? violations.find(
                  (v) =>
                    v.constraintType === MIN_MONTHLY_DAY_OFF_CONSTRAINT &&
                    v.staffId === staff.id
                )
              : undefined;
            const url = violation && violationUrl ? violationUrl(violation) : undefined;
            return (
              <div
                className={`e-off-total${underMin ? " is-under-min" : ""}${
                  secured ? " is-secured" : ""
                }${url ? " is-clickable" : ""}${rowMod}`}
                title={
                  underMin
                    ? `${staff.name} の休み ${offCount}日（最低${minDayOff}日）${
                        url ? "。ダブルクリックで違反を開く" : ""
                      }`
                    : secured
                      ? `休み数${dayOffTarget}を確保したので、残りは勤務日とみなします（${staff.name} の休み ${offCount}日）`
                      : `${staff.name} の休み合計`
                }
              >
                {url ? (
                  <ObjectView
                    url={url}
                    openingPosition="origin-side"
                    draggable={false}
                    fullWidth
                  >
                    <span className="e-off-mark">{offCount}</span>
                  </ObjectView>
                ) : (
                  offCount
                )}
              </div>
            );
          })()}

          {/* 早番日数 */}
          <div
            className={`e-early-total${rowMod}`}
            title={`${staff.name} の早番 ${earlyCount}日`}
          >
            {earlyCount}
          </div>
        </>
      )}

    </>
  );
};
