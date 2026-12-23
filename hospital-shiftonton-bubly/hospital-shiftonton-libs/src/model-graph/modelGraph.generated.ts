/**
 * ★ 自動生成。手で編集しないこと。
 *
 * 出どころ: hospital-shiftonton-bubly/hospital-shiftonton-model/src/lib
 * 生成: bublys-libs/model-graph の generate ターゲット
 *
 * 古くなったら `modelGraph.staleness.test.ts` が落ちる。落ちたら生成し直すこと。
 */
import type { ModelGraph } from '@bublys-org/model-graph';

export const MODEL_GRAPH: ModelGraph = {
  "classes": [
    {
      "name": "AllowedShiftConstraint",
      "file": "schedule/AllowedShiftConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "CalendarMonthPeriod",
      "file": "schedule/SchedulePeriod.ts",
      "kind": "value",
      "fields": [
        {
          "name": "year",
          "type": "number",
          "optional": false
        },
        {
          "name": "month",
          "type": "number",
          "optional": false
        }
      ],
      "getters": [
        "year",
        "month",
        "start",
        "key",
        "length",
        "label",
        "words"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "year",
            "month"
          ],
          "returns": "CalendarMonthPeriod",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "previous",
          "params": [],
          "returns": "CalendarMonthPeriod",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "next",
          "params": [],
          "returns": "CalendarMonthPeriod",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "SchedulePeriodPlain",
          "isStatic": false,
          "returnsSelf": false
        }
      ],
      "doc": "暦月の期：起点は毎月1日、長さはその月の日数"
    },
    {
      "name": "CalendarMonthRule",
      "file": "store/PeriodRule.ts",
      "kind": "value",
      "fields": [],
      "getters": [
        "label"
      ],
      "methods": [
        {
          "name": "periodContaining",
          "params": [
            "day"
          ],
          "returns": "SchedulePeriod",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "PeriodRulePlain",
          "isStatic": false,
          "returnsSelf": false
        }
      ],
      "doc": "暦月：毎月1日から月末まで"
    },
    {
      "name": "ConfirmedSchedule",
      "file": "schedule/ConfirmedSchedule.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "scheduleId",
          "type": "string",
          "optional": false
        },
        {
          "name": "worldLineNodeId",
          "type": "string",
          "optional": false
        },
        {
          "name": "period",
          "type": "SchedulePeriod",
          "optional": false
        },
        {
          "name": "storeId",
          "type": "string",
          "optional": false
        },
        {
          "name": "title",
          "type": "string",
          "optional": false
        },
        {
          "name": "compromises",
          "type": "CompromiseEntry[]",
          "optional": false
        },
        {
          "name": "busyDayContributions",
          "type": "BusyDayEntry[]",
          "optional": false
        },
        {
          "name": "stars",
          "type": "StarEntry[]",
          "optional": false
        },
        {
          "name": "considerationNotes",
          "type": "Record<string, string>",
          "optional": false
        },
        {
          "name": "compromiseWeight",
          "type": "number",
          "optional": false
        },
        {
          "name": "busyDayWeight",
          "type": "number",
          "optional": false
        },
        {
          "name": "confirmedAt",
          "type": "number",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "version",
        "scheduleId",
        "worldLineNodeId",
        "period",
        "storeId",
        "title",
        "confirmedAt",
        "compromises",
        "busyDayContributions",
        "stars",
        "compromiseWeight",
        "busyDayWeight",
        "considerationNotes"
      ],
      "methods": [
        {
          "name": "idFor",
          "params": [
            "storeId",
            "period"
          ],
          "returns": "string",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "precedingIdFor",
          "params": [
            "target"
          ],
          "returns": "string",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "defaultTitle",
          "params": [
            "period"
          ],
          "returns": "string",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "create",
          "params": [
            "params"
          ],
          "returns": "ConfirmedSchedule",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "confirm",
          "params": [
            "params",
            "current"
          ],
          "returns": "ConfirmedSchedule",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "isVersion",
          "params": [
            "version"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "rename",
          "params": [
            "title"
          ],
          "returns": "ConfirmedSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "starsOf",
          "params": [
            "staffId"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "reweight",
          "params": [
            "compromiseWeight",
            "busyDayWeight"
          ],
          "returns": "ConfirmedSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "noteFor",
          "params": [
            "staffId"
          ],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "setNote",
          "params": [
            "staffId",
            "text"
          ],
          "returns": "ConfirmedSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "ConfirmedSchedulePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ConfirmedSchedule",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ConstraintDelta",
      "file": "schedule/ConstraintDelta.ts",
      "kind": "value",
      "fields": [
        {
          "name": "newlyViolated",
          "type": "ConstraintViolation[]",
          "optional": false
        },
        {
          "name": "newlyResolved",
          "type": "ConstraintViolation[]",
          "optional": false
        }
      ],
      "getters": [
        "newlyViolated",
        "newlyResolved"
      ],
      "methods": [
        {
          "name": "between",
          "params": [
            "before",
            "after"
          ],
          "returns": "ConstraintDelta",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ConstraintSet",
      "file": "schedule/ConstraintSet.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "leaderRules",
          "type": "ShiftLeaderRule[]",
          "optional": false
        },
        {
          "name": "maxConsecutiveWorkdays",
          "type": "number",
          "optional": true
        },
        {
          "name": "checkShiftWish",
          "type": "boolean",
          "optional": true
        },
        {
          "name": "checkAllowedShift",
          "type": "boolean",
          "optional": true
        },
        {
          "name": "minMonthlyDayOff",
          "type": "number",
          "optional": true
        },
        {
          "name": "maxDayOffPerDay",
          "type": "number",
          "optional": true
        },
        {
          "name": "checkMaxDayOffPerDay",
          "type": "boolean",
          "optional": true
        },
        {
          "name": "shiftIntervalRules",
          "type": "ShiftIntervalRule[]",
          "optional": true
        },
        {
          "name": "shiftPairingRules",
          "type": "ShiftPairingRule[]",
          "optional": true
        },
        {
          "name": "compositionRules",
          "type": "ShiftCompositionRule[]",
          "optional": true
        },
        {
          "name": "useReportPriority",
          "type": "boolean",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "maxConsecutiveWorkdays",
        "useStarPriority",
        "checkShiftWish",
        "checkAllowedShift",
        "minMonthlyDayOff",
        "maxDayOffPerDay",
        "checkMaxDayOffPerDay",
        "shiftIntervalRules",
        "shiftPairingRules",
        "compositionRules",
        "leaderRules"
      ],
      "methods": [
        {
          "name": "empty",
          "params": [
            "id"
          ],
          "returns": "ConstraintSet",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "withId",
          "params": [
            "newId"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "shiftIntervalRule",
          "params": [
            "key"
          ],
          "returns": "ShiftIntervalRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "intervalConstraints",
          "params": [
            "shiftIdsOf",
            "allShiftNameById"
          ],
          "returns": "ShiftIntervalConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "shiftPairingRule",
          "params": [
            "key"
          ],
          "returns": "ShiftPairingRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "pairingConstraints",
          "params": [
            "shiftIdsOf"
          ],
          "returns": "ShiftPairingConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "compositionRule",
          "params": [
            "key"
          ],
          "returns": "ShiftCompositionRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "compositionConstraints",
          "params": [],
          "returns": "ShiftCompositionConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "updateCompositionRule",
          "params": [
            "rule"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withMaxConsecutiveWorkdays",
          "params": [
            "days"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withMinMonthlyDayOff",
          "params": [
            "days"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withMaxDayOffPerDay",
          "params": [
            "count"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withCheckShiftWish",
          "params": [
            "check"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withCheckAllowedShift",
          "params": [
            "check"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withCheckMaxDayOffPerDay",
          "params": [
            "check"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withUseStarPriority",
          "params": [
            "use"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "modelConstraints",
          "params": [
            "shiftIdsOf",
            "dutyTypes"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "leaderRule",
          "params": [
            "key"
          ],
          "returns": "ShiftLeaderRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "leaderConstraints",
          "params": [
            "shiftIdsOf"
          ],
          "returns": "ShiftLeaderConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addLeader",
          "params": [
            "ruleKey",
            "staffId"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeLeader",
          "params": [
            "ruleKey",
            "staffId"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeStaff",
          "params": [
            "staffId"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addRule",
          "params": [
            "rule"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeRule",
          "params": [
            "ruleKey"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setRuleShift",
          "params": [
            "ruleKey",
            "shiftName"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setRuleLabel",
          "params": [
            "ruleKey",
            "label"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setRuleMinCount",
          "params": [
            "ruleKey",
            "minCount"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addIntervalRule",
          "params": [
            "rule"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeIntervalRule",
          "params": [
            "ruleKey"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "updateIntervalRule",
          "params": [
            "ruleKey",
            "updated"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addPairingRule",
          "params": [
            "rule"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removePairingRule",
          "params": [
            "ruleKey"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "updatePairingRule",
          "params": [
            "ruleKey",
            "updated"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "ConstraintSetPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ConstraintSet",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ConstraintViolation",
      "file": "schedule/ConstraintViolation.ts",
      "kind": "value",
      "fields": [
        {
          "name": "constraintType",
          "type": "string",
          "optional": false
        },
        {
          "name": "staffId",
          "type": "string",
          "optional": true
        },
        {
          "name": "days",
          "type": "WorkingDay[]",
          "optional": false
        },
        {
          "name": "message",
          "type": "string",
          "optional": false
        },
        {
          "name": "summary",
          "type": "string",
          "optional": true
        }
      ],
      "getters": [
        "constraintType",
        "staffId",
        "isDayScoped",
        "days",
        "message",
        "summary",
        "key"
      ],
      "methods": [
        {
          "name": "coversDay",
          "params": [
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "coversCell",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "ConstraintViolationPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ConstraintViolation",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "DailyReservationInfo",
      "file": "schedule/DailyReservationInfo.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "scheduleId",
          "type": "string",
          "optional": false
        },
        {
          "name": "byDay",
          "type": "Record<string, DailyReservationInfoEntry>",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "scheduleId"
      ],
      "methods": [
        {
          "name": "empty",
          "params": [
            "scheduleId"
          ],
          "returns": "DailyReservationInfo",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "entryOn",
          "params": [
            "day"
          ],
          "returns": "DailyReservationInfoEntry",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "numberOn",
          "params": [
            "day",
            "group",
            "field"
          ],
          "returns": "number | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "setNumber",
          "params": [
            "day",
            "group",
            "field",
            "value"
          ],
          "returns": "DailyReservationInfo",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "weddingsOn",
          "params": [
            "day"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "setWeddings",
          "params": [
            "day",
            "value"
          ],
          "returns": "DailyReservationInfo",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "noteOn",
          "params": [
            "day"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "setNote",
          "params": [
            "day",
            "value"
          ],
          "returns": "DailyReservationInfo",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "DailyReservationInfoState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "DailyReservationInfo",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "DayHourAmount",
      "file": "leave/DayHourAmount.ts",
      "kind": "value",
      "fields": [
        {
          "name": "amount",
          "type": "Duration",
          "optional": false
        },
        {
          "name": "dayLength",
          "type": "Duration",
          "optional": false
        }
      ],
      "getters": [
        "days",
        "hours",
        "minutes",
        "dayLength",
        "isZero",
        "totalMinutes",
        "label"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "parts",
            "dayLength"
          ],
          "returns": "DayHourAmount",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "ofDays",
          "params": [
            "days",
            "dayLength"
          ],
          "returns": "DayHourAmount",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "zero",
          "params": [
            "dayLength"
          ],
          "returns": "DayHourAmount",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "plus",
          "params": [
            "other"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "minus",
          "params": [
            "other"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "compareTo",
          "params": [
            "other"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "min",
          "params": [
            "other"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "equals",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toString",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "DayHourAmountPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "DayHourAmount",
          "isStatic": true,
          "returnsSelf": true
        }
      ],
      "doc": "日時間量 ── 休みの量を「何日と何時間」で言う値（年休・代休の付与と残高）。"
    },
    {
      "name": "DutyType",
      "file": "schedule/DutyType.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "name",
          "type": "string",
          "optional": false
        },
        {
          "name": "shortName",
          "type": "string",
          "optional": false
        },
        {
          "name": "startMinute",
          "type": "number",
          "optional": true
        },
        {
          "name": "endMinute",
          "type": "number",
          "optional": true
        },
        {
          "name": "breakMinutes",
          "type": "number",
          "optional": true
        },
        {
          "name": "workHours",
          "type": "WorkHours",
          "optional": true
        },
        {
          "name": "present",
          "type": "boolean",
          "optional": false
        },
        {
          "name": "tallyContributions",
          "type": "TallyContribution[]",
          "optional": false
        },
        {
          "name": "aliases",
          "type": "string[]",
          "optional": true
        },
        {
          "name": "inputKey",
          "type": "string",
          "optional": true
        },
        {
          "name": "tags",
          "type": "string[]",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "name",
        "shortName",
        "startMinute",
        "startHour",
        "startMinuteOfHour",
        "endMinute",
        "endHour",
        "endMinuteOfHour",
        "breakMinutes",
        "workHours",
        "workingMinutes",
        "startTimeLabel",
        "endTimeLabel",
        "timeRangeLabel",
        "present",
        "tallyContributions",
        "isFullDay",
        "aliases",
        "inputKey",
        "tags"
      ],
      "methods": [
        {
          "name": "toPlain",
          "params": [],
          "returns": "DutyTypePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "DutyType",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "of",
          "params": [
            "id",
            "name",
            "shortName",
            "opts"
          ],
          "returns": "DutyType",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "hasTag",
          "params": [
            "tag"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "rename",
          "params": [
            "name"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeShortName",
          "params": [
            "shortName"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeInputKey",
          "params": [
            "inputKey"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeWorkHours",
          "params": [
            "workHours"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeStart",
          "params": [
            "start"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeEnd",
          "params": [
            "end"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeBreakMinutes",
          "params": [
            "breakMinutes"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changePresent",
          "params": [
            "present"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeTallyContributions",
          "params": [
            "tallyContributions"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeTags",
          "params": [
            "tags"
          ],
          "returns": "DutyType",
          "isStatic": false,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "DutyTypeSet",
      "file": "schedule/DutyTypeSet.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "types",
          "type": "DutyType[]",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "types"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "id",
            "types"
          ],
          "returns": "DutyTypeSet",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "findById",
          "params": [
            "id"
          ],
          "returns": "DutyType | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "findByShortName",
          "params": [
            "shortName"
          ],
          "returns": "DutyType | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "presentTypes",
          "params": [],
          "returns": "DutyType[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "absentTypes",
          "params": [],
          "returns": "DutyType[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addType",
          "params": [
            "type"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "remove",
          "params": [
            "typeId"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withId",
          "params": [
            "newId"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "rename",
          "params": [
            "typeId",
            "name"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeShortName",
          "params": [
            "typeId",
            "shortName"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeInputKey",
          "params": [
            "typeId",
            "inputKey"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeStart",
          "params": [
            "typeId",
            "start"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeEnd",
          "params": [
            "typeId",
            "end"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changePresent",
          "params": [
            "typeId",
            "present"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeTallyContributions",
          "params": [
            "typeId",
            "contributions"
          ],
          "returns": "DutyTypeSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "DutyTypeSetPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "DutyTypeSet",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "EmojiTag",
      "file": "staff/EmojiTag.ts",
      "kind": "value",
      "fields": [
        {
          "name": "emoji",
          "type": "string",
          "optional": false
        },
        {
          "name": "label",
          "type": "string",
          "optional": true
        }
      ],
      "getters": [
        "emoji",
        "label"
      ],
      "methods": [
        {
          "name": "withLabel",
          "params": [
            "label"
          ],
          "returns": "EmojiTag",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "sameEmoji",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "EmojiTagState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "EmojiTag",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "FourWeekPeriod",
      "file": "schedule/SchedulePeriod.ts",
      "kind": "value",
      "fields": [
        {
          "name": "start",
          "type": "WorkingDay",
          "optional": false
        }
      ],
      "getters": [
        "start",
        "key",
        "length",
        "label",
        "words"
      ],
      "methods": [
        {
          "name": "containing",
          "params": [
            "anchor",
            "day"
          ],
          "returns": "FourWeekPeriod",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "previous",
          "params": [],
          "returns": "FourWeekPeriod",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "next",
          "params": [],
          "returns": "FourWeekPeriod",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "SchedulePeriodPlain",
          "isStatic": false,
          "returnsSelf": false
        }
      ],
      "doc": "4週の期：起点日から28日"
    },
    {
      "name": "FourWeekRule",
      "file": "store/PeriodRule.ts",
      "kind": "value",
      "fields": [
        {
          "name": "anchor",
          "type": "WorkingDay",
          "optional": false
        }
      ],
      "getters": [
        "anchor",
        "label"
      ],
      "methods": [
        {
          "name": "periodContaining",
          "params": [
            "day"
          ],
          "returns": "SchedulePeriod",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "PeriodRulePlain",
          "isStatic": false,
          "returnsSelf": false
        }
      ],
      "doc": "4週：起算日から4週ずつ"
    },
    {
      "name": "LeaveBalance",
      "file": "leave/LeaveBalance.ts",
      "kind": "value",
      "fields": [
        {
          "name": "grants",
          "type": "readonly LeaveGrant[]",
          "optional": false
        },
        {
          "name": "usages",
          "type": "readonly LeaveUsage[]",
          "optional": false
        },
        {
          "name": "validFor",
          "type": "Duration",
          "optional": false
        },
        {
          "name": "dayLength",
          "type": "Duration",
          "optional": false
        }
      ],
      "getters": [
        "grants",
        "usages",
        "validFor",
        "dayLength",
        "ledger",
        "shortages",
        "totalShortage"
      ],
      "methods": [
        {
          "name": "empty",
          "params": [
            "params"
          ],
          "returns": "LeaveBalance",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "amount",
          "params": [
            "parts"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "expiryFor",
          "params": [
            "grantedOn"
          ],
          "returns": "Day",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "remainingOf",
          "params": [
            "grantId"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "balanceOn",
          "params": [
            "day"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "holdingsOn",
          "params": [
            "day"
          ],
          "returns": "LeaveHolding[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "nextExpiring",
          "params": [
            "day"
          ],
          "returns": "LeaveHolding | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "shortageOf",
          "params": [
            "usageId"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "canUse",
          "params": [
            "amount",
            "on"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "grant",
          "params": [
            "params"
          ],
          "returns": "LeaveBalance",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "use",
          "params": [
            "params"
          ],
          "returns": "LeaveBalance",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "cancel",
          "params": [
            "recordId"
          ],
          "returns": "LeaveBalance",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "replaceFrom",
          "params": [
            "source",
            "movements"
          ],
          "returns": "LeaveBalance",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "LeaveBalancePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "LeaveBalance",
          "isStatic": true,
          "returnsSelf": true
        }
      ],
      "doc": "休暇残高 ── 1 種類の休暇（年休・代休）の、付与と使用の記録。残高はそこから計算する。"
    },
    {
      "name": "LeaveGrant",
      "file": "leave/LeaveGrant.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "amount",
          "type": "DayHourAmount",
          "optional": false
        },
        {
          "name": "grantedOn",
          "type": "Day",
          "optional": false
        },
        {
          "name": "reason",
          "type": "string",
          "optional": false
        },
        {
          "name": "expiresOn",
          "type": "Day",
          "optional": false
        },
        {
          "name": "source",
          "type": "string",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "amount",
        "grantedOn",
        "reason",
        "expiresOn",
        "source"
      ],
      "methods": [
        {
          "name": "isValidOn",
          "params": [
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "LeaveGrantPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "LeaveGrant",
          "isStatic": true,
          "returnsSelf": true
        }
      ],
      "doc": "休暇付与 ── 「いつ・なぜ・どれだけもらって、いつ失効するか」。 年休の付与も代休の付与も同じ形（違うのは失効までの長さだけで、それは残高が決める）。"
    },
    {
      "name": "LeaveHolding",
      "file": "leave/LeaveHolding.ts",
      "kind": "value",
      "fields": [
        {
          "name": "grant",
          "type": "LeaveGrant",
          "optional": false
        },
        {
          "name": "remaining",
          "type": "DayHourAmount",
          "optional": false
        }
      ],
      "getters": [
        "grant",
        "remaining",
        "lastDay",
        "grains"
      ],
      "methods": [
        {
          "name": "daysLeftFrom",
          "params": [
            "day"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        }
      ],
      "doc": "持ち分 ── 1 回の付与と、その残り。同じ持ち分の粒は同じ日に消える。 記録ではなく、残高（`LeaveBalance`）が付与と使用から計算して出す。"
    },
    {
      "name": "LeaveUsage",
      "file": "leave/LeaveUsage.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "usedOn",
          "type": "Day",
          "optional": false
        },
        {
          "name": "amount",
          "type": "DayHourAmount",
          "optional": false
        },
        {
          "name": "reason",
          "type": "string",
          "optional": true
        },
        {
          "name": "source",
          "type": "string",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "usedOn",
        "amount",
        "reason",
        "source"
      ],
      "methods": [
        {
          "name": "toPlain",
          "params": [],
          "returns": "LeaveUsagePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "LeaveUsage",
          "isStatic": true,
          "returnsSelf": true
        }
      ],
      "doc": "休暇使用 ── 「いつ・どれだけ休んだか」。"
    },
    {
      "name": "LeaveWallet",
      "file": "leave/LeaveWallet.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "staffId",
          "type": "string",
          "optional": false
        },
        {
          "name": "annualLeave",
          "type": "LeaveBalance",
          "optional": false
        },
        {
          "name": "compensatoryLeave",
          "type": "LeaveBalance",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "staffId"
      ],
      "methods": [
        {
          "name": "idFor",
          "params": [
            "staffId"
          ],
          "returns": "string",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "open",
          "params": [
            "params"
          ],
          "returns": "LeaveWallet",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "balanceOn",
          "params": [
            "kind",
            "day"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "holdingsOn",
          "params": [
            "kind",
            "day"
          ],
          "returns": "LeaveHolding[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "nextExpiring",
          "params": [
            "kind",
            "day"
          ],
          "returns": "LeaveHolding | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "canUse",
          "params": [
            "kind",
            "amount",
            "on"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "shortage",
          "params": [
            "kind"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "ledger",
          "params": [
            "kind"
          ],
          "returns": "readonly LeaveLedgerEntry[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "validFor",
          "params": [
            "kind"
          ],
          "returns": "Duration",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "amount",
          "params": [
            "kind",
            "parts"
          ],
          "returns": "DayHourAmount",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "grant",
          "params": [
            "kind",
            "params"
          ],
          "returns": "LeaveWallet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "use",
          "params": [
            "kind",
            "params"
          ],
          "returns": "LeaveWallet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "cancel",
          "params": [
            "kind",
            "recordId"
          ],
          "returns": "LeaveWallet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "replaceFrom",
          "params": [
            "source",
            "movements"
          ],
          "returns": "LeaveWallet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "LeaveWalletPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "LeaveWallet",
          "isStatic": true,
          "returnsSelf": true
        }
      ],
      "doc": "おやすみ財布 ── スタッフ 1 人の、残高を数える休暇（年休・代休）をまとめて持つ集約。"
    },
    {
      "name": "MaxConsecutiveWorkdaysConstraint",
      "file": "schedule/MaxConsecutiveWorkdaysConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "MaxDayOffPerDayConstraint",
      "file": "schedule/MaxDayOffPerDayConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "MinMonthlyDayOffConstraint",
      "file": "schedule/MinMonthlyDayOffConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "MonthlyStaffSchedule",
      "file": "schedule/MonthlyStaffSchedule.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "storeId",
          "type": "string",
          "optional": false
        },
        {
          "name": "period",
          "type": "SchedulePeriod",
          "optional": false
        },
        {
          "name": "workingStaffGroupId",
          "type": "string",
          "optional": false
        },
        {
          "name": "constraintSetId",
          "type": "string",
          "optional": false
        },
        {
          "name": "assignments",
          "type": "ShiftAssignment[]",
          "optional": false
        },
        {
          "name": "requiredStaffing",
          "type": "RequiredStaffing",
          "optional": false
        },
        {
          "name": "precedingTail",
          "type": "PrecedingMonthTail",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "storeId",
        "period",
        "workingStaffGroupId",
        "constraintSetId",
        "precedingTail",
        "assignments",
        "index",
        "requiredStaffing"
      ],
      "methods": [
        {
          "name": "create",
          "params": [
            "params"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "withPrecedingTail",
          "params": [
            "tail"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "workingDays",
          "params": [],
          "returns": "WorkingDay[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "getAssignment",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "ShiftAssignment | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "assignShift",
          "params": [
            "staffId",
            "day",
            "shiftId"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "assignDayOff",
          "params": [
            "staffId",
            "day",
            "reason"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "markUndecided",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "clearAssignment",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "clearStaff",
          "params": [
            "staffId"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setCell",
          "params": [
            "staffId",
            "day",
            "to"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statusOf",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "ShiftCell",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "getShiftIdFor",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isWorking",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isDayOff",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isUndecided",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "assignmentsOn",
          "params": [
            "day"
          ],
          "returns": "ShiftAssignment[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "assignmentsForStaff",
          "params": [
            "staffId"
          ],
          "returns": "ShiftAssignment[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "countWorkingByShift",
          "params": [
            "day"
          ],
          "returns": "Map<string, number>",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "countDayOffOn",
          "params": [
            "day"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "countDayOffForStaff",
          "params": [
            "staffId"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "countWorkingForStaff",
          "params": [
            "staffId",
            "shiftIds"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "requiredFor",
          "params": [
            "day",
            "shiftName"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "setRequired",
          "params": [
            "day",
            "shiftName",
            "count"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setRequiredForAllDays",
          "params": [
            "shiftName",
            "count"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "checkConstraints",
          "params": [
            "constraints"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "MonthlyStaffSchedulePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "MonthlyStaffSchedule",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "PeriodRule",
      "file": "store/PeriodRule.ts",
      "kind": "value",
      "fields": [],
      "getters": [
        "label"
      ],
      "methods": [
        {
          "name": "periodContaining",
          "params": [
            "day"
          ],
          "returns": "SchedulePeriod",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "PeriodRulePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "periodsAround",
          "params": [
            "day",
            "before",
            "after"
          ],
          "returns": "SchedulePeriod[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "equals",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "calendarMonth",
          "params": [],
          "returns": "CalendarMonthRule",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "fourWeek",
          "params": [
            "anchor"
          ],
          "returns": "FourWeekRule",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "PeriodRule",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "PrecedingCell",
      "file": "schedule/PrecedingMonthTail.ts",
      "kind": "value",
      "fields": [
        {
          "name": "staffId",
          "type": "string",
          "optional": false
        },
        {
          "name": "day",
          "type": "WorkingDay",
          "optional": false
        },
        {
          "name": "value",
          "type": "PrecedingCellValue",
          "optional": false
        }
      ],
      "getters": [
        "staffId",
        "day",
        "value",
        "isWorking",
        "shiftName"
      ],
      "methods": [
        {
          "name": "toPlain",
          "params": [],
          "returns": "PrecedingCellPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "PrecedingCell",
          "isStatic": true,
          "returnsSelf": true
        }
      ],
      "doc": "前月末尾の1セル（スタッフ×前月の日）"
    },
    {
      "name": "PrecedingMonthTail",
      "file": "schedule/PrecedingMonthTail.ts",
      "kind": "value",
      "fields": [
        {
          "name": "source",
          "type": "ConfirmedVersion",
          "optional": false
        },
        {
          "name": "confirmedAt",
          "type": "number",
          "optional": true
        },
        {
          "name": "days",
          "type": "WorkingDay[]",
          "optional": false
        },
        {
          "name": "cells",
          "type": "PrecedingCell[]",
          "optional": false
        },
        {
          "name": "stars",
          "type": "StarEntry[]",
          "optional": true
        }
      ],
      "getters": [
        "source",
        "stars",
        "confirmedAt",
        "days",
        "lastDay",
        "signature"
      ],
      "methods": [
        {
          "name": "capture",
          "params": [
            "params"
          ],
          "returns": "PrecedingMonthTail",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "starsOf",
          "params": [
            "staffId"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "directlyPrecedes",
          "params": [
            "period"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "cellOf",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "PrecedingCell | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isWorking",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "shiftNameOn",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "trailingWorkdays",
          "params": [
            "staffId"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "staffIds",
          "params": [],
          "returns": "string[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "PrecedingMonthTailPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "PrecedingMonthTail",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ProfileItem",
      "file": "staff/StaffProfileDictionary.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "category",
          "type": "\"basic\" | \"role\" | \"ability\" | \"workStyle\" | \"status\"",
          "optional": false
        },
        {
          "name": "name",
          "type": "string",
          "optional": false
        },
        {
          "name": "choice",
          "type": "ProfileChoice",
          "optional": false
        },
        {
          "name": "values",
          "type": "ProfileValue[]",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "category",
        "name",
        "choice",
        "values"
      ],
      "methods": [
        {
          "name": "value",
          "params": [
            "valueId"
          ],
          "returns": "ProfileValue | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "resolve",
          "params": [
            "valueIds"
          ],
          "returns": "ProfileValue[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "rename",
          "params": [
            "name"
          ],
          "returns": "ProfileItem",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withCategory",
          "params": [
            "category"
          ],
          "returns": "ProfileItem",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withChoice",
          "params": [
            "choice"
          ],
          "returns": "ProfileItem",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addValue",
          "params": [
            "value"
          ],
          "returns": "ProfileItem",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "updateValue",
          "params": [
            "valueId",
            "fn"
          ],
          "returns": "ProfileItem",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeValue",
          "params": [
            "valueId"
          ],
          "returns": "ProfileItem",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "ProfileItemPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ProfileItem",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ProfileSelection",
      "file": "staff/ProfileSelection.ts",
      "kind": "value",
      "fields": [
        {
          "name": "entries",
          "type": "ProfileSelectionEntry[]",
          "optional": false
        }
      ],
      "getters": [
        "entries",
        "isEmpty"
      ],
      "methods": [
        {
          "name": "has",
          "params": [
            "itemId"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "valueIdsOf",
          "params": [
            "itemId"
          ],
          "returns": "readonly string[] | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "set",
          "params": [
            "itemId",
            "valueIds"
          ],
          "returns": "ProfileSelection",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "clear",
          "params": [
            "itemId"
          ],
          "returns": "ProfileSelection",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "equals",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "ProfileSelectionPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ProfileSelection",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ProfileValue",
      "file": "staff/StaffProfileDictionary.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "label",
          "type": "string",
          "optional": false
        },
        {
          "name": "symbol",
          "type": "string",
          "optional": true
        },
        {
          "name": "mark",
          "type": "ProfileMarkStyle",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "label",
        "symbol",
        "markStyle",
        "markText"
      ],
      "methods": [
        {
          "name": "withMarkStyle",
          "params": [
            "style"
          ],
          "returns": "ProfileValue",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withLabel",
          "params": [
            "label"
          ],
          "returns": "ProfileValue",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withSymbol",
          "params": [
            "symbol"
          ],
          "returns": "ProfileValue",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "ProfileValueState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ProfileValue",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "RequiredStaffing",
      "file": "schedule/RequiredStaffing.ts",
      "kind": "value",
      "fields": [
        {
          "name": "byDay",
          "type": "Record<string, Record<string, number>>",
          "optional": false
        }
      ],
      "getters": [],
      "methods": [
        {
          "name": "empty",
          "params": [],
          "returns": "RequiredStaffing",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "uniform",
          "params": [
            "days",
            "byName"
          ],
          "returns": "RequiredStaffing",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "requiredFor",
          "params": [
            "day",
            "shiftName"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "requiredOn",
          "params": [
            "day"
          ],
          "returns": "Record<string, number>",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "setRequired",
          "params": [
            "day",
            "shiftName",
            "count"
          ],
          "returns": "RequiredStaffing",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setRequiredForDays",
          "params": [
            "days",
            "shiftName",
            "count"
          ],
          "returns": "RequiredStaffing",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "RequiredStaffingState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromDayTypePatterns",
          "params": [
            "days",
            "patterns",
            "holidays"
          ],
          "returns": "RequiredStaffing",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "RequiredStaffing",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "RequiredStaffingConstraint",
      "file": "schedule/RequiredStaffingConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "ScheduleCandidates",
      "file": "schedule/ScheduleCandidates.ts",
      "kind": "value",
      "fields": [
        {
          "name": "scheduleId",
          "type": "string",
          "optional": false
        },
        {
          "name": "byCell",
          "type": "Record<string, ShiftCell[]>",
          "optional": false
        },
        {
          "name": "legalByCell",
          "type": "Record<string, ShiftCell[]>",
          "optional": false
        }
      ],
      "getters": [
        "scheduleId",
        "size"
      ],
      "methods": [
        {
          "name": "empty",
          "params": [
            "scheduleId"
          ],
          "returns": "ScheduleCandidates",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "fromLegal",
          "params": [
            "scheduleId",
            "legalByCell"
          ],
          "returns": "ScheduleCandidates",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "candidatesOf",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "ShiftCell[] | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "legalCandidatesOf",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "ShiftCell[] | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "countOf",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "number | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withCell",
          "params": [
            "staffId",
            "day",
            "candidates"
          ],
          "returns": "ScheduleCandidates",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withoutCell",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "ScheduleCandidates",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "forcedCells",
          "params": [],
          "returns": "ForcedCell[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "deadCells",
          "params": [],
          "returns": "CandidateCell[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "ScheduleCandidatesState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ScheduleCandidates",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "SchedulePeriod",
      "file": "schedule/SchedulePeriod.ts",
      "kind": "value",
      "fields": [],
      "getters": [
        "start",
        "length",
        "label",
        "words",
        "key",
        "end"
      ],
      "methods": [
        {
          "name": "previous",
          "params": [],
          "returns": "SchedulePeriod",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "next",
          "params": [],
          "returns": "SchedulePeriod",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "SchedulePeriodPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "days",
          "params": [],
          "returns": "WorkingDay[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "contains",
          "params": [
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "startsRightAfter",
          "params": [
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "equals",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromKey",
          "params": [
            "key"
          ],
          "returns": "SchedulePeriod | undefined",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "SchedulePeriod",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftAssignment",
      "file": "schedule/ShiftAssignment.ts",
      "kind": "value",
      "fields": [
        {
          "name": "staffId",
          "type": "string",
          "optional": false
        },
        {
          "name": "day",
          "type": "WorkingDay",
          "optional": false
        },
        {
          "name": "shift",
          "type": "ShiftValue",
          "optional": false
        },
        {
          "name": "dayOffReason",
          "type": "string",
          "optional": true
        }
      ],
      "getters": [
        "staffId",
        "day",
        "shift",
        "isDayOff",
        "dayOffReason",
        "isUndecided",
        "isWorking",
        "shiftId"
      ],
      "methods": [
        {
          "name": "toPlain",
          "params": [],
          "returns": "ShiftAssignmentPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ShiftAssignment",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftCompositionConstraint",
      "file": "schedule/ShiftCompositionConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "ShiftCompositionRule",
      "file": "schedule/ShiftCompositionRule.ts",
      "kind": "value",
      "fields": [
        {
          "name": "key",
          "type": "string",
          "optional": false
        },
        {
          "name": "label",
          "type": "string",
          "optional": false
        },
        {
          "name": "totalMin",
          "type": "number",
          "optional": true
        },
        {
          "name": "roles",
          "type": "RoleRequirement[]",
          "optional": false
        },
        {
          "name": "placements",
          "type": "DutyTypePlacement[]",
          "optional": false
        }
      ],
      "getters": [
        "key",
        "label",
        "roles",
        "placements",
        "totalMin",
        "placedDutyTypeIds"
      ],
      "methods": [
        {
          "name": "includesDutyType",
          "params": [
            "dutyTypeId",
            "role"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "dutyTypeIdsForRole",
          "params": [
            "role"
          ],
          "returns": "string[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "countOnDay",
          "params": [
            "schedule",
            "day"
          ],
          "returns": "{ roleCounts: Map<string, number>; headcount: number; }",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "checkOnDay",
          "params": [
            "schedule",
            "day"
          ],
          "returns": "CompositionCheckResult",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isSatisfiedOn",
          "params": [
            "schedule",
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "unsatisfiedRolesOn",
          "params": [
            "schedule",
            "day"
          ],
          "returns": "RoleRequirementResult[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withLabel",
          "params": [
            "label"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withTotalMin",
          "params": [
            "totalMin"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withRoles",
          "params": [
            "roles"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withPlacements",
          "params": [
            "placements"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "placeDutyType",
          "params": [
            "dutyTypeId",
            "roles"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeDutyType",
          "params": [
            "dutyTypeId"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setMinCount",
          "params": [
            "role",
            "minCount"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setExact",
          "params": [
            "role",
            "exact"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftIntervalConstraint",
      "file": "schedule/ShiftIntervalConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "ShiftIntervalRule",
      "file": "schedule/ShiftIntervalRule.ts",
      "kind": "value",
      "fields": [
        {
          "name": "key",
          "type": "string",
          "optional": false
        },
        {
          "name": "fromShiftName",
          "type": "string",
          "optional": true
        },
        {
          "name": "fromShiftNames",
          "type": "string[]",
          "optional": true
        },
        {
          "name": "forbiddenNextShiftNames",
          "type": "string[]",
          "optional": true
        },
        {
          "name": "allowedNextShiftNames",
          "type": "string[]",
          "optional": true
        },
        {
          "name": "minRestHours",
          "type": "number",
          "optional": true
        },
        {
          "name": "label",
          "type": "string",
          "optional": true
        }
      ],
      "getters": [
        "key",
        "fromShiftNames",
        "fromShiftName",
        "forbiddenNextShiftNames",
        "allowedNextShiftNames",
        "minRestHours",
        "label",
        "allShiftNames",
        "restReason"
      ],
      "methods": [
        {
          "name": "allowsNextDay",
          "params": [
            "prevShiftName",
            "nextShiftName"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "ShiftLeaderConstraint",
      "file": "schedule/ShiftLeaderConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "ShiftLeaderRule",
      "file": "schedule/ShiftLeaderRule.ts",
      "kind": "value",
      "fields": [
        {
          "name": "key",
          "type": "string",
          "optional": false
        },
        {
          "name": "label",
          "type": "string",
          "optional": false
        },
        {
          "name": "shiftName",
          "type": "string",
          "optional": false
        },
        {
          "name": "leaderStaffIds",
          "type": "string[]",
          "optional": false
        },
        {
          "name": "minCount",
          "type": "number",
          "optional": true
        },
        {
          "name": "dayTypeFilter",
          "type": "DayTypeFilter",
          "optional": true
        }
      ],
      "getters": [
        "key",
        "label",
        "shiftName",
        "leaderStaffIds",
        "minCount",
        "dayTypeFilter"
      ],
      "methods": [
        {
          "name": "appliesToDay",
          "params": [
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "countOnShift",
          "params": [
            "schedule",
            "day",
            "shiftIds"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isSatisfiedOn",
          "params": [
            "schedule",
            "day",
            "shiftIds"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withLabel",
          "params": [
            "label"
          ],
          "returns": "ShiftLeaderRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withShiftName",
          "params": [
            "shiftName"
          ],
          "returns": "ShiftLeaderRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withMinCount",
          "params": [
            "minCount"
          ],
          "returns": "ShiftLeaderRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withLeader",
          "params": [
            "staffId"
          ],
          "returns": "ShiftLeaderRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withoutLeader",
          "params": [
            "staffId"
          ],
          "returns": "ShiftLeaderRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withDayTypeFilter",
          "params": [
            "dayTypeFilter"
          ],
          "returns": "ShiftLeaderRule",
          "isStatic": false,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftPairingConstraint",
      "file": "schedule/ShiftPairingConstraint.ts",
      "kind": "value",
      "fields": [],
      "getters": [],
      "methods": [
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "check",
          "params": [
            "schedule"
          ],
          "returns": "ConstraintViolation[]",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "ShiftPairingRule",
      "file": "schedule/ShiftPairingRule.ts",
      "kind": "value",
      "fields": [
        {
          "name": "key",
          "type": "string",
          "optional": false
        },
        {
          "name": "label",
          "type": "string",
          "optional": false
        },
        {
          "name": "pairs",
          "type": "ShiftPairEntry[]",
          "optional": false
        }
      ],
      "getters": [
        "key",
        "label",
        "pairs",
        "fromShiftNames",
        "toShiftNames",
        "allShiftNames"
      ],
      "methods": [
        {
          "name": "pairedTo",
          "params": [
            "fromShiftName"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "pairedFrom",
          "params": [
            "toShiftName"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "allowsNextDay",
          "params": [
            "prevShiftName",
            "nextShiftName"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "allowsPrevDay",
          "params": [
            "nextShiftName",
            "prevShiftName"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "describe",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "Staff",
      "file": "staff/Staff.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "name",
          "type": "string",
          "optional": false
        },
        {
          "name": "department",
          "type": "string",
          "optional": true
        },
        {
          "name": "team",
          "type": "string",
          "optional": true
        },
        {
          "name": "role",
          "type": "string",
          "optional": true
        },
        {
          "name": "tags",
          "type": "EmojiTag[]",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "name",
        "department",
        "team",
        "role",
        "tags"
      ],
      "methods": [
        {
          "name": "addTag",
          "params": [
            "tag"
          ],
          "returns": "Staff",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeTag",
          "params": [
            "emoji"
          ],
          "returns": "Staff",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "updateTagLabel",
          "params": [
            "emoji",
            "label"
          ],
          "returns": "Staff",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "rename",
          "params": [
            "name"
          ],
          "returns": "Staff",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeDepartment",
          "params": [
            "department"
          ],
          "returns": "Staff",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeTeam",
          "params": [
            "team"
          ],
          "returns": "Staff",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeRole",
          "params": [
            "role"
          ],
          "returns": "Staff",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "StaffPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "Staff",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "StaffMonthlyShiftWish",
      "file": "schedule/StaffMonthlyShiftWish.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "staffId",
          "type": "string",
          "optional": false
        },
        {
          "name": "period",
          "type": "SchedulePeriod",
          "optional": false
        },
        {
          "name": "byDay",
          "type": "Record<string, Record<string, ShiftWishPreference>>",
          "optional": false
        },
        {
          "name": "submittedAt",
          "type": "string | null",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "staffId",
        "period",
        "filledDayCount",
        "isEmpty",
        "isSubmitted",
        "submittedAt"
      ],
      "methods": [
        {
          "name": "idOf",
          "params": [
            "staffId",
            "period"
          ],
          "returns": "string",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "create",
          "params": [
            "params"
          ],
          "returns": "StaffMonthlyShiftWish",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "workingDays",
          "params": [],
          "returns": "WorkingDay[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "preferenceFor",
          "params": [
            "day",
            "optionKey"
          ],
          "returns": "ShiftWishPreference | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "wishesOn",
          "params": [
            "day"
          ],
          "returns": "Record<string, ShiftWishPreference>",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isEmptyOn",
          "params": [
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "submit",
          "params": [
            "at"
          ],
          "returns": "StaffMonthlyShiftWish",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withdraw",
          "params": [],
          "returns": "StaffMonthlyShiftWish",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setPreference",
          "params": [
            "day",
            "optionKey",
            "pref"
          ],
          "returns": "StaffMonthlyShiftWish",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "StaffMonthlyShiftWishPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "StaffMonthlyShiftWish",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "StaffProfile",
      "file": "staff/StaffProfile.ts",
      "kind": "value",
      "fields": [],
      "getters": [
        "emojiTags",
        "leaderMarks"
      ],
      "methods": []
    },
    {
      "name": "StaffProfileDictionary",
      "file": "staff/StaffProfileDictionary.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "items",
          "type": "ProfileItem[]",
          "optional": false
        },
        {
          "name": "builtInMarks",
          "type": "Partial<BuiltInProfileMarks>",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "items"
      ],
      "methods": [
        {
          "name": "empty",
          "params": [
            "id"
          ],
          "returns": "StaffProfileDictionary",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "item",
          "params": [
            "itemId"
          ],
          "returns": "ProfileItem | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "showsBuiltIn",
          "params": [
            "key"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withBuiltInMark",
          "params": [
            "key",
            "shown"
          ],
          "returns": "StaffProfileDictionary",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "itemsIn",
          "params": [
            "category"
          ],
          "returns": "ProfileItem[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addItem",
          "params": [
            "item"
          ],
          "returns": "StaffProfileDictionary",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "updateItem",
          "params": [
            "itemId",
            "fn"
          ],
          "returns": "StaffProfileDictionary",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeItem",
          "params": [
            "itemId"
          ],
          "returns": "StaffProfileDictionary",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "StaffProfileDictionaryPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "StaffProfileDictionary",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "Store",
      "file": "store/Store.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "name",
          "type": "string",
          "optional": false
        },
        {
          "name": "format",
          "type": "StoreFormat",
          "optional": false
        },
        {
          "name": "periodRule",
          "type": "PeriodRule",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "name",
        "format",
        "periodRule"
      ],
      "methods": [
        {
          "name": "create",
          "params": [
            "params"
          ],
          "returns": "Store",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "fallback",
          "params": [
            "id"
          ],
          "returns": "Store",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "removed",
          "params": [
            "id"
          ],
          "returns": "Store",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "resolve",
          "params": [
            "stores",
            "id",
            "removedIds"
          ],
          "returns": "Store",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "rename",
          "params": [
            "name"
          ],
          "returns": "Store",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withFormat",
          "params": [
            "format"
          ],
          "returns": "Store",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withPeriodRule",
          "params": [
            "periodRule"
          ],
          "returns": "Store",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "periodContaining",
          "params": [
            "day"
          ],
          "returns": "SchedulePeriod",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "StorePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "Store",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "StoreFormat",
      "file": "store/StoreFormat.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "StoreFormatId",
          "optional": false
        },
        {
          "name": "label",
          "type": "string",
          "optional": false
        },
        {
          "name": "storeNoun",
          "type": "string",
          "optional": false
        },
        {
          "name": "defaultRule",
          "type": "(today: WorkingDay) => PeriodRule",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "label",
        "storeNoun"
      ],
      "methods": [
        {
          "name": "defaultRule",
          "params": [
            "today"
          ],
          "returns": "PeriodRule",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "defaultAnchor",
          "params": [
            "today"
          ],
          "returns": "WorkingDay",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "of",
          "params": [
            "id"
          ],
          "returns": "StoreFormat",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "nounFor",
          "params": [
            "formats"
          ],
          "returns": "string",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "listOf",
          "params": [
            "ids"
          ],
          "returns": "StoreFormat[]",
          "isStatic": true,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "SymbolMapping",
      "file": "import-export/SymbolMapping.ts",
      "kind": "value",
      "fields": [
        {
          "name": "entries",
          "type": "SymbolEntryPlain[]",
          "optional": false
        }
      ],
      "getters": [
        "entries"
      ],
      "methods": [
        {
          "name": "interpret",
          "params": [
            "symbol"
          ],
          "returns": "SymbolInterpretation | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isConfirmedDayOff",
          "params": [
            "symbol"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isEmpty",
          "params": [
            "symbol"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "symbolForDayOff",
          "params": [
            "reason"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "symbolForDutyName",
          "params": [
            "name"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "symbolForWish",
          "params": [
            "optionKey"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addEntry",
          "params": [
            "entry"
          ],
          "returns": "SymbolMapping",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeEntry",
          "params": [
            "symbol"
          ],
          "returns": "SymbolMapping",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "updateEntry",
          "params": [
            "symbol",
            "update"
          ],
          "returns": "SymbolMapping",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "SymbolMappingState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "SymbolMapping",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "TimeRange",
      "file": "schedule/workHours/TimeRange.ts",
      "kind": "value",
      "fields": [
        {
          "name": "start",
          "type": "number",
          "optional": false
        },
        {
          "name": "end",
          "type": "number",
          "optional": false
        }
      ],
      "getters": [
        "start",
        "end",
        "minutes"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "start",
            "end"
          ],
          "returns": "TimeRange",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "contains",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "containsStrictly",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "overlaps",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "intersect",
          "params": [
            "other"
          ],
          "returns": "TimeRange | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "subtract",
          "params": [
            "holes"
          ],
          "returns": "TimeRange[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "shift",
          "params": [
            "d"
          ],
          "returns": "TimeRange",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "TimeRangePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "TimeRange",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "equals",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toString",
          "params": [],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        }
      ],
      "doc": "時間帯。分で持つ（0 = その日の 0:00、1440 以上 = 翌日。26:00 = 1560）。 ToBe の Time（dateJumpCount ＋ その日の分）は、ここでは「通しの分」にまとめている。 不変条件：start < end"
    },
    {
      "name": "WorkHoursByBreaks",
      "file": "schedule/workHours/WorkHours.ts",
      "kind": "value",
      "fields": [
        {
          "name": "span",
          "type": "TimeRange",
          "optional": false
        },
        {
          "name": "breaks",
          "type": "readonly TimeRange[]",
          "optional": false
        }
      ],
      "getters": [
        "span",
        "breaks",
        "works",
        "workMinutes"
      ],
      "methods": [
        {
          "name": "workMinutesWithin",
          "params": [
            "band"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "equals",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "WorkHoursPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addBreak",
          "params": [
            "b"
          ],
          "returns": "WorkHoursByBreaks",
          "isStatic": false,
          "returnsSelf": true
        }
      ],
      "doc": "休憩で書いた勤務時間。 不変条件：休憩は span の内側（端に接してよい＝最初や最後が休憩でもよい）／休憩どうしは重ならない"
    },
    {
      "name": "WorkHoursByWorks",
      "file": "schedule/workHours/WorkHours.ts",
      "kind": "value",
      "fields": [
        {
          "name": "span",
          "type": "TimeRange",
          "optional": false
        },
        {
          "name": "works",
          "type": "readonly TimeRange[]",
          "optional": false
        }
      ],
      "getters": [
        "span",
        "works",
        "breaks",
        "workMinutes"
      ],
      "methods": [
        {
          "name": "workMinutesWithin",
          "params": [
            "band"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "equals",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "WorkHoursPlain",
          "isStatic": false,
          "returnsSelf": false
        }
      ],
      "doc": "勤務で書いた勤務時間。 不変条件：勤務が1つ以上ある／勤務は span の内側（最初や最後が休憩でもよい）／勤務どうしは重ならない"
    },
    {
      "name": "WorkingDay",
      "file": "schedule/WorkingDay.ts",
      "kind": "value",
      "fields": [
        {
          "name": "year",
          "type": "number",
          "optional": false
        },
        {
          "name": "month",
          "type": "number",
          "optional": false
        },
        {
          "name": "day",
          "type": "number",
          "optional": false
        },
        {
          "name": "holiday",
          "type": "boolean",
          "optional": true
        }
      ],
      "getters": [
        "year",
        "month",
        "day",
        "key",
        "label",
        "weekday",
        "isHoliday",
        "isWeekend",
        "isWeekday"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "year",
            "month",
            "day"
          ],
          "returns": "WorkingDay",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "fromKey",
          "params": [
            "key"
          ],
          "returns": "WorkingDay",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "withHoliday",
          "params": [
            "holiday"
          ],
          "returns": "WorkingDay",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toDate",
          "params": [],
          "returns": "Date",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addDays",
          "params": [
            "n"
          ],
          "returns": "WorkingDay",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "daysSince",
          "params": [
            "other"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "equals",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "compareTo",
          "params": [
            "other"
          ],
          "returns": "number",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "WorkingStaffGroup",
      "file": "staff/WorkingStaffGroup.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "members",
          "type": "WorkingStaffMember[]",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "members"
      ],
      "methods": [
        {
          "name": "ofRoster",
          "params": [
            "id",
            "staffIds"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "staffIds",
          "params": [],
          "returns": "string[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "has",
          "params": [
            "staffId"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isTemporary",
          "params": [
            "staffId"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "allowedShiftIdsOf",
          "params": [
            "staffId"
          ],
          "returns": "string[] | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "isAllowed",
          "params": [
            "staffId",
            "shiftId"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toggleShift",
          "params": [
            "staffId",
            "shiftId",
            "allShiftIds"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "allowShiftForAll",
          "params": [
            "shiftId"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "temporaryStaff",
          "params": [],
          "returns": "Staff[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "resolve",
          "params": [
            "roster"
          ],
          "returns": "Staff[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addRoster",
          "params": [
            "staffId"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addTemporary",
          "params": [
            "staff"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "remove",
          "params": [
            "staffId"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "move",
          "params": [
            "staffId",
            "toIndex"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "renameTemporary",
          "params": [
            "staffId",
            "name"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeTemporaryDepartment",
          "params": [
            "staffId",
            "department"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "memberOf",
          "params": [
            "staffId"
          ],
          "returns": "WorkingStaffMember | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "setSubNumber",
          "params": [
            "staffId",
            "subNumber"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setAllowedShifts",
          "params": [
            "staffId",
            "shiftIds"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "WorkingStaffGroupPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "WorkingStaffGroup",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "WorkingStaffMember",
      "file": "staff/WorkingStaffMember.ts",
      "kind": "value",
      "fields": [
        {
          "name": "staffId",
          "type": "string",
          "optional": false
        },
        {
          "name": "staff",
          "type": "Staff",
          "optional": true
        },
        {
          "name": "allowedShiftIds",
          "type": "string[]",
          "optional": true
        },
        {
          "name": "team",
          "type": "string",
          "optional": true
        },
        {
          "name": "role",
          "type": "string",
          "optional": true
        },
        {
          "name": "subNumber",
          "type": "number",
          "optional": true
        }
      ],
      "getters": [
        "hasShiftLimit",
        "allowedShiftIds",
        "hasTeamOverride",
        "teamOverride",
        "hasRoleOverride",
        "roleOverride",
        "subNumber",
        "staffId",
        "isTemporary",
        "staff"
      ],
      "methods": [
        {
          "name": "ofRoster",
          "params": [
            "staffId"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "temporary",
          "params": [
            "staff"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "isAllowed",
          "params": [
            "shiftId"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toggleShift",
          "params": [
            "shiftId",
            "allShiftIds"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "allowShift",
          "params": [
            "shiftId"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "allowAllShifts",
          "params": [],
          "returns": "WorkingStaffMember",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "teamOf",
          "params": [
            "staff"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "overrideTeam",
          "params": [
            "team"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "roleOf",
          "params": [
            "staff"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "overrideRole",
          "params": [
            "role"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withSubNumber",
          "params": [
            "subNumber"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "resolve",
          "params": [
            "fromRoster"
          ],
          "returns": "Staff | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "mapStaff",
          "params": [
            "fn"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "WorkingStaffMemberPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "WorkingStaffMember",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "WorkShift",
      "file": "schedule/WorkShift.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "name",
          "type": "string",
          "optional": false
        },
        {
          "name": "startMinute",
          "type": "number",
          "optional": false
        },
        {
          "name": "shortName",
          "type": "string",
          "optional": true
        },
        {
          "name": "aliases",
          "type": "string[]",
          "optional": true
        }
      ],
      "getters": [
        "id",
        "name",
        "shortName",
        "aliases",
        "startMinute",
        "startHour",
        "startMinuteOfHour",
        "start",
        "startTimeLabel"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "id",
            "name",
            "start",
            "opts"
          ],
          "returns": "WorkShift",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "rename",
          "params": [
            "name"
          ],
          "returns": "WorkShift",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeStart",
          "params": [
            "start"
          ],
          "returns": "WorkShift",
          "isStatic": false,
          "returnsSelf": true
        }
      ]
    }
  ],
  "relations": [
    {
      "from": "ConfirmedSchedule",
      "to": "SchedulePeriod",
      "kind": "contains",
      "via": "period",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "ConfirmedSchedule",
      "to": "MonthlyStaffSchedule",
      "kind": "references",
      "via": "scheduleId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "ConfirmedSchedule",
      "to": "Store",
      "kind": "references",
      "via": "storeId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "ConstraintDelta",
      "to": "ConstraintViolation",
      "kind": "contains",
      "via": "newlyResolved",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ConstraintDelta",
      "to": "ConstraintViolation",
      "kind": "contains",
      "via": "newlyViolated",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ConstraintSet",
      "to": "ShiftCompositionRule",
      "kind": "contains",
      "via": "compositionRules",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ConstraintSet",
      "to": "ShiftLeaderRule",
      "kind": "contains",
      "via": "leaderRules",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ConstraintSet",
      "to": "ShiftIntervalRule",
      "kind": "contains",
      "via": "shiftIntervalRules",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ConstraintSet",
      "to": "ShiftPairingRule",
      "kind": "contains",
      "via": "shiftPairingRules",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ConstraintViolation",
      "to": "WorkingDay",
      "kind": "contains",
      "via": "days",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ConstraintViolation",
      "to": "Staff",
      "kind": "references",
      "via": "staffId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "DailyReservationInfo",
      "to": "MonthlyStaffSchedule",
      "kind": "references",
      "via": "scheduleId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "DutyTypeSet",
      "to": "DutyType",
      "kind": "contains",
      "via": "types",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "FourWeekPeriod",
      "to": "WorkingDay",
      "kind": "contains",
      "via": "start",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "FourWeekRule",
      "to": "WorkingDay",
      "kind": "contains",
      "via": "anchor",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "LeaveBalance",
      "to": "LeaveGrant",
      "kind": "contains",
      "via": "grants",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "LeaveBalance",
      "to": "LeaveUsage",
      "kind": "contains",
      "via": "usages",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "LeaveGrant",
      "to": "DayHourAmount",
      "kind": "contains",
      "via": "amount",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "LeaveHolding",
      "to": "LeaveGrant",
      "kind": "contains",
      "via": "grant",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "LeaveHolding",
      "to": "DayHourAmount",
      "kind": "contains",
      "via": "remaining",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "LeaveUsage",
      "to": "DayHourAmount",
      "kind": "contains",
      "via": "amount",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "LeaveWallet",
      "to": "LeaveBalance",
      "kind": "contains",
      "via": "annualLeave",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "LeaveWallet",
      "to": "LeaveBalance",
      "kind": "contains",
      "via": "compensatoryLeave",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "LeaveWallet",
      "to": "Staff",
      "kind": "references",
      "via": "staffId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "MonthlyStaffSchedule",
      "to": "ShiftAssignment",
      "kind": "contains",
      "via": "assignments",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "MonthlyStaffSchedule",
      "to": "ConstraintSet",
      "kind": "references",
      "via": "constraintSetId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "MonthlyStaffSchedule",
      "to": "SchedulePeriod",
      "kind": "contains",
      "via": "period",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "MonthlyStaffSchedule",
      "to": "PrecedingMonthTail",
      "kind": "contains",
      "via": "precedingTail",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "MonthlyStaffSchedule",
      "to": "RequiredStaffing",
      "kind": "contains",
      "via": "requiredStaffing",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "MonthlyStaffSchedule",
      "to": "Store",
      "kind": "references",
      "via": "storeId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "MonthlyStaffSchedule",
      "to": "WorkingStaffGroup",
      "kind": "references",
      "via": "workingStaffGroupId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "PrecedingCell",
      "to": "WorkingDay",
      "kind": "contains",
      "via": "day",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "PrecedingCell",
      "to": "Staff",
      "kind": "references",
      "via": "staffId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "PrecedingMonthTail",
      "to": "PrecedingCell",
      "kind": "contains",
      "via": "cells",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "PrecedingMonthTail",
      "to": "WorkingDay",
      "kind": "contains",
      "via": "days",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ProfileItem",
      "to": "ProfileValue",
      "kind": "contains",
      "via": "values",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ScheduleCandidates",
      "to": "MonthlyStaffSchedule",
      "kind": "references",
      "via": "scheduleId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "ShiftAssignment",
      "to": "WorkingDay",
      "kind": "contains",
      "via": "day",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "ShiftAssignment",
      "to": "Staff",
      "kind": "references",
      "via": "staffId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "ShiftLeaderRule",
      "to": "Staff",
      "kind": "references",
      "via": "leaderStaffIds",
      "many": true,
      "foundBy": "id-naming"
    },
    {
      "from": "Staff",
      "to": "EmojiTag",
      "kind": "contains",
      "via": "tags",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "StaffMonthlyShiftWish",
      "to": "SchedulePeriod",
      "kind": "contains",
      "via": "period",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "StaffMonthlyShiftWish",
      "to": "Staff",
      "kind": "references",
      "via": "staffId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "StaffProfileDictionary",
      "to": "ProfileItem",
      "kind": "contains",
      "via": "items",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "Store",
      "to": "StoreFormat",
      "kind": "contains",
      "via": "format",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "Store",
      "to": "PeriodRule",
      "kind": "contains",
      "via": "periodRule",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "StoreFormat",
      "to": "PeriodRule",
      "kind": "contains",
      "via": "defaultRule",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "StoreFormat",
      "to": "WorkingDay",
      "kind": "contains",
      "via": "defaultRule",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "WorkHoursByBreaks",
      "to": "TimeRange",
      "kind": "contains",
      "via": "breaks",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "WorkHoursByBreaks",
      "to": "TimeRange",
      "kind": "contains",
      "via": "span",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "WorkHoursByWorks",
      "to": "TimeRange",
      "kind": "contains",
      "via": "span",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "WorkHoursByWorks",
      "to": "TimeRange",
      "kind": "contains",
      "via": "works",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "WorkingStaffGroup",
      "to": "WorkingStaffMember",
      "kind": "contains",
      "via": "members",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "WorkingStaffMember",
      "to": "Staff",
      "kind": "contains",
      "via": "staff",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "WorkingStaffMember",
      "to": "Staff",
      "kind": "references",
      "via": "staffId",
      "many": false,
      "foundBy": "id-naming"
    }
  ],
  "diagnostics": {
    "sourceRoot": "hospital-shiftonton-bubly/hospital-shiftonton-model/src/lib",
    "fileCount": 77,
    "classesWithoutState": [
      "AllowedShiftConstraint",
      "CalendarMonthRule",
      "MaxConsecutiveWorkdaysConstraint",
      "MaxDayOffPerDayConstraint",
      "MinMonthlyDayOffConstraint",
      "PeriodRule",
      "RequiredStaffingConstraint",
      "SchedulePeriod",
      "ShiftCompositionConstraint",
      "ShiftIntervalConstraint",
      "ShiftLeaderConstraint",
      "ShiftPairingConstraint",
      "StaffProfile"
    ],
    "unresolvedTypes": [],
    "unresolvedIdFields": [
      "ConfirmedSchedule.worldLineNodeId",
      "WorkingStaffMember.allowedShiftIds"
    ]
  }
};
