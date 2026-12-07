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
import type { DutyType, TallyContribution } from "../domain/index.js";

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
};

function draftFromType(dt: DutyType): DutyTypeDraft {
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
  };
}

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
  onCommit: (id: string | null, draft: DutyTypeDraft) => void;
  onRemove: (id: string) => void;
};

export const DutyTypeListView: FC<DutyTypeListViewProps> = ({
  dutyTypes,
  onCommit,
  onRemove,
}) => {
  const [draft, setDraft] = useState<DutyTypeDraft | null>(null);
  const categories = existingCategories(dutyTypes);

  const commit = () => {
    if (draft) onCommit(draft.id, draft);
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
        <IconButton size="small" aria-label="確定" onClick={commit}>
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
        <span className="e-short">{dt.shortName}</span>
        <span className="e-name-text">{dt.name}</span>
        {dt.inputKey && (
          <kbd className="e-input-key-text" title="入力キー">{dt.inputKey}</kbd>
        )}
        {dt.timeRangeLabel && (
          <span className="e-time-text">{dt.timeRangeLabel}</span>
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

    .e-short {
      font-weight: 700;
      font-size: 0.9em;
      color: #333;
      min-width: 2em;
      text-align: center;
      background: #f5f5f5;
      border-radius: 3px;
      padding: 2px 4px;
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
