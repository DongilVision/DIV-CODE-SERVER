import type { Metadata } from "next";
import { MeView } from "@/features/auth/MeView";

export const metadata: Metadata = { title: "내 로그인" };

export default function Page() {
  return <MeView />;
}
