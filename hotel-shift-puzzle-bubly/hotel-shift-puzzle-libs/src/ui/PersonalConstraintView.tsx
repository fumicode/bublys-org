'use client';

import { FC, useState, useRef, useCallback, useEffect } from "react";
import styled from "styled-components";
import { Switch } from "@mui/material";
import type { PersonalConstraintSpec } from "./constraint-icons/personalConstraintSpecs.js";

type StaffEntry = {
  id: string;
  name: string;
};

type Tab = "default" | "personal";

type PersonalConstraintViewProps = {
  spec: PersonalConstraintSpec;
  enabled: boolean;
  defaultValue: string;
  overrideOf: (staffId: string) => string | undefined;
  staff?: StaffEntry[];
  onCommit?: {
    setEnabled: (v: boolean) => void;
    setDefault: (choiceKey: string) => void;
    setOverride: (staffId: string, choiceKey: string | undefined) => void;
  };
};

type DragState = {
  staffId: string;
  staffName: string;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  started: boolean;
};

const DRAG_THRESHOLD = 4;

export const PersonalConstraintView: FC<PersonalConstraintViewProps> = ({
  spec,
  enabled,
  defaultValue,
  overrideOf,
  staff,
  onCommit,
}) => {
  const hasStaff = staff && staff.length > 0;
  const [tab, setTab] = useState<Tab>("default");
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hoverRow, setHoverRow] = useState<string | null>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const overrideCount = hasStaff
    ? staff.filter((s) => overrideOf(s.id) !== undefined).length
    : 0;

  const handlePointerDown = useCallback(
    (staffId: string, staffName: string, e: React.PointerEvent) => {
      if (!onCommit) return;
      e.preventDefault();
      e.stopPropagation();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      setDrag({
        staffId,
        staffName,
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        started: false,
      });
    },
    [onCommit]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const started = drag.started || Math.abs(dx) + Math.abs(dy) > DRAG_THRESHOLD;
      setDrag({ ...drag, currentX: e.clientX, currentY: e.clientY, started });

      if (started) {
        let found: string | null = null;
        for (const [value, el] of rowRefs.current) {
          const rect = el.getBoundingClientRect();
          if (
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom
          ) {
            found = value;
            break;
          }
        }
        setHoverRow(found);
      }
    },
    [drag]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!drag || !onCommit) {
        setDrag(null);
        setHoverRow(null);
        return;
      }
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);

      if (drag.started && hoverRow !== null) {
        const newOverride = hoverRow === defaultValue ? undefined : hoverRow;
        onCommit.setOverride(drag.staffId, newOverride);
      }
      setDrag(null);
      setHoverRow(null);
    },
    [drag, hoverRow, defaultValue, onCommit]
  );

  useEffect(() => {
    if (!drag) return;
    const cancel = () => {
      setDrag(null);
      setHoverRow(null);
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [drag]);

  const staffByChoice = hasStaff
    ? spec.choices.map((choice) => ({
        choice,
        members: staff.filter(
          (s) => (overrideOf(s.id) ?? defaultValue) === choice.value
        ),
      }))
    : [];

  const setRowRef = useCallback(
    (value: string) => (el: HTMLDivElement | null) => {
      if (el) rowRefs.current.set(value, el);
      else rowRefs.current.delete(value);
    },
    []
  );

  return (
    <StyledContainer>
      <div
        onPointerMove={drag ? handlePointerMove : undefined}
        onPointerUp={drag ? handlePointerUp : undefined}
        style={{ display: "contents" }}
      >
      {hasStaff && (
        <div className="e-tabs">
          <button
            type="button"
            className={`e-tab${tab === "default" ? " is-active" : ""}`}
            onClick={() => setTab("default")}
          >
            全体
          </button>
          <button
            type="button"
            className={`e-tab${tab === "personal" ? " is-active" : ""}`}
            onClick={() => setTab("personal")}
          >
            個人別
            {overrideCount > 0 && (
              <span className="e-badge">{overrideCount}</span>
            )}
          </button>
        </div>
      )}

      {(tab === "default" || !hasStaff) && (
        <div className="e-panel">
          <div className="e-toggle-row">
            {onCommit ? (
              <label className="e-switch">
                <Switch
                  size="small"
                  checked={enabled}
                  onChange={(e) => onCommit.setEnabled(e.target.checked)}
                />
                <span>{spec.label}</span>
              </label>
            ) : (
              <p className="e-description">
                {spec.describe(enabled, defaultValue)}
              </p>
            )}
          </div>

          <div className="e-default-section">
            <span className="e-section-label">既定値</span>
            <div className="e-choices">
              {spec.choices.map((choice) => (
                <label
                  key={choice.value}
                  className={`e-choice${choice.value === defaultValue ? " is-selected" : ""}`}
                >
                  <input
                    type="radio"
                    name={`${spec.key}-default`}
                    value={choice.value}
                    checked={choice.value === defaultValue}
                    disabled={!onCommit}
                    onChange={() => onCommit?.setDefault(choice.value)}
                  />
                  <span className="e-choice-label">{choice.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "personal" && hasStaff && (
        <div className="e-panel e-panel-personal">
          {staffByChoice.map(({ choice, members }) => (
            <div
              key={choice.value}
              ref={setRowRef(choice.value)}
              className={`e-row${hoverRow === choice.value && drag?.started ? " is-drag-over" : ""}${choice.value === defaultValue ? " is-default" : ""}`}
            >
              <div className="e-row-header">
                <span className="e-row-label">{choice.label}</span>
                {choice.value === defaultValue && (
                  <span className="e-row-default">既定</span>
                )}
                <span className="e-row-count">{members.length}名</span>
              </div>
              <div className="e-row-members">
                {members.length === 0 ? (
                  <span className="e-row-empty">ドラッグで移動</span>
                ) : (
                  members.map((s) => {
                    const isOverridden = overrideOf(s.id) !== undefined;
                    const isDragging = drag?.started && drag.staffId === s.id;
                    return (
                      <span
                        key={s.id}
                        className={`e-staff-chip${isOverridden ? " is-overridden" : ""}${isDragging ? " is-dragging" : ""}`}
                        title={
                          isOverridden
                            ? `${s.name}（個別設定）— ドラッグで移動`
                            : `${s.name}（既定のまま）— ドラッグで移動`
                        }
                        onPointerDown={
                          onCommit
                            ? (e) => handlePointerDown(s.id, s.name, e)
                            : undefined
                        }
                      >
                        {s.name}
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          ))}

          {drag?.started && (
            <div
              className="e-drag-ghost"
              style={{
                left: drag.currentX,
                top: drag.currentY,
              }}
            >
              {drag.staffName}
            </div>
          )}
        </div>
      )}
      </div>
    </StyledContainer>
  );
};

const StyledContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  position: relative;

  .e-tabs {
    display: flex;
    border-bottom: 1px solid #e0e0e0;
    flex-shrink: 0;
  }

  .e-tab {
    flex: 1;
    padding: 8px 12px;
    border: none;
    background: #fafafa;
    color: #78909c;
    font-size: 0.85em;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    transition: all 0.15s;

    &.is-active {
      background: #fff;
      color: #1565c0;
      border-bottom: 2px solid #1565c0;
    }

    &:not(.is-active):hover {
      background: #f0f0f0;
    }
  }

  .e-badge {
    font-size: 0.75em;
    background: #e3f2fd;
    color: #1565c0;
    padding: 1px 5px;
    border-radius: 8px;
    font-weight: 700;
  }

  .e-panel {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex: 1;
    overflow-y: auto;
  }

  .e-panel-personal {
    gap: 8px;
  }

  .e-toggle-row {
    text-align: center;
  }

  .e-description {
    margin: 0;
    font-size: 0.9em;
    color: #455a64;
  }

  .e-switch {
    display: flex;
    align-items: center;
    gap: 2px;
    font-size: 0.85em;
    color: #555;
    justify-content: center;
  }

  .e-default-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .e-section-label {
    font-size: 0.78em;
    font-weight: 700;
    color: #607d8b;
  }

  .e-choices {
    display: flex;
    gap: 8px;
  }

  .e-choice {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 6px 10px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 0.88em;
    color: #546e7a;
    border: 1px solid #e0e0e0;
    transition: all 0.15s;

    &.is-selected {
      background: #e3f2fd;
      border-color: #42a5f5;
      color: #1565c0;
      font-weight: 600;
    }

    input[type="radio"] {
      margin: 0;
    }
  }

  .e-row {
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 8px;
    min-height: 56px;
    transition: all 0.15s;

    &.is-default {
      border-color: #c8e6c9;
      background: #fafff9;
    }

    &.is-drag-over {
      border-color: #42a5f5;
      background: #e3f2fd;
    }
  }

  .e-row-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
  }

  .e-row-label {
    font-size: 0.82em;
    font-weight: 700;
    color: #455a64;
  }

  .e-row-default {
    font-size: 0.7em;
    color: #43a047;
    background: #e8f5e9;
    padding: 1px 5px;
    border-radius: 4px;
    font-weight: 600;
  }

  .e-row-count {
    font-size: 0.72em;
    color: #90a4ae;
    margin-left: auto;
  }

  .e-row-members {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    min-height: 24px;
  }

  .e-row-empty {
    font-size: 0.78em;
    color: #bdbdbd;
    font-style: italic;
    padding: 2px;
  }

  .e-staff-chip {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 12px;
    font-size: 0.8em;
    background: #fff;
    border: 1px solid #e0e0e0;
    color: #546e7a;
    cursor: grab;
    user-select: none;
    touch-action: none;
    transition: all 0.12s;

    &:active {
      cursor: grabbing;
    }

    &:hover {
      border-color: #90a4ae;
      background: #f5f5f5;
    }

    &.is-overridden {
      border-color: #42a5f5;
      background: #e3f2fd;
      color: #1565c0;
      font-weight: 600;
    }

    &.is-dragging {
      opacity: 0.3;
    }
  }

  .e-drag-ghost {
    position: fixed;
    pointer-events: none;
    transform: translate(-50%, -50%);
    padding: 2px 10px;
    border-radius: 12px;
    font-size: 0.8em;
    background: #e3f2fd;
    border: 1px solid #42a5f5;
    color: #1565c0;
    font-weight: 600;
    white-space: nowrap;
    z-index: 9999;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  }
`;
