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
  --bl-mn-band:rgba(170,160,235,.22); --bl-mn-wrap:rgba(150,150,235,.09); --bl-mn-wrap-edge:rgba(170,160,235,.28); --bl-mn-slot:rgba(150,160,220,.35);
  --bl-mn-accent:hsl(200 92% 46%); --bl-mn-chip:#eef3ff;
  --bl-mn-radius:18px; --bl-mn-pad:12px; --bl-mn-shadow:0 6px 18px rgba(80,90,150,.12); --bl-mn-hud:#ffffffee;
  --bl-mn-shadow-pop:0 10px 30px rgba(60,60,120,.28); --bl-mn-open-tint:hsl(325 85% 62%/.12);`,
  mono: `
  --bl-mn-bg:#fff; --bl-mn-ink:#111; --bl-mn-sub:#666;
  --bl-mn-panel:#fff; --bl-mn-line:#bbb;
  --bl-mn-film:repeating-linear-gradient(135deg,rgba(0,0,0,.07) 0 2px,transparent 2px 7px);
  --bl-mn-film-edge:#111; --bl-mn-film-rest:.7;
  --bl-mn-ring:#111; --bl-mn-open:#111;
  --bl-mn-band:rgba(0,0,0,.09); --bl-mn-wrap:rgba(0,0,0,.035); --bl-mn-wrap-edge:rgba(0,0,0,.25); --bl-mn-slot:rgba(0,0,0,.3);
  --bl-mn-accent:#111; --bl-mn-chip:#eee;
  --bl-mn-radius:3px; --bl-mn-pad:8px; --bl-mn-shadow:none; --bl-mn-hud:#fff; --bl-mn-shadow-pop:4px 4px 0 #111; --bl-mn-open-tint:rgba(0,0,0,.06);`,
};

export const MANDARA_STRUCT_CSS = `
.bl-mn{position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;
  background:var(--bl-mn-bg);color:var(--bl-mn-ink);outline:none}
.bl-mn-bands{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.bl-mn-bands path{fill:var(--bl-mn-band);opacity:.38}
.bl-mn-bands path.on{opacity:1}
/* デバッグ：親子の関係（いちばん手前。押せない） */
.bl-mn-debug{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:85;overflow:visible}
.bl-mn-debug text{font:700 12px/1 system-ui,sans-serif}
.bl-mn-debug text.lg{font-weight:500;fill:#333}
.bl-mn-hud button.on{background:var(--bl-mn-chip);outline:1.5px solid var(--bl-mn-ring)}

.bl-mn-b{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform;
  border-radius:var(--bl-mn-radius);animation:bl-mn-born .28s ease-out}
@keyframes bl-mn-born{from{opacity:0}to{opacity:1}}
/* 枠線＋余白の合計は、膜の開け閉めで変えない（開くと枠が 1px 太る分、余白を 1px 引く）── 変わると中身が 2px 切れて送りの棒が出る */
/* 余白は器が持つ（中身は余白を持たなくてよい）。中身と一緒に縮むので --bl-mn-inv は掛けない */
.bl-mn-body{position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none;
  box-sizing:border-box;padding:calc(var(--bl-mn-pad,10px) + 1px);display:flex;flex-direction:column;
  background:var(--bl-mn-panel);border:1px solid var(--bl-mn-line);box-shadow:var(--bl-mn-shadow)}
.bl-mn-content{position:relative;flex:1 1 auto;min-height:0}
/* フッター：箱の下端。中身が差し込んだときだけ出る（中身と一緒に送られない） */
.bl-mn-footer{flex:none;display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding-top:8px}
.bl-mn-footer:empty{display:none}
.bl-mn-film{position:absolute;inset:0;border-radius:inherit;cursor:pointer;
  background:var(--bl-mn-film);border:1.5px solid var(--bl-mn-film-edge);
  opacity:var(--bl-mn-film-rest);transition:opacity .16s}
.bl-mn-b:hover>.bl-mn-film,.bl-mn.is-wind .bl-mn-film,.bl-mn.is-needle .bl-mn-film{opacity:1}
.bl-mn.is-wind .bl-mn-film{cursor:grab}
.bl-mn.is-needle .bl-mn-film{cursor:crosshair}
/* 針の急所：針の間だけ、泡ごとに 1 つ。触れた泡だけが消える */
.bl-mn-spots{position:absolute;inset:0;pointer-events:none}
.bl-mn-spot{position:absolute;left:0;top:0;width:54px;height:54px;border-radius:50%;box-sizing:border-box;
  background:radial-gradient(circle,var(--bl-mn-open) 0 8px,transparent 9px),var(--bl-mn-panel);
  border:4px solid var(--bl-mn-open);box-shadow:0 0 0 6px var(--bl-mn-open-tint),var(--bl-mn-shadow);
  animation:bl-mn-spot-in .18s ease-out}
@keyframes bl-mn-spot-in{from{opacity:0;scale:.3}to{opacity:1;scale:1}}
/* 針を持っている間は、中身に触れない（開いた中身も）。中身が引きずりや文字選びを始めて針が途切れないように */
.bl-mn.is-needle,.bl-mn.is-needle *{cursor:crosshair}
.bl-mn.is-needle .bl-mn-b>.bl-mn-body{pointer-events:none!important;user-select:none!important;-webkit-user-select:none!important}
/* 名札：読めない大きさ（中身を描かない泡）でだけ、膜の上に名前を出す */
.bl-mn-tag{display:none}
/* 膜が開いた泡：膜は無く、中身が受ける */
.bl-mn-b.is-open>.bl-mn-film{display:none}
.bl-mn-b.is-open>.bl-mn-body{pointer-events:auto;user-select:text;-webkit-user-select:text;
  border:2px solid var(--bl-mn-open);padding:var(--bl-mn-pad,10px)}
/* 読めない大きさ：中身は描かず札だけ */
.bl-mn-b.lite>.bl-mn-body{visibility:hidden}
.bl-mn-b.lite>.bl-mn-film{opacity:1}
.bl-mn-b.lite>.bl-mn-tag{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  padding:.3em;font-weight:600;font-size:calc(var(--bl-mn-w)*.1);pointer-events:none;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bl-mn-b.dragging{z-index:50;opacity:.9}
/* 物のそばに浮く泡：親の中身の上に浮く。影を濃くして「上に乗っている」と分かるようにする */
.bl-mn-b.inner>.bl-mn-body{box-shadow:var(--bl-mn-shadow-pop);border-color:var(--bl-mn-film-edge)}
/* 大きさを変える口（右下の角）。触れている泡と、膜が開いている泡に出す */
.bl-mn-size{position:absolute;right:0;bottom:0;width:calc(18px*var(--bl-mn-inv,1));height:calc(18px*var(--bl-mn-inv,1));
  cursor:nwse-resize;opacity:0;z-index:3;border-radius:0 0 var(--bl-mn-radius) 0;
  background:linear-gradient(135deg,transparent 50%,var(--bl-mn-film-edge) 50%)}
.bl-mn-b:hover>.bl-mn-size,.bl-mn-b.is-open>.bl-mn-size,.bl-mn-b.sizing>.bl-mn-size{opacity:.85}
.bl-mn-b.lite>.bl-mn-size{display:none}
/*
 * ヘッダー：箱のすぐ上の外にいつも出ている。膜が開いていても掴め、中身とは重ねない。
 * 並びは [掴む印][題名][×]。題名だけを出す（操作は中身に置く）。画面上の大きさで描く（泡が縮んでも読める）。
 * 泡の上の角はヘッダーに渡し、枠も同じ線で描く ── 泡とヘッダーで 1 枚の形。
 *   閉じた泡：膜と同じ色・同じ線／開いた泡：開いた印と同じ色・同じ線
 */
.bl-mn-header{position:absolute;left:0;right:0;bottom:100%;height:calc(28px*var(--bl-mn-inv,1));box-sizing:border-box;
  display:flex;align-items:center;gap:calc(6px*var(--bl-mn-inv,1));padding:0 calc(4px*var(--bl-mn-inv,1)) 0 calc(10px*var(--bl-mn-inv,1));
  cursor:grab;border-radius:var(--bl-mn-radius) var(--bl-mn-radius) 0 0;
  border:1.5px solid var(--bl-mn-film-edge);border-bottom:0;
  background:var(--bl-mn-film),var(--bl-mn-panel);
  font-size:calc(12px*var(--bl-mn-inv,1));font-weight:600;color:var(--bl-mn-ink);white-space:nowrap;overflow:hidden}
.bl-mn-header::before{content:'';flex:none;width:calc(12px*var(--bl-mn-inv,1));height:calc(5px*var(--bl-mn-inv,1));
  border-top:1.5px solid currentColor;border-bottom:1.5px solid currentColor;opacity:.4}
.bl-mn-header-name{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
/* 中身が題名を差し込んだら、器の題名は引っ込める */
.bl-mn-header:has(.bl-mn-header-slot [data-bubble-title])>.bl-mn-header-name{display:none}
/* 中身が差し込んだ題名は、中身の px のまま画面の大きさへ戻す（zoom） */
.bl-mn-header-slot{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;overflow:hidden;
  zoom:var(--bl-mn-inv,1);font-size:13px}
.bl-mn-header-slot:empty{display:none}
.bl-mn-header-slot [data-bubble-title]{font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto;min-width:0}
.bl-mn-hold{flex:none;margin-left:auto;width:calc(22px*var(--bl-mn-inv,1));height:calc(22px*var(--bl-mn-inv,1));
  font-size:calc(13px*var(--bl-mn-inv,1));line-height:1;border:0;border-radius:50%;background:none;color:var(--bl-mn-ink);
  cursor:pointer;opacity:.35;padding:0;display:grid;place-items:center}
.bl-mn-hold:hover{opacity:1;background:var(--bl-mn-chip)}
/* 掴んでいる泡：印が立ち、開いた印の色になる */
.bl-mn-b.is-held .bl-mn-hold{opacity:1;color:var(--bl-mn-open);background:var(--bl-mn-open-tint)}
.bl-mn-x{flex:none;width:calc(22px*var(--bl-mn-inv,1));height:calc(22px*var(--bl-mn-inv,1));
  font-size:calc(15px*var(--bl-mn-inv,1));line-height:1;border:0;border-radius:50%;background:none;color:var(--bl-mn-ink);
  cursor:pointer;opacity:.55;padding:0}
.bl-mn-x:hover{opacity:1;background:var(--bl-mn-chip)}
.bl-mn-b.has-header:not(.lite)>:is(.bl-mn-body,.bl-mn-film){border-top-left-radius:0;border-top-right-radius:0}
.bl-mn-b.dragging>.bl-mn-header{cursor:grabbing}
/* 開いた泡：開いた印の線で、ヘッダーと箱をひと続きに囲む */
.bl-mn-b.has-header.is-open>.bl-mn-header{border:2px solid var(--bl-mn-open);border-bottom:0;
  background:linear-gradient(var(--bl-mn-open-tint),var(--bl-mn-open-tint)),var(--bl-mn-panel)}
.bl-mn-b.lite>.bl-mn-header{display:none}
.bl-mn-g span:empty{display:none}
.bl-mn-ring.inner{border-style:dashed;z-index:46}

/* 包み：子を持つ泡の 9 マスを、うっすら 1 つに囲む（入れ子になるほど色が重なる。押せない） */
.bl-mn-wrap{position:absolute;left:0;top:0;pointer-events:none;background:var(--bl-mn-wrap);
  border:1px solid var(--bl-mn-wrap-edge);border-radius:calc(var(--bl-mn-radius) + 14px)}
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
.bl-mn-pad{left:6px;bottom:8px;display:flex;flex-direction:column;align-items:center;gap:0;padding:0;
  background:none;border:0;box-shadow:none;pointer-events:none}
.bl-mn-pad .zero{pointer-events:auto;height:20px;padding:0 10px;background:var(--bl-mn-hud);border:1px solid var(--bl-mn-line);border-radius:999px}
/* 地図：8 分木をまるごと、魚眼で。枠も地も持たず、海の上に直に描く（押せるのは点だけ） */
.bl-mn-star{display:block;overflow:visible;pointer-events:none;transition:opacity .25s}
.bl-mn-star.quiet{opacity:.55}
.bl-mn-star .lens-in{stop-color:var(--bl-mn-panel);stop-opacity:.86}
.bl-mn-star .lens-out{stop-color:var(--bl-mn-panel);stop-opacity:0}
.bl-mn-star .grid{fill:none;stroke:var(--bl-mn-film-edge);stroke-width:.6;opacity:.45}
.bl-mn-star .grid.here{stroke-width:.9;opacity:.8}
.bl-mn-star .branch{stroke:var(--bl-mn-film-edge);stroke-linecap:round}
.bl-mn-star .branch.front{stroke-dasharray:1 3}
.bl-mn-star text.name{font:600 9px/1 system-ui,sans-serif;text-anchor:middle;dominant-baseline:central;pointer-events:none;
  fill:var(--bl-mn-ink);paint-order:stroke;stroke:var(--bl-mn-panel);stroke-width:3px}
.bl-mn-star .dot{cursor:pointer;pointer-events:auto}
.bl-mn-star .dot circle{fill:var(--bl-mn-panel);stroke:var(--bl-mn-film-edge);stroke-width:1.5}
.bl-mn-star .dot.front circle{stroke-dasharray:2 2}
.bl-mn-star .dot.hollow circle{fill:none;stroke-dasharray:3 2}
.bl-mn-star .dot.here circle{stroke:var(--bl-mn-open);stroke-width:2.5;stroke-dasharray:none}
.bl-mn-star .dot.cur circle{stroke:var(--bl-mn-ring);stroke-width:2.5;stroke-dasharray:none}
.bl-mn-star .dot:hover circle{stroke:var(--bl-mn-ring)}
/* キーの印：ぽわんと出て、1 秒で消える（POP_MS と揃える） */
.bl-mn-star .keypop{transform-box:fill-box;transform-origin:center;animation:bl-mn-keypop 1s ease-out forwards}
.bl-mn-star .keypop .disc{fill:var(--bl-mn-panel);stroke:var(--bl-mn-ring);stroke-width:1.5}
.bl-mn-star .keypop .sym{fill:none;stroke:var(--bl-mn-ring);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.bl-mn-star .keypop .dotc{fill:var(--bl-mn-ring)}
.bl-mn-star .keypop .key{font:700 10px/1 system-ui,sans-serif;text-anchor:middle;dominant-baseline:central;fill:var(--bl-mn-ring);
  paint-order:stroke;stroke:var(--bl-mn-panel);stroke-width:3}
@keyframes bl-mn-keypop{0%{opacity:0;transform:scale(.4)}18%{opacity:1;transform:scale(1.15)}30%{transform:scale(1)}70%{opacity:1}100%{opacity:0;transform:scale(1.05)}}
/* 手前の面（物から開いた泡）に今いる間、奥の面は薄くなる */
.bl-mn-b,.bl-mn-wrap{transition:opacity .2s}
.bl-mn.has-front .bl-mn-b:not(.inner),.bl-mn.has-front .bl-mn-wrap{opacity:.55}
`;

/** `<style>` に入れる文字列。皮は `.bl-mn[data-skin=…]` に掛かる */
export const mandaraCss = (): string =>
  `@layer bl{${Object.entries(MANDARA_SKINS).map(([k, v]) => `.bl-mn[data-skin="${k}"]{${v}}`).join('\n')}\n${MANDARA_STRUCT_CSS}}`;
