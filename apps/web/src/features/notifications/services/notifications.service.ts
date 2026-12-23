import {
  AuthApiError,
  getAuthApiBaseUrl,
  parseAuthErrorResponse,
} from "@/features/auth/services/auth.service";

export type NotificationTypeKey =
  | "job_alerts"
  | "deadline_reminders"
  | "announcements"
  | "marketing";

export interface CandidateNotificationPreference {
  type: NotificationTypeKey;
  label: string;
  description: string;
  push: boolean;
  email: boolean;
}

export interface NotificationSettingsResponse {
  settings: CandidateNotificationPreference[];
  quiet_hours_ist: string;
  quiet_hours_active_now: boolean;
}

export interface CandidateNotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  channel: string;
  read_at: string | null;
  created_at: string | null;
}

function requireBaseUrl(): string {
  const url = getAuthApiBaseUrl();
  if (!url) {
    throw new AuthApiError("API URL is not configured.", 0, {
      code: "API_UNCONFIGURED",
    });
  }
  return url;
}

export async function fetchNotificationSettings(): Promise<NotificationSettingsResponse> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/api/v1/notification-settings`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw await parseAuthErrorResponse(res);
  const body = (await res.json()) as { data: NotificationSettingsResponse };
  return body.data;
}

export async function updateNotificationSettings(
  settings: Array<{ type: NotificationTypeKey; push: boolean; email: boolean }>,
): Promise<NotificationSettingsResponse> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/api/v1/notification-settings`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ settings }),
  });
  if (!res.ok) throw await parseAuthErrorResponse(res);
  const body = (await res.json()) as { data: NotificationSettingsResponse };
  return body.data;
}

export async function fetchCandidateNotifications(page = 1): Promise<{
  items: CandidateNotificationItem[];
  unread_count: number;
}> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(
    `${baseUrl}/api/v1/me/notifications?page=${page}&per_page=20`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    },
  );
  if (!res.ok) throw await parseAuthErrorResponse(res);
  const body = (await res.json()) as {
    data?: CandidateNotificationItem[];
    unread_count?: number;
  };
  return {
    items: body.data ?? [],
    unread_count: body.unread_count ?? 0,
  };
}

export async function markCandidateNotificationRead(id: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/api/v1/me/notifications/${id}/read`, {
    method: "PATCH",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw await parseAuthErrorResponse(res);
}
