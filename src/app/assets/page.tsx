import type { Metadata } from "next";
import { AssetsView } from "@/features/assets/AssetsView";

export const metadata: Metadata = { title: "재물관리" };

export default function Page() {
  return <AssetsView />;
}
