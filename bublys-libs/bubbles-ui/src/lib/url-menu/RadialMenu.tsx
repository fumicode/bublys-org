import { ComponentPropsWithoutRef, FC, Ref, useEffect, useRef } from 'react';
import styled from 'styled-components';
import {
  URL_MENU_DIRECTIONS,
  urlMenuItemAt,
  type UrlMenuItem,
  type UrlMenuTarget,
} from './urlMenuRegistry.js';

const RADIUS = 62;
const SLOT = 44;
const EDGE = RADIUS + SLOT / 2 + 8;

type RadialMenuProps = {
  /** 押した位置（画面座標） */
  x: number;
  y: number;
  /** どこに対して開いたか（席に座る項目が、そこで使えるかを決める） */
  target: UrlMenuTarget;
  onPick: (item: UrlMenuItem) => void;
  onClose: () => void;
};

/**
 * 8 方向のメニュー。押した所を中心に、上から時計回りに 8 つの席がある。
 * 席に何が座るかは登録簿（`registerUrlMenuItem`）が決める。空いている席は点だけ見せる
 * ── 「ここにも何か来うる」形を先に覚えてもらうため。
 *
 * 外を押す・Esc・ホイールで閉じる。
 */
export const RadialMenu: FC<RadialMenuProps> = ({ x, y, target, onPick, onClose }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      onCloseRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    const onWheel = () => onCloseRef.current();
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('wheel', onWheel, { capture: true, passive: true });
    return () => {
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('wheel', onWheel, true);
    };
  }, []);

  // 席が画面の外に出ないよう、中心を内側へ寄せる
  const vw = typeof window === 'undefined' ? 1024 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 768 : window.innerHeight;
  const cx = Math.min(Math.max(x, EDGE), vw - EDGE);
  const cy = Math.min(Math.max(y, EDGE), vh - EDGE);

  return (
    <StyledRadialMenu
      ref={rootRef}
      style={{ left: cx, top: cy }}
      role="menu"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      {/* 8 つの席が乗る輪。表のような込み入った所でも「8 方向」の形が読めるように */}
      <div className="e-ring" aria-hidden />
            <div className="e-hub" onClick={onClose} title="閉じる" />
      {URL_MENU_DIRECTIONS.map(({ dir, angle }) => {
        const registered = urlMenuItemAt(dir);
        const item = registered && (registered.available?.(target) ?? true) ? registered : undefined;
        const rad = (angle * Math.PI) / 180;
        const style = {
          left: Math.cos(rad) * RADIUS,
          top: Math.sin(rad) * RADIUS,
        };
        if (!item) {
          return <span key={dir} className="e-slot is-empty" style={style} aria-hidden />;
        }
        return (
          <button
            key={dir}
            type="button"
            role="menuitem"
            className={`e-slot is-${dir}`}
            style={style}
            title={item.label}
            onClick={() => onPick(item)}
          >
            <span className="e-icon">{item.icon}</span>
            <span className="e-label">{item.label}</span>
          </button>
        );
      })}
    </StyledRadialMenu>
  );
};

const StyledRadialMenu = styled.div<ComponentPropsWithoutRef<'div'> & { ref?: Ref<HTMLDivElement> }>`
  position: fixed;
  z-index: 100000;
  width: 0;
  height: 0;
  animation: radial-menu-in 140ms ease-out;

  @keyframes radial-menu-in {
    from {
      opacity: 0;
      transform: scale(0.6);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  .e-ring {
    position: absolute;
    left: ${-(RADIUS + SLOT / 2 + 4)}px;
    top: ${-(RADIUS + SLOT / 2 + 4)}px;
    width: ${(RADIUS + SLOT / 2 + 4) * 2}px;
    height: ${(RADIUS + SLOT / 2 + 4) * 2}px;
    border-radius: 50%;
    background: radial-gradient(
      circle,
      rgba(255, 255, 255, 0) 0 ${RADIUS - SLOT / 2 - 6}px,
      rgba(245, 243, 255, 0.72) ${RADIUS - SLOT / 2 - 5}px
    );
    box-shadow: 0 8px 28px rgba(30, 20, 70, 0.18);
    backdrop-filter: blur(3px);
    -webkit-mask: radial-gradient(circle, transparent 0 ${RADIUS - SLOT / 2 - 6}px, black ${RADIUS - SLOT / 2 - 5}px);
    mask: radial-gradient(circle, transparent 0 ${RADIUS - SLOT / 2 - 6}px, black ${RADIUS - SLOT / 2 - 5}px);
    pointer-events: none;
  }

  .e-hub {
    position: absolute;
    left: -9px;
    top: -9px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.85);
    border: 1px solid rgba(80, 70, 140, 0.25);
    box-shadow: 0 1px 4px rgba(30, 20, 70, 0.2);
    cursor: pointer;
  }

  .e-slot {
    position: absolute;
    width: ${SLOT}px;
    height: ${SLOT}px;
    margin: ${-SLOT / 2}px 0 0 ${-SLOT / 2}px;
    box-sizing: border-box;
    border-radius: 50%;
  }

  .e-slot.is-empty {
    width: 8px;
    height: 8px;
    margin: -4px 0 0 -4px;
    background: rgba(80, 70, 140, 0.28);
  }

  button.e-slot {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 1px solid rgba(255, 255, 255, 0.8);
    background: rgba(255, 255, 255, 0.94);
    color: #3a2f6b;
    box-shadow:
      0 6px 18px rgba(30, 20, 70, 0.22),
      0 1px 3px rgba(30, 20, 70, 0.15);
    cursor: pointer;
    transition: transform 0.12s ease, background 0.12s ease;

    &:hover,
    &:focus-visible {
      transform: scale(1.1);
      background: white;
      outline: none;
    }
  }

  .e-icon {
    display: flex;
  }

  /* 名前は席の外側に出す（右の席なら右へ） */
  .e-label {
    position: absolute;
    white-space: nowrap;
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 999px;
    background: rgba(30, 24, 60, 0.75);
    color: white;
    pointer-events: none;
  }
  .is-e .e-label {
    left: calc(100% + 4px);
  }
  .is-w .e-label {
    right: calc(100% + 4px);
  }
  .is-n .e-label,
  .is-ne .e-label,
  .is-nw .e-label {
    bottom: calc(100% + 4px);
  }
  .is-s .e-label,
  .is-se .e-label,
  .is-sw .e-label {
    top: calc(100% + 4px);
  }
`;
