'use client';

import { FC, useState, type KeyboardEvent } from "react";
import styled from "styled-components";
import {
  Button,
  IconButton,
  TextField,
  Checkbox,
  FormControlLabel,
  Autocomplete,
  Chip,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DoneIcon from "@mui/icons-material/Done";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import type { DutyType, TallyContribution, WorkHours } from "../domain/index.js";
import { ShiftSymbol } from "./ShiftSymbol.js";
import {
  WorkHoursEditor,
  buildWorkHours,
  draftFromWorkHours,
  seedWorkHoursDraft,
  type TimeRangeLinesInterpreter,
  type WorkHoursDraft,
} from "./WorkHoursEditor.js";

/** 編集中フォームのドラフト */
type DutyTypeDraft = {
  id: string | null;
  name: string;
  shortName: string;
  present: boolean;
  startHour: number | undefined;
  startMin: number | undefined;
  endHour: number | undefined;
  endMin: number | undefined;
  tallyContributions: TallyContribution[];
  aliases: string[];
  /** 入力キー（勤務表のセルで打つ綴り）。空なら無し */
  inputKey: string;
  /** 休憩分（開始・終了だけで書くときの休憩の長さ）。フォームでは触らず、そのまま持ち回る */
  breakMinutes: number | undefined;
  /** 勤務時間の詳細（仮置き）。undefined＝詳細を書かない（開始・終了で書く） */
  hours: WorkHoursDraft | undefined;
  /**
   * 開始・終了・休憩分から推して置いた最初の形。休憩の位置は推測なので、
   * 触らずに確定したら詳細は保存しない（触っていない推測は保存しない）
   */
  hoursGuess: WorkHoursDraft | undefined;
};

/** 確定するときに渡すもの。詳細を書いていれば、作った勤務時間を添える */
export type DutyTypeCommit = DutyTypeDraft & { workHours: WorkHours | undefined };

function draftFromType(dt: DutyType): DutyTypeDraft {
  const base = draftFromTypeWithoutHours(dt);
  if (dt.workHours) return { ...base, hours: draftFromWorkHours(dt.workHours) };
  // 開始・終了がある勤務区分は、最初から時間帯で開く（休憩は推して置く）
  if (dt.startMinute !== undefined && dt.endMinute !== undefined && dt.startMinute < dt.endMinute) {
    const guess = seedWorkHoursDraft(dt.startMinute, dt.endMinute, dt.breakMinutes);
    return { ...base, hours: guess, hoursGuess: guess };
  }
  return base;
}

function draftFromTypeWithoutHours(dt: DutyType): DutyTypeDraft {
  return {
    id: dt.id,
    name: dt.name,
    shortName: dt.shortName,
    present: dt.present,
    startHour: dt.startHour,
    startMin: dt.startMinuteOfHour,
    endHour: dt.endHour,
    endMin: dt.endMinuteOfHour,
    tallyContributions: [...dt.tallyContributions],
    aliases: [...dt.aliases],
    inputKey: dt.inputKey,
    breakMinutes: dt.state.breakMinutes,
    hours: undefined,
    hoursGuess: undefined,
  };
}

function emptyDraft(): DutyTypeDraft {
  return {
    id: null,
    name: "",
    shortName: "",
    present: true,
    startHour: 8,
    startMin: 30,
    endHour: 17,
    endMin: 15,
    tallyContributions: [],
    aliases: [],
    inputKey: "",
    breakMinutes: undefined,
    hours: undefined,
    hoursGuess: undefined,
  };
}

/** 推して置いたまま触っていないか */
const isUntouchedGuess = (d: DutyTypeDraft) =>
  d.hours !== undefined && d.hoursGuess !== undefined && sameDraft(d.hours, d.hoursGuess);

function sameDraft(a: WorkHoursDraft, b: WorkHoursDraft): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const minuteOf = (hour: number | undefined, min: number | undefined) =>
  hour !== undefined ? hour * 60 + (min ?? 0) : undefined;

/** 詳細を書く／やめる。書くときは開始・終了・休憩分から始め、やめるときは詳細の全体と休憩分を残す */
function toggleHours(d: DutyTypeDraft, on: boolean): DutyTypeDraft {
  if (on) {
    const start = minuteOf(d.startHour, d.startMin) ?? 8 * 60 + 30;
    const end = minuteOf(d.endHour, d.endMin) ?? 17 * 60 + 15;
    const guess = seedWorkHoursDraft(start, end, d.breakMinutes ?? 0);
    return { ...d, hours: guess, hoursGuess: guess };
  }
  const built = d.hours ? buildWorkHours(d.hours) : undefined;
  if (!built?.hours) return { ...d, hours: undefined, hoursGuess: undefined };
  const { span, breaks } = built.hours;
  const breakMinutes = breaks.reduce((sum, b) => sum + b.minutes, 0);
  return {
    ...d,
    hours: undefined,
    hoursGuess: undefined,
    startHour: Math.floor(span.start / 60),
    startMin: span.start % 60,
    endHour: Math.floor(span.end / 60),
    endMin: span.end % 60,
    breakMinutes: breakMinutes > 0 ? breakMinutes : undefined,
  };
}

/** 一覧に出す時刻（24時を超えても「25:00」のまま。既存の時間帯の表示に合わせる） */
const clockLabel = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

/** DutyType[] から既存のカテゴリ名一覧を導出する */
function existingCategories(dutyTypes: readonly DutyType[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const dt of dutyTypes) {
    for (const c of dt.tallyContributions) {
      if (!seen.has(c.category)) {
        seen.add(c.category);
        result.push(c.category);
      }
    }
  }
  return result;
}

type DutyTypeListViewProps = {
  dutyTypes: readonly DutyType[];
  onCommit: (id: string | null, draft: DutyTypeCommit) => void;
  onRemove: (id: string) => void;
  /** 休憩などの時間帯の文字を解釈するもの。省略時は決まった書き方を読む（LLM に付け替えるならここ） */
  interpretWorkHours?: TimeRangeLinesInterpreter;
};

export const DutyTypeListView: FC<DutyTypeListViewProps> = ({
  dutyTypes,
  onCommit,
  onRemove,
  interpretWorkHours,
}) => {
  const [draft, setDraft] = useState<DutyTypeDraft | null>(null);
  const categories = existingCategories(dutyTypes);

  // 詳細を書いていて作れないあいだは確定できない（理由は編集部品が出す）
  // 詳細を書いていて作れない（文字の解釈中も含む）あいだは確定できない（理由は編集部品が出す）
  const builtHours = draft?.hours ? buildWorkHours(draft.hours) : undefined;
  const canCommit = !builtHours || builtHours.hours !== undefined;

  const commit = () => {
    if (!draft || !canCommit) return;
    // 推したまま触っていなければ詳細は保存しない（開始・終了・休憩分はそのまま）
    onCommit(draft.id, { ...draft, workHours: isUntouchedGuess(draft) ? undefined : builtHours?.hours });
    setDraft(null);
  };

  const handleFormKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      commit();
    }
  };

  const updateContribution = (
    index: number,
    patch: Partial<TallyContribution>,
  ) => {
    if (!draft) return;
    const next = [...draft.tallyContributions];
    next[index] = { ...next[index], ...patch };
    setDraft({ ...draft, tallyContributions: next });
  };

  const addContribution = () => {
    if (!draft) return;
    setDraft({
      ...draft,
      tallyContributions: [
        ...draft.tallyContributions,
        { category: "", weight: 1.0 },
      ],
    });
  };

  const removeContribution = (index: number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      tallyContributions: draft.tallyContributions.filter((_, i) => i !== index),
    });
  };

  const renderContributions = (d: DutyTypeDraft) => (
    <div className="e-contributions">
      <div className="e-contributions-label">集計寄与</div>
      {d.tallyContributions.map((c, i) => (
        <div key={i} className="e-contribution-row">
          <Autocomplete
            className="e-cat-select"
            freeSolo
            size="small"
            options={categories}
            value={c.category}
            onChange={(_e, val) =>
              updateContribution(i, { category: val ?? "" })
            }
            onInputChange={(_e, val) =>
              updateContribution(i, { category: val })
            }
            renderInput={(params) => (
              <TextField
                {...params}
                variant="standard"
                placeholder="カテゴリ"
              />
            )}
          />
          <TextField
            className="e-weight"
            variant="standard"
            size="small"
            type="number"
            label="寄与量"
            value={c.weight}
            inputProps={{ min: 0, max: 1, step: 0.5 }}
            onChange={(e) => {
              const w = parseFloat(e.target.value);
              if (!Number.isNaN(w)) updateContribution(i, { weight: w });
            }}
          />
          <FormControlLabel
            className="e-counts-total"
            control={
              <Checkbox
                size="small"
                checked={c.countsTowardTotal !== false}
                onChange={(e) =>
                  updateContribution(i, {
                    countsTowardTotal: e.target.checked || undefined,
                  })
                }
              />
            }
            label="計"
          />
          <IconButton
            size="small"
            aria-label="この寄与を削除"
            onClick={() => removeContribution(i)}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </div>
      ))}
      <Button
        size="small"
        startIcon={<AddIcon />}
        onClick={addContribution}
        className="e-add-contrib"
      >
        寄与を追加
      </Button>
    </div>
  );

  const renderForm = (d: DutyTypeDraft) => (
    <li className="e-item is-editing" onKeyDown={handleFormKeyDown}>
      <div className="e-form-row">
        <TextField
          className="e-name"
          variant="standard"
          size="small"
          autoFocus
          value={d.name}
          placeholder="名前"
          onChange={(e) => setDraft({ ...d, name: e.target.value })}
        />
        <TextField
          className="e-short-name"
          variant="standard"
          size="small"
          value={d.shortName}
          placeholder="略"
          onChange={(e) => setDraft({ ...d, shortName: e.target.value })}
        />
        <TextField
          className="e-input-key"
          variant="standard"
          size="small"
          value={d.inputKey}
          placeholder="入力キー"
          title="勤務表のセルでこれを打つと、この勤務区分が入る（例: <）"
          inputProps={{ "aria-label": "入力キー" }}
          onChange={(e) => setDraft({ ...d, inputKey: e.target.value })}
        />
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={d.present}
              onChange={(e) => setDraft({ ...d, present: e.target.checked })}
            />
          }
          label="在席"
        />
      </div>
      <FormControlLabel
        className="e-hours-toggle"
        control={
          <Checkbox
            size="small"
            checked={d.hours !== undefined}
            onChange={(e) => setDraft(toggleHours(d, e.target.checked))}
          />
        }
        label="休憩の時間帯まで書く（仮）"
      />
      {d.hours && (
        <WorkHoursEditor
          draft={d.hours}
          onChange={(hours) => setDraft((cur) => (cur ? { ...cur, hours } : cur))}
          interpret={interpretWorkHours}
          note={
            isUntouchedGuess(d)
              ? "休憩の位置はまだ決まっていないので、真ん中に仮に置いた。動かすか書き換えると保存される"
              : undefined
          }
        />
      )}
      {!d.hours && (
      <div className="e-form-row">
        <TextField
          className="e-time"
          variant="standard"
          size="small"
          type="number"
          label="開始時"
          value={d.startHour ?? ""}
          inputProps={{ min: 0, max: 23 }}
          onChange={(e) => {
            const v = e.target.value === "" ? undefined : parseInt(e.target.value, 10);
            setDraft({ ...d, startHour: v !== undefined && !Number.isNaN(v) ? v : undefined });
          }}
        />
        <TextField
          className="e-time"
          variant="standard"
          size="small"
          type="number"
          label="開始分"
          value={d.startMin ?? ""}
          inputProps={{ min: 0, max: 59 }}
          onChange={(e) => {
            const v = e.target.value === "" ? undefined : parseInt(e.target.value, 10);
            setDraft({ ...d, startMin: v !== undefined && !Number.isNaN(v) ? v : undefined });
          }}
        />
        <TextField
          className="e-time"
          variant="standard"
          size="small"
          type="number"
          label="終了時"
          value={d.endHour ?? ""}
          inputProps={{ min: 0, max: 23 }}
          onChange={(e) => {
            const v = e.target.value === "" ? undefined : parseInt(e.target.value, 10);
            setDraft({ ...d, endHour: v !== undefined && !Number.isNaN(v) ? v : undefined });
          }}
        />
        <TextField
          className="e-time"
          variant="standard"
          size="small"
          type="number"
          label="終了分"
          value={d.endMin ?? ""}
          inputProps={{ min: 0, max: 59 }}
          onChange={(e) => {
            const v = e.target.value === "" ? undefined : parseInt(e.target.value, 10);
            setDraft({ ...d, endMin: v !== undefined && !Number.isNaN(v) ? v : undefined });
          }}
        />
      </div>
      )}
      {renderContributions(d)}
      <div className="e-form-row">
        <Autocomplete
          className="e-aliases"
          multiple
          freeSolo
          size="small"
          options={[]}
          value={d.aliases}
          onChange={(_e, val) => setDraft({ ...d, aliases: val })}
          renderTags={(value, getTagProps) =>
            value.map((option, index) => (
              <Chip
                variant="outlined"
                label={option}
                size="small"
                {...getTagProps({ index })}
                key={option}
              />
            ))
          }
          renderInput={(params) => (
            <TextField
              {...params}
              variant="standard"
              placeholder="別名（Enter で追加）"
            />
          )}
        />
      </div>
      <div className="e-form-actions">
        {d.id !== null && (
          <IconButton
            size="small"
            aria-label="削除"
            className="e-remove"
            onClick={() => {
              onRemove(d.id as string);
              setDraft(null);
            }}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        )}
        <IconButton
          size="small"
          aria-label="キャンセル"
          onClick={() => setDraft(null)}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
        <IconButton size="small" aria-label="確定" onClick={commit} disabled={!canCommit}>
          <DoneIcon fontSize="small" />
        </IconButton>
      </div>
    </li>
  );

  const presentTypes = dutyTypes.filter((t) => t.present);
  const absentTypes = dutyTypes.filter((t) => !t.present);

  const renderReadRow = (dt: DutyType) =>
    draft && draft.id === dt.id ? (
      renderForm(draft)
    ) : (
      <li key={dt.id} className="e-item">
        {/* 勤務表のセルと同じ記号（文字・色）で出す */}
        <ShiftSymbol className="e-short" of={dt} />
        <span className="e-name-text">{dt.name}</span>
        {dt.inputKey && (
          <kbd className="e-input-key-text" title="入力キー">{dt.inputKey}</kbd>
        )}
        {dt.timeRangeLabel && (
          <span className="e-time-text">
            {dt.timeRangeLabel}
            {dt.workHours && dt.workHours.breaks.length > 0 && (
              <span className="e-breaks-text">
                {" "}休憩 {dt.workHours.breaks.map((b) => `${clockLabel(b.start)}〜${clockLabel(b.end)}`).join("・")}
              </span>
            )}
          </span>
        )}
        {dt.tallyContributions.length > 0 && (
          <span className="e-tally-tags">
            {dt.tallyContributions.map((c) => (
              <span key={c.category} className="e-tally-tag">
                {c.category}
                {c.weight !== 1.0 ? ` ×${c.weight}` : ""}
              </span>
            ))}
          </span>
        )}
        <div className="e-actions">
          <IconButton
            className="e-edit-btn"
            size="small"
            aria-label="編集"
            onClick={() => setDraft(draftFromType(dt))}
          >
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton
            className="e-remove"
            size="small"
            aria-label="削除"
            onClick={() => onRemove(dt.id)}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </div>
      </li>
    );

  return (
    <StyledContainer>
      {presentTypes.length > 0 && (
        <>
          <h4 className="e-section">勤務系</h4>
          <ul className="e-list">
            {presentTypes.map(renderReadRow)}
          </ul>
        </>
      )}
      {absentTypes.length > 0 && (
        <>
          <h4 className="e-section">休暇・不在系</h4>
          <ul className="e-list">
            {absentTypes.map(renderReadRow)}
          </ul>
        </>
      )}

      {draft?.id === null && (
        <ul className="e-list">{renderForm(draft)}</ul>
      )}

      {draft === null && (
        <Button
          className="e-add"
          variant="outlined"
          size="small"
          startIcon={<AddIcon />}
          onClick={() => setDraft(emptyDraft())}
        >
          勤務区分を追加
        </Button>
      )}
    </StyledContainer>
  );
};

const StyledContainer = styled.div`
  padding: 8px;

  .e-section {
    margin: 12px 0 4px;
    font-size: 0.85em;
    color: #666;
    border-bottom: 1px solid #e0e0e0;
    padding-bottom: 2px;

    &:first-child {
      margin-top: 0;
    }
  }

  .e-list {
    list-style: none;
    padding: 0;
    margin: 0 0 8px 0;
  }

  .e-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 4px;
    border-bottom: 1px solid #eee;

    &:last-child {
      border-bottom: none;
    }



    .e-name-text {
      flex: 1;
      min-width: 0;
    }

    .e-time-text {
      color: #666;
      font-size: 0.85em;
      flex-shrink: 0;
    }

    .e-tally-tags {
      display: flex;
      gap: 4px;
      flex-shrink: 0;
    }

    .e-tally-tag {
      font-size: 0.75em;
      background: #f3e5f5;
      color: #6a1b9a;
      padding: 1px 6px;
      border-radius: 8px;
    }

    .e-actions {
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }

    .e-edit-btn {
      opacity: 0;
      transition: opacity 0.1s;
      color: #90a4ae;
    }
    &:hover .e-edit-btn {
      opacity: 1;
    }

    .e-remove {
      color: #b0b0b0;
      &:hover {
        color: #d32f2f;
      }
    }
  }

  .e-item.is-editing {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 12px 8px;
    background: #fafafa;
    border-radius: 4px;
  }

  .e-form-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .e-name {
    flex: 1;
  }

  .e-short-name {
    width: 48px;
  }

  .e-input-key {
    width: 64px;
  }

  .e-input-key-text {
    padding: 0 4px;
    border: 1px solid #cfcfcf;
    border-radius: 3px;
    background: #fafafa;
    color: #616161;
    font-family: ui-monospace, Menlo, monospace;
    font-size: 0.8em;
  }

  .e-time {
    width: 56px;
  }

  .e-aliases {
    flex: 1;
  }

  .e-hours-toggle {
    margin: 0;
    .MuiFormControlLabel-label {
      font-size: 0.85em;
    }
  }

  .e-breaks-text {
    color: #b26a00;
  }

  .e-contributions {
    border: 1px solid #e0e0e0;
    border-radius: 4px;
    padding: 8px;
    background: #fff;
  }

  .e-contributions-label {
    font-size: 0.8em;
    color: #888;
    margin-bottom: 4px;
  }

  .e-contribution-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }

  .e-cat-select {
    flex: 1;
    min-width: 100px;
  }

  .e-weight {
    width: 64px;
  }

  .e-counts-total {
    margin-left: 0;
    .MuiFormControlLabel-label {
      font-size: 0.85em;
    }
  }

  .e-add-contrib {
    text-transform: none;
    font-size: 0.8em;
  }

  .e-form-actions {
    display: flex;
    justify-content: flex-end;
    gap: 4px;
  }

  .e-add {
    text-transform: none;
  }
`;
