"use client";
/**
 * 曼荼羅の設定の泡。どの海にも組み込みで載る道筋（`mandara/settings`）で、道具の ⚙ から開く。
 * 設定の値は海（`MandaraSea`）が持ち、ここへは文脈で渡す。
 */
import { createContext, type FC, useContext } from 'react';
import type { BubbleRoute } from '@bublys-org/bubbles-ui';
import { DEFAULT_MANDARA_SETTINGS, type MandaraSettings, MandaraSettingsPanel } from '@bublys-org/bubble-mandara-ui';

export const MANDARA_SETTINGS_URL = 'mandara/settings';

export const MandaraSettingsContext = createContext<{
  settings: MandaraSettings;
  setSettings: (s: MandaraSettings) => void;
}>({ settings: DEFAULT_MANDARA_SETTINGS, setSettings: () => undefined });

const MandaraSettingsBubble: FC = () => {
  const { settings, setSettings } = useContext(MandaraSettingsContext);
  return <MandaraSettingsPanel settings={settings} onChange={setSettings} />;
};

export const MANDARA_SETTINGS_ROUTE: BubbleRoute = {
  pattern: MANDARA_SETTINGS_URL,
  type: 'mandara-settings',
  Component: MandaraSettingsBubble,
};
