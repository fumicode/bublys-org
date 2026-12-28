/**
 * 曼荼羅の設定の泡の中身。海全体のふるまいを切り替える。
 * 値を持たない（持ち主から受け取り、変えたら知らせるだけ）。
 */
import type { FC } from 'react';

/** 海全体のふるまいの設定 */
export type MandaraSettings = {
  /** 押した点を指の下に留める（スリップ）か */
  slip: boolean;
};

export const DEFAULT_MANDARA_SETTINGS: MandaraSettings = { slip: true };

export const MandaraSettingsPanel: FC<{
  settings: MandaraSettings;
  onChange: (s: MandaraSettings) => void;
}> = ({ settings, onChange }) => (
  <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8, font: '13px/1.5 system-ui, sans-serif' }}>
    <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', cursor: 'pointer' }}>
      <input type="checkbox" checked={settings.slip} onChange={(e) => onChange({ ...settings, slip: e.target.checked })} />
      <span>
        <b>スリップ</b>
        <br />
        <small style={{ opacity: 0.7 }}>押した泡が動いても、押した点を指の下に留める</small>
      </span>
    </label>
  </div>
);
