import type { Metadata } from "next";
import LoginPage from "@/features/auth/components/LoginPage";

export const metadata: Metadata = {
  title: "Login | Job Setu",
  description:
    "Sign in or create your free Job Setu account to discover verified Government IT jobs, check eligibility, and receive instant alerts.",
};

export default function Page() {
  return <LoginPage />;
}
