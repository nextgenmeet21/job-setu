import type { Metadata } from "next";
import NotificationSettingsView from "@/features/notifications/components/NotificationSettingsView";

export const metadata: Metadata = {
  title: "Notification Settings | Job Setu",
  robots: { index: false, follow: false },
};

export default function NotificationSettingsPage() {
  return <NotificationSettingsView />;
}
