const IST_TIMEZONE = "Asia/Kolkata";
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function pluralize(
  count: number,
  singular: string,
  plural = `${singular}s`,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function getYmdInIst(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    year: Number(lookup.year),
    month: Number(lookup.month),
    day: Number(lookup.day),
  };
}

function extractCalendarYmdInIst(
  raw: string,
): { year: number; month: number; day: number } | null {
  const trimmed = raw.trim();
  // Preserve date-only values ("2026-12-30") and UTC midnight ISOs ("2026-12-30T00:00:00.000Z")
  // so they never shift by a day in client or server timezones.
  const dateOnlyMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.000)?Z?)?$/,
  );
  if (dateOnlyMatch) {
    return {
      year: Number(dateOnlyMatch[1]),
      month: Number(dateOnlyMatch[2]),
      day: Number(dateOnlyMatch[3]),
    };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return getYmdInIst(parsed);
}

export interface FormattedDeadline {
  text: string;
  dateLabel: string;
  remainingLabel: string;
  diffDays: number;
  isUrgent: boolean;
  isOverdue: boolean;
}

export function formatDeadlineWithRemaining(
  rawDate: string | null | undefined,
  referenceNow = new Date(),
): FormattedDeadline | null {
  if (!rawDate) return null;
  const target = extractCalendarYmdInIst(rawDate);
  if (!target) return null;

  const today = getYmdInIst(referenceNow);
  const targetUtcDay = Date.UTC(target.year, target.month - 1, target.day);
  const todayUtcDay = Date.UTC(today.year, today.month - 1, today.day);
  const diffDays = Math.round((targetUtcDay - todayUtcDay) / MS_PER_DAY);

  const dateLabel = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(targetUtcDay));

  let remainingLabel: string;
  if (diffDays > 0) {
    remainingLabel = `${pluralize(diffDays, "day")} left`;
  } else if (diffDays === 0) {
    remainingLabel = "Due today";
  } else {
    remainingLabel = `${pluralize(Math.abs(diffDays), "day")} overdue`;
  }

  return {
    text: `${dateLabel} · ${remainingLabel}`,
    dateLabel,
    remainingLabel,
    diffDays,
    isUrgent: diffDays >= 0 && diffDays <= 7,
    isOverdue: diffDays < 0,
  };
}

export function formatActionBadge(action: string): {
  label: string;
  cls: string;
} {
  const upper = action.trim().toUpperCase();
  if (upper === "LOGIN" || upper.includes("LOGIN")) {
    return {
      label: "LOGIN",
      cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    };
  }
  if (upper === "LOGOUT" || upper.includes("LOGOUT")) {
    return {
      label: "LOGOUT",
      cls: "bg-slate-100 text-slate-700 border border-slate-300",
    };
  }
  if (upper.includes("CREATE") || upper.includes("DUPLICATE")) {
    return {
      label: "CREATE",
      cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    };
  }
  if (upper.includes("DELETE") || upper.includes("REVOKE")) {
    return {
      label: "DELETE",
      cls: "bg-red-50 text-red-700 border border-red-200",
    };
  }
  if (upper.includes("CSV") || upper.includes("IMPORT")) {
    return {
      label: "IMPORT",
      cls: "bg-amber-50 text-amber-800 border border-amber-200",
    };
  }
  return {
    label: "UPDATE",
    cls: "bg-blue-50 text-[#2563EB] border border-blue-200",
  };
}

export function formatActivityTimestamp(
  iso: string | null | undefined,
  referenceNow = new Date(),
): { relative: string; fullIst: string } {
  if (!iso) return { relative: "—", fullIst: "Unknown time" };
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { relative: iso, fullIst: iso };
  }

  const fullIst = `${new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(parsed)} IST`;

  const diffSec = Math.floor((referenceNow.getTime() - parsed.getTime()) / 1000);
  if (diffSec < 60) {
    return { relative: diffSec < 5 ? "Just now" : `${diffSec}s ago`, fullIst };
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return { relative: `${diffMin}m ago`, fullIst };
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return { relative: `${diffHr}h ago`, fullIst };
  }
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays <= 14) {
    return { relative: `${diffDays}d ago`, fullIst };
  }

  const shortDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
  return { relative: shortDate, fullIst };
}

const FIELD_LABELS: Record<string, string> = {
  title: "Title",
  slug: "Slug",
  status: "Status",
  is_featured: "Featured",
  total_vacancies: "Vacancies",
  last_date: "Deadline",
  notification_url: "Notification URL",
  apply_url: "Apply URL",
  organisation_type_id: "Org Type",
  state_id: "State",
  website: "Website",
  name: "Name",
};

export function formatChangedFields(
  changes: Record<string, unknown> | null | undefined,
): string[] {
  if (!changes || typeof changes !== "object") return [];

  if (Array.isArray(changes.fields)) {
    return changes.fields
      .filter((item): item is string => typeof item === "string" && item.length > 0)
      .map((key) => FIELD_LABELS[key] ?? key.replace(/_/g, " "));
  }

  return Object.entries(changes)
    .filter(([, val]) => val !== undefined)
    .map(([key, val]) => {
      const label = FIELD_LABELS[key] ?? key.replace(/_/g, " ");
      if (typeof val === "boolean") {
        return `${label}: ${val ? "yes" : "no"}`;
      }
      if (typeof val === "string" || typeof val === "number") {
        return `${label}: ${val}`;
      }
      return label;
    });
}

export function getGreetingInIst(date = new Date()): string {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    hour12: false,
  }).format(date);
  const hour = Number.parseInt(hourStr, 10);
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function formatHeaderDateInIst(date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
