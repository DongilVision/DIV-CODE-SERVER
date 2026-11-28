"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

/*
 * 알림 두 종류
 *  - 토스트(toast): 우측 상단, 여러 개가 쌓이고 저절로 사라지는 결과 알림
 *  - 스낵바(snackbar): 하단 중앙, 한 번에 하나, 실행 버튼(예: 복사)을 붙일 수 있음
 */

export type ToastTone = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
  leaving?: boolean;
}

interface SnackbarItem {
  id: number;
  message: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

interface FeedbackApi {
  toast: (tone: ToastTone, title: string, description?: string) => void;
  snackbar: (message: ReactNode, action?: { label: string; onClick: () => void }) => void;
}

const FeedbackContext = createContext<FeedbackApi | null>(null);

const TOAST_MS = 3800;
const SNACKBAR_MS = 6000;

const ICONS: Record<ToastTone, ReactNode> = {
  success: <CheckCircle2 size={18} />,
  error: <XCircle size={18} />,
  info: <Info size={18} />,
  warning: <AlertTriangle size={18} />,
};

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [snack, setSnack] = useState<SnackbarItem | null>(null);
  const seq = useRef(0);
  const snackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback((id: number) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 220);
  }, []);

  const toast = useCallback<FeedbackApi["toast"]>(
    (tone, title, description) => {
      const id = ++seq.current;
      setToasts((list) => [...list.slice(-3), { id, tone, title, description }]);
      setTimeout(() => dismissToast(id), tone === "error" ? TOAST_MS * 1.6 : TOAST_MS);
    },
    [dismissToast],
  );

  const closeSnack = useCallback(() => {
    if (snackTimer.current) clearTimeout(snackTimer.current);
    setSnack(null);
  }, []);

  const snackbar = useCallback<FeedbackApi["snackbar"]>(
    (message, action) => {
      if (snackTimer.current) clearTimeout(snackTimer.current);
      setSnack({ id: ++seq.current, message, actionLabel: action?.label, onAction: action?.onClick });
      snackTimer.current = setTimeout(() => setSnack(null), SNACKBAR_MS);
    },
    [],
  );

  useEffect(() => () => {
    if (snackTimer.current) clearTimeout(snackTimer.current);
  }, []);

  const api = useMemo(() => ({ toast, snackbar }), [toast, snackbar]);

  return (
    <FeedbackContext.Provider value={api}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}${t.leaving ? " is-leaving" : ""}`} role={t.tone === "error" ? "alert" : "status"}>
            <span className="toast__icon">{ICONS[t.tone]}</span>
            <div className="toast__body">
              <p className="toast__title">{t.title}</p>
              {t.description && <p className="toast__desc">{t.description}</p>}
            </div>
            <button className="toast__close" onClick={() => dismissToast(t.id)} aria-label="알림 닫기">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      {snack && (
        <div key={snack.id} className="snackbar" role="status" aria-live="polite">
          <span className="snackbar__msg">{snack.message}</span>
          {snack.actionLabel && (
            <button
              className="snackbar__action"
              onClick={() => {
                snack.onAction?.();
                closeSnack();
              }}
            >
              {snack.actionLabel}
            </button>
          )}
          <button className="snackbar__close" onClick={closeSnack} aria-label="닫기">
            <X size={16} />
          </button>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error("useFeedback 은 FeedbackProvider 안에서만 쓸 수 있습니다.");
  return ctx;
}
