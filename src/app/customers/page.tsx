import type { Metadata } from "next";
import { CustomersView } from "@/features/customers/CustomersView";

export const metadata: Metadata = { title: "고객사" };

export default function Page() {
  return <CustomersView />;
}
