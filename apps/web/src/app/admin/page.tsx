import type { Metadata } from "next";
import AdminWorkspace from "@/features/admin/components/AdminWorkspace";

export const metadata: Metadata = {
  title: "Admin Console | Job Setu",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminWorkspace />;
}
