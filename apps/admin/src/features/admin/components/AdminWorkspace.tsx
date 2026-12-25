"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import { AdminMobileBottomNav } from "./AdminMobileBottomNav";
import { AdminProfileSettings } from "./AdminProfileSettings";
import { PullToRefresh } from "./PullToRefresh";
import { ConfirmDialog } from "./ConfirmDialog";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UserCog,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  AuthApiError,
  fetchLookups,
  type MasterLookups,
} from "@/lib/api-client";
import {
  adminLogout,
  clearAdminToken,
  createAdminOrganisation,
  deleteAdminJob,
  deleteAdminOrganisation,
  downloadAdminCsvTemplate,
  duplicateAdminJob,
  fetchAdminActivityLogs,
  deleteAdminCandidate,
  downloadAdminCandidatesCsv,
  fetchAdminCandidateResume,
  fetchAdminCandidates,
  type AdminJobExtraFilters,
  type AdminCandidateExtraFilters,
  fetchAdminCsvImports,
  fetchAdminDashboard,
  bulkAdminJobAction,
  fetchAdminJob,
  fetchAdminJobs,
  fetchAdminOrganisations,
  fetchAdminProfile,
  getAdminToken,
  patchAdminJobStatus,
  submitAdminCsvImport,
  waitForAdminCsvImport,
  downloadAdminCsvImportErrors,
  updateAdminCandidateStatus,
  updateAdminOrganisation,
  type AdminActivityLogItem,
  type AdminCandidateItem,
  type AdminDashboardStats,
  type AdminJobAttentionFilter,
  type AdminJobDetail,
  type AdminJobListItem,
  type AdminMasterResource,
  type AdminOrganisationItem,
  type AdminProfile,
  type CsvImportCommitResponse,
  type CsvImportHistoryItem,
  type CsvImportPreviewResponse,
  type PaginationMeta,
} from "@/features/admin/services/admin.service";
import { CandidateListFilters, JobListFilters } from "./ListFilters";
import { CandidateDetailModal } from "./CandidateDetailModal";
import { CandidateLogsModal } from "./CandidateLogsModal";
import { AdminCandidateModal } from "@/features/admin/components/AdminCandidateModal";
import { AdminDashboardOverview } from "@/features/admin/components/AdminDashboardOverview";
import { AdminJobModal } from "@/features/admin/components/AdminJobModal";
import { AdminNotificationsManager } from "@/features/admin/components/AdminNotificationsManager";
import { AdminAdsManager } from "@/features/admin/components/AdminAdsManager";
import { AdminSiteSettingsManager } from "@/features/admin/components/AdminSiteSettingsManager";
import { AdminUsersManager } from "@/features/admin/components/AdminUsersManager";
import { AmbientBackground } from "@/features/admin/components/shell/AmbientBackground";
import { AdminTopBar } from "@/features/admin/components/shell/AdminTopBar";
import { PillButton } from "@/features/admin/components/shell/PillButton";
import { RotatingWord } from "@/features/admin/components/shell/RotatingWord";
import {
  MASTER_RESOURCES,
  MasterDataManager,
} from "@/features/admin/components/MasterDataManager";
import {
  formatActionBadge,
  formatActivityTimestamp,
  formatChangedFields,
  formatDeadlineWithRemaining,
  formatHeaderDateInIst,
  getGreetingInIst,
} from "@/features/admin/utils/formatters";

type AdminTab =
  | "overview"
  | "jobs"
  | "organisations"
  | "master"
  | "csv"
  | "candidates"
  | "notifications"
  | "admin-users"
  | "activity"
  | "ads"
  | "settings"
  | "profile";

const NAV_ITEMS: Array<{
  id: AdminTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "organisations", label: "Organisations", icon: Building2 },
  { id: "master", label: "Master Data", icon: Database },
  { id: "csv", label: "CSV Import", icon: FileSpreadsheet },
  { id: "candidates", label: "Candidates", icon: Users },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "admin-users", label: "Admin Users", icon: ShieldCheck },
  { id: "activity", label: "Activity Logs", icon: Activity },
  { id: "ads", label: "Ads", icon: Megaphone },
  { id: "settings", label: "Site Settings", icon: Settings },
  { id: "profile", label: "My Profile", icon: UserCog },
];

const TAB_TO_MODULE: Partial<Record<AdminTab, string>> = {
  overview: "overview",
  jobs: "jobs",
  organisations: "organisations",
  master: "master_data",
  csv: "csv_import",
  candidates: "candidates",
  notifications: "notifications",
  activity: "activity_logs",
  ads: "ads",
  settings: "settings",
};

const PAGE_HEADINGS: Record<Exclude<AdminTab, "overview">, [string, string]> = {
  jobs: ["Jobs", "Create, publish and manage government IT job listings"],
  organisations: ["Organisations", "Manage recruiting departments, PSUs and banks"],
  master: ["Master Data", "Manage the lookup values used across jobs and profiles"],
  csv: ["CSV Import", "Validate and import jobs in bulk"],
  candidates: ["Candidates", "View and manage registered users"],
  notifications: ["Notifications", "Send targeted email & push broadcasts to candidates"],
  "admin-users": ["Admin Users", "Create and manage admin accounts and roles"],
  activity: ["Activity Logs", "See recent admin console actions and security events"],
  ads: ["Ads", "Manage non-intrusive Google AdSense and AdMob ad placements"],
  settings: ["Site Settings", "Manage site branding, SMTP test mail, sitemap, and static pages"],
  profile: ["My Profile", "Manage your account details and password"],
};

const VALID_TABS = new Set<AdminTab>([
  "overview",
  "jobs",
  "organisations",
  "master",
  "csv",
  "candidates",
  "notifications",
  "admin-users",
  "activity",
  "ads",
  "settings",
  "profile",
]);

const VALID_ATTENTION = new Set<AdminJobAttentionFilter>([
  "closing_7d",
  "expired_published",
  "incomplete",
]);

const ATTENTION_LABELS: Record<AdminJobAttentionFilter, string> = {
  closing_7d: "Closing within 7 days",
  expired_published: "Expired but published",
  incomplete: "Incomplete listings",
};

const EMPTY_META: PaginationMeta = {
  current_page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
};

const EMPTY_LOOKUPS: MasterLookups = {
  states: [],
  cities: [],
  categories: [],
  qualification_levels: [],
  degrees: [],
  specialisations: [],
  job_roles: [],
  skills: [],
  certifications: [],
  organisation_types: [],
};

const subscribeNoop = () => () => {};

function statusPillClass(status: string): string {
  switch (status) {
    case "published":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "draft":
    case "expired":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function JobStatusSelect({
  title,
  status,
  onChangeStatus,
}: {
  title: string;
  status: string;
  onChangeStatus: (nextStatus: "published" | "draft") => void;
}) {
  const isPublished = status === "published";
  const dotColor = isPublished
    ? "bg-emerald-600"
    : status === "draft" || status === "expired"
      ? "bg-red-600"
      : "bg-slate-500";
  const pillColors = isPublished
    ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 focus:ring-emerald-200"
    : status === "draft" || status === "expired"
      ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 focus:ring-red-200"
      : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 focus:ring-slate-200";

  return (
    <div className="relative inline-flex items-center">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${dotColor}`}
      />
      <select
        aria-label={`Status for ${title}`}
        value={isPublished || status === "draft" ? status : status}
        onChange={(e) => {
          const next = e.target.value;
          if ((next === "published" || next === "draft") && next !== status) {
            onChangeStatus(next);
          }
        }}
        className={`cursor-pointer appearance-none rounded-full border py-1 pl-5 pr-3 text-[11px] font-semibold capitalize outline-none transition-colors focus:ring-2 ${pillColors}`}
      >
        <option value="published">Published</option>
        <option value="draft">Unpublished</option>
        {!isPublished && status !== "draft" && (
          <option value={status} disabled>
            {status}
          </option>
        )}
      </select>
    </div>
  );
}

export function AdminWorkspace() {
  const router = useRouter();
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  // Admin Users management is Super Admin only (the API enforces it too).
  // Scoped Editor/Moderator roles only see modules listed in permitted_modules when set.
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === "admin-users") return admin?.role === "super_admin";
    if (admin?.role === "super_admin") return true;
    const permitted = admin?.permitted_modules;
    if (!permitted || permitted.length === 0) return true;
    const moduleKey = TAB_TO_MODULE[item.id];
    if (!moduleKey) return true;
    return permitted.includes(moduleKey);
  });
  const [tab, setTab] = useState<AdminTab>("overview");
  const [masterResource, setMasterResource] =
    useState<AdminMasterResource>("skills");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [dashboard, setDashboard] = useState<AdminDashboardStats | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [lookups, setLookups] = useState<MasterLookups>(EMPTY_LOOKUPS);
  const [allOrganisations, setAllOrganisations] = useState<
    AdminOrganisationItem[]
  >([]);

  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Jobs tab state
  const [jobs, setJobs] = useState<AdminJobListItem[]>([]);
  const [jobsMeta, setJobsMeta] = useState<PaginationMeta>(EMPTY_META);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState("");
  const [jobAttentionFilter, setJobAttentionFilter] = useState<
    AdminJobAttentionFilter | ""
  >("");
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [editingJob, setEditingJob] = useState<AdminJobDetail | null>(null);
  const [previewJob, setPreviewJob] = useState<AdminJobDetail | null>(null);

  // Organisations tab state
  const [orgItems, setOrgItems] = useState<AdminOrganisationItem[]>([]);
  const [orgMeta, setOrgMeta] = useState<PaginationMeta>(EMPTY_META);
  const [orgLoading, setOrgLoading] = useState(false);
  const [orgSearch, setOrgSearch] = useState("");
  const [orgFormOpen, setOrgFormOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<AdminOrganisationItem | null>(
    null,
  );
  const [orgName, setOrgName] = useState("");
  const [orgTypeId, setOrgTypeId] = useState("");
  const [orgStateId, setOrgStateId] = useState("");
  const [orgLogo, setOrgLogo] = useState("");
  const [orgActive, setOrgActive] = useState(true);
  const [orgWebsite, setOrgWebsite] = useState("");
  const [orgSaving, setOrgSaving] = useState(false);

  // CSV tab state
  const [csvText, setCsvText] = useState("");
  const [csvFilename, setCsvFilename] = useState("import.csv");
  const [publishOnImport, setPublishOnImport] = useState(false);
  const [csvBusy, setCsvBusy] = useState(false);
  const [csvPreview, setCsvPreview] =
    useState<CsvImportPreviewResponse | null>(null);
  const [csvCommitResult, setCsvCommitResult] =
    useState<CsvImportCommitResponse | null>(null);
  const [csvHistory, setCsvHistory] = useState<CsvImportHistoryItem[]>([]);
  const [csvHistoryFilter, setCsvHistoryFilter] = useState<"all" | "failed">(
    "all",
  );

  const [jobExtra, setJobExtra] = useState<AdminJobExtraFilters>({});
  const [candidateExtra, setCandidateExtra] = useState<AdminCandidateExtraFilters>({});
  const [viewCandidateId, setViewCandidateId] = useState<string | null>(null);
  const [logsCandidate, setLogsCandidate] = useState<AdminCandidateItem | null>(null);
  const [candidateModalOpen, setCandidateModalOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] =
    useState<AdminCandidateItem | null>(null);

  // Candidates tab state
  const [candidates, setCandidates] = useState<AdminCandidateItem[]>([]);
  const [candidateMeta, setCandidateMeta] =
    useState<PaginationMeta>(EMPTY_META);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidateStatus, setCandidateStatus] = useState<"" | "active" | "blocked">("");
  const [candidateOnboarding, setCandidateOnboarding] = useState<"" | "true" | "false">("");
  const [candidateExporting, setCandidateExporting] = useState(false);

  // Activity Logs tab state
  const [activityLogs, setActivityLogs] = useState<AdminActivityLogItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activitySearch, setActivitySearch] = useState("");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: "job"; job: AdminJobListItem }
    | { kind: "org"; org: AdminOrganisationItem }
    | { kind: "candidate"; candidate: AdminCandidateItem }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);
  const activityRequestId = useRef(0);
  // Master Data chip row: keep the selected chip visible inside the scroll row.
  const masterTabsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (tab !== "master") return;
    const container = masterTabsRef.current;
    const active = container?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!container || !active) return;
    const delta = active.getBoundingClientRect().left - container.getBoundingClientRect().left;
    const target = container.scrollLeft + delta - (container.clientWidth - active.offsetWidth) / 2;
    container.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [tab, masterResource]);

  const handleAuthError = useCallback(
    (err: unknown) => {
      if (err instanceof AuthApiError && err.status === 401) {
        router.replace("/login");
        return true;
      }
      return false;
    },
    [router],
  );

  const loadOverviewAndMaster = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const [dash, lk, orgsRes] = await Promise.all([
        fetchAdminDashboard(),
        fetchLookups(),
        fetchAdminOrganisations({ per_page: 100 }),
      ]);
      setDashboard(dash);
      setLookups(lk);
      setAllOrganisations(orgsRes.items);
    } catch (err) {
      if (!handleAuthError(err)) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to load dashboard overview.";
        setDashboardError(message);
      }
    } finally {
      setDashboardLoading(false);
    }
  }, [handleAuthError]);

  const loadLookupsOnly = useCallback(async () => {
    try {
      const [lk, dash] = await Promise.all([
        fetchLookups(),
        fetchAdminDashboard().catch(() => null),
      ]);
      setLookups(lk);
      if (dash) setDashboard(dash);
    } catch {
      // Keep current lookups if transient refresh fails
    }
  }, []);

  const loadJobs = useCallback(
    async (
      page = 1,
      searchVal = jobSearch,
      statusVal = jobStatusFilter,
      attentionVal: AdminJobAttentionFilter | "" = jobAttentionFilter,
    ) => {
      setJobsLoading(true);
      try {
        const res = await fetchAdminJobs({
          page,
          per_page: 20,
          search: searchVal || undefined,
          status: statusVal || undefined,
          attention: attentionVal || undefined,
          ...jobExtra,
        });
        setJobs(res.items);
        setJobsMeta(res.meta);
      } catch (err) {
        if (!handleAuthError(err)) {
          setStatusMsg({
            type: "err",
            text: err instanceof Error ? err.message : "Failed to load jobs.",
          });
        }
      } finally {
        setJobsLoading(false);
      }
    },
    [handleAuthError, jobAttentionFilter, jobExtra, jobSearch, jobStatusFilter],
  );

  const loadOrganisations = useCallback(
    async (page = 1, searchVal = orgSearch) => {
      setOrgLoading(true);
      try {
        const res = await fetchAdminOrganisations({
          page,
          per_page: 25,
          search: searchVal || undefined,
        });
        setOrgItems(res.items);
        setOrgMeta(res.meta);
      } catch (err) {
        if (!handleAuthError(err)) {
          setStatusMsg({
            type: "err",
            text:
              err instanceof Error
                ? err.message
                : "Failed to load organisations.",
          });
        }
      } finally {
        setOrgLoading(false);
      }
    },
    [handleAuthError, orgSearch],
  );

  const loadCsvHistory = useCallback(async () => {
    try {
      const items = await fetchAdminCsvImports();
      setCsvHistory(items);
    } catch (err) {
      handleAuthError(err);
    }
  }, [handleAuthError]);

  const loadCandidates = useCallback(
    async (
      page = 1,
      searchVal = candidateSearch,
      statusVal: "" | "active" | "blocked" = candidateStatus,
      onboardingVal: "" | "true" | "false" = candidateOnboarding,
    ) => {
      setCandidatesLoading(true);
      try {
        const res = await fetchAdminCandidates({
          page,
          per_page: 20,
          search: searchVal || undefined,
          status: statusVal || undefined,
          onboarding_completed: onboardingVal || undefined,
          ...candidateExtra,
        });
        setCandidates(res.items);
        setCandidateMeta(res.meta);
      } catch (err) {
        if (!handleAuthError(err)) {
          setStatusMsg({
            type: "err",
            text:
              err instanceof Error
                ? err.message
                : "Failed to load candidates.",
          });
        }
      } finally {
        setCandidatesLoading(false);
      }
    },
    [candidateSearch, candidateStatus, candidateOnboarding, candidateExtra, handleAuthError],
  );

  useEffect(() => {
    if (tab === "jobs") queueMicrotask(() => void loadJobs(1));
    // Reload only when the filters change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobExtra]);

  useEffect(() => {
    if (tab === "candidates") queueMicrotask(() => void loadCandidates(1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateExtra]);

  const loadActivityLogs = useCallback(async () => {
    const requestId = ++activityRequestId.current;
    setActivityLoading(true);
    setActivityLogs([]);
    try {
      const items = await fetchAdminActivityLogs(60, "admin");
      if (requestId === activityRequestId.current) setActivityLogs(items);
    } catch (err) {
      if (!handleAuthError(err)) {
        setStatusMsg({
          type: "err",
          text:
            err instanceof Error
              ? err.message
              : "Failed to load activity logs.",
        });
      }
    } finally {
      if (requestId === activityRequestId.current) setActivityLoading(false);
    }
  }, [handleAuthError]);

  const applyNavigationFromQuery = useCallback(
    (
      searchString: string,
      options: { updateHistory?: boolean; toggleMasterAccordion?: boolean } = {},
    ) => {
      const qs = new URLSearchParams(searchString);
      const rawTab = qs.get("tab") as AdminTab | null;
      const nextTab: AdminTab =
        rawTab && VALID_TABS.has(rawTab) ? rawTab : "overview";

      setStatusMsg(null);
      setTab(nextTab);
      setMobileNavOpen(false);

      if (nextTab === "master") {
        const resParam = qs.get("resource") as AdminMasterResource | null;
        if (
          resParam &&
          MASTER_RESOURCES.some((mr) => mr.key === resParam)
        ) {
          setMasterResource(resParam);
        }
      }

      if (nextTab === "jobs") {
        const nextStatus = qs.get("status") ?? "";
        const rawAttention = qs.get(
          "attention",
        ) as AdminJobAttentionFilter | null;
        const nextAttention: AdminJobAttentionFilter | "" =
          rawAttention && VALID_ATTENTION.has(rawAttention) ? rawAttention : "";
        setJobStatusFilter(nextStatus);
        setJobAttentionFilter(nextAttention);
        void loadJobs(1, jobSearch, nextStatus, nextAttention);
      } else if (nextTab === "organisations") {
        void loadOrganisations(1, orgSearch);
      } else if (nextTab === "csv") {
        const nextCsvFilter = qs.get("csvFilter") === "failed" ? "failed" : "all";
        setCsvHistoryFilter(nextCsvFilter);
        void loadCsvHistory();
      } else if (nextTab === "candidates") {
        void loadCandidates(1, candidateSearch);
      } else if (nextTab === "activity") {
        void loadActivityLogs();
      } else if (nextTab === "overview") {
        void loadOverviewAndMaster();
      }

      if (options.updateHistory && typeof window !== "undefined") {
        const nextUrl = searchString
          ? `/?${searchString.replace(/^\?/, "")}`
          : "/";
        window.history.replaceState(null, "", nextUrl);
      }
    },
    [
      candidateSearch,
      jobSearch,
      loadActivityLogs,
      loadCandidates,
      loadCsvHistory,
      loadJobs,
      loadOrganisations,
      loadOverviewAndMaster,
      orgSearch,
    ],
  );

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!getAdminToken()) {
        router.replace("/login");
        return;
      }
      try {
        const profile = await fetchAdminProfile();
        if (!active) return;
        setAdmin(profile);
        await loadOverviewAndMaster();
        if (!active) return;
        if (window.location.search) {
          applyNavigationFromQuery(window.location.search);
        }
      } catch {
        clearAdminToken();
        if (active) router.replace("/login");
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    void verify();
    return () => {
      active = false;
    };
  }, [applyNavigationFromQuery, loadOverviewAndMaster, router]);

  function goToNav(id: AdminTab) {
    if (id === "activity") {
      applyNavigationFromQuery("tab=activity&type=admin", { updateHistory: true });
    } else {
      switchTab(id);
    }
  }

  function switchTab(nextTab: AdminTab, nextMaster?: AdminMasterResource) {
    if (nextTab === "overview") {
      applyNavigationFromQuery("", { updateHistory: true });
      return;
    }
    const qs = new URLSearchParams();
    qs.set("tab", nextTab);
    if (nextTab === "master") {
      qs.set("resource", nextMaster ?? masterResource);
    }
    applyNavigationFromQuery(qs.toString(), {
      updateHistory: true,
    });
  }

  function handleDashboardNavigateUrl(href: string) {
    const queryIdx = href.indexOf("?");
    const qs = queryIdx >= 0 ? href.slice(queryIdx + 1) : "";
    applyNavigationFromQuery(qs, { updateHistory: true });
  }

  async function handleOpenNewJob() {
    if (allOrganisations.length === 0) {
      try {
        const res = await fetchAdminOrganisations({ per_page: 100 });
        setAllOrganisations(res.items);
      } catch {
        // Proceed with current state
      }
    }
    setEditingJob(null);
    setJobModalOpen(true);
  }

  async function handleEditJob(jobId: string) {
    try {
      const detail = await fetchAdminJob(jobId);
      setEditingJob(detail);
      setJobModalOpen(true);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load job details.",
      });
    }
  }

  async function handlePreviewJob(jobId: string) {
    try {
      const detail = await fetchAdminJob(jobId);
      setPreviewJob(detail);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load job preview.",
      });
    }
  }

  async function handleQuickJobStatus(
    job: AdminJobListItem,
    patch: {
      status?: "draft" | "published" | "expired" | "archived";
      is_featured?: boolean;
    },
  ) {
    try {
      await patchAdminJobStatus(job.id, patch);
      setStatusMsg({
        type: "ok",
        text: `Updated "${job.title}".`,
      });
      await Promise.all([
        loadJobs(
          jobsMeta.current_page,
          jobSearch,
          jobStatusFilter,
          jobAttentionFilter,
        ),
        loadOverviewAndMaster(),
      ]);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to update job.",
      });
    }
  }

  // Only rows on screen count, so a filter change can never act on hidden jobs
  const selected = jobs.filter((j) => selectedJobIds.includes(j.id)).map((j) => j.id);

  const toggleJobSelection = (id: string) =>
    setSelectedJobIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  async function handleBulk(action: "publish" | "unpublish" | "archive" | "delete") {
    setBulkBusy(true);
    try {
      const res = await bulkAdminJobAction(selected, action);
      setSelectedJobIds([]);
      setStatusMsg(
        res.failed.length
          ? { type: "err", text: `${res.done} done, ${res.failed.length} failed: ${res.failed[0].message}` }
          : { type: "ok", text: `${res.done} job(s) done.` },
      );
    } catch (err) {
      setStatusMsg({ type: "err", text: err instanceof Error ? err.message : "Bulk action failed." });
    } finally {
      await Promise.all([
        loadJobs(1, jobSearch, jobStatusFilter, jobAttentionFilter),
        loadOverviewAndMaster(),
      ]);
      setBulkBusy(false);
      setConfirmBulkDelete(false);
    }
  }

  async function handleDuplicateJob(jobId: string) {
    try {
      await duplicateAdminJob(jobId);
      setStatusMsg({ type: "ok", text: "Job duplicated as Draft." });
      await Promise.all([
        loadJobs(1, jobSearch, jobStatusFilter, jobAttentionFilter),
        loadOverviewAndMaster(),
      ]);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to duplicate job.",
      });
    }
  }

  async function handleDeleteJob(job: AdminJobListItem) {
    try {
      await deleteAdminJob(job.id);
      setStatusMsg({ type: "ok", text: `Deleted "${job.title}".` });
      await Promise.all([
        loadJobs(
          jobsMeta.current_page,
          jobSearch,
          jobStatusFilter,
          jobAttentionFilter,
        ),
        loadOverviewAndMaster(),
      ]);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to delete job.",
      });
    }
  }

  async function confirmPendingDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === "job") {
        await handleDeleteJob(pendingDelete.job);
      } else if (pendingDelete.kind === "candidate") {
        await handleDeleteCandidate(pendingDelete.candidate);
      } else {
        await handleDeleteOrg(pendingDelete.org);
      }
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  function openOrgForm(org?: AdminOrganisationItem) {
    if (org) {
      setEditingOrg(org);
      setOrgName(org.name);
      setOrgTypeId(org.organisation_type_id);
      setOrgStateId(org.state_id ?? "");
      setOrgWebsite(org.website ?? "");
      setOrgLogo(org.logo ?? "");
      setOrgActive(org.is_active !== false);
    } else {
      setEditingOrg(null);
      setOrgName("");
      setOrgTypeId(lookups.organisation_types[0]?.id ?? "");
      setOrgStateId("");
      setOrgWebsite("");
      setOrgLogo("");
      setOrgActive(true);
    }
    setOrgFormOpen(true);
  }

  async function handleSaveOrg(e: FormEvent) {
    e.preventDefault();
    if (!orgName.trim() || !orgTypeId) {
      setStatusMsg({
        type: "err",
        text: "Organisation name and type are required.",
      });
      return;
    }
    setOrgSaving(true);
    try {
      const payload = {
        name: orgName.trim(),
        organisation_type_id: orgTypeId,
        state_id: orgStateId || null,
        website: orgWebsite.trim() || null,
        logo: orgLogo.trim() || null,
        is_active: orgActive,
      };
      if (editingOrg) {
        await updateAdminOrganisation(editingOrg.id, payload);
        setStatusMsg({
          type: "ok",
          text: `Updated "${payload.name}".`,
        });
      } else {
        await createAdminOrganisation(payload);
        setStatusMsg({
          type: "ok",
          text: `Created "${payload.name}".`,
        });
      }
      setOrgFormOpen(false);
      await Promise.all([
        loadOrganisations(1, orgSearch),
        loadOverviewAndMaster(),
      ]);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text:
          err instanceof Error ? err.message : "Failed to save organisation.",
      });
    } finally {
      setOrgSaving(false);
    }
  }

  async function handleDeleteOrg(org: AdminOrganisationItem) {
    try {
      await deleteAdminOrganisation(org.id);
      setStatusMsg({ type: "ok", text: `Removed "${org.name}".` });
      await Promise.all([
        loadOrganisations(orgMeta.current_page, orgSearch),
        loadOverviewAndMaster(),
      ]);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text:
          err instanceof Error ? err.message : "Failed to delete organisation.",
      });
    }
  }

  async function handleCsvFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) await loadCsvFile(file);
  }

  async function loadCsvFile(file: File) {
    setCsvFilename(file.name);
    const text = await file.text();
    setCsvText(text);
    setCsvPreview(null);
    setCsvCommitResult(null);
  }

  async function handleRunCsv(preview: boolean) {
    if (!csvText.trim()) {
      setStatusMsg({
        type: "err",
        text: "Please upload or paste CSV content first.",
      });
      return;
    }
    setCsvBusy(true);
    setStatusMsg(null);
    try {
      const res = await submitAdminCsvImport({
        csv_text: csvText,
        filename: csvFilename,
        preview,
        publish_on_import: publishOnImport,
      });
      if (res.preview) {
        setCsvPreview(res);
        setCsvCommitResult(null);
      } else {
        setCsvPreview(null);
        setStatusMsg({ type: "ok", text: "CSV import queued. Processing in the background..." });
        const done = await waitForAdminCsvImport(res.import_id);
        setCsvCommitResult(done);
        setStatusMsg({
          type: "ok",
          text: `CSV import finished: ${done.totals.created} created, ${done.totals.updated} updated, ${done.totals.failed} failed.`,
        });
        await Promise.all([loadCsvHistory(), loadOverviewAndMaster()]);
      }
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "CSV import failed.",
      });
    } finally {
      setCsvBusy(false);
    }
  }

  async function handleCandidateStatus(
    c: AdminCandidateItem,
    nextStatus: "active" | "blocked",
  ) {
    try {
      await updateAdminCandidateStatus(c.id, nextStatus);
      setStatusMsg({
        type: "ok",
        text: `${c.email} is now ${nextStatus}.`,
      });
      await loadCandidates(candidateMeta.current_page, candidateSearch);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text:
          err instanceof Error ? err.message : "Failed to update candidate.",
      });
    }
  }

  async function handleDeleteCandidate(c: AdminCandidateItem) {
    try {
      await deleteAdminCandidate(c.id);
      setStatusMsg({ type: "ok", text: `Deleted candidate ${c.email}.` });
      await loadCandidates(candidateMeta.current_page, candidateSearch);
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to delete candidate.",
      });
    }
  }

  async function handleExportCandidates() {
    setCandidateExporting(true);
    try {
      await downloadAdminCandidatesCsv({
        search: candidateSearch || undefined,
        status: candidateStatus || undefined,
        onboarding_completed: candidateOnboarding || undefined,
        ...candidateExtra,
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to export candidates.",
      });
    } finally {
      setCandidateExporting(false);
    }
  }

  async function handleDownloadCandidateResume(candidateId: string) {
    try {
      const { download_url } = await fetchAdminCandidateResume(candidateId);
      window.open(download_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setStatusMsg({
        type: "err",
        text:
          err instanceof Error ? err.message : "Failed to fetch resume link.",
      });
    }
  }

  async function handleLogout() {
    await adminLogout();
    router.replace("/login");
  }

  const filteredActivityLogs = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return activityLogs.filter((item) => {
      if (activityFilter !== "ALL") {
        const badge = formatActionBadge(item.action).label;
        if (badge !== activityFilter) return false;
      }
      if (!q) return true;
      return (
        item.action.toLowerCase().includes(q) ||
        item.subject_type.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [activityFilter, activityLogs, activitySearch]);

  const displayedCsvHistory = useMemo(() => {
    if (csvHistoryFilter === "failed") {
      return csvHistory.filter((item) => item.status === "failed");
    }
    return csvHistory;
  }, [csvHistory, csvHistoryFilter]);

  const masterCountMap: Record<AdminMasterResource, number> = {
    skills: lookups.skills.length,
    certifications: lookups.certifications.length,
    "job-roles": lookups.job_roles.length,
    degrees: lookups.degrees.length,
    specialisations: lookups.specialisations.length,
    "qualification-levels": lookups.qualification_levels.length,
    categories: lookups.categories.length,
    states: lookups.states.length,
    cities: lookups.cities.length,
    "organisation-types": lookups.organisation_types.length,
  };

  const totalMasterLookups = Object.values(masterCountMap).reduce(
    (sum, n) => sum + n,
    0,
  );

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-[#102B55]">
          <Loader2 className="h-5 w-5 animate-spin text-[#0866F5]" />
          Loading Super Admin Console...
        </div>
      </div>
    );
  }

  const firstName = admin?.name?.trim() || "Super Admin";
  const now = new Date();
  const greetingText = isClient
    ? `${getGreetingInIst(now)}, ${firstName}`
    : `Welcome, ${firstName}`;
  const dateText = isClient
    ? `${formatHeaderDateInIst(now)} · Here\u2019s your platform overview`
    : "Here\u2019s your platform overview";

  const sidebarBody = (
    <div className="flex h-full flex-col surface overflow-hidden text-[#102B55]">
      <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-5">
        <button
          type="button"
          onClick={() => switchTab("overview")}
          className="flex flex-1 items-center justify-center rounded-xl bg-white px-3 py-2 shadow-xs transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5]"
        >
          <Image
            src="/job-setu-logo.png"
            alt="Job Setu"
            width={180}
            height={48}
            priority
            style={{ width: "auto", height: "48px" }}
            className="max-w-full object-contain"
          />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#0866F5]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        aria-label="Admin sidebar navigation"
        className="no-scrollbar flex-1 space-y-1 px-3 overflow-y-auto pb-4"
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => goToNav(item.id)}
              className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5] ${
                active
                  ? "bg-[#102B55] font-semibold text-white shadow-[0_8px_18px_-8px_rgba(16,43,85,0.6)]"
                  : "font-medium text-slate-600 hover:bg-[#0866F5]/10 hover:text-[#0866F5]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
              {active && (
                <span aria-hidden="true" className="ml-auto h-2 w-2 rounded-full bg-[#56AEF5]" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200/70 p-4">
        <div className="flex items-center gap-3 px-1">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0866F5] to-[#56AEF5] text-sm font-bold text-white"
          >
            {firstName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-[#102B55]">
              {firstName}
            </div>
            <div className="truncate text-[11.5px] text-slate-500">
              {admin?.email}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white/70 px-3 py-2 text-xs font-medium text-[#102B55] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
      <AmbientBackground />
      <AdminTopBar adminName={admin?.name} />
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
      {/* Desktop Fixed Left Sidebar */}
      <aside
        className={`hidden lg:block lg:shrink-0 lg:pl-5 lg:py-4 transition-[width] duration-300 ease-out ${
          sidebarCollapsed ? "lg:w-[96px]" : "lg:w-[284px]"
        }`}
      >
        <div className="relative h-full">
          {sidebarCollapsed ? (
            <div className="flex h-full flex-col items-center gap-1.5 overflow-y-auto bg-gradient-to-b from-[#0D1F3F] to-[#0A1833] py-5 text-white">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => {
                      goToNav(item.id);
                    }}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition focus-visible:outline-2 focus-visible:outline-[#0866F5] ${
                      tab === item.id
                        ? "bg-[#102B55] text-white"
                        : "text-slate-600 hover:bg-[#0866F5]/10 hover:text-[#0866F5]"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className="mt-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 text-[#102B55] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-[#0866F5]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            sidebarBody
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!sidebarCollapsed}
            className="absolute -right-3.5 top-20 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-[#102B55] shadow-md transition hover:bg-[#0866F5] hover:text-white focus-visible:outline-2 focus-visible:outline-[#0866F5]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Header + Slide-Over Drawer */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-white/60 bg-white/70 px-4 py-2.5 backdrop-blur-xl">
        <button
          type="button"
          onClick={() => switchTab("overview")}
          className="flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-[#0866F5]"
        >
          <Image
            src="/job-setu-logo.png"
            alt="Job Setu"
            width={136}
            height={36}
            priority
            style={{ width: "auto" }}
            className="h-10 max-w-[60vw] object-contain"
          />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0D1F3F] text-white transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5]"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label="Dismiss navigation overlay"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
          />
          <div className="relative z-50 w-64 max-w-[82vw] h-full shadow-xl">
            {sidebarBody}
          </div>
        </div>
      )}

      <PullToRefresh
        enabled={
          !mobileNavOpen &&
          !jobModalOpen &&
          !orgFormOpen &&
          ["overview", "jobs", "organisations", "candidates", "activity"].includes(tab)
        }
      />

      {!mobileNavOpen && (
        <AdminMobileBottomNav
          activeTab={tab}
          onSelect={(next) => switchTab(next)}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 lg:flex lg:min-h-0 lg:flex-col">
        <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-4 sm:px-8 pt-5 sm:pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:min-h-0 lg:pb-0">
          {/* Top Greeting & Action Header */}
          <div
            key={`header-${tab}`}
            className={`animate-rise surface relative isolate mb-5 flex shrink-0 flex-wrap items-center justify-between gap-4 overflow-hidden sm:mb-6 ${
              tab === "overview" ? "p-5 sm:p-8" : "p-4 sm:p-6"
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-[#0866F5]/30 to-[#12B76A]"
            />
            <div className="min-w-0">
              {tab !== "overview" && (
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0866F5]">
                  Job Setu Admin
                </p>
              )}
              <h1
                className={`font-extrabold tracking-tight text-[#102B55] ${
                  tab === "overview"
                    ? "text-3xl leading-[1.1] sm:text-[44px]"
                    : "text-xl sm:text-[26px]"
                }`}
              >
                {tab === "overview"
                  ? greetingText
                  : tab === "master"
                    ? `Master Data: ${MASTER_RESOURCES.find((r) => r.key === masterResource)?.label ?? ""}`
                    : PAGE_HEADINGS[tab][0]}
              </h1>
              {tab === "overview" && (
                <p className="mt-2 text-lg font-extrabold tracking-tight text-[#102B55] sm:text-2xl">
                  Managing{" "}
                  <RotatingWord words={["Jobs", "Organisations", "Candidates", "Imports"]} />{" "}
                  That Help India Hire
                </p>
              )}
              <p className="mt-2 text-xs text-slate-600 sm:text-[13px]">
                {tab === "overview" ? dateText : PAGE_HEADINGS[tab][1]}
              </p>
            </div>
            <div
              className={`w-full min-w-0 flex-wrap items-center gap-2.5 sm:w-auto sm:shrink-0 ${
                tab === "overview" || tab === "jobs" ? "flex" : "hidden"
              }`}
            >
              <button
                type="button"
                onClick={() => switchTab("csv")}
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0866F5] bg-white/60 px-5 py-2 text-xs font-bold text-[#0866F5] backdrop-blur transition hover:bg-[#0866F5] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5]"
              >
                <FileSpreadsheet
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                />
                CSV Import
              </button>
              <PillButton onClick={handleOpenNewJob}>
                <span className="inline-flex items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Job
                </span>
              </PillButton>
            </div>
            {tab === "csv" && (
              <button
                type="button"
                onClick={() => void downloadAdminCsvTemplate()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-white/80 px-5 py-2 text-xs font-bold text-[#102B55] transition hover:bg-white"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download CSV Template
              </button>
            )}
            {tab === "master" && (
              <div ref={masterTabsRef} className="thin-scrollbar -mx-1 flex basis-full gap-2 overflow-x-auto px-1 pb-2" role="tablist" aria-label="Master data lists">
                {MASTER_RESOURCES.map((mr) => {
                  const on = masterResource === mr.key;
                  return (
                    <button
                      key={mr.key}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => switchTab("master", mr.key)}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        on
                          ? "border-[#102B55] bg-[#102B55] text-white shadow-sm"
                          : "border-slate-300 bg-white/70 text-slate-700 hover:border-[#0866F5]/50 hover:text-[#0866F5]"
                      }`}
                    >
                      {mr.label}
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                          on ? "bg-white/20 text-white" : "bg-[#0866F5]/10 text-[#0866F5]"
                        }`}
                      >
                        {masterCountMap[mr.key]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-5 sm:space-y-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pb-10 lg:pr-1 lg:pt-1">
          {statusMsg && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
                statusMsg.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {statusMsg.type === "ok" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span className="break-words">{statusMsg.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                aria-label="Dismiss notification"
                className="shrink-0 rounded p-1 hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div key={tab} className="animate-panel-enter">
          {tab === "profile" && admin && (
            <AdminProfileSettings
              admin={admin}
              onUpdated={(changes) =>
                setAdmin((prev) => (prev ? { ...prev, ...changes } : prev))
              }
              onTwoFactorChange={(enabled) =>
                setAdmin((prev) =>
                  prev ? { ...prev, two_factor_enabled: enabled } : prev,
                )
              }
            />
          )}

          {/* OVERVIEW TAB */}
          {tab === "overview" && (
            <AdminDashboardOverview
              dashboard={dashboard}
              masterTotalFallback={totalMasterLookups}
              loading={dashboardLoading}
              error={dashboardError}
              onRetry={() => void loadOverviewAndMaster()}
              onNavigateUrl={handleDashboardNavigateUrl}
            />
          )}

          {tab === "notifications" && (
            <AdminNotificationsManager
              lookups={lookups}
              onNotify={setStatusMsg}
            />
          )}

          {tab === "ads" && <AdminAdsManager onNotify={setStatusMsg} />}

          {tab === "settings" && (
            <AdminSiteSettingsManager onNotify={setStatusMsg} />
          )}

          {/* JOBS TAB */}
          {tab === "jobs" && (
            <div className="space-y-4">
            <div className="surface p-4 sm:p-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_200px_auto] sm:items-end">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-slate-500">Search</span>
                  <span className="relative block">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      value={jobSearch}
                      onChange={(e) => setJobSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          void loadJobs(1, jobSearch, jobStatusFilter, jobAttentionFilter);
                        }
                      }}
                      placeholder="Search jobs by title or advt no..."
                      className="min-h-[42px] w-full py-2 pl-9 pr-3 text-xs text-[#102B55] outline-none"
                    />
                  </span>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-slate-500">Status</span>
                  <select
                    aria-label="Filter jobs by status"
                    value={jobStatusFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setJobStatusFilter(val);
                      setJobAttentionFilter("");
                      void loadJobs(1, jobSearch, val, "");
                    }}
                    className="min-h-[42px] w-full px-3 py-2 text-xs text-[#102B55] outline-none"
                  >
                    <option value="">All Statuses</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="expired">Expired</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
                <div>
                  <span className="mb-1 block text-[11px] font-semibold text-slate-500">Attention</span>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(ATTENTION_LABELS) as AdminJobAttentionFilter[]).map((key) => {
                      const on = jobAttentionFilter === key;
                      const tone =
                        key === "closing_7d"
                          ? "border-amber-300 bg-amber-50 text-amber-900"
                          : key === "expired_published"
                            ? "border-red-300 bg-red-50 text-red-800"
                            : "border-slate-300 bg-white/70 text-slate-700";
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            const next = on ? "" : key;
                            setJobAttentionFilter(next);
                            window.history.replaceState(
                              null,
                              "",
                              next ? `/?tab=jobs&attention=${next}` : "/?tab=jobs",
                            );
                            void loadJobs(1, jobSearch, jobStatusFilter, next);
                          }}
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${tone} ${
                            on ? "ring-2 ring-[#0866F5]/40" : "opacity-90 hover:opacity-100"
                          }`}
                        >
                          {ATTENTION_LABELS[key]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <JobListFilters value={jobExtra} onChange={setJobExtra} />
            </div>

            <div className="surface space-y-4 p-3 sm:p-4">
              {jobsLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0866F5]" />
                  Loading jobs...
                </div>
              ) : jobs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-xs text-slate-600">
                  No jobs match your filters. Click &ldquo;New Job&rdquo; to
                  create one.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#102B55]">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selected.length === jobs.length}
                        onChange={(e) => setSelectedJobIds(e.target.checked ? jobs.map((j) => j.id) : [])}
                      />
                      Select all on this page
                    </label>
                    {selected.length > 0 && (
                      <>
                        <span>{selected.length} selected</span>
                        {(["publish", "unpublish", "archive"] as const).map((action) => (
                          <button
                            key={action}
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulk(action)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 capitalize disabled:opacity-60"
                          >
                            {action}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={bulkBusy}
                          onClick={() => setConfirmBulkDelete(true)}
                          className="rounded-lg border border-red-200 px-2.5 py-1 text-red-700 disabled:opacity-60"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                  {/* Mobile cards */}
                  <div className="space-y-3 md:hidden">
                    {jobs.map((job) => {
                      const dl = formatDeadlineWithRemaining(job.last_date);
                      return (
                        <div
                          key={job.id}
                          className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#102B55] break-words">
                                <input
                                type="checkbox"
                                aria-label={`Select ${job.title}`}
                                checked={selectedJobIds.includes(job.id)}
                                onChange={() => toggleJobSelection(job.id)}
                                className="mr-2"
                              />
                                {job.title}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {job.organisation_name}
                                {job.advt_no ? ` · ${job.advt_no}` : ""}
                              </div>
                            </div>
                            <div className="shrink-0">
                              <JobStatusSelect
                                title={job.title}
                                status={job.status}
                                onChangeStatus={(nextStatus) =>
                                  void handleQuickJobStatus(job, { status: nextStatus })
                                }
                              />
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-700">
                            <span>
                              Vacancies:{" "}
                              <strong className="tabular-nums">
                                {job.total_vacancies ?? "—"}
                              </strong>
                            </span>
                            <span>
                              Last Date:{" "}
                              <span
                                className={
                                  dl?.isOverdue
                                    ? "font-semibold text-red-700"
                                    : dl?.isUrgent
                                      ? "font-semibold text-amber-800"
                                      : undefined
                                }
                              >
                                {dl ? dl.text : "—"}
                              </span>
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuickJobStatus(job, {
                                  status:
                                    job.status === "published"
                                      ? "draft"
                                      : "published",
                                })
                              }
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-[#0866F5]"
                            >
                              {job.status === "published"
                                ? "Unpublish"
                                : "Publish"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePreviewJob(job.id)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                            >
                              Preview
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleEditJob(job.id)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-[#102B55]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDuplicateJob(job.id)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                            >
                              Duplicate
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete({ kind: "job", job })}
                              className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden md:block overflow-x-auto lg:overflow-visible">
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                          <th className="py-2.5 pr-4">Job Title</th>
                          <th className="py-2.5 pr-4">Organisation</th>
                          <th className="py-2.5 pr-4">Vacancies</th>
                          <th className="py-2.5 pr-4">Last Date (IST)</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {jobs.map((job) => {
                          const dl = formatDeadlineWithRemaining(job.last_date);
                          return (
                            <tr key={job.id} className="hover:bg-slate-50/70">
                              <td className="py-3 pr-4">
                                <div className="font-semibold text-[#102B55]">
                                  <input
                                type="checkbox"
                                aria-label={`Select ${job.title}`}
                                checked={selectedJobIds.includes(job.id)}
                                onChange={() => toggleJobSelection(job.id)}
                                className="mr-2"
                              />
                                  {job.title}
                                </div>
                                {job.advt_no && (
                                  <div className="text-[11px] text-slate-600">
                                    {job.advt_no}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 pr-4 text-slate-700">
                                {job.organisation_name}
                              </td>
                              <td className="py-3 pr-4 font-semibold text-[#102B55] tabular-nums">
                                {job.total_vacancies ?? "—"}
                              </td>
                              <td className="py-3 pr-4 tabular-nums">
                                {dl ? (
                                  <span
                                    className={
                                      dl.isOverdue
                                        ? "font-medium text-red-700"
                                        : dl.isUrgent
                                          ? "font-medium text-amber-800"
                                          : "text-slate-700"
                                    }
                                  >
                                    {dl.text}
                                  </span>
                                ) : (
                                  <span className="text-slate-600">—</span>
                                )}
                              </td>
                              <td className="py-3 pr-4">
                                <JobStatusSelect
                                  title={job.title}
                                  status={job.status}
                                  onChangeStatus={(nextStatus) =>
                                    void handleQuickJobStatus(job, { status: nextStatus })
                                  }
                                />
                              </td>
                              <td className="py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    title={job.is_featured ? "Featured" : "Feature"}
                                    aria-label={job.is_featured ? "Remove featured" : "Mark featured"}
                                    onClick={() =>
                                      void handleQuickJobStatus(job, {
                                        is_featured: !job.is_featured,
                                      })
                                    }
                                    className={`group inline-flex items-center rounded-full border p-1.5 transition-all hover:px-2.5 focus-visible:px-2.5 ${
                                      job.is_featured
                                        ? "border-amber-300 bg-amber-50 text-amber-600 hover:bg-amber-100"
                                        : "border-slate-300 bg-white/80 text-slate-600 hover:bg-white hover:text-amber-600"
                                    }`}
                                  >
                                    <Star className="h-3.5 w-3.5 shrink-0" />
                                    <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[65px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[65px]">
                                      {job.is_featured ? "Featured" : "Feature"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    title="View"
                                    aria-label={`Preview ${job.title}`}
                                    onClick={() => void handlePreviewJob(job.id)}
                                    className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-[#102B55] transition-all hover:bg-white hover:px-2.5 focus-visible:px-2.5"
                                  >
                                    <Eye className="h-3.5 w-3.5 shrink-0" />
                                    <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[50px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[50px]">
                                      View
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Edit"
                                    aria-label={`Edit ${job.title}`}
                                    onClick={() => void handleEditJob(job.id)}
                                    className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-[#102B55] transition-all hover:bg-white hover:px-2.5 focus-visible:px-2.5"
                                  >
                                    <Edit3 className="h-3.5 w-3.5 shrink-0" />
                                    <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[50px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[50px]">
                                      Edit
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Copy"
                                    aria-label={`Duplicate ${job.title}`}
                                    onClick={() => void handleDuplicateJob(job.id)}
                                    className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-[#0866F5] transition-all hover:bg-white hover:px-2.5 focus-visible:px-2.5"
                                  >
                                    <Copy className="h-3.5 w-3.5 shrink-0" />
                                    <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[50px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[50px]">
                                      Copy
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Delete"
                                    aria-label={`Delete ${job.title}`}
                                    onClick={() => setPendingDelete({ kind: "job", job })}
                                    className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-red-600 transition-all hover:bg-red-50 hover:px-2.5 focus-visible:px-2.5"
                                  >
                                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                    <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[60px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[60px]">
                                      Delete
                                    </span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {jobsMeta.last_page > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-slate-600 tabular-nums">
                  <span>
                    Page {jobsMeta.current_page} of {jobsMeta.last_page} (
                    {jobsMeta.total} jobs)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={jobsMeta.current_page <= 1}
                      onClick={() =>
                        void loadJobs(
                          jobsMeta.current_page - 1,
                          jobSearch,
                          jobStatusFilter,
                          jobAttentionFilter,
                        )
                      }
                      className="rounded-full border border-slate-300 bg-white/70 px-3.5 py-1 font-semibold hover:bg-white disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={jobsMeta.current_page >= jobsMeta.last_page}
                      onClick={() =>
                        void loadJobs(
                          jobsMeta.current_page + 1,
                          jobSearch,
                          jobStatusFilter,
                          jobAttentionFilter,
                        )
                      }
                      className="rounded-full border border-slate-300 bg-white/70 px-3.5 py-1 font-semibold hover:bg-white disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
            </div>
          )}

          {/* ORGANISATIONS TAB */}
          {tab === "organisations" && (
            <div className="space-y-4">
              {orgFormOpen && (
                <form
                  onSubmit={handleSaveOrg}
                  className="rounded-2xl border border-blue-200 bg-[#EFF7FF] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#102B55]">
                      {editingOrg
                        ? `Edit Organisation: ${editingOrg.name}`
                        : "Add New Organisation"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setOrgFormOpen(false)}
                      className="text-xs font-semibold text-slate-600 hover:text-[#102B55]"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="Organisation Name *"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                    />
                    <select
                      required
                      aria-label="Organisation Type"
                      value={orgTypeId}
                      onChange={(e) => setOrgTypeId(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                    >
                      <option value="">Select Org Type *</option>
                      {lookups.organisation_types.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Organisation State"
                      value={orgStateId}
                      onChange={(e) => setOrgStateId(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                    >
                      <option value="">All India / Central</option>
                      {lookups.states.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <input
                      value={orgWebsite}
                      onChange={(e) => setOrgWebsite(e.target.value)}
                      placeholder="Official Website URL"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                    />
                    <input
                      value={orgLogo}
                      onChange={(e) => setOrgLogo(e.target.value)}
                      placeholder="Logo URL"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                    />
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#102B55]">
                      <input
                        type="checkbox"
                        checked={orgActive}
                        onChange={(e) => setOrgActive(e.target.checked)}
                      />
                      Active
                    </label>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={orgSaving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0866F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0654CC] disabled:opacity-60"
                    >
                      {orgSaving && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      {editingOrg ? "Update Organisation" : "Create Organisation"}
                    </button>
                  </div>
                </form>
              )}

              <div className="surface p-4 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex flex-1 gap-2 max-w-md">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                      <input
                        value={orgSearch}
                        onChange={(e) => setOrgSearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            void loadOrganisations(1, orgSearch);
                          }
                        }}
                        placeholder="Search organisations..."
                        className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadOrganisations(1, orgSearch)}
                      className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#102B55] hover:bg-slate-50"
                    >
                      Search
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openOrgForm()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0866F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0654CC]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Organisation
                  </button>
                </div>

                {orgLoading ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-600">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0866F5]" />
                    Loading organisations...
                  </div>
                ) : orgItems.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-600">
                    No organisations found.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                          <th className="py-2.5 pr-4">Organisation</th>
                          <th className="py-2.5 pr-4">Type</th>
                          <th className="py-2.5 pr-4">State</th>
                          <th className="py-2.5 pr-4">Website</th>
                          <th className="py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orgItems.map((org) => (
                          <tr key={org.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-[#102B55]">
                                {org.name}
                                {org.is_active === false && " (Inactive)"}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {org.slug}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-slate-700">
                              {org.organisation_type_name}
                            </td>
                            <td className="py-3 pr-4 text-slate-700">
                              {org.state_name || "All India"}
                            </td>
                            <td className="py-3 pr-4 text-[#0866F5]">
                              {org.website ? (
                                <a
                                  href={org.website}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="hover:underline"
                                >
                                  Visit Site
                                </a>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openOrgForm(org)}
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:text-[#0866F5]"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({ kind: "org", org })}
                                  className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {orgMeta.last_page > 1 && (
                  <div className="flex items-center justify-between pt-2 text-xs text-slate-600 tabular-nums">
                    <span>
                      Page {orgMeta.current_page} of {orgMeta.last_page} (
                      {orgMeta.total} total)
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={orgMeta.current_page <= 1}
                        onClick={() =>
                          void loadOrganisations(
                            orgMeta.current_page - 1,
                            orgSearch,
                          )
                        }
                        className="rounded-full border border-slate-300 bg-white/70 px-3.5 py-1 font-semibold hover:bg-white disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={orgMeta.current_page >= orgMeta.last_page}
                        onClick={() =>
                          void loadOrganisations(
                            orgMeta.current_page + 1,
                            orgSearch,
                          )
                        }
                        className="rounded-full border border-slate-300 bg-white/70 px-3.5 py-1 font-semibold hover:bg-white disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MASTER DATA CRUD TAB */}
          {tab === "master" && (
            <MasterDataManager
              key={masterResource}
              lookups={lookups}
              selectedResource={masterResource}
              onMutated={loadLookupsOnly}
              onNotify={setStatusMsg}
            />
          )}

          {/* CSV IMPORT TAB */}
          {tab === "csv" && (
            <div className="space-y-5">
              <div className="surface space-y-4 p-4 sm:p-6">
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) void loadCsvFile(file);
                  }}
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white/50 px-4 py-8 text-center transition hover:border-[#0866F5]/60 hover:bg-white/80"
                >
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => void handleCsvFileChange(e)}
                    className="sr-only"
                  />
                  <span className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#102B55] shadow-xs">
                    <FileSpreadsheet className="h-4 w-4 text-[#0866F5]" aria-hidden="true" />
                    Choose .csv file
                  </span>
                  <span className="text-xs text-slate-600">
                    or drag and drop{" "}
                    <strong className="text-[#102B55]">{csvText ? csvFilename : "a .csv file"}</strong> here
                  </span>
                  {csvText && (
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {Math.max(0, csvText.split(/\r?\n/).filter((l) => l.trim()).length - 1)} rows detected
                    </span>
                  )}
                </label>

                <textarea
                  rows={7}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Paste CSV content or choose a .csv file above..."
                  className="w-full p-3 font-mono text-xs text-[#102B55] outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={publishOnImport}
                      onChange={(e) => setPublishOnImport(e.target.checked)}
                    />
                    Publish imported jobs immediately
                  </label>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={csvBusy}
                      onClick={() => void handleRunCsv(true)}
                      className="rounded-full border border-slate-300 bg-white/80 px-5 py-2 text-xs font-bold text-[#102B55] transition hover:bg-white disabled:opacity-60"
                    >
                      Validate
                    </button>
                    <PillButton disabled={csvBusy} onClick={() => void handleRunCsv(false)}>
                      <span className="inline-flex items-center gap-1.5">
                        {csvBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Import
                      </span>
                    </PillButton>
                  </div>
                </div>

                {csvPreview && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 tabular-nums">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        <strong>Validation summary:</strong> {csvPreview.totals.total_rows} rows ·{" "}
                        {csvPreview.totals.valid_rows} valid · {csvPreview.totals.invalid_rows} with errors
                      </span>
                    </div>
                    {csvPreview.rows.some((r) => !r.valid) && (
                      <div className="space-y-1 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                        {csvPreview.rows
                          .filter((r) => !r.valid)
                          .map((r) => (
                            <div key={r.row_number}>
                              Row {r.row_number} &ndash; &lsquo;{r.title}&rsquo;: {r.errors.join("; ")}
                            </div>
                          ))}
                      </div>
                    )}
                    {csvPreview.rows.some((r) => r.valid) && (
                      <div className="max-h-48 space-y-1.5 overflow-auto">
                        {csvPreview.rows
                          .filter((r) => r.valid)
                          .map((r) => (
                            <div
                              key={r.row_number}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/80 bg-white/70 px-3 py-2 text-xs"
                            >
                              <span className="font-medium text-[#102B55]">
                                Row {r.row_number}: {r.title} ({r.organisation_slug})
                              </span>
                              <span className="font-semibold text-emerald-700">
                                {r.action_preview.toUpperCase()}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
                {csvCommitResult && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                    Imported {csvCommitResult.totals.total_rows} rows: Created{" "}
                    {csvCommitResult.totals.created}, Updated{" "}
                    {csvCommitResult.totals.updated}, Failed{" "}
                    {csvCommitResult.totals.failed}.
                  </div>
                )}
              </div>

              <div className="surface space-y-3 p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#102B55]">
                    {csvHistoryFilter === "failed" ? "Failed CSV imports" : "Import history"}
                  </h3>
                  <div className="flex gap-1.5">
                    {(["all", "failed"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setCsvHistoryFilter(f)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          csvHistoryFilter === f
                            ? f === "failed"
                              ? "bg-red-700 text-white"
                              : "bg-[#102B55] text-white"
                            : "border border-slate-300 bg-white/70 text-slate-700"
                        }`}
                      >
                        {f === "all" ? "All" : "Failed only"}
                      </button>
                    ))}
                  </div>
                </div>
                {displayedCsvHistory.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-600">
                    {csvHistoryFilter === "failed"
                      ? "No failed CSV imports found."
                      : "No CSV imports recorded yet."}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-xs">
                      <thead>
                        <tr>
                          <th className="py-2.5 pr-4">Date</th>
                          <th className="py-2.5 pr-4">File</th>
                          <th className="py-2.5 pr-4">Rows</th>
                          <th className="py-2.5 pr-4">Imported</th>
                          <th className="py-2.5 pr-4">Failed</th>
                          <th className="py-2.5 pr-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {displayedCsvHistory.map((h) => {
                          const timeInfo = formatActivityTimestamp(h.created_at);
                          const failed = h.totals?.failed ?? 0;
                          const imported = (h.totals?.created ?? 0) + (h.totals?.updated ?? 0);
                          const tone =
                            h.status === "failed"
                              ? "border-red-200 bg-red-50 text-red-700"
                              : failed > 0
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700";
                          return (
                            <tr key={h.id}>
                              <td className="py-3 pr-4 text-slate-700 tabular-nums" title={timeInfo.fullIst}>
                                {timeInfo.relative}
                              </td>
                              <td className="py-3 pr-4 font-medium text-[#102B55]">{h.file}</td>
                              <td className="py-3 pr-4 tabular-nums">{h.totals?.total_rows ?? "—"}</td>
                              <td className="py-3 pr-4 tabular-nums">{h.totals ? imported : "—"}</td>
                              <td className="py-3 pr-4 tabular-nums">{h.totals ? failed : "—"}</td>
                              <td className="py-3 pr-3">
                                <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${tone}`}>
                                  {h.status === "queued" || h.status === "processing"
                                    ? h.status
                                    : h.status === "failed"
                                    ? "Failed"
                                    : failed > 0
                                      ? "Completed with errors"
                                      : "Completed"}
                                </span>
                                {failed > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void downloadAdminCsvImportErrors(h.id).catch(() =>
                                        setStatusMsg({ type: "err", text: "Could not download failed rows." }),
                                      )
                                    }
                                    className="ml-2 text-[11px] font-semibold text-blue-600 underline"
                                  >
                                    Failed rows
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CANDIDATES TAB */}
          {tab === "candidates" && (
            <div className="surface p-4 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[220px] max-w-md flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    value={candidateSearch}
                    onChange={(e) => setCandidateSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        void loadCandidates(1, candidateSearch);
                      }
                    }}
                    placeholder="Search candidates by name or email..."
                    className="min-h-[42px] w-full py-2 pl-9 pr-3 text-xs text-[#102B55] outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadCandidates(1, candidateSearch)}
                  className="rounded-full border border-slate-300 bg-white/80 px-5 py-2.5 text-xs font-bold text-[#102B55] hover:bg-white"
                >
                  Search
                </button>
                <CandidateListFilters value={candidateExtra} onChange={setCandidateExtra} />
                <select
                  aria-label="Filter by status"
                  value={candidateStatus}
                  onChange={(e) => {
                    const next = e.target.value as "" | "active" | "blocked";
                    setCandidateStatus(next);
                    void loadCandidates(1, candidateSearch, next, candidateOnboarding);
                  }}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
                >
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="blocked">Blocked</option>
                </select>
                <select
                  aria-label="Filter by onboarding"
                  value={candidateOnboarding}
                  onChange={(e) => {
                    const next = e.target.value as "" | "true" | "false";
                    setCandidateOnboarding(next);
                    void loadCandidates(1, candidateSearch, candidateStatus, next);
                  }}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
                >
                  <option value="">All onboarding</option>
                  <option value="true">Onboarded</option>
                  <option value="false">Incomplete</option>
                </select>
                <button
                  type="button"
                  disabled={candidateExporting}
                  onClick={() => void handleExportCandidates()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white/80 px-4 py-2.5 text-xs font-bold text-[#102B55] hover:bg-white disabled:opacity-60"
                >
                  {candidateExporting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCandidate(null);
                    setCandidateModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#102B55] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0866F5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Candidate
                </button>
                <span className="ml-auto rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 tabular-nums">
                  Total {candidateMeta.total.toLocaleString("en-IN")} registered
                </span>
              </div>
              {candidatesLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0866F5]" />
                  Loading candidates...
                </div>
              ) : candidates.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-600">
                  No candidates found.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                        <th className="py-2.5 pr-4">Candidate</th>
                        <th className="py-2.5 pr-4">Profile</th>
                        <th className="py-2.5 pr-4">State / Category</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {candidates.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-3">
                              <span
                                aria-hidden="true"
                                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-200 text-[11px] font-bold text-[#102B55]"
                              >
                                {(c.name || c.email).trim().slice(0, 2).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <div className="font-semibold text-[#102B55]">
                                  {c.name || "Unnamed Candidate"}
                                </div>
                                <div className="text-[11px] text-slate-600">
                                  {c.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4 tabular-nums">
                            <div className="flex items-center gap-2">
                              <div
                                role="progressbar"
                                aria-valuenow={c.completion_percent}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`Profile completion ${c.completion_percent}%`}
                                className="h-2 w-28 overflow-hidden rounded-full bg-slate-200"
                              >
                                <div
                                  className={`h-full rounded-full ${
                                    c.completion_percent >= 100
                                      ? "bg-[#12B76A]"
                                      : c.completion_percent >= 50
                                        ? "bg-amber-400"
                                        : "bg-red-500"
                                  }`}
                                  style={{ width: `${Math.min(100, c.completion_percent)}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-bold text-slate-700">
                                {c.completion_percent}%
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {c.onboarding_completed ? "Onboarded" : "Incomplete"}
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-slate-700">
                            {c.domicile_state || "—"} / {c.category || "—"}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="relative inline-flex items-center">
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${
                                  c.status === "active"
                                    ? "bg-emerald-600"
                                    : "bg-red-600"
                                }`}
                              />
                              <select
                                aria-label={`Status for ${c.email}`}
                                value={c.status}
                                onChange={(e) => {
                                  const nextStatus = e.target.value as
                                    | "active"
                                    | "blocked";
                                  if (nextStatus !== c.status) {
                                    void handleCandidateStatus(c, nextStatus);
                                  }
                                }}
                                className={`cursor-pointer appearance-none rounded-full border py-1 pl-5 pr-3 text-[11px] font-semibold capitalize outline-none transition-colors focus:ring-2 ${
                                  c.status === "active"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 focus:ring-emerald-200"
                                    : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 focus:ring-red-200"
                                }`}
                              >
                                <option value="active">Active</option>
                                <option value="blocked">Blocked</option>
                              </select>
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {c.has_resume && (
                                <button
                                  type="button"
                                  title="Resume"
                                  aria-label={`Download resume for ${c.email}`}
                                  onClick={() =>
                                    void handleDownloadCandidateResume(c.id)
                                  }
                                  className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-[#0866F5] transition-all hover:bg-white hover:px-2.5 focus-visible:px-2.5"
                                >
                                  <Download className="h-3.5 w-3.5 shrink-0" />
                                  <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[60px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[60px]">
                                    Resume
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setViewCandidateId(c.id)}
                                title={`View (${c.matched_count ?? 0}/${c.saved_count ?? 0})`}
                                aria-label={`View candidate ${c.email}`}
                                className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-[#102B55] transition-all hover:bg-white hover:px-2.5 focus-visible:px-2.5"
                              >
                                <Eye className="h-3.5 w-3.5 shrink-0" />
                                <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[50px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[50px]">
                                  View
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setLogsCandidate(c)}
                                title="Logs"
                                aria-label={`View user logs for ${c.email}`}
                                className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-[#0866F5] transition-all hover:bg-white hover:px-2.5 focus-visible:px-2.5"
                              >
                                <Activity className="h-3.5 w-3.5 shrink-0" />
                                <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[50px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[50px]">
                                  Logs
                                </span>
                              </button>
                              <button
                                type="button"
                                title="Edit"
                                aria-label={`Edit candidate ${c.email}`}
                                onClick={() => {
                                  setEditingCandidate(c);
                                  setCandidateModalOpen(true);
                                }}
                                className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-[#102B55] transition-all hover:bg-white hover:px-2.5 focus-visible:px-2.5"
                              >
                                <Edit3 className="h-3.5 w-3.5 shrink-0" />
                                <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[50px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[50px]">
                                  Edit
                                </span>
                              </button>
                              <button
                                type="button"
                                title="Delete"
                                aria-label={`Delete candidate ${c.email}`}
                                onClick={() =>
                                  setPendingDelete({ kind: "candidate", candidate: c })
                                }
                                className="group inline-flex items-center rounded-full border border-slate-300 bg-white/80 p-1.5 text-red-600 transition-all hover:bg-red-50 hover:px-2.5 focus-visible:px-2.5"
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                <span className="max-w-0 overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-[60px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[60px]">
                                  Delete
                                </span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {candidateMeta.last_page > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-slate-600 tabular-nums">
                  <span>
                    Page {candidateMeta.current_page} of{" "}
                    {candidateMeta.last_page} ({candidateMeta.total} candidates)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={candidateMeta.current_page <= 1}
                      onClick={() =>
                        void loadCandidates(
                          candidateMeta.current_page - 1,
                          candidateSearch,
                        )
                      }
                      className="rounded-full border border-slate-300 bg-white/70 px-3.5 py-1 font-semibold hover:bg-white disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={
                        candidateMeta.current_page >= candidateMeta.last_page
                      }
                      onClick={() =>
                        void loadCandidates(
                          candidateMeta.current_page + 1,
                          candidateSearch,
                        )
                      }
                      className="rounded-full border border-slate-300 bg-white/70 px-3.5 py-1 font-semibold hover:bg-white disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ADMIN USERS TAB (super admin only) */}
          {tab === "admin-users" && admin?.role === "super_admin" && (
            <AdminUsersManager currentAdminId={admin.id} onNotify={setStatusMsg} />
          )}

          {/* ACTIVITY LOGS TAB */}
          {tab === "activity" && (
            <div className="space-y-4">
              <div className="surface flex flex-wrap items-center gap-3 p-4">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    value={activitySearch}
                    onChange={(e) => setActivitySearch(e.target.value)}
                    placeholder="Filter activity..."
                    className="min-h-[42px] w-full py-2 pl-9 pr-3 text-xs text-[#102B55] outline-none"
                  />
                </div>
                <select
                  aria-label="Filter activity action type"
                  value={activityFilter}
                  onChange={(e) => setActivityFilter(e.target.value)}
                  className="min-h-[42px] px-3 py-2 text-xs text-[#102B55] outline-none"
                >
                  <option value="ALL">All Actions</option>
                  <option value="LOGIN">Login</option>
                  <option value="LOGOUT">Logout</option>
                  <option value="CREATE">Create</option>
                  <option value="UPDATE">Update</option>
                  <option value="DELETE">Delete</option>
                  <option value="IMPORT">Import</option>
                </select>
                <button
                  type="button"
                  onClick={() => void loadActivityLogs()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white/80 px-4 py-2.5 text-xs font-bold text-[#102B55] hover:bg-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
              </div>

              <div className="surface p-3 sm:p-4">
                {activityLoading ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-600">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0866F5]" />
                    Loading activity logs...
                  </div>
                ) : filteredActivityLogs.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-600">
                    No activity entries match your filters.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-xs">
                      <thead>
                        <tr>
                          <th className="py-2.5 pr-4">Action</th>
                          <th className="py-2.5 pr-4">Description</th>
                          <th className="py-2.5 pr-4">Initiated by</th>
                          <th className="py-2.5 pr-4">Changed fields</th>
                          <th className="py-2.5 pr-3">Time (IST)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredActivityLogs.map((item) => {
                          const badge = formatActionBadge(item.action);
                          const changed = formatChangedFields(item.changes);
                          const timeInfo = formatActivityTimestamp(item.created_at);
                          return (
                            <tr key={item.id}>
                              <td className="py-3 pr-4 align-top">
                                <span
                                  className={`inline-flex min-w-[64px] items-center justify-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td className="py-3 pr-4 align-top font-medium text-[#102B55]">
                                {item.description || item.action}
                                <div className="mt-0.5 text-[11px] font-normal text-slate-500">
                                  {item.subject_type}
                                  {item.ip_address ? ` · IP ${item.ip_address}` : ""}
                                </div>
                              </td>
                              <td
                                className="py-3 pr-4 align-top text-slate-700"
                                title={item.actor?.email || undefined}
                              >
                                {item.actor?.email ||
                                  item.actor?.name ||
                                  firstName}
                              </td>
                              <td className="py-3 pr-4 align-top">
                                <div className="flex flex-wrap gap-1.5">
                                  {changed.length === 0 ? (
                                    <span className="text-slate-400">—</span>
                                  ) : (
                                    changed.map((f) => (
                                      <span
                                        key={f}
                                        className="rounded-md border border-slate-300 bg-white/80 px-2 py-0.5 text-[11px] text-slate-700"
                                      >
                                        {f}
                                      </span>
                                    ))
                                  )}
                                </div>
                              </td>
                              <td
                                className="cursor-help py-3 pr-3 align-top text-slate-600 tabular-nums"
                                title={timeInfo.fullIst}
                              >
                                <time dateTime={item.created_at ?? undefined}>{timeInfo.relative}</time>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
          </div>
          </div>
        </div>
      </main>

      {jobModalOpen && (
        <AdminJobModal
          initialJob={editingJob}
          organisations={allOrganisations}
          lookups={lookups}
          onClose={() => setJobModalOpen(false)}
          onSaved={() => {
            setJobModalOpen(false);
            setStatusMsg({
              type: "ok",
              text: editingJob
                ? "Job updated successfully."
                : "Job created successfully.",
            });
            void Promise.all([
              loadOverviewAndMaster(),
              loadJobs(1, jobSearch, jobStatusFilter, jobAttentionFilter),
            ]);
          }}
        />
      )}

      {previewJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setPreviewJob(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${statusPillClass(previewJob.status)}`}
                  >
                    {previewJob.status}
                  </span>
                  {previewJob.advt_no && (
                    <span className="text-xs font-semibold text-slate-500">
                      Advt: {previewJob.advt_no}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-lg font-extrabold text-[#102B55]">
                  {previewJob.title}
                </h2>
                <p className="text-xs font-semibold text-slate-600">
                  {previewJob.organisation_name}
                  {previewJob.department ? ` · ${previewJob.department}` : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewJob(null)}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
              <div>
                <span className="block font-semibold text-slate-500">Vacancies</span>
                <span className="font-bold text-[#102B55]">
                  {previewJob.total_vacancies ?? "Not specified"}
                </span>
              </div>
              <div>
                <span className="block font-semibold text-slate-500">Last Date (IST)</span>
                <span className="font-bold text-[#102B55]">
                  {previewJob.last_date ? (formatDeadlineWithRemaining(previewJob.last_date)?.text ?? previewJob.last_date) : "Not specified"}
                </span>
              </div>
              <div>
                <span className="block font-semibold text-slate-500">Pay Scale</span>
                <span className="font-bold text-[#102B55]">
                  {previewJob.pay_scale ?? "As per rules"}
                </span>
              </div>
            </div>

            {previewJob.posts?.length > 0 && (
              <div className="mt-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Post Breakdown
                </h3>
                <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {previewJob.posts.map((p, idx) => (
                    <div
                      key={`${p.post_name}-${idx}`}
                      className="flex items-center justify-between px-3.5 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#102B55]">{p.post_name}</span>
                      <span className="font-bold text-slate-700 tabular-nums">
                        {p.vacancies} vacancies
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewJob.eligibility_html && (
              <div className="mt-4 space-y-1.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Eligibility Summary
                </h3>
                <div
                  className="prose prose-sm max-w-none rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700"
                  dangerouslySetInnerHTML={{ __html: previewJob.eligibility_html }}
                />
              </div>
            )}

            {previewJob.selection_html && (
              <div className="mt-4 space-y-1.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Selection Process
                </h3>
                <div
                  className="prose prose-sm max-w-none rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700"
                  dangerouslySetInnerHTML={{ __html: previewJob.selection_html }}
                />
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap gap-2">
                {previewJob.notification_url && (
                  <a
                    href={previewJob.notification_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold text-[#102B55] hover:border-[#0866F5]"
                  >
                    Official PDF
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {previewJob.apply_url && (
                  <a
                    href={previewJob.apply_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0866F5] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0654CC]"
                  >
                    Apply Portal
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  const jobToEdit = previewJob;
                  setPreviewJob(null);
                  setEditingJob(jobToEdit);
                  setJobModalOpen(true);
                }}
                className="rounded-full bg-[#102B55] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0866F5]"
              >
                Edit This Job
              </button>
            </div>
          </div>
        </div>
      )}

      {viewCandidateId && (
        <CandidateDetailModal candidateId={viewCandidateId} onClose={() => setViewCandidateId(null)} />
      )}
      {logsCandidate && (
        <CandidateLogsModal candidate={logsCandidate} onClose={() => setLogsCandidate(null)} />
      )}
      {candidateModalOpen && (
        <AdminCandidateModal
          initialCandidate={editingCandidate}
          lookups={lookups}
          onClose={() => setCandidateModalOpen(false)}
          onSaved={(message) => {
            setCandidateModalOpen(false);
            setStatusMsg({ type: "ok", text: message });
            void Promise.all([
              loadCandidates(candidateMeta.current_page, candidateSearch),
              loadOverviewAndMaster(),
            ]);
          }}
        />
      )}
      <ConfirmDialog
        open={confirmBulkDelete}
        busy={bulkBusy}
        title={`Delete ${selected.length} job(s)?`}
        message="These jobs will be permanently deleted. This cannot be undone."
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={() => void handleBulk("delete")}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        busy={deleting}
        title={
          pendingDelete?.kind === "org"
            ? "Delete this organisation?"
            : pendingDelete?.kind === "candidate"
              ? "Delete this candidate?"
              : "Delete this job?"
        }
        message={
          pendingDelete?.kind === "candidate"
            ? `${pendingDelete.candidate.email} will be signed out everywhere and their account scheduled for permanent deletion in 30 days. Their resume file is removed.`
            : pendingDelete?.kind === "org"
            ? `"${pendingDelete.org.name}" will be permanently deleted from the database. This cannot be undone. You can't delete it while jobs still use it.`
            : pendingDelete?.kind === "job"
              ? `"${pendingDelete.job.title}" will be permanently deleted from the database, along with its posts, saved entries and matches. This cannot be undone.`
              : ""
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmPendingDelete()}
      />
      </div>
    </div>
  );
}

export default AdminWorkspace;
