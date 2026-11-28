import type { Metadata } from "next";
import { DerivedCodesView } from "@/features/projects/DerivedCodesView";

export const metadata: Metadata = { title: "파생 코드" };

export default function Page() {
  return <DerivedCodesView />;
}
