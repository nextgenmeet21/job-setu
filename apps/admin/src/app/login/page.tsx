import type { Metadata } from "next";
import AdminLoginPage from "@/features/admin/components/AdminLoginPage";

export const metadata: Metadata = {
  title: "Super Admin Sign In | Job Setu",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return <AdminLoginPage />;
}
