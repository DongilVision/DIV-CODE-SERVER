"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  tone?: "default" | "danger";
  disabled?: boolean;
  shortcut?: string;
}

export type MenuEntry = MenuItem | "separator";

interface OpenState {
  x: number;
  y: number;
  items: MenuEntry[];
  title?: string;
}

type OpenMenu = (e: { clientX: number; clientY: number; preventDefault: () => void }, items: MenuEntry[], title?: string) => void;

const ContextMenuContext = createContext<OpenMenu | null>(null);

/**
 * 브라우저 기본 우클릭 메뉴를 막고, 화면에서 정의한 메뉴를 띄운다.
 * 입력창·텍스트창 안에서는 붙여넣기 등을 위해 기본 메뉴를 그대로 둔다.
 */
export function ContextMenuProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OpenState | null>(null);

  useEffect(() => {
    const block = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      e.preventDefault();
    };
    document.addEventListener("contextmenu", block);
    return () => document.removeEventListener("contextmenu", block);
  }, []);

  const open = useCallback<OpenMenu>((e, items, title) => {
    e.preventDefault();
    setState({ x: e.clientX, y: e.clientY, items, title });
  }, []);

  return (
    <ContextMenuContext.Provider value={open}>
      {children}
      {state && <MenuSurface {...state} onClose={() => setState(null)} />}
    </ContextMenuContext.Provider>
  );
}

export function useContextMenu() {
  const ctx = useContext(ContextMenuContext);
  if (!ctx) throw new Error("useContextMenu 는 ContextMenuProvider 안에서만 쓸 수 있습니다.");
  return ctx;
}

function MenuSurface({ x, y, items, title, onClose }: OpenState & { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  // 화면 밖으로 나가지 않게 위치 보정
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPos({
      left: Math.min(x, window.innerWidth - width - 8),
      top: Math.min(y, window.innerHeight - height - 8),
    });
    el.querySelector<HTMLElement>("button:not([disabled])")?.focus();
  }, [x, y]);

  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof MouseEvent && ref.current?.contains(e.target as Node)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const buttons = Array.from(ref.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? []);
        const i = buttons.indexOf(document.activeElement as HTMLElement);
        const next = e.key === "ArrowDown" ? (i + 1) % buttons.length : (i - 1 + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("contextmenu", close, true);
    window.addEventListener("blur", onClose);
    window.addEventListener("resize", onClose);
    document.addEventListener("scroll", onClose, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("contextmenu", close, true);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("resize", onClose);
      document.removeEventListener("scroll", onClose, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div ref={ref} className="menu menu--floating" role="menu" style={{ left: pos.left, top: pos.top }}>
      {title && <div className="menu__title">{title}</div>}
      <MenuList items={items} onDone={onClose} />
    </div>,
    document.body,
  );
}

/** 우클릭 메뉴와 드롭다운이 함께 쓰는 메뉴 목록 */
export function MenuList({ items, onDone }: { items: MenuEntry[]; onDone: () => void }) {
  return (
    <>
      {items.map((item, i) =>
        item === "separator" ? (
          <div key={`sep-${i}`} className="menu__sep" role="separator" />
        ) : (
          <button
            key={item.label}
            role="menuitem"
            className={`menu__item${item.tone === "danger" ? " menu__item--danger" : ""}`}
            disabled={item.disabled}
            onClick={() => {
              onDone();
              item.onSelect();
            }}
          >
            <span className="menu__icon">{item.icon}</span>
            <span className="menu__label">{item.label}</span>
            {item.shortcut && <kbd className="menu__kbd">{item.shortcut}</kbd>}
          </button>
        ),
      )}
    </>
  );
}
