import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { Day } from '@bublys-org/toki-model';
import { LeaveWallet } from '../domain/index.js';
import { LeaveWalletView, applyEntry } from './LeaveWalletView.js';
import { LeaveWalletListView } from './LeaveWalletListView.js';

const TODAY = Day.of(2026, 10, 20);

/** 財布を持って、画面からの操作をそのまま財布に当てる（feature 層の代わり） */
const Harness = () => {
  const [wallet, setWallet] = useState(() => LeaveWallet.open({ staffId: 's1' }));
  const [seq, setSeq] = useState(0);
  const next = () => {
    setSeq((n) => n + 1);
    return `id-${seq}`;
  };
  return (
    <LeaveWalletView
      staffName="山田"
      wallet={wallet}
      today={TODAY}
      onRecord={(kind, input) => setWallet(applyEntry(wallet, kind, input, next()))}
      onRemove={(kind, e) => setWallet(wallet.cancel(kind, e.recordId))}
    />
  );
};

const BUTTON = { grant: '＋ 付与する', use: '− 使う' } as const;

/** 日・日数・時間を入れる（まだ押さない） */
const fill = (kind: string, date: string, days: string, hours: string) => {
  const section = within(screen.getByRole('region', { name: kind }));
  const [dayInput, hourInput] = section.getAllByRole('spinbutton');
  fireEvent.change(section.getByLabelText('日付'), { target: { value: date } });
  fireEvent.change(dayInput, { target: { value: days } });
  fireEvent.change(hourInput, { target: { value: hours } });
  return section;
};
const enter = (kind: string, direction: 'grant' | 'use', date: string, days: string, hours: string) => {
  const button = fill(kind, date, days, hours).getByRole('button', { name: BUTTON[direction] });
  fireEvent.click(button);
};

/** 表の行（見出しを除く）の文字 */
const rowsOf = (kind: string) =>
  within(kindSection(kind)).getAllByRole('row').slice(1).map((r) => r.textContent);

const kindSection = (kind: string) => screen.getByRole('region', { name: kind });

describe('LeaveWalletView（おやすみ財布）', () => {
  test('付与すると残高が増え、使うと繰り下がって減る', () => {
    render(<Harness />);
    expect(kindSection('代休').textContent).toContain('残り 0日');

    enter('代休', 'grant', '2026-10-12', '1', '0');
    expect(kindSection('代休').textContent).toContain('残り 1日');
    // 代休は 8 週間後に失効する
    expect(kindSection('代休').textContent).toContain('2026/12/7 に失効');

    enter('代休', 'use', '2026-10-20', '0', '2');
    expect(kindSection('代休').textContent).toContain('残り 6時間');
    // 年休の欄は動かない
    expect(kindSection('年休').textContent).toContain('残り 0日');
  });

  test('足りないぶんは不足として出て、使用を取り消すと消える', () => {
    render(<Harness />);
    enter('代休', 'grant', '2026-10-12', '1', '0');
    enter('代休', 'use', '2026-10-20', '1', '2');
    expect(kindSection('代休').textContent).toContain('不足 2時間');

    fireEvent.click(within(kindSection('代休')).getByLabelText('2026/10/20 の使用を取り消す'));
    expect(kindSection('代休').textContent).not.toContain('不足');
    expect(kindSection('代休').textContent).toContain('残り 1日');
  });

  test('付与・使用・失効が、起きた順に 1 本の表に並ぶ', () => {
    render(<Harness />);
    enter('代休', 'use', '2026-10-20', '0', '2');
    enter('代休', 'grant', '2026-10-12', '1', '0');
    const rows = rowsOf('代休');
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain('付与');
    expect(rows[1]).toContain('−2時間');
    expect(rows[2]).toContain('より後'); // 今日の区切り
    expect(rows[3]).toContain('失効');
    expect(rows[3]).toContain('−6時間');
  });

  test('外から渡された行は、ここでは取り消せない', () => {
    const wallet = LeaveWallet.open({ staffId: 's1' }).replaceFrom('store:2026-10', [
      { kind: 'annual', direction: 'use', days: 1, day: TODAY, reason: '2026年10月の勤務表（年休）' },
    ]);
    render(<LeaveWalletView staffName="山田" wallet={wallet} today={TODAY} onRemove={vi.fn()} />);
    expect(rowsOf('年休')[0]).toContain('2026年10月の勤務表（年休）');
    expect(within(kindSection('年休')).queryByLabelText(/を取り消す/)).toBeNull();
  });

  test('ボタンに触れているあいだは、結果が残りと試しの行に映るだけで記録はされない', () => {
    render(<Harness />);
    enter('代休', 'grant', '2026-10-12', '2', '0');
    expect(kindSection('代休').textContent).not.toContain('試し');

    const useButton = fill('代休', '2026-10-20', '0', '4').getByRole('button', { name: BUTTON.use });
    expect(kindSection('代休').textContent).not.toContain('試し');
    fireEvent.mouseEnter(useButton);
    expect(kindSection('代休').textContent).toContain('残り 2日 → 1日4時間');
    const draft = rowsOf('代休').filter((r) => r?.includes('試し'));
    expect(draft).toHaveLength(1);
    expect(draft[0]).toContain('−4時間');

    fireEvent.mouseLeave(useButton);
    expect(kindSection('代休').textContent).toContain('残り 2日');
    expect(kindSection('代休').textContent).not.toContain('→');
    expect(kindSection('代休').textContent).not.toContain('試し');
  });

  test('★ 試しているあいだも、場所を取るのは元の表のまま（ボタンが逃げて震えない）', () => {
    render(<Harness />);
    const settled = () => kindSection('代休').querySelector('.e-settled') as HTMLElement;
    const before = settled().innerHTML;
    fireEvent.mouseEnter(fill('代休', '2026-10-12', '1', '0').getByRole('button', { name: BUTTON.grant }));
    expect(settled().innerHTML).toBe(before);
    expect(kindSection('代休').querySelector('.e-tried')?.textContent).toContain('試し');
  });

  test('量が 0 のあいだは、どちらも押せない', () => {
    render(<Harness />);
    const section = fill('年休', '2026-10-20', '0', '0');
    expect(section.getByRole('button', { name: BUTTON.grant })).toHaveProperty('disabled', true);
    expect(section.getByRole('button', { name: BUTTON.use })).toHaveProperty('disabled', true);
  });
});

describe('LeaveWalletListView（全員の一覧）', () => {
  test('代休は残っている粒だけ、年休は数字。読めていない人を「なし」と言わない', () => {
    const wallet = LeaveWallet.open({ staffId: 's1' })
      .grant('compensatory', { id: 'c', amount: { days: 2 }, grantedOn: Day.of(2026, 10, 12), reason: '' })
      .use('compensatory', { id: 'u', amount: { days: 1 }, usedOn: TODAY });
    render(
      <LeaveWalletListView
        today={TODAY}
        walletUrl={(id) => `x/${id}`}
        rows={[
          { staffId: 's1', staffName: '山田', wallet },
          { staffId: 's2', staffName: '佐藤', wallet: undefined },
        ]}
      />
    );
    const [, first, second] = screen.getAllByRole('row');
    expect(first.querySelectorAll('.e-grain')).toHaveLength(1);
    expect(first.textContent).toContain('うち1日は 12/6 まで・あと47日');
    expect(first.textContent).toContain('なし'); // 年休
    expect(second.textContent).toContain('読み込み中');
    expect(second.textContent).not.toContain('なし');
  });
});
