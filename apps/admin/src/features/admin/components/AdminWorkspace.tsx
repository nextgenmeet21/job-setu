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
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  PanelLeftClose,
  PanelLeftOpen,
  UserCog,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ChevronRight,
  Copy,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  UserCheck,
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
  createAdminOrganisation,
  deleteAdminJob,
  deleteAdminOrganisation,
  downloadAdminCsvTemplate,
  duplicateAdminJob,
  fetchAdminActivityLogs,
  fetchAdminCandidateResume,
  fetchAdminCandidates,
  fetchAdminCsvImports,
  fetchAdminDashboard,
  fetchAdminJob,
  fetchAdminJobs,
  fetchAdminOrganisations,
  fetchAdminProfile,
  getAdminToken,
  patchAdminJobStatus,
  submitAdminCsvImport,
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
import { AdminDashboardOverview } from "@/features/admin/components/AdminDashboardOverview";
import { AdminJobModal } from "@/features/admin/components/AdminJobModal";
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
  | "activity"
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
  { id: "activity", label: "Activity Logs", icon: Activity },
  { id: "profile", label: "My Profile", icon: UserCog },
];

const PAGE_HEADINGS: Record<Exclude<AdminTab, "overview">, [string, string]> = {
  jobs: ["Jobs", "Create, publish and manage government IT job listings"],
  organisations: ["Organisations", "Manage recruiting departments, PSUs and banks"],
  master: ["Master Data", "Manage the lookup values used across jobs and profiles"],
  csv: ["CSV Import", "Validate and import jobs in bulk"],
  candidates: ["Candidates", "View and manage registered users"],
  activity: ["Activity Logs", "See what admins and users have been doing"],
  profile: ["My Profile", "Manage your account details and password"],
};

const VALID_TABS = new Set<AdminTab>([
  "overview",
  "jobs",
  "organisations",
  "master",
  "csv",
  "candidates",
  "activity",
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
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "expired":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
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
  const [tab, setTab] = useState<AdminTab>("overview");
  const [masterResource, setMasterResource] =
    useState<AdminMasterResource>("skills");
  const [masterMenuOpen, setMasterMenuOpen] = useState(false);
  const [activityMenuOpen, setActivityMenuOpen] = useState(false);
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
  const [editingJob, setEditingJob] = useState<AdminJobDetail | null>(null);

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

  // Candidates tab state
  const [candidates, setCandidates] = useState<AdminCandidateItem[]>([]);
  const [candidateMeta, setCandidateMeta] =
    useState<PaginationMeta>(EMPTY_META);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [candidatesLoading, setCandidatesLoading] = useState(false);

  // Activity Logs tab state
  const [activityLogs, setActivityLogs] = useState<AdminActivityLogItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activitySearch, setActivitySearch] = useState("");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [activityType, setActivityType] = useState<"admin" | "user">("admin");
  const activityTypeRef = useRef<"admin" | "user">("admin");
  const activityRequestId = useRef(0);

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
      const lk = await fetchLookups();
      setLookups(lk);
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
    [handleAuthError, jobAttentionFilter, jobSearch, jobStatusFilter],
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
    async (page = 1, searchVal = candidateSearch) => {
      setCandidatesLoading(true);
      try {
        const res = await fetchAdminCandidates({
          page,
          per_page: 20,
          search: searchVal || undefined,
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
    [candidateSearch, handleAuthError],
  );

  const loadActivityLogs = useCallback(async () => {
    const requestId = ++activityRequestId.current;
    setActivityLoading(true);
    setActivityLogs([]);
    try {
      const items = await fetchAdminActivityLogs(
        60,
        activityTypeRef.current,
      );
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
        if (options.toggleMasterAccordion) {
          setMasterMenuOpen((prev) => !prev);
        } else {
          setMasterMenuOpen(true);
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
        const nextType = qs.get("type") === "user" ? "user" : "admin";
        activityTypeRef.current = nextType;
        setActivityType(nextType);
        setActivityMenuOpen(true);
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
        if (active) router.replace("/admin/login");
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    void verify();
    return () => {
      active = false;
    };
  }, [applyNavigationFromQuery, loadOverviewAndMaster, router]);

  function switchTab(nextTab: AdminTab, nextMaster?: AdminMasterResource) {
    if (nextTab === "master" && !nextMaster && tab === "master") {
      setMasterMenuOpen((prev) => !prev);
      return;
    }
    if (nextTab !== "master") {
      setMasterMenuOpen(false);
    }
    if (nextTab !== "activity") {
      setActivityMenuOpen(false);
    }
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
      setStatusMsg({ type: "ok", text: `Archived "${job.title}".` });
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

  function openOrgForm(org?: AdminOrganisationItem) {
    if (org) {
      setEditingOrg(org);
      setOrgName(org.name);
      setOrgTypeId(org.organisation_type_id);
      setOrgStateId(org.state_id ?? "");
      setOrgWebsite(org.website ?? "");
    } else {
      setEditingOrg(null);
      setOrgName("");
      setOrgTypeId(lookups.organisation_types[0]?.id ?? "");
      setOrgStateId("");
      setOrgWebsite("");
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
    if (!file) return;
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
        setCsvCommitResult(res);
        setCsvPreview(null);
        setStatusMsg({
          type: "ok",
          text: `CSV import finished: ${res.totals.created} created, ${res.totals.updated} updated, ${res.totals.failed} failed.`,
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
    router.replace("/admin/login");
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
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0D1F3F] to-[#0A1833] text-white">
      <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-5">
        <button
          type="button"
          onClick={() => switchTab("overview")}
          className="flex flex-1 items-center justify-center rounded-xl bg-white px-3 py-2 shadow-xs transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Image
            src="/job-setu-logo.png"
            alt="Job Setu"
            width={180}
            height={48}
            priority
          />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        aria-label="Admin sidebar navigation"
        className="flex-1 space-y-1 px-3 overflow-y-auto pb-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;

          if (item.id === "master") {
            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => switchTab("master")}
                  aria-expanded={masterMenuOpen}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    active
                      ? "bg-[#0866F5] font-semibold text-white shadow-xs"
                      : "font-medium text-slate-200 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ease-out ${
                      masterMenuOpen ? "rotate-90" : "rotate-0"
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    masterMenuOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0 pointer-events-none"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="ml-3.5 space-y-0.5 border-l border-white/20 pl-3 py-1">
                      {MASTER_RESOURCES.map((mr) => {
                        const subActive =
                          tab === "master" && masterResource === mr.key;
                        return (
                          <button
                            key={mr.key}
                            type="button"
                            tabIndex={masterMenuOpen ? 0 : -1}
                            onClick={() => switchTab("master", mr.key)}
                            className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white ${
                              subActive
                                ? "bg-white/15 font-semibold text-white"
                                : "text-slate-200 hover:bg-white/[0.08] hover:text-white"
                            }`}
                          >
                            <span className="truncate">{mr.label}</span>
                            <span className="ml-2 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                              {masterCountMap[mr.key]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          if (item.id === "activity") {
            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActivityMenuOpen((prev) => !prev)}
                  aria-expanded={activityMenuOpen}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    active
                      ? "bg-[#0866F5] font-semibold text-white shadow-xs"
                      : "font-medium text-slate-200 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ease-out ${
                      activityMenuOpen ? "rotate-90" : "rotate-0"
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    activityMenuOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0 pointer-events-none"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="ml-3.5 space-y-0.5 border-l border-white/20 pl-3 py-1">
                      {(
                        [
                          ["admin", "Admin logs"],
                          ["user", "User logs"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          tabIndex={activityMenuOpen ? 0 : -1}
                          onClick={() =>
                            applyNavigationFromQuery(`tab=activity&type=${value}`, {
                              updateHistory: true,
                            })
                          }
                          className={`w-full rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white ${
                            active && activityType === value
                              ? "bg-white/15 font-semibold text-white"
                              : "text-slate-200 hover:bg-white/[0.08] hover:text-white"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                active
                  ? "bg-[#0866F5] font-semibold text-white shadow-xs"
                  : "font-medium text-slate-200 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/15 p-4">
        <div className="flex items-center gap-3 px-1">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0866F5] to-[#56AEF5] text-sm font-bold text-white"
          >
            {firstName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-white">
              {firstName}
            </div>
            <div className="truncate text-[11.5px] text-slate-300">
              {admin?.email}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/[0.05] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col lg:flex-row">
      {/* Desktop Fixed Left Sidebar */}
      <aside
        className={`hidden lg:block lg:shrink-0 transition-[width] duration-300 ease-out ${
          sidebarCollapsed ? "lg:w-[76px]" : "lg:w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">
          {sidebarCollapsed ? (
            <div className="flex h-full flex-col items-center gap-1.5 overflow-y-auto bg-gradient-to-b from-[#0D1F3F] to-[#0A1833] py-5 text-white">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => {
                      if (item.id === "activity") {
                        setSidebarCollapsed(false);
                        setActivityMenuOpen(true);
                      } else {
                        if (item.id === "master") setSidebarCollapsed(false);
                        switchTab(item.id);
                      }
                    }}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition focus-visible:outline-2 focus-visible:outline-white ${
                      tab === item.id
                        ? "bg-[#0866F5] text-white"
                        : "text-slate-200 hover:bg-white/[0.08] hover:text-white"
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
                className="mt-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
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
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur">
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
            className="h-11 w-auto max-w-[68vw] object-contain"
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
            className="fixed inset-0 bg-slate-950/60"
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
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-5 sm:pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-10 space-y-5 sm:space-y-6">
          {/* Top Greeting & Action Header */}
          <div
            key={`header-${tab}`}
            className={`animate-rise flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
              tab === "overview"
                ? "relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#0D1F3F] via-[#102B55] to-[#0B4DAE] p-5 sm:p-7 shadow-sm"
                : ""
            }`}
          >
            {tab === "overview" && (
              <span
                aria-hidden="true"
                className="animate-glow pointer-events-none absolute -right-16 -top-24 -z-10 h-64 w-64 rounded-full bg-[#56AEF5]/25 blur-3xl"
              />
            )}
            <div className="min-w-0">
              <h1
                className={`text-xl sm:text-[26px] font-bold tracking-tight ${
                  tab === "overview" ? "text-white" : "text-[#102B55]"
                }`}
              >
                {tab === "overview" ? greetingText : PAGE_HEADINGS[tab][0]}
              </h1>
              <p
                className={`mt-1 text-xs sm:text-[13px] ${
                  tab === "overview" ? "text-blue-100" : "text-slate-600"
                }`}
              >
                {tab === "overview" ? dateText : PAGE_HEADINGS[tab][1]}
              </p>
            </div>
            <div
              className={`flex-wrap items-center gap-2.5 shrink-0 ${
                tab === "overview" || tab === "jobs" ? "flex" : "hidden"
              }`}
            >
              <button
                type="button"
                onClick={() => switchTab("csv")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#102B55] shadow-xs transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5]"
              >
                <FileSpreadsheet
                  className="h-3.5 w-3.5 text-[#0866F5]"
                  aria-hidden="true"
                />
                CSV Import
              </button>
              <button
                type="button"
                onClick={handleOpenNewJob}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0866F5] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0654CC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Job
              </button>
            </div>
          </div>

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

          {/* JOBS TAB */}
          {tab === "jobs" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
              {jobAttentionFilter && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <span>
                    Filtered by attention view:{" "}
                    <strong>{ATTENTION_LABELS[jobAttentionFilter]}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setJobAttentionFilter("");
                      window.history.replaceState(null, "", "/?tab=jobs");
                      void loadJobs(1, jobSearch, jobStatusFilter, "");
                    }}
                    className="font-semibold text-[#0866F5] hover:underline"
                  >
                    Clear attention filter
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex flex-1 flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1 max-w-md">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <input
                      value={jobSearch}
                      onChange={(e) => setJobSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          void loadJobs(
                            1,
                            jobSearch,
                            jobStatusFilter,
                            jobAttentionFilter,
                          );
                        }
                      }}
                      placeholder="Search jobs by title or advt no..."
                      className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                    />
                  </div>
                  <select
                    aria-label="Filter jobs by status"
                    value={jobStatusFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setJobStatusFilter(val);
                      setJobAttentionFilter("");
                      void loadJobs(1, jobSearch, val, "");
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                  >
                    <option value="">All Statuses</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="expired">Expired</option>
                    <option value="archived">Archived</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      void loadJobs(
                        1,
                        jobSearch,
                        jobStatusFilter,
                        jobAttentionFilter,
                      )
                    }
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#102B55] hover:bg-slate-50"
                  >
                    Filter
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleOpenNewJob}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0866F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0654CC]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Post Job
                </button>
              </div>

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
                                {job.title}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {job.organisation_name}
                                {job.advt_no ? ` · ${job.advt_no}` : ""}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusPillClass(
                                job.status,
                              )}`}
                            >
                              {job.status}
                            </span>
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
                              onClick={() => void handleDeleteJob(job)}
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
                  <div className="hidden md:block overflow-x-auto">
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
                                <span
                                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusPillClass(
                                    job.status,
                                  )}`}
                                >
                                  {job.status}
                                </span>
                              </td>
                              <td className="py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    title="Toggle featured"
                                    onClick={() =>
                                      void handleQuickJobStatus(job, {
                                        is_featured: !job.is_featured,
                                      })
                                    }
                                    className={`rounded-lg border p-1.5 ${
                                      job.is_featured
                                        ? "border-amber-300 bg-amber-50 text-amber-600"
                                        : "border-slate-200 text-slate-600 hover:text-amber-600"
                                    }`}
                                  >
                                    <Star className="h-3.5 w-3.5" />
                                  </button>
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
                                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-[#0866F5] hover:bg-[#EFF7FF]"
                                  >
                                    {job.status === "published"
                                      ? "Unpublish"
                                      : "Publish"}
                                  </button>
                                  <button
                                    type="button"
                                    title="Edit job"
                                    onClick={() => void handleEditJob(job.id)}
                                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:text-[#0866F5]"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Duplicate job"
                                    onClick={() => void handleDuplicateJob(job.id)}
                                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:text-[#102B55]"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Archive job"
                                    onClick={() => void handleDeleteJob(job)}
                                    className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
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
                      className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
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
                      className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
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

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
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
                                  onClick={() => void handleDeleteOrg(org)}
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
                        className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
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
                        className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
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
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-[#102B55]">
                      Bulk Government IT Jobs CSV Import
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Run a dry-run validation preview before committing rows to
                      MongoDB.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void downloadAdminCsvTemplate()}
                    className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#102B55] hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download CSV Template
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => void handleCsvFileChange(e)}
                    className="text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#EFF7FF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#0866F5]"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={publishOnImport}
                      onChange={(e) => setPublishOnImport(e.target.checked)}
                    />
                    Publish imported jobs immediately
                  </label>
                </div>

                <textarea
                  rows={7}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Paste CSV content or choose a .csv file above..."
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                />

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={csvBusy}
                    onClick={() => void handleRunCsv(true)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-[#102B55] hover:bg-slate-50 disabled:opacity-60"
                  >
                    Dry-Run Preview
                  </button>
                  <button
                    type="button"
                    disabled={csvBusy}
                    onClick={() => void handleRunCsv(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0866F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0654CC] disabled:opacity-60"
                  >
                    {csvBusy && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Commit Import
                  </button>
                </div>

                {csvPreview && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="text-xs font-semibold text-[#102B55] tabular-nums">
                      Preview: {csvPreview.totals.total_rows} rows ·{" "}
                      <span className="text-emerald-700">
                        {csvPreview.totals.valid_rows} valid
                      </span>{" "}
                      ·{" "}
                      <span className="text-red-700">
                        {csvPreview.totals.invalid_rows} invalid
                      </span>
                    </div>
                    <div className="max-h-60 overflow-auto space-y-1.5">
                      {csvPreview.rows.map((r) => (
                        <div
                          key={r.row_number}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs border border-slate-200"
                        >
                          <span className="font-medium text-[#102B55]">
                            Row {r.row_number}: {r.title} ({r.organisation_slug})
                          </span>
                          <span
                            className={
                              r.valid
                                ? "font-semibold text-emerald-700"
                                : "text-red-700"
                            }
                          >
                            {r.valid
                              ? r.action_preview.toUpperCase()
                              : r.errors.join("; ")}
                          </span>
                        </div>
                      ))}
                    </div>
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

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#102B55]">
                    {csvHistoryFilter === "failed"
                      ? "Failed CSV Imports"
                      : "Recent CSV Imports"}
                  </h3>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCsvHistoryFilter("all")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        csvHistoryFilter === "all"
                          ? "bg-[#0866F5] text-white"
                          : "border border-slate-200 text-slate-700"
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setCsvHistoryFilter("failed")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        csvHistoryFilter === "failed"
                          ? "bg-red-700 text-white"
                          : "border border-slate-200 text-slate-700"
                      }`}
                    >
                      Failed only
                    </button>
                  </div>
                </div>

                {displayedCsvHistory.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-600">
                    {csvHistoryFilter === "failed"
                      ? "No failed CSV imports found."
                      : "No CSV imports recorded yet."}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {displayedCsvHistory.map((h) => {
                      const timeInfo = formatActivityTimestamp(h.created_at);
                      return (
                        <div
                          key={h.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <span className="font-medium text-[#102B55]">
                            {h.file}{" "}
                            <span
                              className={`ml-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                h.status === "failed"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {h.status}
                            </span>
                          </span>
                          <time
                            dateTime={h.created_at ?? undefined}
                            title={timeInfo.fullIst}
                            className="text-slate-600 tabular-nums"
                          >
                            {timeInfo.relative}
                          </time>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CANDIDATES TAB */}
          {tab === "candidates" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row gap-2.5 max-w-md">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    value={candidateSearch}
                    onChange={(e) => setCandidateSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        void loadCandidates(1, candidateSearch);
                      }
                    }}
                    placeholder="Search candidates by name or email..."
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadCandidates(1, candidateSearch)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-[#102B55] hover:bg-slate-50"
                >
                  Search
                </button>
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
                            <div className="font-semibold text-[#102B55]">
                              {c.name || "Unnamed Candidate"}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {c.email}
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-slate-700 tabular-nums">
                            {c.completion_percent}% ·{" "}
                            {c.onboarding_completed ? "Onboarded" : "Pending"}
                          </td>
                          <td className="py-3 pr-4 text-slate-700">
                            {c.domicile_state || "—"} / {c.category || "—"}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                                c.status === "active"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {c.has_resume && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDownloadCandidateResume(c.id)
                                  }
                                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-[#0866F5]"
                                >
                                  Resume
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCandidateStatus(
                                    c,
                                    c.status === "active"
                                      ? "blocked"
                                      : "active",
                                  )
                                }
                                className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-[#102B55]"
                              >
                                {c.status === "active" ? "Block" : "Unblock"}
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
                      className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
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
                      className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ACTIVITY LOGS TAB */}
          {tab === "activity" && (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-100">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#102B55]">
                    {activityType === "admin"
                      ? "Admin Activity Audit Logs"
                      : "User Activity Logs"}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {activityType === "admin"
                      ? "Track authentication, job edits, master data updates, and bulk CSV imports."
                      : "Track candidate logins, profile updates, resume uploads, and saved jobs."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                    <input
                      value={activitySearch}
                      onChange={(e) => setActivitySearch(e.target.value)}
                      placeholder="Filter activity..."
                      className="rounded-xl border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
                    />
                  </div>
                  <select
                    aria-label="Filter activity action type"
                    value={activityFilter}
                    onChange={(e) => setActivityFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#102B55] outline-none focus:border-[#0866F5]"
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#102B55] hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                  </button>
                </div>
              </div>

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
                <div className="divide-y divide-slate-100">
                  {filteredActivityLogs.map((item) => {
                    const badge = formatActionBadge(item.action);
                    const changed = formatChangedFields(item.changes);
                    const timeInfo = formatActivityTimestamp(item.created_at);
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 px-5 sm:px-6 py-3.5"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`mt-0.5 inline-flex w-[68px] shrink-0 items-center justify-center rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="text-xs sm:text-[13px] font-medium text-[#102B55] break-words">
                              {item.description || item.action}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
                              <span
                                className="inline-flex items-center gap-1 font-medium text-slate-700"
                                title={item.actor?.email || undefined}
                              >
                                <UserCheck className="h-3 w-3 text-slate-500" />
                                {item.actor?.name ||
                                  (activityType === "user" ? "Deleted user" : firstName)}
                              </span>
                              <span>·</span>
                              <span>{item.subject_type}</span>
                              {changed.length > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="text-slate-700">
                                    Changed: {changed.join(", ")}
                                  </span>
                                </>
                              )}
                              {item.ip_address && (
                                <>
                                  <span>·</span>
                                  <span>IP {item.ip_address}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <time
                          dateTime={item.created_at ?? undefined}
                          title={timeInfo.fullIst}
                          className="shrink-0 text-[11px] sm:text-xs font-medium text-slate-600 tabular-nums cursor-help"
                        >
                          {timeInfo.relative}
                        </time>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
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
    </div>
  );
}

export default AdminWorkspace;
