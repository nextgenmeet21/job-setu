"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { AuthApiError } from "@/features/auth/services/auth.service";
import {
  fetchLookups,
  type MasterLookups,
} from "@/features/profile/services/profile.service";
import {
  adminLogout,
  createAdminOrganisation,
  deleteAdminJob,
  deleteAdminOrganisation,
  downloadAdminCsvTemplate,
  duplicateAdminJob,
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
  type AdminCandidateItem,
  type AdminDashboardStats,
  type AdminJobDetail,
  type AdminJobListItem,
  type AdminOrganisationItem,
  type AdminProfile,
  type CsvImportCommitResponse,
  type CsvImportHistoryItem,
  type CsvImportPreviewResponse,
} from "@/features/admin/services/admin.service";
import { AdminJobModal } from "@/features/admin/components/AdminJobModal";

type AdminTab = "overview" | "jobs" | "organisations" | "csv" | "candidates";

const TABS: Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { key: "overview", label: "Dashboard", icon: LayoutDashboard },
  { key: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { key: "organisations", label: "Organisations", icon: Building2 },
  { key: "csv", label: "CSV Import", icon: FileSpreadsheet },
  { key: "candidates", label: "Candidates", icon: Users },
];

export default function AdminWorkspace() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [lookups, setLookups] = useState<MasterLookups | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [isLoadingBoot, setIsLoadingBoot] = useState(true);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Overview state
  const [dashboard, setDashboard] = useState<AdminDashboardStats | null>(null);

  // Jobs state
  const [jobs, setJobs] = useState<AdminJobListItem[]>([]);
  const [jobsSearch, setJobsSearch] = useState("");
  const [jobsStatusFilter, setJobsStatusFilter] = useState("");
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<AdminJobDetail | null>(null);

  // Organisations state
  const [organisations, setOrganisations] = useState<AdminOrganisationItem[]>([]);
  const [orgName, setOrgName] = useState("");
  const [orgTypeId, setOrgTypeId] = useState("");
  const [orgStateId, setOrgStateId] = useState("");
  const [orgWebsite, setOrgWebsite] = useState("");
  const [editingOrgId, setEditingOrgId] = useState<string | null>(null);
  const [isSavingOrg, setIsSavingOrg] = useState(false);

  // CSV Import state
  const [csvText, setCsvText] = useState("");
  const [csvFilename, setCsvFilename] = useState("jobs-import.csv");
  const [publishOnImport, setPublishOnImport] = useState(false);
  const [csvPreview, setCsvPreview] = useState<CsvImportPreviewResponse | null>(null);
  const [csvResult, setCsvResult] = useState<CsvImportCommitResponse | null>(null);
  const [csvHistory, setCsvHistory] = useState<CsvImportHistoryItem[]>([]);
  const [isProcessingCsv, setIsProcessingCsv] = useState(false);

  // Candidates state
  const [candidates, setCandidates] = useState<AdminCandidateItem[]>([]);
  const [candidateSearch, setCandidateSearch] = useState("");

  const loadAllAdminData = useCallback(async () => {
    const [dashData, orgRes, jobsRes, candRes, csvHist] = await Promise.all([
      fetchAdminDashboard(),
      fetchAdminOrganisations({ per_page: 100 }),
      fetchAdminJobs({ per_page: 50 }),
      fetchAdminCandidates({ per_page: 50 }),
      fetchAdminCsvImports(),
    ]);
    setDashboard(dashData);
    setOrganisations(orgRes.items);
    setJobs(jobsRes.items);
    setCandidates(candRes.items);
    setCsvHistory(csvHist);
  }, []);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      router.replace("/admin/login");
      return;
    }

    let mounted = true;
    Promise.all([fetchAdminProfile(), fetchLookups()])
      .then(async ([adminData, lookupData]) => {
        if (!mounted) return;
        setAdmin(adminData);
        setLookups(lookupData);
        if (lookupData.organisation_types[0]) {
          setOrgTypeId(lookupData.organisation_types[0].id);
        }
        await loadAllAdminData();
        if (mounted) setIsLoadingBoot(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        if (err instanceof AuthApiError && err.status === 401) {
          router.replace("/admin/login");
          return;
        }
        setBanner({
          type: "err",
          text: err instanceof Error ? err.message : "Failed to load admin console.",
        });
        setIsLoadingBoot(false);
      });

    return () => {
      mounted = false;
    };
  }, [loadAllAdminData, router]);

  const refreshJobs = async (search = jobsSearch, status = jobsStatusFilter) => {
    const res = await fetchAdminJobs({ search, status, per_page: 50 });
    setJobs(res.items);
    setDashboard(await fetchAdminDashboard());
  };

  const handleOpenEditJob = async (jobId: string) => {
    try {
      const detail = await fetchAdminJob(jobId);
      setEditingJob(detail);
      setIsJobModalOpen(true);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to load job details.",
      });
    }
  };

  const handleSaveOrg = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!orgName.trim() || !orgTypeId) {
      setBanner({ type: "err", text: "Organisation name and type are required." });
      return;
    }
    setIsSavingOrg(true);
    try {
      const payload = {
        name: orgName.trim(),
        organisation_type_id: orgTypeId,
        state_id: orgStateId || null,
        website: orgWebsite.trim() || null,
      };
      if (editingOrgId) {
        await updateAdminOrganisation(editingOrgId, payload);
        setBanner({ type: "ok", text: "Organisation updated." });
      } else {
        await createAdminOrganisation(payload);
        setBanner({ type: "ok", text: "Organisation created." });
      }
      setOrgName("");
      setOrgStateId("");
      setOrgWebsite("");
      setEditingOrgId(null);
      const res = await fetchAdminOrganisations({ per_page: 100 });
      setOrganisations(res.items);
      setDashboard(await fetchAdminDashboard());
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save organisation.",
      });
    } finally {
      setIsSavingOrg(false);
    }
  };

  const handleCsvFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFilename(file.name);
    setCsvText(await file.text());
    setCsvPreview(null);
    setCsvResult(null);
  };

  const handleRunCsv = async (preview: boolean) => {
    if (!csvText.trim()) {
      setBanner({ type: "err", text: "Paste CSV content or upload a .csv file first." });
      return;
    }
    setIsProcessingCsv(true);
    setBanner(null);
    try {
      const res = await submitAdminCsvImport({
        csv_text: csvText,
        filename: csvFilename,
        preview,
        publish_on_import: publishOnImport,
      });
      if (res.preview) {
        setCsvPreview(res);
        setCsvResult(null);
      } else {
        setCsvResult(res);
        setCsvPreview(null);
        await refreshJobs();
        setCsvHistory(await fetchAdminCsvImports());
      }
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "CSV processing failed.",
      });
    } finally {
      setIsProcessingCsv(false);
    }
  };

  const handleLogout = async () => {
    await adminLogout();
    router.replace("/admin/login");
  };

  if (isLoadingBoot) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F5F7FA]">
        <div className="text-center">
          <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0866F5]" />
          <p className="mt-3 text-sm font-bold text-[#102B55]">
            Loading Super Admin Console...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#F5F7FA] text-[#102B55]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-[#FF8A00] via-slate-100 to-[#12B76A]"
        />
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex shrink-0 items-center">
              <Image
                src="/job-setu-logo.png"
                alt="Job Setu"
                width={170}
                height={42}
                className="h-8 w-auto object-contain sm:h-9"
              />
            </Link>
            <span className="hidden rounded-full bg-[#EFF7FF] px-3 py-1 text-xs font-extrabold text-[#0866F5] sm:inline-flex">
              Super Admin Console
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {admin && (
              <span className="hidden text-xs font-semibold text-slate-600 md:inline-block">
                {admin.name} ({admin.email})
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#102B55] hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {/* Responsive Tab Navigation */}
        <nav
          aria-label="Admin sections"
          className="mb-6 flex gap-2 overflow-x-auto pb-1"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-bold transition sm:text-sm ${
                  active
                    ? "border-[#0866F5] bg-[#0866F5] text-white shadow-xs"
                    : "border-slate-200 bg-white text-[#102B55] hover:bg-[#EFF7FF]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {banner && (
          <div
            role={banner.type === "err" ? "alert" : "status"}
            className={`mb-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-bold sm:text-sm ${
              banner.type === "err"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === "err" ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#12B76A]" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && dashboard && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Total Candidates
                </p>
                <p className="font-display mt-2 text-3xl font-extrabold text-[#102B55]">
                  {dashboard.candidates.total}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#12B76A]">
                  {dashboard.candidates.onboarding_completion_percent}% onboarded (
                  {dashboard.candidates.new_7d} in 7d)
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Published Jobs
                </p>
                <p className="font-display mt-2 text-3xl font-extrabold text-[#0866F5]">
                  {dashboard.jobs.published}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {dashboard.jobs.draft} draft • {dashboard.jobs.closing_this_week}{" "}
                  closing this week
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Organisations
                </p>
                <p className="font-display mt-2 text-3xl font-extrabold text-[#102B55]">
                  {dashboard.organisations_total}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Central, State, PSU & Banks
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Quick Actions
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingJob(null);
                      setIsJobModalOpen(true);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#0866F5] px-4 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Job</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("csv")}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-[#102B55]"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>CSV Import</span>
                  </button>
                </div>
              </div>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-lg font-extrabold text-[#102B55]">
                Recent Admin Activity Log
              </h2>
              {dashboard.recent_activity.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No administrative mutations logged yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {dashboard.recent_activity.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs sm:text-sm"
                    >
                      <div>
                        <span className="mr-2 rounded-md bg-[#EFF7FF] px-2 py-0.5 text-[11px] font-bold uppercase text-[#0866F5]">
                          {item.action}
                        </span>
                        <span className="font-semibold text-[#102B55]">
                          {item.description || item.subject_type}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {item.created_at
                          ? new Date(item.created_at).toLocaleString()
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: JOBS */}
        {activeTab === "jobs" && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[220px] flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={jobsSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setJobsSearch(val);
                      void refreshJobs(val, jobsStatusFilter);
                    }}
                    placeholder="Search jobs by title or advt no..."
                    className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F5F7FA] pr-3 pl-9 text-sm font-medium focus:border-[#0866F5] focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={jobsStatusFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setJobsStatusFilter(val);
                    void refreshJobs(jobsSearch, val);
                  }}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"
                >
                  <option value="">All Statuses</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="expired">Expired</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingJob(null);
                  setIsJobModalOpen(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#102B55] px-5 text-sm font-bold text-white hover:bg-[#0866F5]"
              >
                <Plus className="h-4 w-4" />
                <span>Post Government IT Job</span>
              </button>
            </div>

            {jobs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F5F7FA] p-10 text-center">
                <BriefcaseBusiness className="mx-auto h-8 w-8 text-[#0866F5]" />
                <p className="mt-3 text-sm font-bold text-[#102B55]">
                  No Government IT jobs created yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Click &ldquo;Post Government IT Job&rdquo; or use CSV Import to publish openings.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-3">Job Title</th>
                      <th className="py-3 pr-3">Organisation</th>
                      <th className="py-3 pr-3">Vacancies</th>
                      <th className="py-3 pr-3">Last Date</th>
                      <th className="py-3 pr-3">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jobs.map((job) => (
                      <tr key={job.id} className="hover:bg-[#EFF7FF]/40">
                        <td className="py-3 pr-3">
                          <p className="font-bold text-[#102B55]">{job.title}</p>
                          <p className="text-xs text-slate-500">
                            {job.advt_no || job.slug}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-xs font-semibold text-slate-700">
                          {job.organisation_name}
                        </td>
                        <td className="py-3 pr-3 text-xs font-bold">
                          {job.total_vacancies ?? "-"}
                        </td>
                        <td className="py-3 pr-3 text-xs font-semibold text-slate-600">
                          {job.last_date ?? "-"}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                              job.status === "published"
                                ? "bg-emerald-50 text-emerald-700"
                                : job.status === "draft"
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {job.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              title="Toggle Featured"
                              onClick={() =>
                                void patchAdminJobStatus(job.id, {
                                  is_featured: !job.is_featured,
                                }).then(() => refreshJobs())
                              }
                              className={`rounded-lg border p-1.5 ${
                                job.is_featured
                                  ? "border-amber-300 bg-amber-50 text-[#FF8A00]"
                                  : "border-slate-200 text-slate-400"
                              }`}
                            >
                              <Star className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void patchAdminJobStatus(job.id, {
                                  status:
                                    job.status === "published" ? "draft" : "published",
                                }).then(() => refreshJobs())
                              }
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-[#0866F5] hover:bg-[#EFF7FF]"
                            >
                              {job.status === "published" ? "Unpublish" : "Publish"}
                            </button>
                            <button
                              type="button"
                              title="Edit"
                              onClick={() => void handleOpenEditJob(job.id)}
                              className="rounded-lg border border-slate-200 p-1.5 text-[#102B55] hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Duplicate"
                              onClick={() =>
                                void duplicateAdminJob(job.id).then(() => refreshJobs())
                              }
                              className="rounded-lg border border-slate-200 p-1.5 text-[#102B55] hover:bg-slate-50"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete"
                              onClick={() =>
                                void deleteAdminJob(job.id).then(() => refreshJobs())
                              }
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
          </section>
        )}

        {/* TAB 3: ORGANISATIONS */}
        {activeTab === "organisations" && lookups && (
          <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
            <form
              onSubmit={handleSaveOrg}
              className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h2 className="font-display text-lg font-extrabold text-[#102B55]">
                {editingOrgId ? "Edit Organisation" : "Add Organisation"}
              </h2>
              <div>
                <label htmlFor="org-name" className={LABEL_OR_INPUT}>
                  Name *
                </label>
                <input
                  id="org-name"
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g., ISRO / NIC / SBI"
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
                  required
                />
              </div>
              <div>
                <label htmlFor="org-type" className={LABEL_OR_INPUT}>
                  Organisation Type *
                </label>
                <select
                  id="org-type"
                  value={orgTypeId}
                  onChange={(e) => setOrgTypeId(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
                >
                  {lookups.organisation_types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="org-state" className={LABEL_OR_INPUT}>
                  State (Blank = Central / All-India)
                </label>
                <select
                  id="org-state"
                  value={orgStateId}
                  onChange={(e) => setOrgStateId(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
                >
                  <option value="">All-India / Central</option>
                  {lookups.states.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="org-web" className={LABEL_OR_INPUT}>
                  Official Website URL
                </label>
                <input
                  id="org-web"
                  type="url"
                  value={orgWebsite}
                  onChange={(e) => setOrgWebsite(e.target.value)}
                  placeholder="https://..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
                />
              </div>
              <div className="flex gap-2">
                {editingOrgId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOrgId(null);
                      setOrgName("");
                      setOrgStateId("");
                      setOrgWebsite("");
                    }}
                    className="min-h-[42px] rounded-full border border-slate-200 px-4 text-xs font-bold"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSavingOrg}
                  className="min-h-[42px] flex-1 rounded-full bg-[#0866F5] px-5 text-sm font-bold text-white hover:bg-[#0654cc]"
                >
                  {isSavingOrg
                    ? "Saving..."
                    : editingOrgId
                      ? "Update Organisation"
                      : "Create Organisation"}
                </button>
              </div>
            </form>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-display mb-4 text-lg font-extrabold text-[#102B55]">
                Government Organisations ({organisations.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {organisations.map((org) => (
                  <div
                    key={org.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#102B55]">{org.name}</p>
                      <p className="text-xs text-slate-500">
                        Slug: <code className="font-mono">{org.slug}</code> •{" "}
                        {org.organisation_type_name} • {org.state_name || "All-India"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOrgId(org.id);
                          setOrgName(org.name);
                          setOrgTypeId(org.organisation_type_id);
                          setOrgStateId(org.state_id ?? "");
                          setOrgWebsite(org.website ?? "");
                        }}
                        className="rounded-lg border border-slate-200 p-1.5 text-[#102B55] hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void deleteAdminOrganisation(org.id)
                            .then(async () => {
                              const res = await fetchAdminOrganisations({ per_page: 100 });
                              setOrganisations(res.items);
                            })
                            .catch((err) =>
                              setBanner({
                                type: "err",
                                text:
                                  err instanceof Error
                                    ? err.message
                                    : "Cannot delete organisation.",
                              }),
                            )
                        }
                        className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: CSV IMPORT */}
        {activeTab === "csv" && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#102B55]">
                    Bulk CSV Job Import
                  </h2>
                  <p className="text-xs text-slate-600">
                    Matches <code>advt_no + organisation_slug</code> to update existing
                    jobs. Separate multi-value fields with <code>|</code>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void downloadAdminCsvTemplate()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#0866F5] bg-[#EFF7FF] px-4 text-xs font-bold text-[#0866F5]"
                >
                  <Download className="h-4 w-4" />
                  <span>Download CSV Template</span>
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => void handleCsvFileChange(e)}
                  className="block w-full text-xs font-semibold text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#102B55] file:px-4 file:py-2 file:text-xs file:font-bold file:text-white"
                />
                <textarea
                  rows={6}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Or paste CSV content starting with header row..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FA] p-3 font-mono text-xs text-[#102B55]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#102B55]">
                    <input
                      type="checkbox"
                      checked={publishOnImport}
                      onChange={(e) => setPublishOnImport(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>Publish imported rows immediately (otherwise Draft)</span>
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isProcessingCsv}
                      onClick={() => void handleRunCsv(true)}
                      className="min-h-[42px] rounded-full border border-slate-300 bg-white px-5 text-xs font-bold text-[#102B55]"
                    >
                      Validate Preview
                    </button>
                    <button
                      type="button"
                      disabled={isProcessingCsv}
                      onClick={() => void handleRunCsv(false)}
                      className="min-h-[42px] rounded-full bg-[#0866F5] px-5 text-xs font-bold text-white"
                    >
                      {isProcessingCsv ? "Importing..." : "Confirm & Import"}
                    </button>
                  </div>
                </div>
              </div>

              {csvPreview && (
                <div className="mt-5 rounded-xl border border-slate-200 bg-[#F5F7FA] p-4">
                  <p className="text-xs font-bold text-[#102B55]">
                    Preview: {csvPreview.totals.valid_rows} valid,{" "}
                    {csvPreview.totals.invalid_rows} invalid rows
                  </p>
                  <div className="mt-2 max-h-60 overflow-y-auto text-xs">
                    {csvPreview.rows.map((r) => (
                      <div
                        key={r.row_number}
                        className="flex items-start justify-between border-b border-slate-200 py-1.5"
                      >
                        <span>
                          Row {r.row_number}: <strong>{r.title}</strong> ({r.organisation_slug})
                        </span>
                        <span
                          className={
                            r.valid
                              ? "font-bold text-[#12B76A]"
                              : "font-bold text-red-600"
                          }
                        >
                          {r.valid ? r.action_preview : r.errors.join("; ")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {csvResult && (
                <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-900">
                  Import complete: {csvResult.totals.created} created,{" "}
                  {csvResult.totals.updated} updated, {csvResult.totals.failed} failed.
                </div>
              )}
            </section>

            {csvHistory.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-display mb-3 text-base font-extrabold text-[#102B55]">
                  Import History
                </h3>
                <div className="divide-y divide-slate-100 text-xs">
                  {csvHistory.map((h) => (
                    <div key={h.id} className="flex justify-between py-2">
                      <span className="font-bold">{h.file}</span>
                      <span>
                        {h.status} • created {h.totals?.created ?? 0}, updated{" "}
                        {h.totals?.updated ?? 0}, failed {h.totals?.failed ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 5: CANDIDATES */}
        {activeTab === "candidates" && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-[#102B55]">
                Registered Candidates ({candidates.length})
              </h2>
              <input
                type="text"
                value={candidateSearch}
                onChange={(e) => {
                  const val = e.target.value;
                  setCandidateSearch(val);
                  void fetchAdminCandidates({ search: val, per_page: 50 }).then((r) =>
                    setCandidates(r.items),
                  );
                }}
                placeholder="Search by candidate email or name..."
                className="min-h-[40px] w-full max-w-xs rounded-xl border border-slate-200 bg-[#F5F7FA] px-3 text-sm"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5">Candidate</th>
                    <th className="py-2.5">Profile %</th>
                    <th className="py-2.5">State / Category</th>
                    <th className="py-2.5">Resume</th>
                    <th className="py-2.5">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {candidates.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3">
                        <p className="font-bold text-[#102B55]">
                          {c.name || "Unnamed Candidate"}
                        </p>
                        <p className="text-xs text-slate-500">{c.email}</p>
                      </td>
                      <td className="py-3 font-bold text-[#0866F5]">
                        {c.completion_percent}%{" "}
                        {c.onboarding_completed ? "✓" : `(Step ${c.onboarding_step})`}
                      </td>
                      <td className="py-3 text-xs text-slate-600">
                        {c.domicile_state || "-"} • {c.category || "-"}
                      </td>
                      <td className="py-3">
                        {c.has_resume ? (
                          <button
                            type="button"
                            onClick={() =>
                              void fetchAdminCandidateResume(c.id).then((res) =>
                                window.open(res.download_url, "_blank", "noopener,noreferrer"),
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#0866F5] hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Resume</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            c.status === "active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void updateAdminCandidateStatus(
                              c.id,
                              c.status === "active" ? "blocked" : "active",
                            ).then(async () => {
                              const r = await fetchAdminCandidates({
                                search: candidateSearch,
                                per_page: 50,
                              });
                              setCandidates(r.items);
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-[#102B55] hover:bg-slate-50"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>{c.status === "active" ? "Block" : "Unblock"}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {isJobModalOpen && lookups && (
        <AdminJobModal
          initialJob={editingJob}
          organisations={organisations}
          lookups={lookups}
          onClose={() => {
            setIsJobModalOpen(false);
            setEditingJob(null);
          }}
          onSaved={(saved) => {
            setIsJobModalOpen(false);
            setEditingJob(null);
            setBanner({
              type: "ok",
              text: `Saved "${saved.title}" (${saved.status}).`,
            });
            void refreshJobs();
          }}
        />
      )}
    </div>
  );
}

const LABEL_OR_INPUT =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-[#102B55]";
