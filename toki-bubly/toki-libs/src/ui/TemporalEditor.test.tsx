import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import {
  Approximate, Day, Duration, Month, type TemporalObject, TimeOfDay, TimeRange,
} from '@bublys-org/toki-model';
import { TemporalEditor } from './TemporalEditor.js';

/** 段（粒度の名前）を探して、その中のボタンを押す */
const rowOf = (name: string) => {
  const row = screen.getAllByText(name).map((el) => el.closest('.e-row')).find(Boolean);
  if (!row) throw new Error(`段が無い: ${name}`);
  return within(row as HTMLElement);
};

const setup = (value: TemporalObject) => {
  const onChange = vi.fn<(next: TemporalObject) => void>();
  const onReject = vi.fn<(reason: string) => void>();
  render(<TemporalEditor value={value} onChange={onChange} onReject={onReject} />);
  const last = () => onChange.mock.calls.at(-1)?.[0].label;
  return { onChange, onReject, last };
};

describe('TemporalEditor（時間の値の調整）', () => {
  test('梯子の段は粒度。◀ ▶ はその粒度の歩幅でずらす（値の粒度は変わらない）', () => {
    const { last } = setup(Day.of(2026, 12, 18));
    fireEvent.click(rowOf('日').getByLabelText('日を1つ後へ'));
    expect(last()).toBe('2026年12月19日');
    fireEvent.click(rowOf('月').getByLabelText('月を1つ後へ'));
    expect(last()).toBe('2027年1月18日');
    fireEvent.click(rowOf('世紀').getByLabelText('世紀を1つ前へ'));
    expect(last()).toBe('1926年12月18日');
  });

  test('粒度を変えるのは段のボタン。こまかくすると最初の 1 つに着く', () => {
    const { last } = setup(Day.of(2026, 12, 18));
    fireEvent.click(rowOf('四半期').getByText('あらくする'));
    expect(last()).toBe('2026年第4四半期');
    fireEvent.click(rowOf('時').getByText('こまかくする'));
    expect(last()).toBe('2026年12月18日0時台');
  });

  test('月の中身は日が並ぶ（どれも掴める札）', () => {
    const { container } = render(
      <TemporalEditor value={Month.of(2026, 2)} onChange={() => undefined} />,
    );
    expect(container.querySelectorAll('.e-grid.is-calendar .e-cell')).toHaveLength(28);
    expect(container.querySelector('.e-cell [data-object-view]')).toBeTruthy();
  });

  test('日付なしの時刻：言っていない単位は「言う」まで持たない', () => {
    const { last } = setup(TimeOfDay.hours(23));
    fireEvent.click(rowOf('時').getByLabelText('時を1つ後へ'));
    expect(last()).toBe('翌日0時');
    fireEvent.click(rowOf('分').getByText('ここまで言う'));
    expect(last()).toBe('23時0分');
    expect(rowOf('分').getByLabelText('分を1つ後へ')).toHaveProperty('disabled', true);
  });

  test('長さ：成分ごとに増減する。言われた単位のまま', () => {
    const { last } = setup(Duration.minutes(90));
    fireEvent.click(rowOf('分').getByLabelText('分を1つ後へ'));
    expect(last()).toBe('91分');
    fireEvent.click(screen.getByText('繰り上げる'));
    expect(last()).toBe('1時間30分');
  });

  test('作れない値になる操作は、理由を渡して何も変えない', () => {
    const { onChange, onReject } = setup(TimeRange.of(Day.of(2026, 12, 18), Day.of(2026, 12, 18)));
    fireEvent.click(rowOf('終わり').getByLabelText('終わりを1つ前へ'));
    expect(onChange).not.toHaveBeenCalled();
    expect(onReject).toHaveBeenCalledWith(expect.stringContaining('区間の終わりは始まりより後'));
  });

  test('概算の中の値を調整しても、概算のまま', () => {
    const { last } = setup(Approximate.of(Duration.hours(3)));
    fireEvent.click(rowOf('時間').getByLabelText('時間を1つ後へ'));
    expect(last()).toBe('4時間ぐらい');
  });
});
