import type { Metadata } from "next";
import { UsersView } from "@/features/users/UsersView";

export const metadata: Metadata = { title: "사용자" };

export default function Page() {
  return <UsersView />;
}
