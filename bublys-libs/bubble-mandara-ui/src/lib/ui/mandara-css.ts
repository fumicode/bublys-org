/**
 * 曼荼羅の器の CSS。
 *
 * ★ 構造と皮を分ける。構造（MANDARA_STRUCT_CSS）は色を 1 つも持たず、色・角丸・影は
 *   すべて `--bl-mn-*` のトークンから読む。皮（MANDARA_SKINS）はそのトークンを決めるだけ。
 *   白黒にしたければ皮を差し替えれば済む。
 * ★ 素材は 2 つ。**泡は包み（`.bl-mn-wrap`）**── 虹色の膜と縁を持つのはこれだけ。
 *   **箱（中身の板）は、泡の中のすりガラス** ── 白く透ける板で、縁は細い白 1 本。泡の縁と板の縁で線が二重にならない。
 *   角丸は同心：包みの角丸 = 板の角丸 + あいだの幅（描くときに決める）
 * ★ 軽さの決まり：`backdrop-filter` は使わない。影は 1 枚まで。背景画像なし。
 * ★ 器の CSS は `@layer bl` に入れる（中身の styled-components に必ず負ける）。
 */
export type MandaraSkin = 'bubble' | 'mono';

export const MANDARA_SKINS: Record<MandaraSkin, string> = {
  bubble: `
  --bl-mn-bg:linear-gradient(160deg,#f3f6fd 0%,#f7f3fb 55%,#fdf3f8 100%);
  --bl-mn-ink:#2c3150; --bl-mn-sub:#7a80a0;
  --bl-mn-panel:#ffffff; --bl-mn-line:#e3e6f3;
  --bl-mn-pane:rgba(255,255,255,.62); --bl-mn-pane-edge:rgba(255,255,255,.95);
  --bl-mn-sel:rgba(222,238,255,.9); --bl-mn-sel-edge:hsl(205 90% 62%/.55); --bl-mn-sel-glow:0 0 0 3px hsl(205 95% 70%/.14),0 0 14px hsl(205 95% 65%/.22),inset 0 0 12px hsl(205 95% 75%/.18); --bl-mn-sel-ink:hsl(205 70% 42%); --bl-mn-sat:rgba(240,237,255,.88);
  --bl-mn-glass:rgba(255,255,255,.8); --bl-mn-glass-blur:blur(14px) saturate(1.2); --bl-mn-masu-line:rgba(150,145,210,.28); --bl-mn-groove-dark:rgba(110,105,170,.26); --bl-mn-groove-light:rgba(255,255,255,.95);
  --bl-mn-film:linear-gradient(135deg,rgba(255,255,255,.78),rgba(255,255,255,.3) 55%,rgba(236,232,255,.5));
  --bl-mn-film-edge:rgba(170,160,235,.55); --bl-mn-film-rest:.9;
  --bl-mn-sheen:radial-gradient(90% 70% at 14% 6%,rgba(255,255,255,.7),rgba(255,255,255,0) 45%),linear-gradient(135deg,rgba(255,150,210,.2),rgba(140,205,255,.22));
  --bl-mn-doom:#ff5fa8; --bl-mn-doom-tint:rgba(255,95,168,.28); --bl-mn-doom-glow:rgba(255,255,255,.85); --bl-mn-doom-filter:saturate(.55) brightness(1.08);
  --bl-mn-sheen-edge:rgba(255,255,255,.95); --bl-mn-pop-ring:rgba(255,255,255,.95); --bl-mn-pop-drop:rgba(200,170,255,.9);
  --bl-mn-cell:rgba(226,231,255,.76); --bl-mn-cell-on:rgba(200,209,255,.62); --bl-mn-cell-sel:rgba(226,231,255,.76); --bl-mn-cell-hover:rgba(255,255,255,.8);
  --bl-mn-cur:hsl(205 95% 58%/.85); --bl-mn-cur-fill:hsl(205 100% 92%/.55); --bl-mn-cur-fill-on:rgba(200,209,255,.62);
  --bl-mn-rim:rgba(255,255,255,.95); --bl-mn-rim-here:rgba(255,255,255,.95); --bl-mn-rim-sel:hsl(205 95% 70%); --bl-mn-rim-w:1.2px;
  --bl-mn-rim-fx:drop-shadow(0 1px 5px rgba(95,100,200,.55)); --bl-mn-rim-fx-here:drop-shadow(0 2px 9px rgba(95,100,200,.7));
  --bl-mn-rim-fx-sel:drop-shadow(0 0 7px hsl(205 95% 52%)); --bl-mn-rim-fx-open:drop-shadow(0 5px 14px rgba(70,75,170,.75));
  --bl-mn-groove-rest:.3; --bl-mn-groove-dark-rest:rgba(110,105,170,.1); --bl-mn-open-pane:rgba(255,255,255,.96);
  --bl-mn-drop-film:radial-gradient(120% 90% at 22% 12%,rgba(255,255,255,.95),rgba(255,255,255,0) 46%),linear-gradient(135deg,rgba(214,226,255,.95),rgba(232,220,255,.92) 55%,rgba(206,238,255,.95));
  --bl-mn-drop-edge:rgba(255,255,255,.95); --bl-mn-drop-shadow:0 2px 8px rgba(90,95,180,.28); --bl-mn-drop-radius:999px;
  --bl-mn-tense:inset 0 0 14px rgba(150,160,240,.35); --bl-mn-tense-peak:inset 0 0 26px rgba(150,160,240,.55);
  --bl-mn-ring:hsl(200 92% 58%); --bl-mn-open:hsl(325 85% 62%);
  --bl-mn-tie:rgba(105,100,190,.5); --bl-mn-anchor:hsl(265 70% 62%); --bl-mn-anchor-fill:hsl(265 90% 70%/.12);
  --bl-mn-cursor-glow:0 0 0 2px rgba(255,255,255,.9),0 0 18px 2px hsl(200 95% 55%/.55),inset 0 0 0 2px rgba(255,255,255,.75),inset 0 0 22px hsl(200 95% 60%/.28);
  --bl-mn-cursor-flash:0 0 0 2px rgba(255,255,255,.9),0 0 34px 10px hsl(200 95% 55%/.85),inset 0 0 0 2px rgba(255,255,255,.75),inset 0 0 60px hsl(200 95% 60%/.5);
  --bl-mn-band:rgba(175,165,240,.17); --bl-mn-wrap:radial-gradient(80% 60% at 24% 10%,rgba(255,255,255,.6),rgba(255,255,255,0) 60%),linear-gradient(135deg,rgba(255,158,214,.13),rgba(190,173,255,.1) 50%,rgba(138,219,255,.13)); --bl-mn-wrap-edge:rgba(170,160,235,.5); --bl-mn-wrap-glow:inset 0 0 26px rgba(170,160,235,.26); --bl-mn-slot:rgba(150,160,220,.35);
  --bl-mn-accent:hsl(200 92% 46%); --bl-mn-chip:#eef3ff;
  --bl-mn-radius:22px; --bl-mn-pad:12px; --bl-mn-shadow:0 6px 18px rgba(80,90,150,.12); --bl-mn-hud:#ffffffee;
  --bl-mn-shadow-pop:0 10px 30px rgba(60,60,120,.28); --bl-mn-open-tint:hsl(325 85% 62%/.12);`,
  mono: `
  --bl-mn-bg:#fff; --bl-mn-ink:#111; --bl-mn-sub:#666;
  --bl-mn-panel:#fff; --bl-mn-line:#bbb;
  --bl-mn-pane:#fff; --bl-mn-pane-edge:#111;
  --bl-mn-sel:#e8e8e8; --bl-mn-sel-edge:#111; --bl-mn-sel-glow:none; --bl-mn-sel-ink:#111; --bl-mn-sat:#f4f4f4;
  --bl-mn-glass:#fff; --bl-mn-glass-blur:none; --bl-mn-masu-line:rgba(0,0,0,.25); --bl-mn-groove-dark:#111; --bl-mn-groove-light:#fff;
  --bl-mn-film:repeating-linear-gradient(135deg,rgba(0,0,0,.07) 0 2px,transparent 2px 7px);
  --bl-mn-film-edge:#111; --bl-mn-film-rest:.7;
  --bl-mn-sheen:repeating-linear-gradient(135deg,rgba(0,0,0,.07) 0 2px,transparent 2px 7px);
  --bl-mn-doom:#111; --bl-mn-doom-tint:rgba(0,0,0,.18); --bl-mn-doom-glow:transparent; --bl-mn-doom-filter:grayscale(1) contrast(.8);
  --bl-mn-sheen-edge:#111; --bl-mn-pop-ring:#111; --bl-mn-pop-drop:#111;
  --bl-mn-cell:#fff; --bl-mn-cell-on:#f4f4f4; --bl-mn-cell-sel:#e8e8e8; --bl-mn-cell-hover:#eee;
  --bl-mn-cur:transparent; --bl-mn-cur-fill:#e8e8e8; --bl-mn-cur-fill-on:#e8e8e8;
  --bl-mn-rim:rgba(0,0,0,.25); --bl-mn-rim-here:#111; --bl-mn-rim-sel:#111; --bl-mn-rim-w:1px;
  --bl-mn-rim-fx:none; --bl-mn-rim-fx-here:none; --bl-mn-rim-fx-sel:none; --bl-mn-rim-fx-open:none;
  --bl-mn-groove-rest:1; --bl-mn-groove-dark-rest:#111; --bl-mn-open-pane:#fff;
  --bl-mn-drop-film:repeating-linear-gradient(135deg,rgba(0,0,0,.07) 0 2px,transparent 2px 7px);
  --bl-mn-drop-edge:#111; --bl-mn-drop-shadow:none; --bl-mn-drop-radius:3px;
  --bl-mn-tense:none; --bl-mn-tense-peak:none;
  --bl-mn-ring:#111; --bl-mn-open:#111;
  --bl-mn-tie:rgba(0,0,0,.45); --bl-mn-anchor:#111; --bl-mn-anchor-fill:rgba(0,0,0,.06);
  --bl-mn-cursor-glow:0 0 0 2px #fff; --bl-mn-cursor-flash:0 0 0 6px #fff;
  --bl-mn-band:rgba(0,0,0,.09); --bl-mn-wrap-glow:none; --bl-mn-wrap:rgba(0,0,0,.035); --bl-mn-wrap-edge:rgba(0,0,0,.25); --bl-mn-slot:rgba(0,0,0,.3);
  --bl-mn-accent:#111; --bl-mn-chip:#eee;
  --bl-mn-radius:3px; --bl-mn-pad:8px; --bl-mn-shadow:none; --bl-mn-hud:#fff; --bl-mn-shadow-pop:4px 4px 0 #111; --bl-mn-open-tint:rgba(0,0,0,.06);`,
};

export const MANDARA_STRUCT_CSS = `
.bl-mn{position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;
  background:var(--bl-mn-bg);color:var(--bl-mn-ink);outline:none;isolation:isolate}
/* 帯：開いた先の泡ごとに 1 枚。泡のすぐ下に重ねる（前後は描くときに決める） */
.bl-mn-bands{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;animation:bl-mn-born .2s ease-out}
.bl-mn-bands path{fill:var(--bl-mn-band);stroke:var(--bl-mn-masu-line);stroke-width:1}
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
  background:var(--bl-mn-pane);border:1px solid var(--bl-mn-pane-edge);box-shadow:var(--bl-mn-shadow)}
.bl-mn-content{position:relative;flex:1 1 auto;min-height:0}
/* フッター：箱の下端。中身が差し込んだときだけ出る（中身と一緒に送られない） */
.bl-mn-footer{flex:none;display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding-top:8px}
.bl-mn-footer:empty{display:none}
/* 膜：閉じた泡の中身の上にかぶさり、押す手を受ける。色は持たない（色は九枡まるごとの表面 .bl-mn-sheet が持つ） */
.bl-mn-film{position:absolute;inset:0;border-radius:inherit;cursor:pointer;transition:box-shadow .2s}
/*
 * 泡の表面：閉じた泡の九枡まるごと（真ん中も、まわりの 8 枡も）に 1 枚かぶさる、2 色の淡い膜。
 * **表面があれば閉じている・無ければ開いている**が一目で分かるようにする。
 * 開くときは軽くはじけ（ふくらんで光り、しぶきが散って消える）、閉じるときはその逆（外から集まって張る）。
 * どちらも 1 回きりで、終わったら止まる。大きさには効かない（scale・opacity・影だけ。位置は transform が持つので scale は別に書く）
 */
.bl-mn-sheet{position:absolute;left:0;top:0;pointer-events:none;box-sizing:border-box;
  background:var(--bl-mn-sheen);border:1px solid var(--bl-mn-sheen-edge);
  opacity:var(--bl-mn-film-rest);animation:bl-mn-seal .3s ease-out 1}
/* しぶき：はじけるときだけ、表面の縁から外へ散る粒 */
.bl-mn-sheet::after{content:'';position:absolute;inset:-10px;pointer-events:none;opacity:0;
  background:radial-gradient(circle 3px at 4% 10%,var(--bl-mn-pop-drop) 98%,transparent),radial-gradient(circle 2px at 30% 1%,var(--bl-mn-pop-ring) 98%,transparent),
    radial-gradient(circle 3px at 72% 2%,var(--bl-mn-pop-drop) 98%,transparent),radial-gradient(circle 2px at 98% 22%,var(--bl-mn-pop-ring) 98%,transparent),
    radial-gradient(circle 3px at 97% 70%,var(--bl-mn-pop-drop) 98%,transparent),radial-gradient(circle 2px at 66% 99%,var(--bl-mn-pop-ring) 98%,transparent),
    radial-gradient(circle 3px at 24% 98%,var(--bl-mn-pop-drop) 98%,transparent),radial-gradient(circle 2px at 1% 58%,var(--bl-mn-pop-ring) 98%,transparent)}
@keyframes bl-mn-pop{0%{opacity:var(--bl-mn-film-rest);scale:1}
  30%{opacity:1;scale:1.02;box-shadow:0 0 0 2px var(--bl-mn-pop-ring),inset 0 0 22px var(--bl-mn-pop-ring)}
  100%{opacity:0;scale:1.05;box-shadow:0 0 0 10px transparent}}
@keyframes bl-mn-spray{0%{opacity:0;scale:.97}25%{opacity:1}100%{opacity:0;scale:1.1}}
@keyframes bl-mn-seal{0%{opacity:0;scale:1.05;box-shadow:0 0 0 10px transparent}
  70%{opacity:1;scale:1.01;box-shadow:0 0 0 2px var(--bl-mn-pop-ring),inset 0 0 22px var(--bl-mn-pop-ring)}
  100%{opacity:var(--bl-mn-film-rest);scale:1}}
.bl-mn-sheet.is-open{animation:bl-mn-pop .34s ease-out 1 forwards}
.bl-mn-sheet.is-open::after{animation:bl-mn-spray .42s ease-out 1}
@media (prefers-reduced-motion:reduce){.bl-mn-sheet,.bl-mn-sheet::after{animation-duration:1ms!important}}
.bl-mn.is-wind .bl-mn-film{cursor:grab}
.bl-mn.is-needle .bl-mn-film{cursor:crosshair}
/* 針の急所：針の間だけ、泡ごとに 1 つ。触れた泡だけが消える */
.bl-mn-spots{position:absolute;inset:0;pointer-events:none}
.bl-mn-spot{position:absolute;left:0;top:0;width:54px;height:54px;border-radius:50%;box-sizing:border-box;
  background:radial-gradient(circle,var(--bl-mn-open) 0 8px,transparent 9px),var(--bl-mn-panel);
  border:4px solid var(--bl-mn-open);box-shadow:0 0 0 6px var(--bl-mn-open-tint),var(--bl-mn-shadow);
  animation:bl-mn-spot-in .18s ease-out}
@keyframes bl-mn-spot-in{from{opacity:0;scale:.3}to{opacity:1;scale:1}}
/* 針が通った急所：割れた印。大きさ（scale）は変えない ── 位置を transform で置いているので、scale を掛けると位置まで動く。
   泡は、はじける直前で止まる（針を離すまで消えない。動き続けない） */
.bl-mn-spot.hit{background:radial-gradient(circle,#fff 0 5px,var(--bl-mn-doom) 6px 12px,transparent 13px),var(--bl-mn-panel);
  border-color:var(--bl-mn-doom);box-shadow:0 0 0 10px var(--bl-mn-doom-tint),0 0 22px 8px var(--bl-mn-doom-tint);transition:box-shadow .12s ease-out}
.bl-mn-b[data-doom]{transition:outline-color .14s ease-out var(--bl-mn-doom-delay,0ms),filter .14s ease-out var(--bl-mn-doom-delay,0ms),box-shadow .14s ease-out var(--bl-mn-doom-delay,0ms)}
.bl-mn-b[data-doom="hit"]{outline:4px solid var(--bl-mn-doom);outline-offset:3px;filter:var(--bl-mn-doom-filter);
  box-shadow:0 0 0 10px var(--bl-mn-doom-tint),0 0 44px 16px var(--bl-mn-doom-tint),inset 0 0 0 2px var(--bl-mn-doom-glow),inset 0 0 60px var(--bl-mn-doom-glow)!important}
.bl-mn-b[data-doom="under"]{outline:3px solid var(--bl-mn-doom);outline-offset:2px;filter:var(--bl-mn-doom-filter);
  box-shadow:0 0 0 7px var(--bl-mn-doom-tint),0 0 30px 10px var(--bl-mn-doom-tint),inset 0 0 0 2px var(--bl-mn-doom-glow),inset 0 0 44px var(--bl-mn-doom-glow)!important}
/* 親から伝わって消える子：親の急所から鎖が伸び、届いたら子の急所も割れる（1 度伸びたら止まる） */
.bl-mn-spot.chained{background:radial-gradient(circle,#fff 0 5px,var(--bl-mn-doom) 6px 12px,transparent 13px),var(--bl-mn-panel);
  border-color:var(--bl-mn-doom);box-shadow:0 0 0 8px var(--bl-mn-doom-tint),0 0 18px 6px var(--bl-mn-doom-tint);
  transition:background 0s linear var(--bl-mn-doom-delay,0ms),border-color .1s ease-out var(--bl-mn-doom-delay,0ms),box-shadow .12s ease-out var(--bl-mn-doom-delay,0ms)}
.bl-mn-chain{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;z-index:47}
.bl-mn-chain line{stroke:var(--bl-mn-doom);stroke-width:4;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;
  filter:drop-shadow(0 0 5px var(--bl-mn-doom-tint));animation:bl-mn-chain .15s ease-in forwards}
@keyframes bl-mn-chain{to{stroke-dashoffset:0}}
/* 針の軌跡 */
.bl-mn-trail{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;z-index:58;transition:opacity .3s ease-out}
.bl-mn-trail polyline{fill:none;stroke:var(--bl-mn-doom);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;
  filter:drop-shadow(0 0 4px var(--bl-mn-doom-tint))}
.bl-mn-trail.done{opacity:0}
/* 針を持っている間は、中身に触れない（開いた中身も）。中身が引きずりや文字選びを始めて針が途切れないように */
.bl-mn.is-needle,.bl-mn.is-needle *{cursor:crosshair}
.bl-mn.is-needle .bl-mn-b>.bl-mn-body{pointer-events:none!important;user-select:none!important;-webkit-user-select:none!important}
/* 名札：読めない大きさ（中身を描かない泡）でだけ、膜の上に名前を出す */
.bl-mn-tag{display:none}
/* 膜が開いた泡：膜は無く、中身が受ける */
.bl-mn-b.is-open>.bl-mn-film{display:none}
.bl-mn-b.is-open>.bl-mn-body{pointer-events:auto;user-select:text;-webkit-user-select:text}
/* 読めない大きさ：中身は描かず札だけ */
.bl-mn-b.lite>.bl-mn-body{visibility:hidden}
.bl-mn-b.lite>.bl-mn-film{opacity:1}
/* 折り畳まれた泡＝小さくまとまった泡（しずく）：丸く、照りがあり、色が濃い。面を占めて開いた泡（白い板）と一目で違う */
.bl-mn-b.lite{border-radius:var(--bl-mn-drop-radius)}
.bl-mn-b.lite>.bl-mn-film{background:var(--bl-mn-drop-film);border:1px solid var(--bl-mn-drop-edge);box-shadow:var(--bl-mn-drop-shadow)}
/* 触れた泡：入った瞬間に 1 回だけ膜がゆらぎ、張ったまま止まる（動き続けない） */
.bl-mn-b:not(.lite):not(.is-open):hover>.bl-mn-film{box-shadow:var(--bl-mn-tense-peak)}
.bl-mn-b.lite>.bl-mn-tag{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  padding:.3em;font-weight:600;font-size:calc(var(--bl-mn-w)*.1);pointer-events:none;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bl-mn-b.dragging{z-index:50;opacity:.9}
/* 物のそばに浮く泡：親の中身の上に浮く。影を濃くして「上に乗っている」と分かるようにする */
.bl-mn-b.inner>.bl-mn-body{box-shadow:var(--bl-mn-shadow-pop);border-color:var(--bl-mn-film-edge);background:var(--bl-mn-panel)}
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
 *   閉じた泡：板と同じ線／開いた泡：開いた印と同じ色・同じ線
 */
.bl-mn-header{position:absolute;left:0;right:0;bottom:100%;height:calc(28px*var(--bl-mn-inv,1));box-sizing:border-box;
  display:flex;align-items:center;gap:calc(6px*var(--bl-mn-inv,1));padding:0 calc(4px*var(--bl-mn-inv,1)) 0 calc(10px*var(--bl-mn-inv,1));
  cursor:grab;border-radius:var(--bl-mn-radius) var(--bl-mn-radius) 0 0;
  border:1px solid var(--bl-mn-pane-edge);border-bottom:0;
  background:var(--bl-mn-film),var(--bl-mn-pane);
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
/*
 * 泡の角の印（コメント）。膜より手前なので、閉じた泡でも押せる。画面上の大きさで描く。
 * 泡は画面いっぱいになり、右隣には別の泡が並ぶので、箱の右上の角から**内側**へ出す（外へ出すと見えなくなる）。
 * ここは弱い層（@layer bl）なので、印そのものの位置ではなく、この包みを動かす
 */
.bl-mn-marks{position:absolute;left:calc(100% - 17px*var(--bl-mn-inv,1));top:calc(9px*var(--bl-mn-inv,1));width:0;height:0;z-index:3;
  transform-origin:0 0;transform:scale(var(--bl-mn-inv,1))}
.bl-mn-marks:has(.e-sticky){left:calc(100% - 169px*var(--bl-mn-inv,1))}
/* 名前だけの小さな泡では、開いた付箋が名前を隠すので出さない（書いている間だけ出す。切り抜きなので、書き始めのフォーカスは受けられる） */
.bl-mn-b.lite>.bl-mn-marks:has(.e-sticky):not(:focus-within){clip-path:inset(100%)}
.bl-mn-b.lite>.bl-mn-header{display:none}
.bl-mn-g span:empty{display:none}
.bl-mn-ring.inner{z-index:46}

/* 包み＝泡：子を持つ泡の 9 マスを 1 つに囲む（入れ子になるほど色が重なる。押せない）。角丸は描くときに板と同心にする */
.bl-mn-wrap{position:absolute;left:0;top:0;pointer-events:none;background:var(--bl-mn-wrap);
  border:1.5px solid var(--bl-mn-wrap-edge);border-radius:calc(var(--bl-mn-radius) + 6px);box-shadow:var(--bl-mn-wrap-glow)}
.bl-mn-g{position:absolute;left:0;top:0;border:1px solid var(--bl-mn-masu-line);
  border-radius:calc(var(--bl-mn-radius) + 6px);pointer-events:none}
.bl-mn-g span{position:absolute;left:10px;top:-10px;padding:0 8px;border-radius:999px;background:var(--bl-mn-chip);
  font-size:11px;font-weight:600;pointer-events:auto;cursor:pointer}
.bl-mn-ring{position:absolute;left:0;top:0;border:1.5px solid var(--bl-mn-sel-edge);box-shadow:var(--bl-mn-sel-glow);
  border-radius:calc(var(--bl-mn-radius) + 4px);pointer-events:none;z-index:40;transition:box-shadow .2s}
.bl-mn-ring.open{border-color:transparent;box-shadow:none}
/* 糸（決まり 85）：同じ行・同じ列を名乗る場所を、泡の辺から辺へつなぐ。細く、うるさくなく */
/* 重なりは、ふつうの泡より上・手前に浮いた泡（物のそばの泡）より下 ── 浮いた泡の中身に糸をかぶせない */
.bl-mn-ties{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;z-index:5}
.bl-mn-ties path{fill:none;stroke:var(--bl-mn-tie);stroke-width:1.2;stroke-linecap:round}
/* 物のそばに浮いている泡の基準（決まり 84）：基準の物を枠で囲み、付いている向きの辺を太く、そこから泡へ線 1 本 */
.bl-mn-anchor{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;z-index:47}
.bl-mn-anchor g{opacity:.55}
.bl-mn-anchor g.here{opacity:1}
.bl-mn-anchor .obj{fill:var(--bl-mn-anchor-fill);stroke:var(--bl-mn-anchor);stroke-width:1.5}
.bl-mn-anchor .side{fill:none;stroke:var(--bl-mn-anchor);stroke-width:4.5;stroke-linecap:round}
.bl-mn-anchor .link{fill:none;stroke:var(--bl-mn-anchor);stroke-width:2.5;stroke-linecap:round;stroke-dasharray:1 6}
.bl-mn-anchor :is(.root,.end){fill:var(--bl-mn-anchor);stroke:#fff;stroke-width:1.5}
/*
 * テンキーのカーソル（決まり 83）：指している所を枠 1 つで囲む。太い線＋外と内の光。画面に見えている範囲に切ってあるので、
 * 今いる泡が画面より大きくても枠が見える。指す先が替わったときだけ 1 度光る（ずっとは動かさない）
 */
.bl-mn-cursor{position:absolute;left:0;top:0;pointer-events:none;z-index:45;box-sizing:border-box;
  border:4px solid var(--bl-mn-ring);border-radius:calc(var(--bl-mn-radius)*.6);
  box-shadow:var(--bl-mn-cursor-glow)}
.bl-mn-cursor::before{content:attr(data-cell);position:absolute;left:-4px;bottom:100%;min-width:22px;height:22px;box-sizing:border-box;padding:0 6px;
  display:flex;align-items:center;justify-content:center;font:700 13px/1 ui-monospace,monospace;color:#fff;background:var(--bl-mn-ring);
  border-radius:7px 7px 0 0}
.bl-mn-cursor.tab-in::before{bottom:auto;top:-4px;border-radius:0 0 7px 0}
.bl-mn-cursor.empty{border-style:dashed}
.bl-mn-cursor.moved{animation:bl-mn-cursor-in .45s ease-out}
@keyframes bl-mn-cursor-in{from{box-shadow:var(--bl-mn-cursor-flash)}}
/*
 * 曼荼羅九枡：どの泡も、泡（ヘッダー＋箱）が真ん中の枡で、まわりを泡の 4 辺を延ばした平行な棒で 8 つに区切った 1 つの泡。
 * 九枡全体が同じすりガラスの白（中身の文字を読みにくくしない）。外の角だけが丸く、真ん中の泡の角は四角。
 * ふだんは縁が細く、境はうっすら、数字は無い。今いる泡だけ縁が広がり、数字が出て、枡を押せる
 */
.bl-mn-masu{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
/*
 * 質感で見分ける（線で囲まない）。**面＝そこに在るもの、縁の光＝いま見ているもの**：
 *   枡の面：空きは膜の色／泡が座っている枡は一段濃い（占めているのは面で言う）
 *   縁：ふだんは白い照りと淡い影／今いる泡は影が深い／カーソルが指す泡は縁が光る（面は塗らない）／
 *       膜が開いた泡は影がいちばん深く、板が澄む／カーソルの枡は輪郭の光（面の濃さは変えない）
 * 縁の影は縁の線 1 本にだけ掛ける（面に掛けると、透ける面の下で影が色になって「塗った」ように見える）
 */
.bl-mn-masu g path{fill:var(--bl-mn-cell);stroke:none;transition:fill .12s}
/* 区切り＝ガラスの溝：暗い壁と明るい壁を 1px ずつ。ふだんは薄く、今いる泡・指している泡・触れている泡でだけ読める */
.bl-mn-masu :is(.groove-d,.groove-l){fill:none;stroke-width:1;pointer-events:none;shape-rendering:crispEdges;
  opacity:var(--bl-mn-groove-rest);transition:opacity .18s}
.bl-mn-masu:is(.focus,.sel) :is(.groove-d,.groove-l),.bl-mn-masu:has(+ .bl-mn-b:hover) :is(.groove-d,.groove-l){opacity:1}
.bl-mn-masu .groove-d{stroke:var(--bl-mn-groove-dark)}
.bl-mn-masu .groove-l{stroke:var(--bl-mn-groove-light)}
.bl-mn-masu path.edge{fill:none;stroke:var(--bl-mn-rim);stroke-width:var(--bl-mn-rim-w);pointer-events:none;
  filter:var(--bl-mn-rim-fx);transition:stroke .18s}
.bl-mn-masu.focus g path{pointer-events:auto;cursor:pointer}
.bl-mn-masu.focus path.edge{stroke:var(--bl-mn-rim-here);filter:var(--bl-mn-rim-fx-here)}
.bl-mn-masu:has(+ .bl-mn-b:hover) path.edge{filter:var(--bl-mn-rim-fx-here)}
.bl-mn-masu:has(+ .bl-mn-b.is-open) path.edge{filter:var(--bl-mn-rim-fx-open)}
.bl-mn-masu.focus g.on path{fill:var(--bl-mn-cell-on)}
.bl-mn-masu.focus g:hover path{fill:var(--bl-mn-cell-hover)}
.bl-mn-masu.focus g.cur path{fill:var(--bl-mn-cur-fill);stroke:var(--bl-mn-cur);stroke-width:2;stroke-linejoin:round}
.bl-mn-masu.focus g.cur.on path{fill:var(--bl-mn-cur-fill-on)}
/* カーソルが指している泡：縁が光る（面は塗らない ── 面の濃さは「泡が座っている」に取っておく） */
.bl-mn-masu.sel g path{fill:var(--bl-mn-cell-sel)}
.bl-mn-masu.sel path.edge{stroke:var(--bl-mn-rim-sel);filter:var(--bl-mn-rim-fx-sel)}
/* 運んでいる間：枡は落とし先。座っている泡が上に乗るので、地は薄く */
.bl-mn-masu.carrying g path{fill-opacity:.45}
/* 九枡の真ん中の泡：角は四角（まわりの棒がまっすぐ通る）。ヘッダーも箱も九枡と同じすりガラス。影は九枡の外側が受け持つ */
.bl-mn-b.is-masu,.bl-mn-b.is-masu>:is(.bl-mn-header,.bl-mn-body,.bl-mn-film,.bl-mn-size){border-radius:0!important}
/*
 * 溝の線は、縮んでも画面で 1px に見せる（--bl-mn-inv を掛ける）。ただし**枠線の太さでは描かない**（内側の影で描く）──
 * 枠線は中身の大きさの測りに入るので、縮尺で太さが変わると「縮む → 枠が太る → 大きく測れる → もっと縮む…」と回って泡が震える。
 * 箱の形（枠線＋余白）は見せ方に依らない
 */
.bl-mn-b.is-masu>:is(.bl-mn-body,.bl-mn-header){background:var(--bl-mn-glass);backdrop-filter:var(--bl-mn-glass-blur);
  -webkit-backdrop-filter:var(--bl-mn-glass-blur);border-color:transparent;
  box-shadow:inset calc(1px*var(--bl-mn-inv,1)) calc(1px*var(--bl-mn-inv,1)) 0 0 var(--bl-mn-groove-light),
    inset calc(-1px*var(--bl-mn-inv,1)) calc(-1px*var(--bl-mn-inv,1)) 0 0 var(--bl-mn-gd,var(--bl-mn-groove-dark-rest))}
/* 溝の暗い壁は、ふだんは薄い。今いる泡・指している泡・触れている泡でだけ読める（色だけ替える。太さは替えない） */
.bl-mn-masu:is(.focus,.sel)+.bl-mn-b,.bl-mn-b:hover{--bl-mn-gd:var(--bl-mn-groove-dark)}
/* 膜が開いた泡：板が澄む（膜越しの白さが取れる） */
.bl-mn-b.is-masu.is-open>.bl-mn-body{background:var(--bl-mn-open-pane)}
/* 溝の泡の側の半分：泡の左・上の枠は明るく、右・下の枠は暗い。ヘッダーと本体のあいだも同じ溝 */
.bl-mn-b.is-masu>.bl-mn-film{border:0}
/* スリップの膜：角のある膜。膜は虹色を薄く透かし、縁は膜の色の細い線、そのすぐ内側に白い光（描き方はフィルター） */
.bl-mn-slip{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.bl-mn-ripples{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:9000}
.bl-mn-slip .film{fill:url(#bl-mn-film-color)}
.bl-mn-slip .ridge,.bl-mn-slip .ridge-hl{fill:none;stroke-linecap:round}
.bl-mn-slip .ridge{stroke:url(#bl-mn-film-color);stroke-width:1.2;stroke-opacity:.9}
.bl-mn-slip .ridge-hl{stroke:#fff;stroke-width:3.4;stroke-opacity:.75}
.bl-mn[data-skin="mono"] .bl-mn-slip .film{fill:#999}
.bl-mn[data-skin="mono"] .bl-mn-slip .ridge{stroke:#999}
.bl-mn-drop{position:absolute;left:0;top:0;border:1.5px solid var(--bl-mn-sel-edge);box-shadow:var(--bl-mn-sel-glow);background:hsl(205 95% 62%/.12);border-radius:var(--bl-mn-radius);
  pointer-events:none;z-index:45;display:none}
.bl-mn-drop.nest{background:hsl(205 95% 62%/.22)}
.bl-mn-drop.out{background:none}
/* ふくらむ殻：物から泡が開くあいだ、物の矩形から泡の矩形へ広がる。皮は泡と同じ（押せない） */
.bl-mn-zoom{position:absolute;left:0;top:0;pointer-events:none;overflow:hidden;box-sizing:border-box;
  background:var(--bl-mn-film),var(--bl-mn-pane);border:1px solid var(--bl-mn-film-edge);box-shadow:var(--bl-mn-shadow-pop)}
.bl-mn-zoom-face{position:absolute!important;margin:0!important;transform-origin:0 0;pointer-events:none!important}
/* 殻が寄せきるまで、泡は見せない（生まれる時のふわっとも止める。殻から泡へ、つなぎ目無く替わる） */
.bl-mn-b.zooming{visibility:hidden;animation:none}
.bl-mn-pop{position:absolute;width:20px;height:20px;margin:-10px;border-radius:50%;border:2px solid var(--bl-mn-open);
  pointer-events:none;z-index:60;animation:bl-mn-pop .35s ease-out forwards}
@keyframes bl-mn-pop{to{transform:scale(6);opacity:0}}

.bl-mn-hud{position:absolute;z-index:80;background:var(--bl-mn-hud);border:1px solid var(--bl-mn-line);
  border-radius:12px;padding:6px 10px;font:12px/1.4 system-ui,sans-serif;color:var(--bl-mn-ink)}
.bl-mn-hud button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:2px 6px;border-radius:8px}
.bl-mn-hud button:hover{background:var(--bl-mn-chip)}
.bl-mn-crumb{left:12px;top:10px;display:flex;gap:4px;align-items:center;flex-wrap:wrap;max-width:55%}
.bl-mn-crumb b{color:var(--bl-mn-sel-ink);padding:2px 6px}
.bl-mn-tools{right:12px;top:10px;display:flex;gap:6px;align-items:center}
.bl-mn-mode{font-weight:700;padding:2px 8px;border-radius:8px;background:var(--bl-mn-chip)}
.bl-mn-pad{left:6px;bottom:8px;display:flex;flex-direction:column;align-items:center;gap:0;padding:0;
  background:none;border:0;box-shadow:none;pointer-events:none}
.bl-mn-pad .zero{pointer-events:auto;height:20px;padding:0 10px;background:var(--bl-mn-hud);border:1px solid var(--bl-mn-line);border-radius:999px}
/* 地図：再帰的な八分岐木。枠も地も持たず、海の上に直に描く（押せるのは点と、今いる泡の空いた席だけ） */
.bl-mn-star{display:block;overflow:visible;pointer-events:none;transition:opacity .25s}
.bl-mn-star.quiet{opacity:.55}
.bl-mn-star .lens-in{stop-color:var(--bl-mn-panel);stop-opacity:.86}
.bl-mn-star .lens-out{stop-color:var(--bl-mn-panel);stop-opacity:0}
.bl-mn-star .grid{fill:none;stroke:var(--bl-mn-film-edge);stroke-width:.6;opacity:.45}
.bl-mn-star .grid.here{stroke-width:.9;opacity:.8}
.bl-mn-star .branch{stroke:var(--bl-mn-film-edge);stroke-linecap:round}
/* 立体の地図：段は薄い板。今いる泡の段だけ濃く。幹は泡から自分の段へ下りる線 */
.bl-mn-star .floor .slab{fill:var(--bl-mn-panel);fill-opacity:.5;stroke:var(--bl-mn-film-edge);stroke-width:.7;opacity:.7}
.bl-mn-star .floor.here .slab{fill-opacity:.8;stroke:var(--bl-mn-open);stroke-width:1.2;opacity:1}
.bl-mn-star .floor .twig{stroke:var(--bl-mn-film-edge);stroke-width:.7;opacity:.55}
.bl-mn-star .floor .stem{stroke:var(--bl-mn-film-edge);stroke-width:1;stroke-dasharray:2 2}
.bl-mn-pad .dim{pointer-events:auto;height:18px;padding:0 8px;margin-bottom:3px;font-size:10px;background:var(--bl-mn-hud);border:1px solid var(--bl-mn-line);border-radius:999px}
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
