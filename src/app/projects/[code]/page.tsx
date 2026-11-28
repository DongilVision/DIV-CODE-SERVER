import { ProjectDetailView } from "@/features/projects/ProjectDetailView";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  return { title: (await params).code };
}

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <ProjectDetailView code={(await params).code} />;
}
