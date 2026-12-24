import { redirect } from "next/navigation";

/** Onboarding lives inside the dashboard; this route keeps old links working. */
export default function OnboardingPage() {
  redirect("/dashboard");
}
