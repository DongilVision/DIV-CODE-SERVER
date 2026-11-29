"use client";

import { useEffect, useState, type DragEvent, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, FolderKanban, GripVertical, Plus, SquareCheck, Star } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/form/Button";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { api } from "@/lib/api-client";
import { useResource } from "@/lib/use-resource";
import type { Memo } from "@/domain/types";
import { MEMO_PAGE_SIZE, MEMO_SORTS, moveItem, sortMemos, toggleMemoCheck, memoCheckCount, type MemoSort } from "@/domain/memos";
import { MemoBody } from "./MemoBody";
import { SegmentedControl } from "@/components/form/SegmentedControl";

const SORT_KEY = "cs.memos.sort";
import { ErrorState } from "../shared/ErrorState";
import { MemoDialog } from "./MemoDialog";

/** 메모카드: 4 x 3 카드, 끌어서 위치를 바꾼다 (순서는 저장된다) */
export function MemosView() {
  const { data, error, reload, setData } = useResource<Memo[]>("/api/memos");
  const [page, setPage] = useState(0);
  const [dragId, setDragId] = useState<number | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; memo: Memo | null }>({ open: false, memo: null });
  const { toast } = useFeedback();

  const [sort, setSortState] = useState<MemoSort>("manual");
  const manual = sort === "manual";

  // 고른 정렬은 이 브라우저에 기억한다
  useEffect(() => {
    const saved = window.localStorage.getItem(SORT_KEY) as MemoSort | null;
    if (saved && MEMO_SORTS.some((o) => o.value === saved)) setSortState(saved);
  }, []);
  function setSort(next: MemoSort) {
    setSortState(next);
    setPage(0);
    window.localStorage.setItem(SORT_KEY, next);
  }

  const memos = data ?? [];
  // 화면에 보이는 순서. 직접 정렬일 때만 끌어서 옮길 수 있다 (그때는 memos 와 같은 순서)
  const shown = sortMemos(memos, sort);
  const pageCount = Math.max(1, Math.ceil(memos.length / MEMO_PAGE_SIZE));
  const cur = Math.min(page, pageCount - 1);
  const start = cur * MEMO_PAGE_SIZE;
  const visible = shown.slice(start, start + MEMO_PAGE_SIZE);
  const empty = MEMO_PAGE_SIZE - visible.length;

  async function saveOrder(next: Memo[]) {
    const prev = memos;
    setData(next);
    try {
      setData(await api.put<Memo[]>("/api/memos/order", { ids: next.map((m) => m.id) }));
    } catch (e) {
      setData(prev);
      toast("error", "순서를 저장하지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  function moveTo(id: number, to: number) {
    const from = memos.findIndex((m) => m.id === id);
    if (from < 0 || from === to) return;
    void saveOrder(moveItem(memos, from, to));
  }

  async function toggleStar(m: Memo) {
    setData(memos.map((x) => (x.id === m.id ? { ...x, starred: !m.starred } : x)));
    try {
      const saved = await api.patch<Memo>(`/api/memos/${m.id}`, { starred: !m.starred });
      setData((list) => (list ?? []).map((x) => (x.id === saved.id ? saved : x)));
    } catch (e) {
      void reload();
      toast("error", "별표를 바꾸지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  // 내용의 [] 줄 체크 (다른 칸은 건드리지 않고 내용만 고친다)
  async function toggleCheck(m: Memo, line: number) {
    const content = toggleMemoCheck(m.content, line);
    if (content === m.content) return;
    setData(memos.map((x) => (x.id === m.id ? { ...x, content } : x)));
    try {
      const saved = await api.patch<Memo>(`/api/memos/${m.id}`, { content });
      setData((list) => (list ?? []).map((x) => (x.id === saved.id ? saved : x)));
    } catch (e) {
      void reload();
      toast("error", "체크를 저장하지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  // ── 끌어서 놓기 ──
  const dragProps = (key: string, onDropTo: () => void) => ({
    onDragOver: (e: DragEvent) => {
      if (dragId === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (overKey !== key) setOverKey(key);
    },
    onDragLeave: () => setOverKey((k) => (k === key ? null : k)),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOverKey(null);
      if (dragId !== null) onDropTo();
      setDragId(null);
    },
  });

  // 키보드: Alt + ← → ↑ ↓ 로 한 칸 / 한 줄 옮긴다
  function onCardKey(e: KeyboardEvent, m: Memo, index: number) {
    if (e.key === "Enter") return setDialog({ open: true, memo: m });
    if (!e.altKey || !manual) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = Math.max(0, Math.min(memos.length - 1, index + step));
    moveTo(m.id, to);
    setPage(Math.floor(to / MEMO_PAGE_SIZE));
  }

  return (
    <div className="page memo-page">
      <PageHeader
        title="메모카드"
        description={
          manual
            ? "나만 보는 메모입니다. 카드를 끌어서 위치를 바꾸세요 (키보드: Alt + 방향키)."
            : `${MEMO_SORTS.find((o) => o.value === sort)?.label} 순으로 보는 중입니다. 위치를 바꾸려면 [직접] 을 고르세요.`
        }
        actions={
          <>
            <SegmentedControl<MemoSort> ariaLabel="정렬" value={sort} options={MEMO_SORTS} onChange={setSort} />
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setDialog({ open: true, memo: null })}>
              새 메모
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <>
          <div className="memo-grid">
            {!data
              ? Array.from({ length: MEMO_PAGE_SIZE }).map((_, i) => <div key={i} className="memo-card memo-card--loading"><span className="skeleton" /></div>)
              : visible.map((m, i) => {
                  const index = start + i;
                  return (
                    <article
                      key={m.id}
                      className={[
                        "memo-card",
                        `memo-card--${m.priority.toLowerCase()}`,
                        !manual && "is-fixed",
                        dragId === m.id && "is-dragging",
                        overKey === `m${m.id}` && dragId !== m.id && "is-over",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      draggable={manual}
                      tabIndex={0}
                      aria-label={`${m.priority} ${m.title}, 완료율 ${m.progress}%${m.starred ? " (별표)" : ""}`}
                      onDragStart={(e) => {
                        setDragId(m.id);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", String(m.id));
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverKey(null);
                      }}
                      {...(manual ? dragProps(`m${m.id}`, () => dragId !== null && moveTo(dragId, index)) : {})}
                      onClick={() => setDialog({ open: true, memo: m })}
                      onKeyDown={(e) => onCardKey(e, m, index)}
                    >
                      <header className="memo-card__head">
                        {manual && <GripVertical size={14} className="memo-card__grip" aria-hidden />}
                        <span className={`memo-prio memo-prio--${m.priority.toLowerCase()}`} title={`우선순위 ${m.priority}`}>
                          {m.priority}
                        </span>
                        <h3 className="memo-card__title" title={m.title}>
                          {m.title}
                        </h3>
                        <button
                          type="button"
                          className={`memo-star${m.starred ? " is-on" : ""}`}
                          aria-pressed={m.starred}
                          aria-label={m.starred ? "별표 빼기" : "별표"}
                          title={m.starred ? "별표 빼기" : "별표"}
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleStar(m);
                          }}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <Star size={16} fill={m.starred ? "currentColor" : "none"} />
                        </button>
                      </header>
                      <div className={`memo-card__progress${m.progress === 100 ? " is-done" : ""}`} title={`완료율 ${m.progress}%`}>
                        <span className="memo-progress" aria-hidden>
                          <span className="memo-progress__bar" style={{ width: `${m.progress}%` }} />
                        </span>
                        {(() => {
                          const c = memoCheckCount(m.content);
                          return c.total > 0 ? (
                            <span className={`memo-card__checks num${c.done === c.total ? " is-all" : ""}`} title={`체크 ${c.done} / ${c.total}`}>
                              <SquareCheck size={12} aria-hidden /> {c.done}/{c.total}
                            </span>
                          ) : null;
                        })()}
                        <span className="num">{m.progress}%</span>
                      </div>
                      <MemoBody content={m.content} onToggle={(line) => void toggleCheck(m, line)} />
                      {m.projectCode && (
                        <footer className="memo-card__foot" title={m.projectName ?? m.projectCode}>
                          <FolderKanban size={13} aria-hidden />
                          <span className="mono">{m.projectCode}</span>
                          {m.projectName && <span className="memo-card__project">{m.projectName}</span>}
                        </footer>
                      )}
                    </article>
                  );
                })}
            {data &&
              Array.from({ length: empty }).map((_, i) => (
                <button
                  key={`empty-${i}`}
                  type="button"
                  className={`memo-card memo-card--empty${overKey === `e${i}` ? " is-over" : ""}`}
                  onClick={() => setDialog({ open: true, memo: null })}
                  {...dragProps(`e${i}`, () => dragId !== null && moveTo(dragId, memos.length - 1))}
                  tabIndex={i === 0 ? 0 : -1}
                  aria-label="새 메모"
                >
                  {i === 0 && (
                    <>
                      <Plus size={18} /> 새 메모
                    </>
                  )}
                </button>
              ))}
          </div>

          {pageCount > 1 && (
            <nav className="memo-pager" aria-label="메모 쪽">
              <button
                type="button"
                className={`memo-pager__btn${overKey === "prev" ? " is-over" : ""}`}
                disabled={cur === 0}
                onClick={() => setPage(cur - 1)}
                {...dragProps("prev", () => dragId !== null && cur > 0 && (moveTo(dragId, (cur - 1) * MEMO_PAGE_SIZE), setPage(cur - 1)))}
                title="앞 쪽 (카드를 여기에 놓으면 앞 쪽 첫 자리로)"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="memo-pager__label num">
                {cur + 1} / {pageCount}
              </span>
              <button
                type="button"
                className={`memo-pager__btn${overKey === "next" ? " is-over" : ""}`}
                disabled={cur >= pageCount - 1}
                onClick={() => setPage(cur + 1)}
                {...dragProps("next", () => dragId !== null && cur < pageCount - 1 && (moveTo(dragId, (cur + 1) * MEMO_PAGE_SIZE), setPage(cur + 1)))}
                title="다음 쪽 (카드를 여기에 놓으면 다음 쪽 첫 자리로)"
              >
                <ChevronRight size={16} />
              </button>
            </nav>
          )}
        </>
      )}

      <MemoDialog
        open={dialog.open}
        memo={dialog.memo}
        onClose={() => setDialog({ open: false, memo: null })}
        onSaved={(m, created) => {
          setDialog({ open: false, memo: null });
          if (created) {
            setData((list) => [m, ...(list ?? [])]);
            setPage(0);
          } else setData((list) => (list ?? []).map((x) => (x.id === m.id ? m : x)));
        }}
        onDeleted={(id) => {
          setDialog({ open: false, memo: null });
          setData((list) => (list ?? []).filter((x) => x.id !== id));
        }}
      />
    </div>
  );
}
