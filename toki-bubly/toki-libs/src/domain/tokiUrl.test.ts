import { describe, expect, test } from 'vitest';
import { Day, Duration, Instant, TimeOfDay, Uncertain } from '@bublys-org/toki-model';
import { temporalFromUrl, tokiUrl } from './tokiUrl.js';

describe('時間の値と url', () => {
  test('url は正準表記そのもの。行って帰れる', () => {
    const values = [
      Day.of(2026, 12, 18),
      Instant.of(2026, 12, 18, 16, 30),
      TimeOfDay.hours(5).onNextDay(),
      Uncertain.of(Duration.hours(1), Duration.minutes(5)),
    ];
    for (const value of values) {
      expect(temporalFromUrl(tokiUrl(value))?.equals(value)).toBe(true);
    }
    expect(tokiUrl(Day.of(2026, 12, 18))).toBe('toki/2026-12-18');
    // 読める字はそのまま（ヘッダーに出るので）
    expect(tokiUrl(TimeOfDay.hours(5).onNextDay())).toBe('toki/T05+1d');
    expect(tokiUrl(Instant.of(2026, 12, 18, 16, 30))).toBe('toki/%402026-12-18T16:30');
  });

  test('url に @ と / を残さない（@ は世界線の節、/ は区切りの印なので）', () => {
    const url = tokiUrl(Instant.of(2026, 12, 18, 16, 30));
    expect(url.slice('toki/'.length)).not.toMatch(/[@/]/);
  });

  test('時間の値でない url は undefined', () => {
    expect(temporalFromUrl('toki')).toBeUndefined();
    expect(temporalFromUrl('memos/abc')).toBeUndefined();
    expect(temporalFromUrl('toki/なにか')).toBeUndefined();
    expect(temporalFromUrl('toki/2026/12')).toBeUndefined();
    expect(temporalFromUrl('toki/%E0%A4%A')).toBeUndefined();
  });
});
