import type { Metadata } from "next";
import { MemosView } from "@/features/memos/MemosView";

export const metadata: Metadata = { title: "메모카드" };

export default function Page() {
  return <MemosView />;
}
