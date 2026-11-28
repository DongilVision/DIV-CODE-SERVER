import type { Metadata } from "next";
import { ProjectsView } from "@/features/projects/ProjectsView";

export const metadata: Metadata = { title: "프로젝트" };

export default async function Page({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const { customer } = await searchParams;
  return <ProjectsView customerCode={customer} />;
}
