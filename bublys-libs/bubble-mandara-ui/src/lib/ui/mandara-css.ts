/**
 * 曼荼羅の器の CSS。
 *
 * ★ 構造と皮を分ける。構造（MANDARA_STRUCT_CSS）は色を 1 つも持たず、色・角丸・影は
 *   すべて `--bl-mn-*` のトークンから読む。皮（MANDARA_SKINS）はそのトークンを決めるだけ。
 *   白黒にしたければ皮を差し替えれば済む。
 * ★ 軽さの決まり：`backdrop-filter` は使わない。影は 1 枚まで。背景画像なし。
 * ★ 器の CSS は `@layer bl` に入れる（中身の styled-components に必ず負ける）。
 */
export type MandaraSkin = 'bubble' | 'mono';

export const MANDARA_SKINS: Record<MandaraSkin, string> = {
  bubble: `
  --bl-mn-bg:linear-gradient(160deg,#f3f6fd 0%,#f7f3fb 55%,#fdf3f8 100%);
  --bl-mn-ink:#2c3150; --bl-mn-sub:#7a80a0;
  --bl-mn-panel:#ffffff; --bl-mn-line:#e3e6f3;
  --bl-mn-film:linear-gradient(135deg,rgba(255,158,214,.34),rgba(190,173,255,.28) 50%,rgba(138,219,255,.32));
  --bl-mn-film-edge:rgba(170,160,235,.55); --bl-mn-film-rest:.42;
  --bl-mn-ring:hsl(200 92% 58%); --bl-mn-open:hsl(325 85% 62%);
  --bl-mn-band:rgba(170,160,235,.22); --bl-mn-slot:rgba(150,160,220,.35);
  --bl-mn-accent:hsl(200 92% 46%); --bl-mn-chip:#eef3ff;
  --bl-mn-radius:18px; --bl-mn-shadow:0 6px 18px rgba(80,90,150,.12); --bl-mn-hud:#ffffffee;
  --bl-mn-shadow-pop:0 10px 30px rgba(60,60,120,.28);`,
  mono: `
  --bl-mn-bg:#fff; --bl-mn-ink:#111; --bl-mn-sub:#666;
  --bl-mn-panel:#fff; --bl-mn-line:#bbb;
  --bl-mn-film:repeating-linear-gradient(135deg,rgba(0,0,0,.07) 0 2px,transparent 2px 7px);
  --bl-mn-film-edge:#111; --bl-mn-film-rest:.7;
  --bl-mn-ring:#111; --bl-mn-open:#111;
  --bl-mn-band:rgba(0,0,0,.09); --bl-mn-slot:rgba(0,0,0,.3);
  --bl-mn-accent:#111; --bl-mn-chip:#eee;
  --bl-mn-radius:3px; --bl-mn-shadow:none; --bl-mn-hud:#fff; --bl-mn-shadow-pop:4px 4px 0 #111;`,
};

export const MANDARA_STRUCT_CSS = `
.bl-mn{position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;
  background:var(--bl-mn-bg);color:var(--bl-mn-ink);outline:none}
.bl-mn-bands{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.bl-mn-bands path{fill:var(--bl-mn-band);opacity:.38}
.bl-mn-bands path.on{opacity:1}

.bl-mn-b{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform;
  border-radius:var(--bl-mn-radius);animation:bl-mn-born .28s ease-out}
@keyframes bl-mn-born{from{opacity:0}to{opacity:1}}
.bl-mn-body{position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none;
  background:var(--bl-mn-panel);border:1px solid var(--bl-mn-line);box-shadow:var(--bl-mn-shadow)}
.bl-mn-film{position:absolute;inset:0;border-radius:inherit;cursor:pointer;
  background:var(--bl-mn-film);border:1.5px solid var(--bl-mn-film-edge);
  opacity:var(--bl-mn-film-rest);transition:opacity .16s}
.bl-mn-b:hover>.bl-mn-film,.bl-mn.is-wind .bl-mn-film,.bl-mn.is-needle .bl-mn-film{opacity:1}
.bl-mn.is-wind .bl-mn-film{cursor:grab}
.bl-mn.is-needle .bl-mn-film{cursor:crosshair}
.bl-mn-tag{position:absolute;left:0;top:0;width:100%;padding:.3em .6em;background:var(--bl-mn-panel);
  border-radius:var(--bl-mn-radius) var(--bl-mn-radius) 0 0;
  font-size:calc(12px*var(--bl-mn-inv,1));font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  opacity:0;pointer-events:none}
.bl-mn-b.small .bl-mn-tag{opacity:1}
.bl-mn-x{position:absolute;right:0;top:0;width:calc(22px*var(--bl-mn-inv,1));height:calc(22px*var(--bl-mn-inv,1));
  font-size:calc(14px*var(--bl-mn-inv,1));line-height:1;border:0;background:none;color:var(--bl-mn-ink);
  cursor:pointer;opacity:0;padding:0}
.bl-mn-b:hover>.bl-mn-film .bl-mn-x,.bl-mn.is-needle .bl-mn-x{opacity:.75}
/* 膜が開いた泡：膜は無く、中身が受ける */
.bl-mn-b.is-open>.bl-mn-film{display:none}
.bl-mn-b.is-open>.bl-mn-body{pointer-events:auto;user-select:text;-webkit-user-select:text;
  outline:2px solid var(--bl-mn-open);outline-offset:1px}
/* 読めない大きさ：中身は描かず札だけ */
.bl-mn-b.lite>.bl-mn-body{visibility:hidden}
.bl-mn-b.lite>.bl-mn-film{opacity:1}
.bl-mn-b.lite .bl-mn-tag{inset:0;height:100%;display:flex;align-items:center;justify-content:center;background:none;
  font-size:calc(var(--bl-mn-w)*.1)}
.bl-mn-b.dragging{z-index:50;opacity:.9}
/* 内の輪の泡：親の中身の上に浮く。影を濃くして「上に乗っている」と分かるようにする */
.bl-mn-b.inner>.bl-mn-body{box-shadow:var(--bl-mn-shadow-pop);border-color:var(--bl-mn-film-edge)}
.bl-mn-b.inner.is-open>.bl-mn-body{outline-width:1.5px}
/* 閉じる口。膜が開いていても押せるよう、膜の外に置く（内の泡だけ。周りの泡は膜の × で閉じる） */
.bl-mn-close{position:absolute;right:0;top:0;transform:translate(40%,-40%);
  width:calc(22px*var(--bl-mn-inv,1));height:calc(22px*var(--bl-mn-inv,1));
  font-size:calc(13px*var(--bl-mn-inv,1));line-height:1;padding:0;cursor:pointer;
  border-radius:50%;border:1px solid var(--bl-mn-film-edge);background:var(--bl-mn-panel);color:var(--bl-mn-ink);
  box-shadow:var(--bl-mn-shadow);z-index:2}
.bl-mn-b.lite>.bl-mn-close{display:none}
/* 大きさを変える取っ手（右下の角）。触れている泡と、膜が開いている泡に出す */
.bl-mn-size{position:absolute;right:0;bottom:0;width:calc(18px*var(--bl-mn-inv,1));height:calc(18px*var(--bl-mn-inv,1));
  cursor:nwse-resize;opacity:0;z-index:3;border-radius:0 0 var(--bl-mn-radius) 0;
  background:linear-gradient(135deg,transparent 50%,var(--bl-mn-film-edge) 50%)}
.bl-mn-b:hover>.bl-mn-size,.bl-mn-b.is-open>.bl-mn-size,.bl-mn-b.sizing>.bl-mn-size{opacity:.85}
.bl-mn-b.lite>.bl-mn-size{display:none}
.bl-mn-g span:empty{display:none}
.bl-mn-ring.inner{border-style:dashed;z-index:46}

.bl-mn-g{position:absolute;left:0;top:0;border:1.5px dashed var(--bl-mn-film-edge);
  border-radius:calc(var(--bl-mn-radius) + 6px);pointer-events:none}
.bl-mn-g span{position:absolute;left:10px;top:-10px;padding:0 8px;border-radius:999px;background:var(--bl-mn-chip);
  font-size:11px;font-weight:600;pointer-events:auto;cursor:pointer}
.bl-mn-slot{position:absolute;left:0;top:0;border:1.5px dashed var(--bl-mn-slot);border-radius:var(--bl-mn-radius);
  display:flex;align-items:center;justify-content:center;color:var(--bl-mn-slot);font-size:18px;font-weight:700;
  pointer-events:none}
.bl-mn-ring{position:absolute;left:0;top:0;border:2px solid var(--bl-mn-ring);
  border-radius:calc(var(--bl-mn-radius) + 4px);pointer-events:none;z-index:40}
.bl-mn-ring.open{border-color:transparent}
.bl-mn-drop{position:absolute;left:0;top:0;border:3px solid var(--bl-mn-accent);border-radius:var(--bl-mn-radius);
  pointer-events:none;z-index:45;display:none}
.bl-mn-drop.nest{border-style:double;border-width:6px}
.bl-mn-drop.out{border-style:dashed}
.bl-mn-pop{position:absolute;width:20px;height:20px;margin:-10px;border-radius:50%;border:2px solid var(--bl-mn-open);
  pointer-events:none;z-index:60;animation:bl-mn-pop .35s ease-out forwards}
@keyframes bl-mn-pop{to{transform:scale(6);opacity:0}}

.bl-mn-hud{position:absolute;z-index:80;background:var(--bl-mn-hud);border:1px solid var(--bl-mn-line);
  border-radius:12px;padding:6px 10px;font:12px/1.4 system-ui,sans-serif;color:var(--bl-mn-ink)}
.bl-mn-hud button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:2px 6px;border-radius:8px}
.bl-mn-hud button:hover{background:var(--bl-mn-chip)}
.bl-mn-crumb{left:12px;top:10px;display:flex;gap:4px;align-items:center;flex-wrap:wrap;max-width:55%}
.bl-mn-crumb b{color:var(--bl-mn-open);padding:2px 6px}
.bl-mn-tools{right:12px;top:10px;display:flex;gap:6px;align-items:center}
.bl-mn-mode{font-weight:700;padding:2px 8px;border-radius:8px;background:var(--bl-mn-chip)}
.bl-mn-pad{left:12px;bottom:12px;display:grid;grid-template-columns:repeat(3,54px);gap:3px;padding:6px}
.bl-mn-pad.shut{grid-template-columns:auto;padding:4px 6px}
.bl-mn-pad button{height:32px;background:var(--bl-mn-chip);
  border:1.5px solid transparent;border-radius:8px;overflow:hidden;padding:1px 3px}
.bl-mn-pad button span{display:block;font-size:10px;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bl-mn-pad button i{display:block;font-style:normal;font-weight:700;font-size:11px;line-height:1.2;color:var(--bl-mn-sub)}
.bl-mn-pad button.cur{border-color:var(--bl-mn-ring)}
.bl-mn-pad button.empty{background:none;border:1.5px dashed var(--bl-mn-line)}
.bl-mn-pad .zero{grid-column:1/4;height:20px}
`;

/** `<style>` に入れる文字列。皮は `.bl-mn[data-skin=…]` に掛かる */
export const mandaraCss = (): string =>
  `@layer bl{${Object.entries(MANDARA_SKINS).map(([k, v]) => `.bl-mn[data-skin="${k}"]{${v}}`).join('\n')}\n${MANDARA_STRUCT_CSS}}`;
