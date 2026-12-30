'use client';

import { FC, Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { Day } from "@bublys-org/toki-model";
import { ObjectView } from "@bublys-org/bubbles-ui";
import CloseIcon from "@mui/icons-material/Close";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import {
  LEAVE_KINDS,
  type DayHourParts,
  type LeaveDirection,
  type LeaveKind,
  type LeaveLedgerEntry,
  type LeaveWallet,
} from "../domain/index.js";
import { VIOLATION } from "./schedule-grid/cellSymbols.js";
import { LEAVE_KIND_LABEL, shortDay } from "./leaveWords.js";
import { LEAVE_WALLET_WORLD_LINE_VIEW_TYPE } from "./viewObjectTypes.js";

/** 手で入れる増減 */
export type LeaveEntryInput = {
  direction: LeaveDirection;
  amount: DayHourParts;
  day: Day;
  reason: string;
};

type LeaveWalletViewProps = {
  staffName: string;
  wallet: LeaveWallet;
  /** 残高を出す日（今日）。残高は「その日に使えるぶん」なので日が要る */
  today: Day;
  /** 財布の世界線（経緯）のバブルの URL。渡すと開く口が出る */
  worldLineUrl?: string;
  /** 世界線で過去の時点に戻っている */
  isPast?: boolean;
  onRecord?: (kind: LeaveKind, input: LeaveEntryInput) => void;
  /** 手で入れた記録を取り消す（外から渡された行には口を出さない。直すのは出どころの側） */
  onRemove?: (kind: LeaveKind, entry: LeaveLedgerEntry) => void;
};

/** おやすみ財布 ── 年休・代休ごとに、増減を起きた順の 1 本の表で見せる（計算は財布がする） */
export const LeaveWalletView: FC<LeaveWalletViewProps> = ({
  staffName,
  wallet,
  today,
  worldLineUrl,
  isPast,
  onRecord,
  onRemove,
}) => (
  <StyledWallet>
    <h3 className="e-title">
      <AccountBalanceWalletIcon fontSize="small" />
      {staffName}のおやすみ財布
      {worldLineUrl && (
        <ObjectView
          type={LEAVE_WALLET_WORLD_LINE_VIEW_TYPE}
          url={worldLineUrl}
          label={`${staffName}のおやすみ財布の世界線`}
          openingPosition="bubble-side-bottom"
        >
          <span className="e-history" title="ダブルクリックで、残高が変わった経緯（世界線）を開く">
            🌐 世界線ビュー
          </span>
        </ObjectView>
      )}
    </h3>
    <p className="e-asof">残高は {today.label} に使えるぶん</p>
    {isPast && (
      <p className="e-past" role="status">
        前の時点の財布を見ています（Ctrl/Cmd+Shift+Z で進む）。ここで記録すると、世界線が枝分かれします
      </p>
    )}
    {LEAVE_KINDS.map((kind) => (
      <KindSection
        key={kind}
        kind={kind}
        wallet={wallet}
        today={today}
        onRecord={onRecord}
        onRemove={onRemove && ((entry) => onRemove(kind, entry))}
      />
    ))}
  </StyledWallet>
);

type KindSectionProps = {
  kind: LeaveKind;
  wallet: LeaveWallet;
  today: Day;
  onRecord?: LeaveWalletViewProps["onRecord"];
  onRemove?: (entry: LeaveLedgerEntry) => void;
};

const ENTRY_LABEL: Record<LeaveLedgerEntry["type"], string> = {
  grant: "付与",
  use: "使用",
  expire: "失効",
};

/** 1 種類ぶん。増減を起きた順の 1 本の表で見せ、その下で手で入れる */
const KindSection: FC<KindSectionProps> = ({ kind, wallet, today, onRecord, onRemove }) => {
  const label = LEAVE_KIND_LABEL[kind];
  const [draft, setDraft] = useState<LeaveEntryInput | undefined>();
  // 試すのは、本番と同じメソッドを呼んで保存しないだけ。ボタンに触れているあいだ、その増減が表に試しの行として出る
  const tried = useMemo(() => draft && applyEntry(wallet, kind, draft, DRAFT_ID), [wallet, kind, draft]);
  const shown = tried ?? wallet;
  const shortage = shown.shortage(kind);
  const now = wallet.balanceOn(kind, today).label;
  const then = shown.balanceOn(kind, today).label;

  return (
    <section className="e-kind" aria-label={label}>
      <header className="e-kind-head">
        <h4>{label}</h4>
        <span className="e-balance" title={`${today.label} に使える${label}`}>
          残り <strong>{now}</strong>
          {tried && now !== then && (
            <>
              {" → "}
              <strong>{then}</strong>
            </>
          )}
        </span>
        {!shortage.isZero && <span className="e-shortage">不足 {shortage.label}</span>}
        <span className="e-rule">失効：付与から{wallet.validFor(kind).label}</span>
      </header>

      {/* 試しているあいだも、場所を取るのは元の表。試しの表は同じ枠の中に重ねる */}
      <div className="e-ledger">
        <div className={tried ? "e-settled is-covered" : "e-settled"} aria-hidden={tried ? true : undefined}>
          <Ledger ledger={wallet.ledger(kind)} today={today} onRemove={onRemove} />
        </div>
        {tried && <TriedLedger ledger={tried.ledger(kind)} today={today} />}
      </div>
      {onRecord && (
        <EntryForm today={today} onDraft={setDraft} onSubmit={(input) => onRecord(kind, input)} />
      )}
    </section>
  );
};

const DRAFT_ID = "draft";

/** 入れた増減を財布に当てる（試すときも、記録するときも同じ） */
export const applyEntry = (
  wallet: LeaveWallet,
  kind: LeaveKind,
  { direction, amount, day, reason }: LeaveEntryInput,
  id: string
): LeaveWallet =>
  direction === "grant"
    ? wallet.grant(kind, { id, amount, grantedOn: day, reason })
    : wallet.use(kind, { id, amount, usedOn: day, reason });

/**
 * 試しの表。
 *
 * ルール：**試しているあいだ、箱の大きさは変えない。** 行が増えて箱が伸びると、触れているボタンが
 * マウスの下から逃げ、試しが消えてまた戻る（画面が震える）。だから元の表の枠に重ね、
 * 入りきらないときは試しの行が見える所まで送る。
 */
const TriedLedger: FC<{ ledger: readonly LeaveLedgerEntry[]; today: Day }> = ({ ledger, today }) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const row = box?.querySelector<HTMLElement>("tr.is-draft");
    if (box && row) box.scrollTop = Math.max(0, row.offsetTop + row.offsetHeight - box.clientHeight);
  }, [ledger]);
  return (
    <div ref={ref} className="e-tried">
      <Ledger ledger={ledger} today={today} />
    </div>
  );
};

/** 増減の記録。上から読むと、残高の棒の伸び縮みがそのまま経緯になる */
const Ledger: FC<{
  ledger: readonly LeaveLedgerEntry[];
  today: Day;
  onRemove?: (entry: LeaveLedgerEntry) => void;
}> = ({ ledger, today, onRemove }) => {
  // 棒の長さは、この種類でいちばん多かったときの残高を端にそろえる
  const max = Math.max(1, ...ledger.map((e) => Math.max(e.before.totalMinutes, e.after.totalMinutes)));
  const firstFuture = ledger.findIndex((e) => today.isBefore(e.day));
  return (
    <table className="e-table">
      <thead>
        <tr>
          <th>日</th>
          <th>できごと</th>
          <th className="is-number">増減</th>
          <th>残高</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {ledger.length === 0 && (
          <tr>
            <td colSpan={5} className="e-empty">まだ増減がありません</td>
          </tr>
        )}
        {ledger.map((entry, i) => (
          <Fragment key={`${entry.type}:${entry.recordId}`}>
            {i === firstFuture && (
              <tr className="e-today">
                <td colSpan={5}>ここから先は {shortDay(today)} より後</td>
              </tr>
            )}
            <LedgerRow
              entry={entry}
              max={max}
              isFuture={firstFuture !== -1 && i >= firstFuture}
              onRemove={onRemove}
            />
          </Fragment>
        ))}
      </tbody>
    </table>
  );
};

const LedgerRow: FC<{
  entry: LeaveLedgerEntry;
  max: number;
  isFuture: boolean;
  onRemove?: (entry: LeaveLedgerEntry) => void;
}> = ({ entry, max, isFuture, onRemove }) => {
  const what = ENTRY_LABEL[entry.type];
  const day = shortDay(entry.day);
  // 手で入れた記録だけ取り消せる。外から渡された行は出どころで、失効は付与で決まる
  const isDraft = entry.recordId === DRAFT_ID;
  const removable = onRemove && !isDraft && entry.type !== "expire" && entry.source === undefined;
  return (
    <tr className={[isFuture && "is-future", isDraft && "is-draft"].filter(Boolean).join(" ") || undefined}>
      <td>{day}</td>
      <td className="e-event">
        {what}
        {isDraft && <span className="e-draft">試し</span>}
        {entry.reason && <span className="e-reason">{entry.reason}</span>}
        {entry.expiresOn && <span className="e-reason">{shortDay(entry.expiresOn)} に失効</span>}
      </td>
      <td className="is-number">
        {entry.type === "grant" ? "＋" : "−"}
        {entry.amount.label}
        {!entry.shortage.isZero && <span className="e-shortage">{entry.shortage.label} 不足</span>}
      </td>
      <td>
        <BalanceBar entry={entry} max={max} />
      </td>
      <td>
        {removable && (
          <button
            type="button"
            className="e-remove"
            aria-label={`${day} の${what}を取り消す`}
            onClick={() => onRemove(entry)}
          >
            <CloseIcon fontSize="inherit" />
          </button>
        )}
      </td>
    </tr>
  );
};

/**
 * 残高の棒。塗り＝動いた後の残高（増えたぶんは濃く）、枠だけ＝減ったぶん。
 * 行を上から見ると、残高の増え減りがそのまま形になる。
 */
const BalanceBar: FC<{ entry: LeaveLedgerEntry; max: number }> = ({ entry, max }) => {
  const before = entry.before.totalMinutes;
  const after = entry.after.totalMinutes;
  const widthOf = (minutes: number) => ({ width: `${(minutes / max) * 100}%` });
  return (
    <div className="e-bar" title={`${entry.before.label} → ${entry.after.label}`}>
      <div className="e-track" aria-hidden>
        <span className="e-kept" style={widthOf(Math.min(before, after))} />
        <span className={after > before ? "e-added" : "e-lost"} style={widthOf(Math.abs(after - before))} />
      </div>
      <span className="e-after">{entry.after.label}</span>
    </div>
  );
};

/** 日・量・理由（付与か使用かは、押すボタンで決まる） */
type EntryDraft = Omit<LeaveEntryInput, "direction">;

type EntryFormProps = {
  today: Day;
  /** ボタンに触れているあいだの増減（触れていない・まだ入れられない形なら undefined）。表に試しの行として映すため */
  onDraft: (input: LeaveEntryInput | undefined) => void;
  onSubmit: (input: LeaveEntryInput) => void;
};

const DIRECTIONS: readonly { direction: LeaveDirection; label: string }[] = [
  { direction: "grant", label: "＋ 付与する" },
  { direction: "use", label: "− 使う" },
];

/**
 * 増減を手で入れる 1 行（日・量・理由）。付与と使用はボタンで分ける。
 * ボタンに触れているあいだ（ホバー・フォーカス）、押したらどうなるかが上の表に映る。
 */
const EntryForm: FC<EntryFormProps> = ({ today, onDraft, onSubmit }) => {
  const [date, setDate] = useState(today.notation);
  const [days, setDays] = useState("1");
  const [hours, setHours] = useState("0");
  const [reason, setReason] = useState("");
  const [pointed, setPointed] = useState<LeaveDirection | undefined>();

  const entry = useMemo<EntryDraft | undefined>(() => {
    const day = dayFromInput(date);
    const d = wholeNumber(days);
    const h = wholeNumber(hours);
    if (!day || d === undefined || h === undefined || d + h === 0) return undefined;
    return { amount: { days: d, hours: h }, day, reason: reason.trim() };
  }, [date, days, hours, reason]);
  useEffect(
    () => onDraft(entry && pointed ? { ...entry, direction: pointed } : undefined),
    [entry, pointed, onDraft]
  );

  return (
    <form className="e-form" onSubmit={(e) => e.preventDefault()}>
      <input type="date" value={date} aria-label="日付" onChange={(e) => setDate(e.target.value)} />
      <label>
        <input type="number" min={0} step={1} value={days} onChange={(e) => setDays(e.target.value)} />日
      </label>
      <label>
        <input type="number" min={0} step={1} value={hours} onChange={(e) => setHours(e.target.value)} />
        時間
      </label>
      <input
        type="text"
        className="e-reason-input"
        aria-label="理由"
        placeholder="理由（例：10/12 の休日出勤）"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <span className="e-actions">
        {DIRECTIONS.map(({ direction, label }) => (
          <button
            key={direction}
            type="button"
            disabled={!entry}
            onMouseEnter={() => setPointed(direction)}
            onMouseLeave={() => setPointed(undefined)}
            onFocus={() => setPointed(direction)}
            onBlur={() => setPointed(undefined)}
            onClick={() => {
              if (!entry) return;
              onSubmit({ ...entry, direction });
              setReason("");
              // 押した直後は試しの行を消す（記録された行と二重に見えるため）
              setPointed(undefined);
            }}
          >
            {label}
          </button>
        ))}
      </span>
    </form>
  );
};

/** 日付入力欄の値（"2026-10-12"）を日に。読めなければ undefined */
function dayFromInput(value: string): Day | undefined {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return undefined;
  try {
    return Day.of(Number(m[1]), Number(m[2]), Number(m[3]));
  } catch {
    return undefined;
  }
}

/** 0 以上の整数だけを読む（空欄は 0）。それ以外は undefined */
function wholeNumber(value: string): number | undefined {
  if (value.trim() === "") return 0;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}

const StyledWallet = styled.div`
  padding: 12px 16px 16px;
  min-width: 440px;
  font-size: 13px;
  color: #263238;

  .e-title {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 15px;
  }

  .e-asof {
    margin: 2px 0 0;
    color: #78909c;
    font-size: 12px;
  }

  .e-kind {
    margin-top: 14px;
    padding-top: 10px;
    border-top: 1px solid #eceff1;
  }

  /* 試しで文字が増えても、折り返して高くなったり、箱を広げたりしない */
  .e-kind-head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    width: 0;
    min-width: 100%;
    white-space: nowrap;

    h4 {
      margin: 0;
      font-size: 14px;
    }
  }

  .e-balance strong {
    font-size: 16px;
  }

  /* 赤は「制約に反している」だけに使う（シンボル辞書）。不足はそれに当たる */
  .e-shortage {
    margin-left: 6px;
    color: ${VIOLATION};
    font-weight: 600;
  }

  .e-rule {
    min-width: 0;
    margin-left: auto;
    overflow: hidden;
    text-overflow: ellipsis;
    color: #90a4ae;
    font-size: 11px;
  }

  .e-form button {
    padding: 2px 10px;
    border: 1px solid #90a4ae;
    border-radius: 4px;
    background: #fff;
    font: inherit;
    cursor: pointer;

    &:disabled {
      color: #b0bec5;
      border-color: #cfd8dc;
      cursor: default;
    }
  }

  .e-ledger {
    position: relative;
    margin-top: 8px;
  }

  /* 見えなくても場所は取り続ける */
  .e-settled.is-covered {
    visibility: hidden;
  }

  .e-tried {
    position: absolute;
    inset: 0;
    overflow: hidden;

    th {
      position: sticky;
      top: 0;
      background: #fff;
    }
  }

  .e-table {
    width: 100%;
    border-collapse: collapse;

    th,
    td {
      padding: 3px 4px;
      border-bottom: 1px solid #eceff1;
      text-align: left;
      white-space: nowrap;
    }

    th {
      color: #90a4ae;
      font-size: 11px;
      font-weight: 500;
    }

    .is-number {
      text-align: right;
    }

    /* まだ起きていない行（先の失効・これからの休み）は淡く */
    tr.is-future td {
      color: #90a4ae;
    }

    tr.is-future .e-track {
      opacity: 0.5;
    }

    /* 入れている途中の増減（まだ記録していない） */
    tr.is-draft td {
      background: #fff8e1;
    }

    tr.e-today td {
      padding: 2px 6px;
      background: #f5f7f8;
      color: #78909c;
      font-size: 11px;
    }
  }

  .e-history {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    color: #607d8b;
    font-size: 12px;
    font-weight: 400;
  }

  .e-past {
    margin: 6px 0 0;
    padding: 4px 8px;
    border-left: 3px solid #90a4ae;
    background: #f5f7f8;
    font-size: 12px;
  }

  .e-draft {
    margin-left: 6px;
    padding: 0 4px;
    border-radius: 3px;
    background: #ffe082;
    font-size: 11px;
  }

  .e-reason {
    margin-left: 6px;
    color: #78909c;
    font-size: 11px;
  }

  .e-bar {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .e-track {
    display: flex;
    gap: 2px;
    width: 96px;
    height: 10px;

    span {
      box-sizing: border-box;
      flex-shrink: 1;
      min-width: 0;
      border-radius: 2px;
    }
  }

  .e-kept {
    background: #86b6ef;
  }

  .e-added {
    background: #1c5cab;
  }

  .e-lost {
    border: 1px solid #86b6ef;
  }

  .e-after {
    font-variant-numeric: tabular-nums;
  }

  .e-empty {
    color: #b0bec5;
  }

  .e-remove {
    display: inline-flex;
    padding: 2px;
    border: none;
    border-radius: 3px;
    background: none;
    color: #90a4ae;
    cursor: pointer;

    &:hover {
      background: #eceff1;
      color: #37474f;
    }
  }

  .e-form {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;

    input,
    select {
      padding: 2px 4px;
      border: 1px solid #cfd8dc;
      border-radius: 4px;
      font: inherit;
    }

    input[type="number"] {
      width: 36px;
      margin-right: 2px;
    }

    .e-actions {
      display: flex;
      flex: none;
      gap: 6px;
    }

    .e-reason-input {
      flex: 1 1 160px;
      min-width: 0;
    }
  }
`;
