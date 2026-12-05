'use client';

import { FC, useState } from "react";
import styled from "styled-components";
import {
  Staff,
  ConfirmedSchedule,
  EmojiTag,
  StaffAffinity,
  WorkingDay,
  type AffinityKind,
  type CompromiseEntry,
  type BusyDayEntry,
  type DayOffStyle,
  type SchedulePeriod,
} from "../domain/index.js";
import { DayOffStyleSelect } from "./DayOffStyleSelect.js";
import PersonIcon from "@mui/icons-material/Person";
import EditIcon from "@mui/icons-material/Edit";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import AssessmentIcon from "@mui/icons-material/Assessment";
import HandshakeIcon from "@mui/icons-material/Handshake";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import { IconButton, MenuItem, Select, TextField } from "@mui/material";
import { ObjectView } from "@bublys-org/bubbles-ui";
import { ShiftWishStatusIcon } from "./ShiftWishStatusIcon.js";
import {
  collectedAtLabel,
  WISH_STATUS_LABEL,
  type ShiftWishPeriodSummary,
} from "./shiftWishStatus.js";
import { STAFF_SHIFT_WISH_SHEET_VIEW_TYPE } from "./viewObjectTypes.js";

/** 前月の振り返り（引き継いだ確定版の ConfirmedSchedule）のうち、このスタッフに関する部分だけの読み取り専用サマリ */
export type StaffReviewSummary = {
  report: ConfirmedSchedule;
  score: number;
  compromises: CompromiseEntry[];
  busyDays: BusyDayEntry[];
  note: string;
};

type StaffDetailViewProps = {
  staff: Staff;
  /** 部署を変更する */
  onChangeDepartment?: (department: string) => void;
  /** 休みの形の既定値を変更する（勤務表ごとの上書きは勤務スタッフ群で） */
  onChangeDayOffStyle?: (style: DayOffStyle) => void;
  /** 絵文字タグを追加する */
  onAddTag?: (tag: EmojiTag) => void;
  /** 絵文字タグを外す */
  onRemoveTag?: (emoji: string) => void;
  /** 相性を追加する */
  onAddAffinity?: (affinity: StaffAffinity) => void;
  /** 相性を外す */
  onRemoveAffinity?: (targetStaffId: string, kind: AffinityKind) => void;
  /** 相性の対象に選べるスタッフ（自分を除く） */
  availableStaff?: readonly { id: string; name: string }[];
  /** 希望を集める月（勤務表がある月）と、この人の回収状況 */
  shiftWishMonths?: ShiftWishPeriodSummary[];
  /**
   * この人の希望入力表バブルの URL。渡すと「シフト希望」欄が出る。ObjectView に渡すだけで
   * ダブルクリック展開・ドラッグ・data-url は ObjectView が担う（URL スキームは app 層）。
   */
  shiftWishUrl?: (period: SchedulePeriod) => string;
  /** このスタッフに関する前月の振り返り（★・譲歩/繁忙日・配慮メモ）。読み取り専用 */
  reviewSummaries?: StaffReviewSummary[];
};

export const StaffDetailView: FC<StaffDetailViewProps> = ({
  staff,
  onChangeDepartment,
  onChangeDayOffStyle,
  onAddTag,
  onRemoveTag,
  onAddAffinity,
  onRemoveAffinity,
  availableStaff = [],
  shiftWishMonths = [],
  shiftWishUrl,
  reviewSummaries = [],
}) => {
  const [editingDept, setEditingDept] = useState(false);
  const [deptValue, setDeptValue] = useState("");
  const [addingTag, setAddingTag] = useState(false);
  const [tagEmoji, setTagEmoji] = useState("");
  const [tagLabel, setTagLabel] = useState("");
  const [addingAffinity, setAddingAffinity] = useState(false);
  const [affinityTarget, setAffinityTarget] = useState("");
  const [affinityKind, setAffinityKind] = useState<AffinityKind>("repulsion");
  const [affinityReason, setAffinityReason] = useState("");

  const commitTag = () => {
    const emoji = tagEmoji.trim();
    if (emoji && onAddTag) {
      onAddTag(new EmojiTag({ emoji, label: tagLabel.trim() || undefined }));
    }
    setTagEmoji("");
    setTagLabel("");
    setAddingTag(false);
  };

  const cancelTag = () => {
    setTagEmoji("");
    setTagLabel("");
    setAddingTag(false);
  };

  const commitAffinity = () => {
    if (affinityTarget && onAddAffinity) {
      onAddAffinity(
        new StaffAffinity({
          targetStaffId: affinityTarget,
          kind: affinityKind,
          reason: affinityReason.trim() || undefined,
        })
      );
    }
    setAffinityTarget("");
    setAffinityKind("repulsion");
    setAffinityReason("");
    setAddingAffinity(false);
  };

  const cancelAffinity = () => {
    setAffinityTarget("");
    setAffinityKind("repulsion");
    setAffinityReason("");
    setAddingAffinity(false);
  };

  const startEditDept = () => {
    setDeptValue(staff.department);
    setEditingDept(true);
  };

  const commitDept = () => {
    onChangeDepartment?.(deptValue.trim());
    setEditingDept(false);
  };

  const cancelDept = () => {
    setEditingDept(false);
  };

  const dayLabel = (dayKey: string) => WorkingDay.fromKey(dayKey).label;
  // 月単位の違反（休日不足など）は dayKeys が空。1日なら単日、複数日なら範囲で示す。
  const dayRangeLabel = (dayKeys: string[]) => {
    if (dayKeys.length === 0) return null;
    const first = dayLabel(dayKeys[0]);
    const last = dayLabel(dayKeys[dayKeys.length - 1]);
    return dayKeys.length === 1 ? first : `${first}〜${last}`;
  };

  return (
    <StyledStaffDetail>
      <div className="e-header">
        <PersonIcon className="e-avatar" />
        <div className="e-title">
          {/* ObjectView: 詳細自身もダブルクリック展開 / ドラッグでポケットへ */}
          <ObjectView
            object={staff}
            label={staff.name}
            draggable={true}
            openingPosition="bubble-side-left"
          >
            <h3 className="e-name">{staff.name}</h3>
          </ObjectView>
        </div>
      </div>

      <section className="e-section">
        <h4>基本情報</h4>
        <dl className="e-dl">
          <dt>ID</dt>
          <dd>{staff.id}</dd>
          <dt>名前</dt>
          <dd>{staff.name}</dd>
          <dt>所属</dt>
          <dd className="e-dept-row">
            {editingDept ? (
              <>
                <TextField
                  variant="standard"
                  size="small"
                  autoFocus
                  value={deptValue}
                  onChange={(e) => setDeptValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitDept();
                    if (e.key === "Escape") cancelDept();
                  }}
                  sx={{ flex: 1 }}
                />
                <IconButton size="small" aria-label="保存" onClick={commitDept}>
                  <CheckIcon fontSize="small" sx={{ color: "#2e7d32" }} />
                </IconButton>
                <IconButton size="small" aria-label="キャンセル" onClick={cancelDept}>
                  <CloseIcon fontSize="small" sx={{ color: "#999" }} />
                </IconButton>
              </>
            ) : (
              <>
                <span className="e-dept-label">
                  {staff.department || "（未設定）"}
                </span>
                {onChangeDepartment && (
                  <IconButton
                    size="small"
                    aria-label="部署を編集"
                    onClick={startEditDept}
                    sx={{ color: "#b0b0b0", "&:hover": { color: "#1976d2" } }}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                )}
              </>
            )}
          </dd>
          <dt>休みの形</dt>
          <dd>
            {onChangeDayOffStyle ? (
              <DayOffStyleSelect
                className="e-day-off-style"
                value={staff.dayOffStyle}
                onChange={(style) => style && onChangeDayOffStyle(style)}
                title="自動シフトが休みを置くときの形の既定値。勤務表ごとに勤務スタッフ群で変えられます"
              />
            ) : (
              staff.dayOffStyle.label
            )}
          </dd>
        </dl>
      </section>

      {(onAddTag || staff.tags.length > 0) && (
        <section className="e-section">
          <h4>絵文字タグ</h4>
          <div className="e-tags">
            {staff.tags.map((tag) => (
              <span
                key={tag.emoji}
                className="e-tag"
                title={tag.label ?? tag.emoji}
              >
                <span className="e-tag-emoji">{tag.emoji}</span>
                {tag.label && <span className="e-tag-label">{tag.label}</span>}
                {onRemoveTag && (
                  <button
                    className="e-tag-remove"
                    onClick={() => onRemoveTag(tag.emoji)}
                    aria-label={`${tag.emoji} を外す`}
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
            {onAddTag && !addingTag && (
              <IconButton
                size="small"
                className="e-tag-add-btn"
                onClick={() => setAddingTag(true)}
                aria-label="絵文字タグを追加"
              >
                <AddIcon fontSize="small" />
              </IconButton>
            )}
          </div>
          {addingTag && (
            <div className="e-tag-form">
              <TextField
                variant="standard"
                size="small"
                autoFocus
                placeholder="絵文字"
                value={tagEmoji}
                onChange={(e) => setTagEmoji(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitTag();
                  if (e.key === "Escape") cancelTag();
                }}
                sx={{ width: 60 }}
                inputProps={{ style: { fontSize: "1.2em", textAlign: "center" } }}
              />
              <TextField
                variant="standard"
                size="small"
                placeholder="ラベル（任意）"
                value={tagLabel}
                onChange={(e) => setTagLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitTag();
                  if (e.key === "Escape") cancelTag();
                }}
                sx={{ flex: 1 }}
              />
              <IconButton size="small" onClick={commitTag} aria-label="追加">
                <CheckIcon fontSize="small" sx={{ color: "#2e7d32" }} />
              </IconButton>
              <IconButton size="small" onClick={cancelTag} aria-label="キャンセル">
                <CloseIcon fontSize="small" sx={{ color: "#999" }} />
              </IconButton>
            </div>
          )}
        </section>
      )}

      {(onAddAffinity || staff.affinities.length > 0) && (
        <section className="e-section">
          <h4>🧲 相性</h4>
          <div className="e-affinities">
            {staff.affinities.map((a) => {
              const targetName =
                availableStaff.find((s) => s.id === a.targetStaffId)?.name ??
                a.targetStaffId;
              return (
                <span
                  key={`${a.targetStaffId}:${a.kind}`}
                  className={`e-affinity is-${a.kind}`}
                  title={a.reason ?? ""}
                >
                  <span className="e-affinity-kind">
                    {a.kind === "repulsion" ? "斥力" : "引力"}
                  </span>
                  <span className="e-affinity-name">{targetName}</span>
                  {a.reason && (
                    <span className="e-affinity-reason">（{a.reason}）</span>
                  )}
                  {onRemoveAffinity && (
                    <button
                      className="e-affinity-remove"
                      onClick={() =>
                        onRemoveAffinity(a.targetStaffId, a.kind)
                      }
                      aria-label={`${targetName}との${a.kind === "repulsion" ? "斥力" : "引力"}を外す`}
                    >
                      ×
                    </button>
                  )}
                </span>
              );
            })}
            {onAddAffinity && !addingAffinity && (
              <IconButton
                size="small"
                className="e-affinity-add-btn"
                onClick={() => setAddingAffinity(true)}
                aria-label="相性を追加"
              >
                <AddIcon fontSize="small" />
              </IconButton>
            )}
          </div>
          {addingAffinity && (
            <div className="e-affinity-form">
              <Select
                variant="standard"
                size="small"
                value={affinityTarget}
                onChange={(e) => setAffinityTarget(e.target.value)}
                displayEmpty
                sx={{ minWidth: 100 }}
              >
                <MenuItem value="" disabled>
                  相手を選ぶ
                </MenuItem>
                {availableStaff.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
              <Select
                variant="standard"
                size="small"
                value={affinityKind}
                onChange={(e) =>
                  setAffinityKind(e.target.value as AffinityKind)
                }
                sx={{ minWidth: 70 }}
              >
                <MenuItem value="repulsion">斥力</MenuItem>
                <MenuItem value="attraction">引力</MenuItem>
              </Select>
              <TextField
                variant="standard"
                size="small"
                placeholder="理由（任意）"
                value={affinityReason}
                onChange={(e) => setAffinityReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitAffinity();
                  if (e.key === "Escape") cancelAffinity();
                }}
                sx={{ flex: 1 }}
              />
              <IconButton
                size="small"
                onClick={commitAffinity}
                disabled={!affinityTarget}
                aria-label="追加"
              >
                <CheckIcon fontSize="small" sx={{ color: "#2e7d32" }} />
              </IconButton>
              <IconButton
                size="small"
                onClick={cancelAffinity}
                aria-label="キャンセル"
              >
                <CloseIcon fontSize="small" sx={{ color: "#999" }} />
              </IconButton>
            </div>
          )}
        </section>
      )}

      {shiftWishUrl && (
        <section className="e-section">
          <h4>シフト希望</h4>
          {/* 対象の月は「勤務表がある月」で決まる（＝いま組もうとしている月）。
              年月を手で入れさせず、開ける月だけを並べる。 */}
          <ul className="e-wish-months">
            {shiftWishMonths.length === 0 ? (
              <li className="e-empty">
                希望を集める月がありません（勤務表が作られると、その月がここに並びます）
              </li>
            ) : (
              shiftWishMonths.map((m) => (
                <li key={m.period.key}>
                  {/* ObjectView: ダブルクリックでその月の入力表 / ドラッグでポケットへ */}
                  <ObjectView
                    type={STAFF_SHIFT_WISH_SHEET_VIEW_TYPE}
                    url={shiftWishUrl(m.period)}
                    label={`${staff.name}のシフト希望（${m.period.label}）`}
                    openingPosition="bubble-side-right"
                    fullWidth
                  >
                    <span
                      className={`e-wish-month is-${m.status}`}
                      title={`ダブルクリックで${m.period.label}の入力表を開く`}
                    >
                      <span className="e-status-icon">
                        <ShiftWishStatusIcon status={m.status} />
                      </span>
                      <span className="e-wish-month-label">
                        {m.period.label}
                      </span>
                      <span className="e-wish-month-status">
                        {WISH_STATUS_LABEL[m.status]}
                        {m.status === "draft" && `・${m.filledDays}日ぶん`}
                        {m.status === "collected" &&
                          m.collectedAt &&
                          `・${collectedAtLabel(m.collectedAt)}`}
                      </span>
                    </span>
                  </ObjectView>
                </li>
              ))
            )}
          </ul>
        </section>
      )}

      {reviewSummaries.length > 0 && (
        <section className="e-section">
          {/* 振り返りは引き継いだ確定版（勤務表の前の期）のもの。期の呼び方で見出しにする */}
          <h4>{reviewSummaries[0].report.period.label}の振り返り</h4>
          <ul className="e-linked-reports">
            {reviewSummaries.map(({ report, score, compromises, busyDays, note }) => (
              <li key={report.id} className="e-linked-report">
                <div className="e-linked-report-head">
                  <ObjectView
                    object={report}
                    label={report.title}
                    draggable={false}
                    openingPosition="bubble-side-right"
                  >
                    <span className="e-linked-report-title">
                      <AssessmentIcon fontSize="inherit" className="e-icon-report" />
                      {report.title}
                    </span>
                  </ObjectView>
                  <span className="e-linked-report-score">スコア {score}</span>
                </div>
                {compromises.length > 0 && (
                  <div className="e-detail-block">
                    <span className="e-detail-label">
                      <HandshakeIcon fontSize="inherit" className="e-icon-compromise" /> 譲歩
                    </span>
                    <ul className="e-compromise-days">
                      {compromises.map((c, i) => {
                        const range = dayRangeLabel(c.dayKeys);
                        return (
                          <li key={i}>
                            <span className="e-compromise-tag">{c.label}</span>
                            {range && <span className="e-compromise-range">{range}: </span>}
                            {c.message}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
                {busyDays.length > 0 && (
                  <div className="e-detail-block">
                    <span className="e-detail-label">
                      <LocalFireDepartmentIcon fontSize="inherit" className="e-icon-busy" /> 繁忙日対応
                    </span>
                    <ul className="e-busy-days">
                      {busyDays.map((day) => (
                        <li key={day.dayKey}>
                          {dayLabel(day.dayKey)}（必要{day.requiredCount}人）
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {note && (
                  <div className="e-detail-block">
                    <span className="e-detail-label">配慮メモ</span>
                    <p className="e-linked-report-note">{note}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </StyledStaffDetail>
  );
};

const StyledStaffDetail = styled.div`
  padding: 16px;

  .e-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
    padding-bottom: 16px;
    border-bottom: 1px solid #eee;
  }

  .e-avatar {
    font-size: 48px;
    color: #666;
  }

  .e-title {
    flex: 1;
  }

  .e-name {
    margin: 0;
    font-size: 1.25em;
  }

  .e-section {
    margin-bottom: 16px;

    h4 {
      margin: 0 0 8px 0;
      font-size: 0.9em;
      color: #666;
      border-bottom: 1px solid #eee;
      padding-bottom: 4px;
    }
  }

  /* 役割・責任の説明（責任者は勤務表ごとに決めるので、ここでは選ばない） */
  .e-profile-note {
    margin: 0 0 4px;
    font-size: 0.8em;
    color: #78909c;
  }

  .e-dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 12px;
    margin: 0;

    dt {
      color: #666;
      font-size: 0.9em;
    }

    dd {
      margin: 0;
    }

    .e-dept-row {
      display: flex;
      align-items: center;
      gap: 4px;

      .e-dept-label {
        flex: 1;
        color: #3949ab;
      }
    }
  }

  .e-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .e-tag {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px 8px;
    border-radius: 12px;
    background: #f3e5f5;
    font-size: 0.9em;
  }

  .e-tag-emoji {
    font-size: 1.1em;
  }

  .e-tag-label {
    font-size: 0.85em;
    color: #666;
  }

  .e-tag-remove {
    all: unset;
    cursor: pointer;
    margin-left: 2px;
    color: #999;
    font-size: 0.85em;
    &:hover {
      color: #d32f2f;
    }
  }

  .e-tag-add-btn {
    color: #9e9e9e;
    &:hover {
      color: #1976d2;
    }
  }

  .e-tag-form {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    margin-top: 8px;
  }

  .e-affinities {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .e-affinity {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 12px;
    font-size: 0.9em;
    &.is-repulsion {
      background: #ffebee;
      color: #c62828;
    }
    &.is-attraction {
      background: #e3f2fd;
      color: #1565c0;
    }
  }

  .e-affinity-kind {
    font-weight: bold;
    font-size: 0.85em;
  }

  .e-affinity-name {
    font-weight: 500;
  }

  .e-affinity-reason {
    font-size: 0.8em;
    color: #888;
  }

  .e-affinity-remove {
    all: unset;
    cursor: pointer;
    margin-left: 2px;
    color: #999;
    font-size: 0.85em;
    &:hover {
      color: #d32f2f;
    }
  }

  .e-affinity-add-btn {
    color: #9e9e9e;
    &:hover {
      color: #1976d2;
    }
  }

  .e-affinity-form {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    margin-top: 8px;
  }

  .e-wish-months {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;

    .e-empty {
      color: #999;
      font-size: 0.85em;
    }
  }

  /* ObjectView は <span role="button"> を描くので、行の体裁は span 側で作る */
  .e-wish-month {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    border: 1px solid #cfd8dc;
    border-radius: 6px;
    background: #fff;
    color: #37474f;
    font-size: 0.85em;
    padding: 4px 10px;
    cursor: pointer;
    text-align: left;

    &:hover {
      background: #eceff1;
      border-color: #90a4ae;
    }
    &.is-collected {
      background: #f1f8e9;
      border-color: #dcedc8;
    }
    &.is-draft {
      background: #fffdf5;
      border-color: #f2ead6;
    }

    .e-status-icon {
      display: inline-flex;
      color: #9e9e9e;
    }
    &.is-collected .e-status-icon {
      color: #558b2f;
    }
    &.is-draft .e-status-icon {
      color: #c8a415;
    }
    .e-wish-month-label {
      font-weight: bold;
    }
    .e-wish-month-status {
      margin-left: auto;
      font-size: 0.9em;
      color: #888;
    }
  }

  .e-linked-reports {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .e-linked-report {
    padding: 6px 0;
    border-bottom: 1px solid #f0f0f0;

    &:last-child {
      border-bottom: none;
    }
  }

  .e-linked-report-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .e-linked-report-title {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 0.85em;
    font-weight: bold;
    color: #8d6e00;
    cursor: pointer;
  }

  .e-icon-report {
    color: #f9a825;
  }

  .e-linked-report-score {
    margin-left: auto;
    font-size: 0.8em;
    font-weight: bold;
    color: #555;
    flex-shrink: 0;
  }

  .e-icon-compromise {
    color: #6d4c41;
  }

  .e-icon-busy {
    color: #e64a19;
  }

  .e-detail-block {
    margin-top: 6px;
  }

  .e-detail-label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.78em;
    font-weight: bold;
    color: #666;
    margin-bottom: 2px;
  }

  .e-compromise-days,
  .e-busy-days {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 0.8em;
    color: #555;

    li {
      padding: 2px 0;
    }
  }

  .e-compromise-tag {
    display: inline-block;
    border-radius: 4px;
    background: #efebe9;
    color: #6d4c41;
    font-size: 0.85em;
    padding: 0 5px;
    margin-right: 4px;
  }
  .e-compromise-range {
    color: #888;
  }

  .e-linked-report-note {
    margin: 0;
    font-size: 0.8em;
    color: #555;
    white-space: pre-wrap;
  }
`;
