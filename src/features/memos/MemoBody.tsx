"use client";

import { Check } from "lucide-react";
import { parseMemoLines } from "@/domain/memos";

/** 카드 내용: [] 로 시작하는 줄은 체크박스로 그리고, 누르면 onToggle(줄 번호) */
export function MemoBody({ content, onToggle }: { content: string; onToggle: (line: number) => void }) {
  if (!content) return <div className="memo-card__body"><span className="subtle">내용 없음</span></div>;
  const lines = parseMemoLines(content);

  // 이어진 글 줄은 하나로 묶어 줄바꿈을 그대로 보인다
  const blocks: ({ type: "text"; key: number; text: string } | { type: "check"; key: number; line: number; checked: boolean; text: string; indent: number })[] = [];
  for (const l of lines) {
    const last = blocks[blocks.length - 1];
    if (l.kind === "text") {
      if (last?.type === "text") last.text += `\n${l.text}`;
      else blocks.push({ type: "text", key: l.line, text: l.text });
    } else {
      blocks.push({ type: "check", key: l.line, line: l.line, checked: l.checked, text: l.text, indent: l.indent.replace(/\t/g, "  ").length });
    }
  }

  return (
    <div className="memo-card__body">
      {blocks.map((b) =>
        b.type === "text" ? (
          <span key={b.key} className="memo-line">
            {b.text}
          </span>
        ) : (
          <label
            key={b.key}
            className={`memo-check${b.checked ? " is-done" : ""}`}
            style={b.indent ? { paddingLeft: `${Math.min(b.indent, 8) * 0.5}em` } : undefined}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            draggable={false}
            onDragStart={(e) => e.preventDefault()}
          >
            <input type="checkbox" checked={b.checked} onChange={() => onToggle(b.line)} />
            <span className="memo-check__box" aria-hidden>
              {b.checked && <Check size={12} strokeWidth={3} />}
            </span>
            <span className="memo-check__text">{b.text || " "}</span>
          </label>
        ),
      )}
    </div>
  );
}
