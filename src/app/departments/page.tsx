import type { Metadata } from "next";
import { DepartmentsView } from "@/features/users/DepartmentsView";

export const metadata: Metadata = { title: "조직" };

export default function Page() {
  return <DepartmentsView />;
}
