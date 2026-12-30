'use client';

import { useWorkShiftSet, useAbsenceNamingDictionary, useAttendanceDictionary } from "../objects/attendanceDictionary.js";
import { FC, useCallback, useMemo, useRef, useState } from "react";
import {
  WorkingDay,
  SchedulingTable,
  Staff,
  StaffPeriodShiftWish,
  WorkingStaffGroup,
  type ShiftWishPreference,
  ShiftVocabulary,
} from "@bublys-org/shiftonton-model";
import {
  GOVERNMENT_SYMBOL_MAPPING,
  buildSymbolMappingFromAttendanceKindSet,
  legendToShiftIds,
  toWareki,
  type StaffRow,
  type FormatInput,
  type HospitalFormatInput,
  importShiftFromExcel,
  downloadShiftExcel,
  downloadHospitalShiftExcel,
  downloadShiftFromTemplate,
  saveTemplate,
  loadTemplate,
} from "../application/import-export/index.js";
import { useAppStore } from "@bublys-org/state-management";
import {
  useObject,
  useObjectRepo,
  useObjects,
} from "../objects/repository.js";
import { ShiftExcelView } from "../ui/ShiftExcelView.js";
import { wishesOfPeriod } from "./shiftWishMonths.js";
import { rokuyoRowNotesOf } from "./rokuyoNote.js";
import { useKoyomi } from "./KoyomiContext.js";
import { ScheduleWorld } from "./ScheduleWorld.js";
import { useStore } from "./useStore.js";
import { recordMembershipEdit } from "./recordScheduleEdit.js";
import {
  SCHEDULE_TYPE,
  STAFF_TYPE,
  WORKING_STAFF_GROUP_TYPE,
  STAFF_SHIFT_WISH_TYPE,
  ATTENDANCE_KIND_SET_TYPE,
} from "../objects/shiftontonObjects.js";

export const ShiftExcelPanel: FC<{
  scheduleId: string;
}> = (props) => (
  <ScheduleWorld scheduleId={props.scheduleId}>
    <ShiftExcelPanelInner scheduleId={props.scheduleId} />
  </ScheduleWorld>
);

const ShiftExcelPanelInner: FC<{
  scheduleId: string;
}> = ({ scheduleId }) => {
  const store = useAppStore();
  const koyomi = useKoyomi();
  const schedule = useObject<SchedulingTable>(SCHEDULE_TYPE, scheduleId);
  const roster = useObjects<Staff>(STAFF_TYPE);
  const staffGroup = useObject<WorkingStaffGroup>(WORKING_STAFF_GROUP_TYPE, scheduleId);
  const allWishes = useObjects<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const workShiftSet = useWorkShiftSet(scheduleId);
  const dictionary = useAttendanceDictionary(scheduleId);
  const attendanceKindSet = useAbsenceNamingDictionary(scheduleId);
  const resolvedStore = useStore(schedule?.storeId);
  const isGovernment = resolvedStore?.format.id === "government";

  // 行政版: 勤務表の AttendanceKindSet から SymbolMapping を組み立てる。
  // AttendanceKindSet がまだ無い（旧勤務表など）場合はグローバルデフォルトにフォールバック。
  const symbolMapping = useMemo(
    () => attendanceKindSet
      ? buildSymbolMappingFromAttendanceKindSet(attendanceKindSet)
      : GOVERNMENT_SYMBOL_MAPPING,
    [attendanceKindSet],
  );

  const staffList = useMemo(
    () => (staffGroup ? staffGroup.resolve(roster) : roster),
    [staffGroup, roster],
  );

  const wishRepo = useObjectRepo<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "info" | "warn" | "error"; text: string } | null>(null);
  const [importSummary, setImportSummary] = useState<string | null>(null);
  const [templateUpdatePrompt, setTemplateUpdatePrompt] = useState(false);
  const pendingTemplateBuffer = useRef<ArrayBuffer | null>(null);

  const handleImport = useCallback(async (file: File) => {
    if (!schedule) return;
    setBusy(true);
    setMessage(null);
    setImportSummary(null);

    try {
      const buffer = await file.arrayBuffer();

      const staffByName = new Map(
        staffList.map((s: Staff) => [s.name, s.id] as const),
      );
      const { converted } = importShiftFromExcel(
        buffer,
        (name: string) => staffByName.get(name) ?? `imported-${name}`,
        symbolMapping,
      );

      // 期間の不一致チェック
      const periodMismatch = converted.period != null
        && !schedule.state.period.equals(converted.period);

      // 名簿にないスタッフを臨時の人として WorkingStaffGroup に追加
      const unmatchedResults = converted.staffResults
        .filter((s) => !staffByName.has(s.name));

      if (staffGroup) {
        let updatedGroup = staffGroup;

        // 未登録スタッフを臨時メンバーとして追加
        for (const result of unmatchedResults) {
          const staffId = `imported-${result.name}`;
          if (!updatedGroup.has(staffId)) {
            const tempStaff = new Staff({ id: staffId, name: result.name });
            updatedGroup = updatedGroup.addTemporary(tempStaff);
          }
        }

        // サブ番号を反映
        for (const result of converted.staffResults) {
          const staffId = staffByName.get(result.name) ?? `imported-${result.name}`;
          if (updatedGroup.has(staffId)) {
            updatedGroup = updatedGroup.setSubNumber(staffId, result.subNumber);
          }
        }

        // 凡例から可能勤務帯を反映（2セクション: 正規職員 / 会計年度任用）
        if (converted.legendSections.length >= 2 && workShiftSet) {
          const regularShiftIds = legendToShiftIds(
            converted.legendSections[0], symbolMapping, workShiftSet,
          );
          const fiscalShiftIds = legendToShiftIds(
            converted.legendSections[1], symbolMapping, workShiftSet,
          );
          if (regularShiftIds.length > 0 || fiscalShiftIds.length > 0) {
            for (const result of converted.staffResults) {
              const staffId = staffByName.get(result.name) ?? `imported-${result.name}`;
              if (!updatedGroup.has(staffId)) continue;
              const ids = result.subNumber !== undefined ? fiscalShiftIds : regularShiftIds;
              if (ids.length > 0) {
                updatedGroup = updatedGroup.setAllowedShifts(staffId, ids);
              }
            }
          }
        }

        // 凡例にない勤務帯（勤務の区分）を辞書から外す
        let updatedDictionary = dictionary;
        if (converted.legendSections.length >= 2 && workShiftSet && updatedDictionary) {
          const allLegendShiftIds = new Set([
            ...legendToShiftIds(converted.legendSections[0], symbolMapping, workShiftSet),
            ...legendToShiftIds(converted.legendSections[1], symbolMapping, workShiftSet),
          ]);
          if (allLegendShiftIds.size > 0) {
            for (const shift of workShiftSet.workKinds()) {
              if (!allLegendShiftIds.has(shift.id)) {
                updatedDictionary = updatedDictionary.remove(shift.id);
              }
            }
          }
        }

        const changed: { type: string; obj: unknown }[] = [];
        if (updatedGroup !== staffGroup) {
          changed.push({ type: WORKING_STAFF_GROUP_TYPE, obj: updatedGroup });
        }
        if (updatedDictionary && updatedDictionary !== dictionary) {
          changed.push({ type: ATTENDANCE_KIND_SET_TYPE, obj: updatedDictionary });
        }
        if (changed.length > 0) {
          recordMembershipEdit(store, {
            scheduleId,
            schedule,
            changed,
          });
        }
      }

      let savedCount = 0;

      if (!periodMismatch) {
        // 希望を保存（external なので世界線とは別に保存）
        for (const result of converted.staffResults) {
          if (result.wish && !result.wish.isEmpty) {
            wishRepo.save(result.wish);
            savedCount++;
          }
        }
      }

      const staffCount = converted.staffResults.length;
      const unknownCount = converted.staffResults.reduce(
        (sum, s) => sum + s.unknownSymbols.size,
        0,
      );
      const unmatchedNames = unmatchedResults.map((s) => s.name);

      // 未知の記号を集約（重複排除）
      const unknownSymbolSet = new Set<string>();
      for (const result of converted.staffResults) {
        for (const symbol of result.unknownSymbols.values()) {
          unknownSymbolSet.add(symbol);
        }
      }

      let summary: string;
      if (periodMismatch) {
        summary = `⚠ Excelの期間（${converted.period!.label}）が勤務表の期間（${schedule.state.period.label}）と異なります。`
          + ` ${staffCount}名のスタッフのみ読み込みました。希望は反映されません。`;
      } else {
        summary = `${staffCount}名のスタッフを読み込み、${savedCount}名の希望を保存しました。`;
      }
      if (unmatchedNames.length > 0) {
        summary += ` 臨時スタッフとして追加: ${unmatchedNames.join("、")}。`;
      }
      if (unknownCount > 0) {
        const symbols = [...unknownSymbolSet].map((s) => `「${s}」`).join(" ");
        summary += ` 未知の記号が${unknownCount}件あります: ${symbols}`;
      }

      setImportSummary(summary);
      const msgText = periodMismatch
        ? "期間が異なるため、スタッフのみ読み込みました。"
        : "読み込み完了。希望をストアに保存しました。";
      setMessage({ kind: periodMismatch ? "warn" : "info", text: msgText });

      if (isGovernment) {
        pendingTemplateBuffer.current = buffer;
        setTemplateUpdatePrompt(true);
      }
    } catch (e) {
      setMessage({
        kind: "error",
        text: `読み込みに失敗しました: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setBusy(false);
    }
  }, [store, schedule, scheduleId, staffGroup, staffList, wishRepo, isGovernment, workShiftSet, dictionary, symbolMapping]);

  const handleConfirmTemplateUpdate = useCallback(() => {
    if (pendingTemplateBuffer.current) {
      saveTemplate("government", pendingTemplateBuffer.current);
      setMessage({ kind: "info", text: "テンプレートを保存しました。" });
    }
    pendingTemplateBuffer.current = null;
    setTemplateUpdatePrompt(false);
  }, []);

  const handleSkipTemplateUpdate = useCallback(() => {
    pendingTemplateBuffer.current = null;
    setTemplateUpdatePrompt(false);
  }, []);

  const handleExport = useCallback(() => {
    if (!schedule) return;
    setBusy(true);
    setMessage(null);

    try {
      const days = schedule.workingDays();
      const dayMap = new Map(days.map((d: WorkingDay) => [d.key, d]));

      const staffRows: StaffRow[] = staffList.map((s: Staff, i: number) => ({
        rowNumber: i + 1,
        subNumber: staffGroup?.memberOf(s.id)?.subNumber,
        name: s.name,
        staffId: s.id,
      }));

      const shiftValueOf = (staffId: string, dayKey: string) => {
        const day = dayMap.get(dayKey);
        if (!day) return null;
        const a = schedule.getAssignment(staffId, day);
        return a?.shift ?? null;
      };
      const dayOffReasonOf = (staffId: string, dayKey: string) => {
        const day = dayMap.get(dayKey);
        if (!day) return undefined;
        return schedule.getAssignment(staffId, day)?.dayOffReason;
      };

      if (!isGovernment && attendanceKindSet) {
        // 病院版: カテゴリ別集計付きエクスポート
        const hospitalInput: HospitalFormatInput = {
          title: `${schedule.state.period.label}　勤務表`,
          period: schedule.state.period,
          days,
          staffRows,
          schedule,
          attendanceKinds: attendanceKindSet.kinds,
          shiftValueOf,
          dayOffReasonOf,
        };
        downloadHospitalShiftExcel(hospitalInput, { mapping: symbolMapping });
      } else {
        // 行政版: 希望付きエクスポート
        const wishByStaff = wishesOfPeriod(
          allWishes ?? [],
          schedule.state.period,
          ShiftVocabulary.of(workShiftSet?.workKinds() ?? [], attendanceKindSet?.kinds ?? []),
        );

        const formatInput: FormatInput = {
          title: `${schedule.state.period.label}　シフト`,
          period: schedule.state.period,
          days,
          staffRows,
          shiftValueOf,
          wishesOf: (staffId: string, dayKey: string): Record<string, ShiftWishPreference> => {
            const w = wishByStaff.get(staffId);
            if (!w) return {};
            const day = days.find((d: { key: string }) => d.key === dayKey);
            return day ? w.wishesOn(day) : {};
          },
          dayOffReasonOf,
          shiftShortNameOf: attendanceKindSet
            ? (shiftId: string) => attendanceKindSet.findById(shiftId)?.shortName
            : undefined,
        };
        downloadShiftExcel(formatInput, { mapping: symbolMapping });
      }

      setMessage({ kind: "info", text: "Excelファイルをダウンロードしました。" });
    } catch (e) {
      setMessage({
        kind: "error",
        text: `エクスポートに失敗しました: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setBusy(false);
    }
  }, [schedule, staffList, staffGroup, allWishes, symbolMapping, attendanceKindSet, isGovernment, workShiftSet]);

  const handleTemplateExport = useCallback(() => {
    if (!schedule) return;
    setBusy(true);
    setMessage(null);

    try {
      const days = schedule.workingDays();
      const dayMap = new Map(days.map((d: WorkingDay) => [d.key, d]));

      const staffRows: StaffRow[] = staffList.map((s: Staff, i: number) => ({
        rowNumber: i + 1,
        subNumber: staffGroup?.memberOf(s.id)?.subNumber,
        name: s.name,
        staffId: s.id,
      }));

      const storeName = resolvedStore?.name ?? "シフト";
      const startDay = days[0];
      const endDay = days[days.length - 1];
      const title = startDay && endDay
        ? `${toWareki(startDay)}～${toWareki(endDay)}　${storeName}シフト`
        : `${schedule.state.period.label}　${storeName}シフト`;

      const formatInput: FormatInput = {
        title,
        period: schedule.state.period,
        days,
        staffRows,
        shiftValueOf: (staffId: string, dayKey: string) => {
          const day = dayMap.get(dayKey);
          if (!day) return null;
          const a = schedule.getAssignment(staffId, day);
          return a?.shift ?? null;
        },
        dayOffReasonOf: (staffId: string, dayKey: string) => {
          const day = dayMap.get(dayKey);
          if (!day) return undefined;
          return schedule.getAssignment(staffId, day)?.dayOffReason;
        },
        shiftShortNameOf: attendanceKindSet
          ? (shiftId: string) => attendanceKindSet.findById(shiftId)?.shortName
          : undefined,
      };

      const storedTemplate = loadTemplate("government");
      downloadShiftFromTemplate(formatInput, {
        mapping: symbolMapping,
        rokuyoOf: (day) => {
          const notes = rokuyoRowNotesOf(day, koyomi?.columnBook);
          return notes.length > 0 ? { label: notes.map((n) => n.label).join(" ") } : undefined;
        },
        isBusyDay: (day) => schedule.isBusyDay(day),
        templateData: storedTemplate,
      });
      setMessage({ kind: "info", text: "集計付きテンプレートExcelをダウンロードしました。" });
    } catch (e) {
      setMessage({
        kind: "error",
        text: `テンプレートエクスポートに失敗しました: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setBusy(false);
    }
  }, [schedule, staffList, staffGroup, symbolMapping, resolvedStore, koyomi, attendanceKindSet]);

  const handleWishTemplateExport = useCallback(() => {
    if (!schedule) return;
    setBusy(true);
    setMessage(null);

    try {
      const days = schedule.workingDays();

      const staffRows: StaffRow[] = staffList.map((s: Staff, i: number) => ({
        rowNumber: i + 1,
        subNumber: staffGroup?.memberOf(s.id)?.subNumber,
        name: s.name,
        staffId: s.id,
      }));

      const storeName = resolvedStore?.name ?? "シフト";
      const startDay = days[0];
      const endDay = days[days.length - 1];
      const title = startDay && endDay
        ? `${toWareki(startDay)}～${toWareki(endDay)}　${storeName}シフト`
        : `${schedule.state.period.label}　${storeName}シフト`;

      const formatInput: FormatInput = {
        title,
        period: schedule.state.period,
        days,
        staffRows,
        shiftValueOf: () => null,
        dayOffReasonOf: () => undefined,
        shiftShortNameOf: attendanceKindSet
          ? (shiftId: string) => attendanceKindSet.findById(shiftId)?.shortName
          : undefined,
      };

      const storedTemplate = loadTemplate("government");
      downloadShiftFromTemplate(formatInput, {
        mapping: symbolMapping,
        rokuyoOf: (day) => {
          const notes = rokuyoRowNotesOf(day, koyomi?.columnBook);
          return notes.length > 0 ? { label: notes.map((n) => n.label).join(" ") } : undefined;
        },
        isBusyDay: (day) => schedule.isBusyDay(day),
        templateData: storedTemplate,
        wishTemplate: true,
      });
      setMessage({ kind: "info", text: "希望テンプレートExcelをダウンロードしました。" });
    } catch (e) {
      setMessage({
        kind: "error",
        text: `希望テンプレートエクスポートに失敗しました: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setBusy(false);
    }
  }, [schedule, staffList, staffGroup, symbolMapping, resolvedStore, koyomi, attendanceKindSet]);

  return (
    <ShiftExcelView
      canImport={true}
      canExport={!!schedule}
      canTemplateExport={isGovernment}
      busy={busy}
      message={message}
      importSummary={importSummary}
      templateUpdatePrompt={templateUpdatePrompt}
      onImport={(file) => void handleImport(file)}
      onExport={handleExport}
      onTemplateExport={handleTemplateExport}
      onWishTemplateExport={handleWishTemplateExport}
      onDismissMessage={() => { setMessage(null); setImportSummary(null); }}
      onConfirmTemplateUpdate={handleConfirmTemplateUpdate}
      onSkipTemplateUpdate={handleSkipTemplateUpdate}
    />
  );
};
