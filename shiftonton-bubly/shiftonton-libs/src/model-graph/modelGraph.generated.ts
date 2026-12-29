/**
 * ★ 自動生成。手で編集しないこと。
 *
 * 出どころ: shiftonton-bubly/shiftonton-model/src/lib
 * 生成: bublys-libs/model-graph の generate ターゲット
 *
 * 古くなったら `modelGraph.staleness.test.ts` が落ちる。落ちたら生成し直すこと。
 */
import type { ModelGraph } from '@bublys-org/model-graph';

export const MODEL_GRAPH: ModelGraph = {
  "classes": [
    {
      "name": "AffinityRule",
      "file": "scheduling/constraint/AffinityRule.ts",
      "kind": "value",
      "fields": [
        {
          "name": "staffIdA",
          "type": "string",
          "optional": false
        },
        {
          "name": "staffIdB",
          "type": "string",
          "optional": false
        },
        {
          "name": "reason",
          "type": "string",
          "optional": true
        }
      ],
      "getters": [
        "staffIdA",
        "staffIdB",
        "reason",
        "key"
      ],
      "methods": [
        {
          "name": "involves",
          "params": [
            "staffId"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "peerOf",
          "params": [
            "staffId"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withReason",
          "params": [
            "reason"
          ],
          "returns": "AffinityRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "samePair",
          "params": [
            "other"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "AffinityRule",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "AffinityRulesConfig",
      "file": "scheduling/constraint/configs/AffinityRulesConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "rules",
          "type": "AffinityRule[]",
          "optional": false
        },
        {
          "name": "anchors",
          "type": "string[]",
          "optional": false
        }
      ],
      "getters": [
        "rules",
        "anchors",
        "groups"
      ],
      "methods": [
        {
          "name": "build",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "AffinityRulesPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addAnchor",
          "params": [
            "staffId"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeAnchor",
          "params": [
            "staffId"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addPartner",
          "params": [
            "anchorStaffId",
            "partnerStaffId"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removePartner",
          "params": [
            "anchorStaffId",
            "partnerStaffId"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addRule",
          "params": [
            "rule"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeRule",
          "params": [
            "staffIdA",
            "staffIdB"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeStaff",
          "params": [
            "staffId"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "AffinityRulesConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "AllowedShiftConfig",
      "file": "scheduling/constraint/configs/AllowedShiftConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "enabled",
          "type": "boolean",
          "optional": false
        }
      ],
      "getters": [],
      "methods": [
        {
          "name": "build",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "AllowedShiftConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "AllowedShiftState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "AllowedShiftConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "AllowedShiftConstraint",
      "file": "scheduling/constraint/AllowedShiftConstraint.ts",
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
      "name": "AttendanceKind",
      "file": "attendance/AttendanceKind.ts",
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
          "name": "category",
          "type": "AttendanceCategory",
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
          "name": "tallyContributions",
          "type": "TallyContribution[]",
          "optional": false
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
        "category",
        "present",
        "startMinute",
        "startHour",
        "startMinuteOfHour",
        "endMinute",
        "endHour",
        "endMinuteOfHour",
        "startTimeLabel",
        "endTimeLabel",
        "timeRangeLabel",
        "tallyContributions",
        "isFullDay",
        "aliases"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "id",
            "name",
            "shortName",
            "opts"
          ],
          "returns": "AttendanceKind",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "fromWorkShift",
          "params": [
            "shift"
          ],
          "returns": "AttendanceKind",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "toWorkShift",
          "params": [],
          "returns": "WorkShift",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "rename",
          "params": [
            "name"
          ],
          "returns": "AttendanceKind",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeShortName",
          "params": [
            "shortName"
          ],
          "returns": "AttendanceKind",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeCategory",
          "params": [
            "category"
          ],
          "returns": "AttendanceKind",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeStart",
          "params": [
            "start"
          ],
          "returns": "AttendanceKind",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeEnd",
          "params": [
            "end"
          ],
          "returns": "AttendanceKind",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeTallyContributions",
          "params": [
            "tallyContributions"
          ],
          "returns": "AttendanceKind",
          "isStatic": false,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "AttendanceKindSet",
      "file": "attendance/AttendanceKindSet.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "kinds",
          "type": "AttendanceKind[]",
          "optional": false
        }
      ],
      "getters": [
        "namesAbsences",
        "id",
        "kinds"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "id",
            "kinds"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "fromWorkShiftSet",
          "params": [
            "set",
            "id"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "workShiftSet",
          "params": [
            "id"
          ],
          "returns": "WorkShiftSet",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addWorkShift",
          "params": [
            "shift"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "findById",
          "params": [
            "id"
          ],
          "returns": "AttendanceKind | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "findByShortName",
          "params": [
            "shortName"
          ],
          "returns": "AttendanceKind | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "workKinds",
          "params": [],
          "returns": "AttendanceKind[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "dayOffKinds",
          "params": [],
          "returns": "AttendanceKind[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "leaveKinds",
          "params": [],
          "returns": "AttendanceKind[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "presentKinds",
          "params": [],
          "returns": "AttendanceKind[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "absentKinds",
          "params": [],
          "returns": "AttendanceKind[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "byCategory",
          "params": [
            "category"
          ],
          "returns": "AttendanceKind[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "add",
          "params": [
            "kind"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "remove",
          "params": [
            "kindId"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withId",
          "params": [
            "newId"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "rename",
          "params": [
            "kindId",
            "name"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeShortName",
          "params": [
            "kindId",
            "shortName"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeCategory",
          "params": [
            "kindId",
            "category"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeStart",
          "params": [
            "kindId",
            "start"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeEnd",
          "params": [
            "kindId",
            "end"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeTallyContributions",
          "params": [
            "kindId",
            "contributions"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "AttendanceKindSetPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "AttendanceKindSet",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "AttendanceSlot",
      "file": "attendance/AttendanceSlot.ts",
      "kind": "value",
      "fields": [
        {
          "name": "workDayRole",
          "type": "WorkDayRoleValue",
          "optional": true
        },
        {
          "name": "dayOffsOrLeaves",
          "type": "DayOffOrLeaveValue[]",
          "optional": false
        }
      ],
      "getters": [
        "workDayRole",
        "dayOffsOrLeaves",
        "isUndecided",
        "isWorking",
        "hasDayOffOrLeave",
        "isOffAllDay",
        "isWorkingWithLeave",
        "key"
      ],
      "methods": [
        {
          "name": "empty",
          "params": [],
          "returns": "AttendanceSlot",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "work",
          "params": [
            "kindId"
          ],
          "returns": "AttendanceSlot",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "dayOff",
          "params": [
            "kindId"
          ],
          "returns": "AttendanceSlot",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "dayOffOrLeaveKindIds",
          "params": [],
          "returns": "string[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "kindIds",
          "params": [],
          "returns": "string[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "hasDayOffOrLeaveOf",
          "params": [
            "kindId"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withWorkDayRole",
          "params": [
            "kindId"
          ],
          "returns": "AttendanceSlot",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addDayOffOrLeave",
          "params": [
            "kindId"
          ],
          "returns": "AttendanceSlot",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeDayOffOrLeave",
          "params": [
            "kindId"
          ],
          "returns": "AttendanceSlot",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withoutDayOffsOrLeaves",
          "params": [],
          "returns": "AttendanceSlot",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "merge",
          "params": [
            "other"
          ],
          "returns": "AttendanceSlot",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "without",
          "params": [
            "other"
          ],
          "returns": "AttendanceSlot",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "includes",
          "params": [
            "other"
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
          "name": "toPlain",
          "params": [],
          "returns": "AttendanceSlotPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "AttendanceSlot",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "CalendarMonthPeriod",
      "file": "period/SchedulePeriod.ts",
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
      "file": "organization/PeriodRule.ts",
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
      "file": "scheduling/schedule/ConfirmedSchedule.ts",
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
      "file": "scheduling/constraint/ConstraintDelta.ts",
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
      "file": "scheduling/constraint/ConstraintSet.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "configs",
          "type": "ReadonlyMap<string, ConstraintConfig<unknown>>",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "maxConsecutiveWorkdays",
        "useStarPriority",
        "checkShiftWish",
        "checkDayOffPlacement",
        "defaultDayOffStyle",
        "dayOffStyleOverrides",
        "checkAllowedShift",
        "minMonthlyDayOff",
        "maxDayOffPerDay",
        "shiftIntervalRules",
        "leaderRules",
        "affinityRules"
      ],
      "methods": [
        {
          "name": "empty",
          "params": [
            "id",
            "deserializer"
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
          "name": "getConfig",
          "params": [
            "key"
          ],
          "returns": "C | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "updateConfig",
          "params": [
            "key",
            "fn"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "dayOffStyleOverrideOf",
          "params": [
            "staffId"
          ],
          "returns": "DayOffStyle | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "dayOffStyleOf",
          "params": [
            "staffId"
          ],
          "returns": "DayOffStyle",
          "isStatic": false,
          "returnsSelf": false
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
          "name": "leaderRule",
          "params": [
            "key"
          ],
          "returns": "ShiftLeaderRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addAffinityRule",
          "params": [
            "rule"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeAffinityRule",
          "params": [
            "staffIdA",
            "staffIdB"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "allConstraints",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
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
          "name": "withCheckDayOffPlacement",
          "params": [
            "check"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withDefaultDayOffStyle",
          "params": [
            "style"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withDayOffStyleOverride",
          "params": [
            "staffId",
            "style"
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
          "name": "withUseStarPriority",
          "params": [
            "use"
          ],
          "returns": "ConstraintSet",
          "isStatic": false,
          "returnsSelf": true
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
            "shiftId"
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
          "name": "toPlain",
          "params": [],
          "returns": "ConstraintSetPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain",
            "deserializer"
          ],
          "returns": "ConstraintSet",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ConstraintViolation",
      "file": "scheduling/constraint/ConstraintViolation.ts",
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
      "file": "scheduling/schedule/DailyReservationInfo.ts",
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
      "name": "DayOffOrLeaveValue",
      "file": "attendance/AttendanceSlot.ts",
      "kind": "value",
      "fields": [
        {
          "name": "kindId",
          "type": "string",
          "optional": false
        }
      ],
      "getters": [
        "kindId",
        "isGeneric"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "kindId"
          ],
          "returns": "DayOffOrLeaveValue",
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
          "name": "toPlain",
          "params": [],
          "returns": "DayOffOrLeaveValueState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "DayOffOrLeaveValue",
          "isStatic": true,
          "returnsSelf": true
        }
      ],
      "doc": "その日に取る休日・休暇の1つ。休日・休暇の区分を id で指す"
    },
    {
      "name": "DayOffPlacementConfig",
      "file": "scheduling/constraint/configs/DayOffPlacementConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "enabled",
          "type": "boolean",
          "optional": false
        },
        {
          "name": "defaultStyle",
          "type": "DayOffStyle",
          "optional": true
        },
        {
          "name": "overrides",
          "type": "DayOffStyleOverride[]",
          "optional": true
        }
      ],
      "getters": [
        "defaultDayOffStyle",
        "overrides"
      ],
      "methods": [
        {
          "name": "build",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "overrideOf",
          "params": [
            "staffId"
          ],
          "returns": "DayOffStyle | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "dayOffStyleOf",
          "params": [
            "staffId"
          ],
          "returns": "DayOffStyle",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withEnabled",
          "params": [
            "enabled"
          ],
          "returns": "DayOffPlacementConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "DayOffPlacementConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withDefaultDayOffStyle",
          "params": [
            "style"
          ],
          "returns": "DayOffPlacementConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withOverride",
          "params": [
            "staffId",
            "style"
          ],
          "returns": "DayOffPlacementConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "DayOffPlacementStatePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "DayOffPlacementConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "DayOffPlacementConstraint",
      "file": "scheduling/constraint/DayOffPlacementConstraint.ts",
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
      "name": "DayOffStyle",
      "file": "staff/DayOffStyle.ts",
      "kind": "value",
      "fields": [
        {
          "name": "kind",
          "type": "\"spread\" | \"clustered\"",
          "optional": false
        }
      ],
      "getters": [
        "isClustered",
        "maxRun",
        "label"
      ],
      "methods": [
        {
          "name": "spread",
          "params": [],
          "returns": "DayOffStyle",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "clustered",
          "params": [
            "maxRun"
          ],
          "returns": "DayOffStyle",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "runLimitWithin",
          "params": [
            "maxConsecutiveWorkdays"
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
          "returns": "DayOffStyleState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "DayOffStyle",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "Department",
      "file": "staff/Department.ts",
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
        }
      ],
      "getters": [
        "id",
        "name"
      ],
      "methods": [
        {
          "name": "create",
          "params": [
            "params"
          ],
          "returns": "Department",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "fallback",
          "params": [
            "id"
          ],
          "returns": "Department",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "removed",
          "params": [
            "id"
          ],
          "returns": "Department",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "resolve",
          "params": [
            "departments",
            "id",
            "removedIds"
          ],
          "returns": "Department",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "listFor",
          "params": [
            "recorded",
            "referencedIds",
            "removedIds"
          ],
          "returns": "Department[]",
          "isStatic": true,
          "returnsSelf": false
        },
        {
          "name": "rename",
          "params": [
            "name"
          ],
          "returns": "Department",
          "isStatic": false,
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
      "name": "Format",
      "file": "organization/Format.ts",
      "kind": "part",
      "fields": [
        {
          "name": "id",
          "type": "FormatId",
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
          "returns": "Format",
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
          "returns": "Format[]",
          "isStatic": true,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "FourWeekPeriod",
      "file": "period/SchedulePeriod.ts",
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
      "file": "organization/PeriodRule.ts",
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
      "name": "LeaderRulesConfig",
      "file": "scheduling/constraint/configs/LeaderRulesConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "rules",
          "type": "ShiftLeaderRule[]",
          "optional": false
        }
      ],
      "getters": [
        "rules"
      ],
      "methods": [
        {
          "name": "build",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "LeaderRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "LeaderRulesPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "rule",
          "params": [
            "key"
          ],
          "returns": "ShiftLeaderRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addRule",
          "params": [
            "rule"
          ],
          "returns": "LeaderRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeRule",
          "params": [
            "ruleKey"
          ],
          "returns": "LeaderRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "mapRule",
          "params": [
            "ruleKey",
            "fn"
          ],
          "returns": "LeaderRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addLeader",
          "params": [
            "ruleKey",
            "staffId"
          ],
          "returns": "LeaderRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeLeader",
          "params": [
            "ruleKey",
            "staffId"
          ],
          "returns": "LeaderRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeStaff",
          "params": [
            "staffId"
          ],
          "returns": "LeaderRulesConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "LeaderRulesConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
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
      "name": "MaxConsecutiveWorkdaysConfig",
      "file": "scheduling/constraint/configs/MaxConsecutiveWorkdaysConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "days",
          "type": "number",
          "optional": false
        }
      ],
      "getters": [],
      "methods": [
        {
          "name": "build",
          "params": [
            "_sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "MaxConsecutiveWorkdaysConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "MaxConsecutiveWorkdaysState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "MaxConsecutiveWorkdaysConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "MaxConsecutiveWorkdaysConstraint",
      "file": "scheduling/constraint/MaxConsecutiveWorkdaysConstraint.ts",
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
      "name": "MaxDayOffPerDayConfig",
      "file": "scheduling/constraint/configs/MaxDayOffPerDayConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "count",
          "type": "number",
          "optional": false
        }
      ],
      "getters": [],
      "methods": [
        {
          "name": "build",
          "params": [
            "_sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "MaxDayOffPerDayConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "MaxDayOffPerDayState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "MaxDayOffPerDayConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "MaxDayOffPerDayConstraint",
      "file": "scheduling/constraint/MaxDayOffPerDayConstraint.ts",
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
      "name": "MinMonthlyDayOffConfig",
      "file": "scheduling/constraint/configs/MinMonthlyDayOffConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "days",
          "type": "number",
          "optional": false
        }
      ],
      "getters": [],
      "methods": [
        {
          "name": "build",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "MinMonthlyDayOffConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "MinMonthlyDayOffState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "MinMonthlyDayOffConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "MinMonthlyDayOffConstraint",
      "file": "scheduling/constraint/MinMonthlyDayOffConstraint.ts",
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
      "name": "Organization",
      "file": "organization/Organization.ts",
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
          "type": "Format",
          "optional": false
        },
        {
          "name": "stores",
          "type": "Store[]",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "name",
        "format",
        "formatId",
        "stores",
        "storeNoun"
      ],
      "methods": [
        {
          "name": "create",
          "params": [
            "params"
          ],
          "returns": "Organization",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "rename",
          "params": [
            "name"
          ],
          "returns": "Organization",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "addStore",
          "params": [
            "params"
          ],
          "returns": "Organization",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeStore",
          "params": [
            "storeId"
          ],
          "returns": "Organization",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "updateStore",
          "params": [
            "updated"
          ],
          "returns": "Organization",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "findStore",
          "params": [
            "storeId"
          ],
          "returns": "Store | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "OrganizationPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "Organization",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "PeriodRule",
      "file": "organization/PeriodRule.ts",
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
      "file": "scheduling/schedule/PrecedingPeriodTail.ts",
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
      "name": "PrecedingPeriodTail",
      "file": "scheduling/schedule/PrecedingPeriodTail.ts",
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
          "returns": "PrecedingPeriodTail",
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
          "returns": "PrecedingPeriodTailPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "PrecedingPeriodTail",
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
      "file": "scheduling/schedule/RequiredStaffing.ts",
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
          "name": "isStaffedOn",
          "params": [
            "day"
          ],
          "returns": "boolean",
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
      "file": "scheduling/constraint/RequiredStaffingConstraint.ts",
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
      "file": "scheduling/schedule/ScheduleCandidates.ts",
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
      "file": "period/SchedulePeriod.ts",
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
      "name": "SchedulingTable",
      "file": "scheduling/schedule/SchedulingTable.ts",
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
          "type": "PrecedingPeriodTail",
          "optional": true
        },
        {
          "name": "busyDays",
          "type": "Set<string>",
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
          "returns": "SchedulingTable",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "withPrecedingTail",
          "params": [
            "tail"
          ],
          "returns": "SchedulingTable",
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
          "name": "isBusyDay",
          "params": [
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "toggleBusyDay",
          "params": [
            "day"
          ],
          "returns": "SchedulingTable",
          "isStatic": false,
          "returnsSelf": true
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
          "returns": "SchedulingTable",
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
          "returns": "SchedulingTable",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "markUndecided",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "SchedulingTable",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "clearAssignment",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "SchedulingTable",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "clearStaff",
          "params": [
            "staffId"
          ],
          "returns": "SchedulingTable",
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
          "returns": "SchedulingTable",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setSlot",
          "params": [
            "staffId",
            "day",
            "slot"
          ],
          "returns": "SchedulingTable",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "slotOf",
          "params": [
            "staffId",
            "day"
          ],
          "returns": "AttendanceSlot",
          "isStatic": false,
          "returnsSelf": false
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
          "returns": "SchedulingTable",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "setRequiredForAllDays",
          "params": [
            "shiftName",
            "count"
          ],
          "returns": "SchedulingTable",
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
          "returns": "SchedulingTablePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "SchedulingTable",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftAssignment",
      "file": "scheduling/schedule/ShiftAssignment.ts",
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
          "name": "slot",
          "type": "AttendanceSlot",
          "optional": false
        }
      ],
      "getters": [
        "staffId",
        "day",
        "slot",
        "shift",
        "isDayOff",
        "dayOffReason",
        "isUndecided",
        "isWorking",
        "shiftId"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "args"
          ],
          "returns": "ShiftAssignment",
          "isStatic": true,
          "returnsSelf": true
        },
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
      "name": "ShiftCompositionConfig",
      "file": "scheduling/constraint/configs/ShiftCompositionConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "rules",
          "type": "ShiftCompositionRule[]",
          "optional": false
        }
      ],
      "getters": [
        "rules"
      ],
      "methods": [
        {
          "name": "build",
          "params": [
            "_sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "ShiftCompositionConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "rule",
          "params": [
            "key"
          ],
          "returns": "ShiftCompositionRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "ShiftCompositionPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "ShiftCompositionConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftCompositionConstraint",
      "file": "scheduling/constraint/ShiftCompositionConstraint.ts",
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
      "file": "scheduling/constraint/ShiftCompositionRule.ts",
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
          "type": "AttendanceKindPlacement[]",
          "optional": false
        }
      ],
      "getters": [
        "key",
        "label",
        "roles",
        "placements",
        "totalMin",
        "placedAttendanceKindIds"
      ],
      "methods": [
        {
          "name": "includesAttendanceKind",
          "params": [
            "attendanceKindId",
            "role"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "attendanceKindIdsForRole",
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
          "name": "placeAttendanceKind",
          "params": [
            "attendanceKindId",
            "roles"
          ],
          "returns": "ShiftCompositionRule",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "removeAttendanceKind",
          "params": [
            "attendanceKindId"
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
      "name": "ShiftIntervalConfig",
      "file": "scheduling/constraint/configs/ShiftIntervalConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "rules",
          "type": "ShiftIntervalRule[]",
          "optional": false
        }
      ],
      "getters": [
        "rules"
      ],
      "methods": [
        {
          "name": "build",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "ShiftIntervalConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "rule",
          "params": [
            "key"
          ],
          "returns": "ShiftIntervalRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "ShiftIntervalPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "ShiftIntervalConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftIntervalConstraint",
      "file": "scheduling/constraint/ShiftIntervalConstraint.ts",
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
      "file": "scheduling/constraint/ShiftIntervalRule.ts",
      "kind": "value",
      "fields": [
        {
          "name": "key",
          "type": "string",
          "optional": false
        },
        {
          "name": "fromShiftNames",
          "type": "string[]",
          "optional": false
        },
        {
          "name": "forbiddenNextShiftNames",
          "type": "string[]",
          "optional": false
        },
        {
          "name": "minRestHours",
          "type": "number",
          "optional": true
        }
      ],
      "getters": [
        "key",
        "fromShiftNames",
        "fromShiftName",
        "forbiddenNextShiftNames",
        "minRestHours",
        "label",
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
      "file": "scheduling/constraint/ShiftLeaderConstraint.ts",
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
      "file": "scheduling/constraint/ShiftLeaderRule.ts",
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
          "name": "shiftId",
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
        "shiftId",
        "leaderStaffIds",
        "minCount",
        "dayTypeFilter"
      ],
      "methods": [
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "ShiftLeaderRule",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "ShiftLeaderRulePlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "appliesToDay",
          "params": [
            "schedule",
            "day"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "requiredOn",
          "params": [
            "schedule",
            "day"
          ],
          "returns": "number",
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
          "name": "withShiftId",
          "params": [
            "shiftId"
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
      "name": "ShiftPairingConfig",
      "file": "scheduling/constraint/configs/ShiftPairingConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "rules",
          "type": "ShiftPairingRule[]",
          "optional": false
        }
      ],
      "getters": [
        "rules"
      ],
      "methods": [
        {
          "name": "build",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "ShiftPairingConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "rule",
          "params": [
            "key"
          ],
          "returns": "ShiftPairingRule | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "ShiftPairingPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "ShiftPairingConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftPairingConstraint",
      "file": "scheduling/constraint/ShiftPairingConstraint.ts",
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
      "file": "scheduling/constraint/ShiftPairingRule.ts",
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
      "name": "ShiftVocabulary",
      "file": "attendance/ShiftVocabulary.ts",
      "kind": "value",
      "fields": [
        {
          "name": "shifts",
          "type": "readonly WorkShift[]",
          "optional": false
        },
        {
          "name": "attendanceKinds",
          "type": "readonly AttendanceKind[]",
          "optional": false
        }
      ],
      "getters": [
        "works",
        "absences"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "shifts",
            "attendanceKinds"
          ],
          "returns": "ShiftVocabulary",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "shiftIdOf",
          "params": [
            "ref"
          ],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "shiftIdsOf",
          "params": [
            "ref"
          ],
          "returns": "string[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "dayOffKindIdOf",
          "params": [
            "ref"
          ],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "dayOffKindOf",
          "params": [
            "ref"
          ],
          "returns": "AttendanceKind | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "canonicalWishKey",
          "params": [
            "key"
          ],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "canonicalDayOffReason",
          "params": [
            "reason"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "shiftLabelOf",
          "params": [
            "ref"
          ],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "dayOffLabelOf",
          "params": [
            "reason"
          ],
          "returns": "string | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "wishLabelOf",
          "params": [
            "key"
          ],
          "returns": "string",
          "isStatic": false,
          "returnsSelf": false
        }
      ]
    },
    {
      "name": "ShiftWishConfig",
      "file": "scheduling/constraint/configs/ShiftWishConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "enabled",
          "type": "boolean",
          "optional": false
        }
      ],
      "getters": [],
      "methods": [
        {
          "name": "build",
          "params": [
            "sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "ShiftWishConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "ShiftWishState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "ShiftWishConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "ShiftWishConstraint",
      "file": "scheduling/constraint/ShiftWishConstraint.ts",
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
          "name": "departmentId",
          "type": "string",
          "optional": true
        },
        {
          "name": "dayOffStyle",
          "type": "DayOffStyle",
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
        "departmentId",
        "team",
        "role",
        "hasDayOffStyle",
        "dayOffStyle",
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
            "departmentId"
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
          "name": "changeDayOffStyle",
          "params": [
            "style"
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
      "name": "StaffAffinityConstraint",
      "file": "scheduling/constraint/StaffAffinityConstraint.ts",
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
      "name": "StaffPeriodShiftWish",
      "file": "scheduling/schedule/StaffPeriodShiftWish.ts",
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
          "returns": "StaffPeriodShiftWish",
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
          "returns": "StaffPeriodShiftWish",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withdraw",
          "params": [],
          "returns": "StaffPeriodShiftWish",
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
          "returns": "StaffPeriodShiftWish",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "canonicalizedWith",
          "params": [
            "vocabulary"
          ],
          "returns": "StaffPeriodShiftWish",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "StaffPeriodShiftWishPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "StaffPeriodShiftWish",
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
      "name": "StarPriorityConfig",
      "file": "scheduling/constraint/configs/StarPriorityConfig.ts",
      "kind": "value",
      "fields": [
        {
          "name": "enabled",
          "type": "boolean",
          "optional": false
        }
      ],
      "getters": [],
      "methods": [
        {
          "name": "build",
          "params": [
            "_sources"
          ],
          "returns": "ScheduleConstraint[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "withState",
          "params": [
            "state"
          ],
          "returns": "StarPriorityConfig",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "statePlain",
          "params": [],
          "returns": "StarPriorityState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "state"
          ],
          "returns": "StarPriorityConfig",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    },
    {
      "name": "Store",
      "file": "organization/Store.ts",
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
          "type": "Format",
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
          "name": "isEmpty",
          "params": [
            "symbol"
          ],
          "returns": "boolean",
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
      "file": "scheduling/work-hours/TimeRange.ts",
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
      "name": "WorkDayRoleValue",
      "file": "attendance/AttendanceSlot.ts",
      "kind": "value",
      "fields": [
        {
          "name": "kindId",
          "type": "string",
          "optional": false
        }
      ],
      "getters": [
        "kindId"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "kindId"
          ],
          "returns": "WorkDayRoleValue",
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
          "name": "toPlain",
          "params": [],
          "returns": "WorkDayRoleValueState",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "WorkDayRoleValue",
          "isStatic": true,
          "returnsSelf": true
        }
      ],
      "doc": "その日に担う勤務。勤務の区分を id で指す"
    },
    {
      "name": "WorkHoursByBreaks",
      "file": "scheduling/work-hours/WorkHours.ts",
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
      "file": "scheduling/work-hours/WorkHours.ts",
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
      "file": "period/WorkingDay.ts",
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
          "name": "dayOffStyleOf",
          "params": [
            "staffId",
            "staff"
          ],
          "returns": "DayOffStyle",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "hasDayOffStyleOverride",
          "params": [
            "staffId"
          ],
          "returns": "boolean",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "overrideDayOffStyle",
          "params": [
            "staffId",
            "style"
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
          "name": "dayOffStyle",
          "type": "DayOffStyle",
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
        "hasDayOffStyleOverride",
        "dayOffStyleOverride",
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
          "name": "dayOffStyleOf",
          "params": [
            "staff"
          ],
          "returns": "DayOffStyle",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "overrideDayOffStyle",
          "params": [
            "style"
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
      "file": "attendance/WorkShift.ts",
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
    },
    {
      "name": "WorkShiftSet",
      "file": "attendance/WorkShiftSet.ts",
      "kind": "aggregate",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "optional": false
        },
        {
          "name": "shifts",
          "type": "WorkShift[]",
          "optional": false
        }
      ],
      "getters": [
        "id",
        "shifts"
      ],
      "methods": [
        {
          "name": "of",
          "params": [
            "id",
            "shifts"
          ],
          "returns": "WorkShiftSet",
          "isStatic": true,
          "returnsSelf": true
        },
        {
          "name": "shiftIds",
          "params": [],
          "returns": "string[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "findById",
          "params": [
            "id"
          ],
          "returns": "WorkShift | undefined",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "groupedByName",
          "params": [],
          "returns": "{ name: string; shifts: WorkShift[]; }[]",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "addShift",
          "params": [
            "shift"
          ],
          "returns": "WorkShiftSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "rename",
          "params": [
            "id",
            "name"
          ],
          "returns": "WorkShiftSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "changeStart",
          "params": [
            "id",
            "start"
          ],
          "returns": "WorkShiftSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "remove",
          "params": [
            "id"
          ],
          "returns": "WorkShiftSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "withId",
          "params": [
            "newId"
          ],
          "returns": "WorkShiftSet",
          "isStatic": false,
          "returnsSelf": true
        },
        {
          "name": "toPlain",
          "params": [],
          "returns": "WorkShiftSetPlain",
          "isStatic": false,
          "returnsSelf": false
        },
        {
          "name": "fromPlain",
          "params": [
            "plain"
          ],
          "returns": "WorkShiftSet",
          "isStatic": true,
          "returnsSelf": true
        }
      ]
    }
  ],
  "relations": [
    {
      "from": "AffinityRulesConfig",
      "to": "AffinityRule",
      "kind": "contains",
      "via": "rules",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "AttendanceKindSet",
      "to": "AttendanceKind",
      "kind": "contains",
      "via": "kinds",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "AttendanceSlot",
      "to": "DayOffOrLeaveValue",
      "kind": "contains",
      "via": "dayOffsOrLeaves",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "AttendanceSlot",
      "to": "WorkDayRoleValue",
      "kind": "contains",
      "via": "workDayRole",
      "many": false,
      "foundBy": "type"
    },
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
      "to": "SchedulingTable",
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
      "to": "SchedulingTable",
      "kind": "references",
      "via": "scheduleId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "DayOffPlacementConfig",
      "to": "DayOffStyle",
      "kind": "contains",
      "via": "defaultStyle",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "Format",
      "to": "PeriodRule",
      "kind": "contains",
      "via": "defaultRule",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "Format",
      "to": "WorkingDay",
      "kind": "contains",
      "via": "defaultRule",
      "many": false,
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
      "from": "LeaderRulesConfig",
      "to": "ShiftLeaderRule",
      "kind": "contains",
      "via": "rules",
      "many": true,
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
      "from": "Organization",
      "to": "Format",
      "kind": "contains",
      "via": "format",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "Organization",
      "to": "Store",
      "kind": "contains",
      "via": "stores",
      "many": true,
      "foundBy": "type"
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
      "from": "PrecedingPeriodTail",
      "to": "PrecedingCell",
      "kind": "contains",
      "via": "cells",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "PrecedingPeriodTail",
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
      "to": "SchedulingTable",
      "kind": "references",
      "via": "scheduleId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "SchedulingTable",
      "to": "ShiftAssignment",
      "kind": "contains",
      "via": "assignments",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "SchedulingTable",
      "to": "ConstraintSet",
      "kind": "references",
      "via": "constraintSetId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "SchedulingTable",
      "to": "SchedulePeriod",
      "kind": "contains",
      "via": "period",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "SchedulingTable",
      "to": "PrecedingPeriodTail",
      "kind": "contains",
      "via": "precedingTail",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "SchedulingTable",
      "to": "RequiredStaffing",
      "kind": "contains",
      "via": "requiredStaffing",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "SchedulingTable",
      "to": "Store",
      "kind": "references",
      "via": "storeId",
      "many": false,
      "foundBy": "id-naming"
    },
    {
      "from": "SchedulingTable",
      "to": "WorkingStaffGroup",
      "kind": "references",
      "via": "workingStaffGroupId",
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
      "to": "AttendanceSlot",
      "kind": "contains",
      "via": "slot",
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
      "from": "ShiftCompositionConfig",
      "to": "ShiftCompositionRule",
      "kind": "contains",
      "via": "rules",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ShiftIntervalConfig",
      "to": "ShiftIntervalRule",
      "kind": "contains",
      "via": "rules",
      "many": true,
      "foundBy": "type"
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
      "from": "ShiftPairingConfig",
      "to": "ShiftPairingRule",
      "kind": "contains",
      "via": "rules",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ShiftVocabulary",
      "to": "AttendanceKind",
      "kind": "contains",
      "via": "attendanceKinds",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "ShiftVocabulary",
      "to": "WorkShift",
      "kind": "contains",
      "via": "shifts",
      "many": true,
      "foundBy": "type"
    },
    {
      "from": "Staff",
      "to": "DayOffStyle",
      "kind": "contains",
      "via": "dayOffStyle",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "Staff",
      "to": "Department",
      "kind": "references",
      "via": "departmentId",
      "many": false,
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
      "from": "StaffPeriodShiftWish",
      "to": "SchedulePeriod",
      "kind": "contains",
      "via": "period",
      "many": false,
      "foundBy": "type"
    },
    {
      "from": "StaffPeriodShiftWish",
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
      "to": "Format",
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
      "to": "DayOffStyle",
      "kind": "contains",
      "via": "dayOffStyle",
      "many": false,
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
    },
    {
      "from": "WorkShiftSet",
      "to": "WorkShift",
      "kind": "contains",
      "via": "shifts",
      "many": true,
      "foundBy": "type"
    }
  ],
  "diagnostics": {
    "sourceRoot": "shiftonton-bubly/shiftonton-model/src/lib",
    "fileCount": 107,
    "classesWithoutState": [
      "AllowedShiftConstraint",
      "CalendarMonthRule",
      "DayOffPlacementConstraint",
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
      "ShiftWishConstraint",
      "StaffAffinityConstraint",
      "StaffProfile"
    ],
    "unresolvedTypes": [],
    "unresolvedIdFields": [
      "ConfirmedSchedule.worldLineNodeId",
      "DayOffOrLeaveValue.kindId",
      "ShiftLeaderRule.shiftId",
      "WorkDayRoleValue.kindId",
      "WorkingStaffMember.allowedShiftIds"
    ]
  }
};
