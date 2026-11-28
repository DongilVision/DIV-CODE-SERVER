"use client";

import { Copy } from "lucide-react";
import { useFeedback } from "../feedback/FeedbackProvider";
import { copyText } from "@/lib/clipboard";

/** 코드 표시 + 클릭 복사 */
export function CodeChip({ code, size = "md" }: { code: string; size?: "md" | "lg" }) {
  const { toast } = useFeedback();
  return (
    <button
      type="button"
      className={`code-chip code-chip--${size}`}
      title="클릭하여 복사"
      onClick={async (e) => {
        e.stopPropagation();
        const done = await copyText(code);
        if (done) toast("success", `${code} 복사됨`);
        else toast("error", "복사하지 못했습니다", "브라우저가 클립보드 접근을 허용하지 않았습니다.");
      }}
    >
      <span className="mono">{code}</span>
      <Copy size={size === "lg" ? 15 : 12} className="code-chip__icon" aria-hidden />
    </button>
  );
}
