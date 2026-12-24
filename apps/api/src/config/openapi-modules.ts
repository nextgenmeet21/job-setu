type OpenApiSecurity = Array<Record<string, string[]>>;

const CANDIDATE_SEC: OpenApiSecurity = [{ bearerAuth: [] }];
const ADMIN_SEC: OpenApiSecurity = [{ adminBearerAuth: [] }];
const CRON_SEC: OpenApiSecurity = [
  { internalApiKeyAuth: [] },
  { internalBearerAuth: [] },
];

const ERR_REF = { $ref: "#/components/schemas/ApiErrorResponse" } as const;
const OK_REF = { $ref: "#/components/schemas/ApiSuccessResponse" } as const;

function idParam(name = "id", description = "24-hex MongoDB ObjectId") {
  return {
    name,
    in: "path" as const,
    required: true,
    description,
    schema: { type: "string", example: "64f1234567890abcdef12345" },
  };
}

function slugParam(name = "slug", description = "URL-friendly slug") {
  return {
    name,
    in: "path" as const,
    required: true,
    description,
    schema: { type: "string", example: "nic-scientist-b" },
  };
}

function queryParam(
  name: string,
  description: string,
  schema: Record<string, unknown> = { type: "string" },
) {
  return { name, in: "query" as const, required: false, description, schema };
}

function buildOp(opts: {
  tag: string;
  summary: string;
  description: string;
  security?: OpenApiSecurity;
  parameters?: Array<Record<string, unknown>>;
  body?: {
    required?: boolean;
    schema?: Record<string, unknown>;
    example: Record<string, unknown>;
  };
  okMessage?: string;
  okData?: unknown;
  created?: boolean;
}) {
  const op: Record<string, unknown> = {
    tags: [opts.tag],
    summary: opts.summary,
    description: opts.description,
  };

  if (opts.security) {
    op.security = opts.security;
  }
  if (opts.parameters?.length) {
    op.parameters = opts.parameters;
  }
  if (opts.body) {
    op.requestBody = {
      required: opts.body.required ?? true,
      content: {
        "application/json": {
          schema: opts.body.schema ?? {
            type: "object",
            additionalProperties: true,
          },
          example: opts.body.example,
        },
      },
    };
  }

  const okExample = {
    success: true,
    message: opts.okMessage ?? "Request completed successfully.",
    data: opts.okData ?? {},
  };

  const responses: Record<string, unknown> = {
    "200": {
      description: opts.okMessage ?? "Success",
      content: {
        "application/json": {
          schema: OK_REF,
          example: okExample,
        },
      },
    },
    "400": {
      description: "Validation failed",
      content: { "application/json": { schema: ERR_REF } },
    },
  };

  if (opts.created) {
    responses["201"] = {
      description: opts.okMessage ?? "Created",
      content: { "application/json": { schema: OK_REF, example: okExample } },
    };
  }

  if (opts.security) {
    responses["401"] = {
      description: "Unauthorized — missing or invalid session/secret credentials",
      content: { "application/json": { schema: ERR_REF } },
    };
    if (opts.security === ADMIN_SEC) {
      responses["403"] = {
        description: "Forbidden — insufficient administrative privileges",
        content: { "application/json": { schema: ERR_REF } },
      };
    }
  }

  op.responses = responses;
  return op;
}

const masterResourceParam = {
  name: "resource",
  in: "path" as const,
  required: true,
  description:
    "Master resource key: skills | certifications | job-roles | states | cities | categories | qualification-levels | degrees | specialisations | organisation-types",
  schema: {
    type: "string",
    enum: [
      "skills",
      "certifications",
      "job-roles",
      "states",
      "cities",
      "categories",
      "qualification-levels",
      "degrees",
      "specialisations",
      "organisation-types",
    ],
  },
};

export const extraOpenApiPaths = {
  // ---------------------------------------------------------------------------
  // Master Lookups
  // ---------------------------------------------------------------------------
  "/lookups": {
    get: buildOp({
      tag: "Lookups & Master Data",
      summary: "Fetch all active master lookup tables",
      description:
        "Returns active states, cities, categories, qualification levels, degrees, specialisations, job roles, skills, certifications, and organisation types with `Cache-Control: no-store`.",
      okMessage: "Master lookup data fetched successfully.",
      okData: { states: [], degrees: [], job_roles: [], skills: [], categories: [] },
    }),
  },

  // ---------------------------------------------------------------------------
  // Public Jobs, Search, Matching & Bookmarks
  // ---------------------------------------------------------------------------
  "/statistics": {
    get: buildOp({
      tag: "Jobs & Matching",
      summary: "Platform live statistics",
      description:
        "Returns real database counts: activeJobs, organizations, activeUsers, totalVacancies.",
      okMessage: "Platform statistics fetched successfully.",
      okData: { activeJobs: 24, organizations: 12, activeUsers: 150, totalVacancies: 840 },
    }),
  },
  "/home": {
    get: buildOp({
      tag: "Jobs & Matching",
      summary: "Homepage discovery feed",
      description:
        "Returns latest, closing soon, featured, organisation-type, and state job sections.",
      okMessage: "Home feed fetched.",
      okData: { latest: [], closing_soon: [], featured: [] },
    }),
  },
  "/jobs": {
    get: buildOp({
      tag: "Jobs & Matching",
      summary: "Search & filter published Government IT jobs",
      description:
        "Public paginated search and multi-facet filtering. Pass `only_eligible=true` with a candidate session for profile-eligible filtering.",
      parameters: [
        queryParam("page", "Page number", { type: "integer", minimum: 1, default: 1 }),
        queryParam("per_page", "Items per page (1-60)", { type: "integer", minimum: 1, maximum: 60, default: 12 }),
        queryParam("search", "Keyword search"),
        queryParam("organization", "Organisation slug or name"),
        queryParam("location", "State slug or name"),
        queryParam("qualification", "Degree slug or name"),
        queryParam("category", "Job role slug or name"),
        queryParam("employmentType", "Employment type filter"),
        queryParam("last_date_from", "YYYY-MM-DD lower deadline bound"),
        queryParam("last_date_to", "YYYY-MM-DD upper deadline bound"),
        queryParam("job_status", "Filter open or expired", { type: "string", enum: ["open", "expired"] }),
        queryParam("only_eligible", "Filter to eligible jobs (requires candidate session)", { type: "string", enum: ["true", "false"] }),
        queryParam("sort", "Sort order", { type: "string", enum: ["newest", "closing_soon", "most_vacancies"], default: "newest" }),
      ],
      okMessage: "Published Government IT jobs fetched.",
      okData: [],
    }),
  },
  "/jobs/{slug}": {
    get: buildOp({
      tag: "Jobs & Matching",
      summary: "Get job details by slug",
      description:
        "Returns full recruitment details and structured eligibility rules. Includes candidate eligibility check when authenticated. Expired jobs remain live.",
      parameters: [slugParam("slug", "Job URL slug")],
      okMessage: "Job details fetched.",
      okData: { id: "64f1234567890abcdef12345", title: "Scientist 'B'", status: "published" },
    }),
  },
  "/jobs/{slug}/related": {
    get: buildOp({
      tag: "Jobs & Matching",
      summary: "Get related Government IT jobs",
      description: "Returns related published drives based on role and organisation sector.",
      parameters: [slugParam("slug", "Job URL slug")],
      okMessage: "Related jobs fetched.",
      okData: [],
    }),
  },
  "/me/matched-jobs": {
    get: buildOp({
      tag: "Jobs & Matching",
      summary: "Matched jobs for logged-in candidate",
      description: "Returns jobs the candidate is eligible for based on profile rules.",
      security: CANDIDATE_SEC,
      parameters: [
        queryParam("page", "Page", { type: "integer", default: 1 }),
        queryParam("per_page", "Per page (1-50)", { type: "integer", default: 20 }),
      ],
      okMessage: "Matched jobs fetched.",
      okData: [],
    }),
  },
  "/me/recommended-jobs": {
    get: buildOp({
      tag: "Jobs & Matching",
      summary: "Ranked recommended jobs (Jobs for you)",
      description:
        "Returns eligible jobs ranked by preferred role (+40), preferred state/all-India (+25), org type (+20), skill overlap (+10), and recency (+5).",
      security: CANDIDATE_SEC,
      parameters: [
        queryParam("page", "Page", { type: "integer", default: 1 }),
        queryParam("per_page", "Per page (1-50)", { type: "integer", default: 20 }),
      ],
      okMessage: "Recommended jobs fetched.",
      okData: [],
    }),
  },
  "/me/saved-jobs": {
    get: buildOp({
      tag: "Jobs & Matching",
      summary: "List saved/bookmarked jobs",
      description: "Returns saved jobs for the authenticated candidate.",
      security: CANDIDATE_SEC,
      parameters: [
        queryParam("page", "Page", { type: "integer", default: 1 }),
        queryParam("per_page", "Per page (1-50)", { type: "integer", default: 20 }),
      ],
      okMessage: "Saved jobs fetched.",
      okData: [],
    }),
  },
  "/jobs/{id}/save": {
    post: buildOp({
      tag: "Jobs & Matching",
      summary: "Bookmark a job",
      description: "Saves a job to the candidate's bookmarks.",
      security: CANDIDATE_SEC,
      parameters: [idParam("id", "Job ObjectId")],
      okMessage: "Job saved.",
      okData: { saved: true },
    }),
    delete: buildOp({
      tag: "Jobs & Matching",
      summary: "Remove job bookmark",
      description: "Removes a job from the candidate's bookmarks.",
      security: CANDIDATE_SEC,
      parameters: [idParam("id", "Job ObjectId")],
      okMessage: "Job removed from saved list.",
      okData: { saved: false },
    }),
  },

  // ---------------------------------------------------------------------------
  // Candidate Onboarding & Profile
  // ---------------------------------------------------------------------------
  "/profile": {
    get: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Get hydrated candidate profile",
      description:
        "Returns user account, basic details, category eligibility, educations, experiences, skills, certifications, job preferences, resume info, and completion %.",
      security: CANDIDATE_SEC,
      okMessage: "Candidate profile fetched.",
      okData: { completion_percent: 100 },
    }),
  },
  "/profile/basic": {
    put: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Update Step 1 — Basic details",
      description: "Updates full name, DOB, gender, mobile, domicile state, and city.",
      security: CANDIDATE_SEC,
      body: {
        example: {
          name: "Meet Patel",
          dob: "1999-05-14",
          gender: "male",
          mobile: "+919876543210",
          domicile_state_id: "64f1234567890abcdef12345",
          city_id: "64f1234567890abcdef12346",
        },
      },
      okMessage: "Basic profile updated.",
    }),
  },
  "/profile/category": {
    put: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Update Step 2 — Category & eligibility",
      description: "Updates reservation category, PwBD, and ex-serviceman status and recomputes matches.",
      security: CANDIDATE_SEC,
      body: {
        example: {
          category_id: "64f1234567890abcdef12345",
          is_pwbd: false,
          is_ex_serviceman: false,
        },
      },
      okMessage: "Category & eligibility updated.",
    }),
  },
  "/profile/educations": {
    get: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "List candidate education entries",
      description: "Lists all education records for the candidate.",
      security: CANDIDATE_SEC,
      okMessage: "Educations fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Add education entry (Step 3)",
      description: "Creates an education entry and recomputes eligibility matches.",
      security: CANDIDATE_SEC,
      created: true,
      body: {
        example: {
          level: "Undergraduate",
          degree_id: "64f1234567890abcdef12345",
          specialisation_id: "64f1234567890abcdef12346",
          institution: "Gujarat Technological University",
          passing_year: 2022,
          score: 82.5,
          score_type: "percentage",
          status: "completed",
        },
      },
      okMessage: "Education added.",
    }),
  },
  "/profile/educations/{id}": {
    put: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Update education entry",
      description: "Updates an education entry and recomputes eligibility matches.",
      security: CANDIDATE_SEC,
      parameters: [idParam("id", "Education ObjectId")],
      body: {
        example: {
          level: "Undergraduate",
          degree_id: "64f1234567890abcdef12345",
          institution: "GTU",
          passing_year: 2022,
          score: 85,
          score_type: "percentage",
          status: "completed",
        },
      },
      okMessage: "Education updated.",
    }),
    delete: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Delete education entry",
      description: "Deletes an education entry and recomputes matches.",
      security: CANDIDATE_SEC,
      parameters: [idParam("id", "Education ObjectId")],
      okMessage: "Education deleted.",
      okData: { deleted: true },
    }),
  },
  "/profile/skills": {
    put: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Update Step 4 — Skills & certifications",
      description: "Replaces candidate skill IDs, certification IDs, and optional typing speed.",
      security: CANDIDATE_SEC,
      body: {
        example: {
          skill_ids: ["64f1234567890abcdef12345"],
          certification_ids: [],
          typing_speed_wpm: 45,
        },
      },
      okMessage: "Skills updated.",
    }),
  },
  "/profile/experiences": {
    get: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "List work experience entries",
      description: "Lists all experience entries for the candidate.",
      security: CANDIDATE_SEC,
      okMessage: "Experiences fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Add work experience entry (Step 5)",
      description: "Adds a work experience record.",
      security: CANDIDATE_SEC,
      created: true,
      body: {
        example: {
          company: "NIC State Unit",
          role_title: "Software Developer",
          start_date: "2023-01-10",
          is_current: true,
        },
      },
      okMessage: "Experience added.",
    }),
  },
  "/profile/experiences/{id}": {
    put: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Update work experience entry",
      description: "Updates an existing experience entry.",
      security: CANDIDATE_SEC,
      parameters: [idParam("id", "Experience ObjectId")],
      body: {
        example: {
          company: "NIC State Unit",
          role_title: "Senior Software Developer",
          start_date: "2023-01-10",
          is_current: true,
        },
      },
      okMessage: "Experience updated.",
    }),
    delete: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Delete work experience entry",
      description: "Removes a work experience entry.",
      security: CANDIDATE_SEC,
      parameters: [idParam("id", "Experience ObjectId")],
      okMessage: "Experience deleted.",
      okData: { deleted: true },
    }),
  },
  "/profile/experiences/confirm": {
    post: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Confirm experience step (fresher / skip)",
      description: "Advances onboarding experience step cleanly when candidate has zero prior experience.",
      security: CANDIDATE_SEC,
      okMessage: "Experience step confirmed.",
    }),
  },
  "/profile/preferences": {
    put: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Update Step 6 — Job preferences",
      description: "Updates preferred states, All-India toggle, organisation types, and target IT roles, and recomputes rankings.",
      security: CANDIDATE_SEC,
      body: {
        example: {
          preferred_state_ids: ["64f1234567890abcdef12345"],
          open_to_all_india: true,
          org_type_ids: [],
          job_role_ids: [],
        },
      },
      okMessage: "Preferences updated.",
    }),
  },
  "/profile/resume": {
    get: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Get short-lived signed resume download URL",
      description: "Issues a short-lived signed download URL for the candidate's private resume.",
      security: CANDIDATE_SEC,
      okMessage: "Signed download URL generated.",
      okData: { download_url: "https://example.com/api/v1/profile/resume/download?token=..." },
    }),
    post: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Upload or replace resume (Step 7)",
      description: "Accepts `multipart/form-data` with `resume` (PDF/DOC/DOCX up to 5 MB) stored privately.",
      security: CANDIDATE_SEC,
      okMessage: "Resume uploaded.",
      okData: { file_name: "resume.pdf", mime_type: "application/pdf", file_size: 102400 },
    }),
  },
  "/profile/resume/download": {
    get: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Stream private resume via signed JWT token",
      description: "Validates signed JWT query token and streams the private resume file.",
      parameters: [queryParam("token", "Signed JWT download token")],
      okMessage: "Resume download stream ready.",
    }),
  },
  "/profile/complete-onboarding": {
    post: buildOp({
      tag: "Candidate Profile & Onboarding",
      summary: "Complete candidate onboarding",
      description: "Marks `onboarding_completed_at` and runs initial eligibility matching.",
      security: CANDIDATE_SEC,
      okMessage: "Onboarding completed.",
      okData: { onboarding_completed: true },
    }),
  },

  // ---------------------------------------------------------------------------
  // Job Alerts & Notifications
  // ---------------------------------------------------------------------------
  "/job-alerts/subscribe": {
    post: buildOp({
      tag: "Job Alerts & Notifications",
      summary: "Subscribe guest email to category alerts",
      description: "Rate-limited (10/hr per IP) endpoint used by the homepage Email Job Alerts banner.",
      body: {
        example: { email: "candidate@example.com", category: "Software Developer" },
      },
      okMessage: "Job alert saved.",
      okData: { subscribed: true },
    }),
  },
  "/notification-settings": {
    get: buildOp({
      tag: "Job Alerts & Notifications",
      summary: "Get candidate notification preferences",
      description: "Returns push/email toggles per notification category plus IST quiet hours (`22:00 – 07:00 IST`).",
      security: CANDIDATE_SEC,
      okMessage: "Notification settings fetched.",
      okData: { settings: [], quiet_hours_ist: "22:00 – 07:00 IST", quiet_hours_active_now: false },
    }),
    put: buildOp({
      tag: "Job Alerts & Notifications",
      summary: "Update candidate notification preferences",
      description: "Updates push and email preferences per notification type.",
      security: CANDIDATE_SEC,
      body: {
        example: {
          settings: [
            { type: "job_alerts", push: true, email: true },
            { type: "deadline_reminders", push: true, email: true },
            { type: "announcements", push: true, email: true },
            { type: "marketing", push: false, email: false },
          ],
        },
      },
      okMessage: "Notification settings updated.",
    }),
  },
  "/notification-settings/unsubscribe": {
    get: buildOp({
      tag: "Job Alerts & Notifications",
      summary: "One-click HMAC email unsubscribe",
      description: "Validates signed HMAC token from notification emails and disables email alerts for that type (returns HTML confirmation).",
      parameters: [queryParam("token", "Signed unsubscribe HMAC token")],
      okMessage: "Unsubscribed successfully.",
    }),
  },
  "/me/devices": {
    post: buildOp({
      tag: "Job Alerts & Notifications",
      summary: "Register FCM push token",
      description: "Registers or updates an Android/iOS FCM push token for the candidate.",
      security: CANDIDATE_SEC,
      body: {
        example: {
          platform: "android",
          fcm_token: "sample_fcm_device_token_1234567890",
          device_name: "Pixel 8",
        },
      },
      okMessage: "Device token registered.",
    }),
    delete: buildOp({
      tag: "Job Alerts & Notifications",
      summary: "Remove FCM push token",
      description: "Removes a device token when signing out or disabling push alerts.",
      security: CANDIDATE_SEC,
      body: {
        example: { fcm_token: "sample_fcm_device_token_1234567890" },
      },
      okMessage: "Device removed.",
      okData: { removed: true },
    }),
  },
  "/me/notifications": {
    get: buildOp({
      tag: "Job Alerts & Notifications",
      summary: "List in-app notification inbox",
      description: "Returns paginated notification history and unread count.",
      security: CANDIDATE_SEC,
      parameters: [
        queryParam("page", "Page", { type: "integer", default: 1 }),
        queryParam("per_page", "Per page (1-50)", { type: "integer", default: 20 }),
      ],
      okMessage: "Notifications fetched.",
      okData: [],
    }),
  },
  "/me/notifications/{id}/read": {
    patch: buildOp({
      tag: "Job Alerts & Notifications",
      summary: "Mark notification as read",
      description: "Marks a single notification as read for the candidate.",
      security: CANDIDATE_SEC,
      parameters: [idParam("id", "Notification ObjectId")],
      okMessage: "Marked as read.",
      okData: { read: true },
    }),
  },

  // ---------------------------------------------------------------------------
  // Public Site Config & Static Pages
  // ---------------------------------------------------------------------------
  "/config": {
    get: buildOp({
      tag: "Site Settings & Pages",
      summary: "Get public branding, social links & page copy",
      description:
        "Returns global site branding, support email, disclaimer, social URLs, and customizable copy for `/`, `/jobs`, and `/login` (`Cache-Control: no-store`).",
      okMessage: "Site configuration fetched.",
      okData: { site_name: "Job Setu", support_email: "support@jobsetu.in" },
    }),
  },
  "/pages/{slug}": {
    get: buildOp({
      tag: "Site Settings & Pages",
      summary: "Get published static page by slug",
      description:
        "Serves published CMS pages (`about`, `privacy`, `terms`, `disclaimer`, `contact`) with `Cache-Control: no-store`. Returns 404 when set to `draft`.",
      parameters: [slugParam("slug", "Static page slug: about | privacy | terms | disclaimer | contact")],
      okMessage: "Page fetched.",
      okData: { slug: "about", title: "About Job Setu", status: "published" },
    }),
  },
  "/seo/slugs": {
    get: buildOp({
      tag: "Site Settings & Pages",
      summary: "Get active SEO hub slugs and job month buckets (W13)",
      description:
        "Returns active slugs for states, IT job roles, degrees/qualifications, organisation types, organisations, and published job month partitions (`YYYY-MM`) for sitemap generation.",
      okMessage: "SEO slugs fetched.",
      okData: {
        states: ["gujarat"],
        roles: ["software-engineer"],
        qualifications: ["b-tech"],
        organisation_types: ["central-government"],
        organisations: ["nic"],
        job_months: ["2026-12"],
      },
    }),
  },
  "/seo/sitemap/jobs": {
    get: buildOp({
      tag: "Site Settings & Pages",
      summary: "Get published job slugs for sitemap XML (W13)",
      description:
        "Returns published job slugs, update timestamps, and application deadlines, optionally filtered by `month=YYYY-MM`.",
      parameters: [
        {
          name: "month",
          in: "query",
          required: false,
          schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
          description: "Optional month filter (`YYYY-MM`)",
        },
      ],
      okMessage: "Sitemap jobs fetched.",
      okData: {
        month: null,
        months: ["2026-12"],
        items: [],
      },
    }),
  },

  // ---------------------------------------------------------------------------
  // Extra Internal Cron Endpoints
  // ---------------------------------------------------------------------------
  "/internal/cron/process-bg-jobs": {
    get: buildOp({
      tag: "Internal Maintenance",
      summary: "Process queued background jobs (Cron GET)",
      description:
        "Runs the next queued task in `bg_jobs` (`csv_import`, `broadcast_send`, `deadline_reminders`).",
      security: CRON_SEC,
      okMessage: "Background queue checked.",
      okData: { processed: true },
    }),
    post: buildOp({
      tag: "Internal Maintenance",
      summary: "Process queued background jobs (Cron POST)",
      description:
        "Runs the next queued task in `bg_jobs` (`csv_import`, `broadcast_send`, `deadline_reminders`).",
      security: CRON_SEC,
      okMessage: "Background queue checked.",
      okData: { processed: true },
    }),
  },
  "/internal/cron/deadline-reminders": {
    get: buildOp({
      tag: "Internal Maintenance",
      summary: "Dispatch saved-job closing deadline reminders (Cron GET)",
      description:
        "Scans saved jobs closing in 3 days or 1 day and dispatches deduplicated email/FCM reminders.",
      security: CRON_SEC,
      okMessage: "Deadline reminders checked.",
      okData: { checked_saved: 12, reminders_sent: 4, reminders_failed: 0 },
    }),
    post: buildOp({
      tag: "Internal Maintenance",
      summary: "Dispatch saved-job closing deadline reminders (Cron POST)",
      description:
        "Scans saved jobs closing in 3 days or 1 day and dispatches deduplicated email/FCM reminders.",
      security: CRON_SEC,
      okMessage: "Deadline reminders checked.",
      okData: { checked_saved: 12, reminders_sent: 4, reminders_failed: 0 },
    }),
  },

  // ---------------------------------------------------------------------------
  // Admin Panel CRUD (AD1 - AD8, super_admin & editor except Admin Users)
  // ---------------------------------------------------------------------------
  "/admin/dashboard": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "Admin dashboard metrics & attention queue (AD1)",
      description:
        "Returns candidate stats, signups (today/7d/30d), jobs summary, top saved jobs, attention queue counts, and today's email/push notification stats.",
      security: ADMIN_SEC,
      okMessage: "Dashboard overview fetched.",
    }),
  },
  "/admin/organisations": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "List organisations (AD4)",
      description: "Paginated organisations list with search, type, and state filters.",
      security: ADMIN_SEC,
      okMessage: "Organisations fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Admin Panel",
      summary: "Create organisation (AD4)",
      description: "Creates a recruiting organisation and triggers web cache revalidation.",
      security: ADMIN_SEC,
      created: true,
      body: {
        example: {
          name: "National Informatics Centre",
          organisation_type_id: "64f1234567890abcdef12345",
          state_id: null,
          website: "https://www.nic.in",
          is_active: true,
        },
      },
      okMessage: "Organisation created successfully.",
    }),
  },
  "/admin/organisations/{id}": {
    put: buildOp({
      tag: "Admin Panel",
      summary: "Update organisation",
      description: "Updates organisation details and revalidates web cache.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Organisation ObjectId")],
      body: {
        example: {
          name: "National Informatics Centre (NIC)",
          organisation_type_id: "64f1234567890abcdef12345",
          is_active: true,
        },
      },
      okMessage: "Organisation updated successfully.",
    }),
    delete: buildOp({
      tag: "Admin Panel",
      summary: "Delete organisation",
      description: "Permanently deletes organisation if no jobs reference it (409 otherwise).",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Organisation ObjectId")],
      okMessage: "Organisation deleted.",
      okData: { deleted: true },
    }),
  },
  "/admin/jobs": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "List jobs with admin filters (AD2)",
      description: "Paginated jobs with status, organisation, type, deadline range, and attention filters.",
      security: ADMIN_SEC,
      okMessage: "Jobs fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Admin Panel",
      summary: "Create job notification (AD2)",
      description: "Creates a job with eligibility rules, sanitizes HTML sections, and queues matching.",
      security: ADMIN_SEC,
      created: true,
      body: {
        example: {
          title: "NIC Scientist B Recruitment",
          organisation_id: "64f1234567890abcdef12345",
          last_date: "2027-01-30",
          status: "published",
        },
      },
      okMessage: "Job created successfully.",
    }),
  },
  "/admin/jobs/bulk": {
    post: buildOp({
      tag: "Admin Panel",
      summary: "Bulk publish/unpublish/archive/delete jobs (AD2)",
      description: "Executes bulk action across up to 100 job IDs.",
      security: ADMIN_SEC,
      body: {
        example: { ids: ["64f1234567890abcdef12345"], action: "publish" },
      },
      okMessage: "Bulk action completed.",
      okData: { done: 1, failed: [] },
    }),
  },
  "/admin/jobs/{id}": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "Get hydrated job detail for editing",
      description: "Returns full job fields and relational IDs.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Job ObjectId")],
      okMessage: "Job details fetched.",
    }),
    put: buildOp({
      tag: "Admin Panel",
      summary: "Update job notification",
      description: "Updates job, sanitizes HTML, recomputes eligibility matches, and revalidates web cache.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Job ObjectId")],
      body: {
        example: {
          title: "NIC Scientist B Recruitment",
          organisation_id: "64f1234567890abcdef12345",
          status: "published",
        },
      },
      okMessage: "Job updated successfully.",
    }),
    delete: buildOp({
      tag: "Admin Panel",
      summary: "Delete job notification",
      description: "Permanently deletes job and cascading pivots, matches, and bookmarks.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Job ObjectId")],
      okMessage: "Job deleted.",
      okData: { deleted: true },
    }),
  },
  "/admin/jobs/{id}/status": {
    patch: buildOp({
      tag: "Admin Panel",
      summary: "Toggle job status or featured flag",
      description: "Updates job status (`draft|published|expired|archived`) or `is_featured`.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Job ObjectId")],
      body: {
        example: { status: "published", is_featured: true },
      },
      okMessage: "Job status updated.",
    }),
  },
  "/admin/jobs/{id}/duplicate": {
    post: buildOp({
      tag: "Admin Panel",
      summary: "Duplicate job as draft",
      description: "Clones an existing job into a new Draft record.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Job ObjectId")],
      okMessage: "Job duplicated as draft.",
    }),
  },
  "/admin/csv-imports/template": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "Download CSV import template (AD3)",
      description: "Downloads sample CSV header and example row for bulk job imports.",
      security: ADMIN_SEC,
      okMessage: "CSV template ready.",
    }),
  },
  "/admin/csv-imports": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "List CSV import history (AD3)",
      description: "Returns recent bulk CSV import runs and status counts.",
      security: ADMIN_SEC,
      okMessage: "CSV import history fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Admin Panel",
      summary: "Preview or queue CSV bulk import (AD3)",
      description:
        "Validates CSV rows (`preview: true`) or queues a background upsert on `(advt_no, organisation_id)` (`preview: false`).",
      security: ADMIN_SEC,
      body: {
        example: {
          csv_text: "title,organisation_slug\nIT Officer,nic",
          filename: "jobs.csv",
          preview: true,
          publish_on_import: false,
        },
      },
      okMessage: "CSV processed.",
    }),
  },
  "/admin/csv-imports/{id}": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "Get CSV import run status",
      description: "Returns status and row totals for a queued or finished import.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "CsvImport ObjectId")],
      okMessage: "CSV import status fetched.",
    }),
  },
  "/admin/csv-imports/{id}/errors": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "Download failed CSV rows report",
      description: "Downloads failed validation rows CSV for a given import run.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "CsvImport ObjectId")],
      okMessage: "CSV error report downloaded.",
    }),
  },
  "/admin/candidates": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "List candidates with filters (AD5)",
      description: "Searches and filters registered candidates by state, degree, signup date, status, and onboarding completion.",
      security: ADMIN_SEC,
      okMessage: "Candidates fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Admin Panel",
      summary: "Create candidate record (AD5)",
      description: "Creates a candidate account and profile directly in MongoDB.",
      security: ADMIN_SEC,
      created: true,
      body: {
        example: {
          name: "Priya Shah",
          email: "priya@example.com",
          phone: "+919876543210",
          status: "active",
        },
      },
      okMessage: "Candidate created successfully.",
    }),
  },
  "/admin/candidates/export": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "Export filtered candidates CSV (AD5)",
      description: "Exports filtered candidates up to 5000 rows as UTF-8 CSV.",
      security: ADMIN_SEC,
      okMessage: "Candidates CSV exported.",
    }),
  },
  "/admin/candidates/{id}": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "View candidate full profile",
      description: "Returns candidate profile, educations, experiences, skills, matches, and bookmarks.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Candidate User ObjectId")],
      okMessage: "Candidate profile fetched.",
    }),
    put: buildOp({
      tag: "Admin Panel",
      summary: "Update candidate details",
      description: "Updates candidate account and basic profile fields in MongoDB.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Candidate User ObjectId")],
      body: {
        example: {
          name: "Priya Shah",
          email: "priya@example.com",
          status: "active",
        },
      },
      okMessage: "Candidate updated successfully.",
    }),
    delete: buildOp({
      tag: "Admin Panel",
      summary: "Delete candidate (DPDP soft delete)",
      description: "Revokes candidate sessions, cleans private resume, and schedules 30-day permanent purge.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Candidate User ObjectId")],
      okMessage: "Candidate deleted.",
      okData: { deleted: true },
    }),
  },
  "/admin/candidates/{id}/status": {
    patch: buildOp({
      tag: "Admin Panel",
      summary: "Block or unblock candidate",
      description: "Sets candidate status (`active` or `blocked`) and revokes sessions when blocked.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Candidate User ObjectId")],
      body: { example: { status: "blocked" } },
      okMessage: "Candidate status updated.",
    }),
  },
  "/admin/candidates/{id}/resume": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "Get signed resume download URL for candidate",
      description: "Generates short-lived signed download link for admin inspection.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Candidate User ObjectId")],
      okMessage: "Candidate signed resume link generated.",
    }),
  },
  "/admin/master/{resource}": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "List master data entries (AD4)",
      description: "Lists records for any of the 10 master data collections.",
      security: ADMIN_SEC,
      parameters: [masterResourceParam],
      okMessage: "Master data fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Admin Panel",
      summary: "Create master data entry (AD4)",
      description: "Creates a record in the specified master resource and revalidates web lookups.",
      security: ADMIN_SEC,
      parameters: [masterResourceParam],
      created: true,
      body: { example: { name: "TypeScript", is_active: true } },
      okMessage: "Master record created.",
    }),
  },
  "/admin/master/{resource}/{id}": {
    put: buildOp({
      tag: "Admin Panel",
      summary: "Update master data entry",
      description: "Updates a master lookup entry and revalidates web lookups.",
      security: ADMIN_SEC,
      parameters: [masterResourceParam, idParam("id", "Master record ObjectId")],
      body: { example: { name: "TypeScript", is_active: true } },
      okMessage: "Master record updated.",
    }),
    delete: buildOp({
      tag: "Admin Panel",
      summary: "Delete master data entry",
      description: "Permanently deletes record if unused (409 Conflict when referenced by jobs or candidates).",
      security: ADMIN_SEC,
      parameters: [masterResourceParam, idParam("id", "Master record ObjectId")],
      okMessage: "Master record deleted.",
      okData: { ok: true },
    }),
  },
  "/admin/notifications": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "List broadcast notifications & today's delivery metrics (AD6)",
      description: "Returns broadcast delivery history and today's email/push sent & failed counts.",
      security: ADMIN_SEC,
      okMessage: "Broadcast history fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Admin Panel",
      summary: "Queue email / FCM push broadcast (AD6)",
      description: "Queues broadcast targeting all or filtered candidates while respecting candidate preferences and IST quiet hours.",
      security: ADMIN_SEC,
      created: true,
      body: {
        example: {
          title: "NIC 2027 Notification Out",
          message: "Apply before deadline on the official NIC portal.",
          channels: ["email", "push"],
          audience: "all",
        },
      },
      okMessage: "Broadcast queued for background delivery.",
    }),
  },
  "/admin/notifications/{id}": {
    delete: buildOp({
      tag: "Admin Panel",
      summary: "Delete broadcast record",
      description: "Removes a broadcast record and any queued `bg_jobs` entry.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Broadcast ObjectId")],
      okMessage: "Broadcast deleted.",
      okData: { deleted: true },
    }),
  },
  "/admin/settings": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "Get site branding, social URLs & core page copy (AD8)",
      description: "Returns site settings for Admin editor.",
      security: ADMIN_SEC,
      okMessage: "Settings fetched.",
    }),
    put: buildOp({
      tag: "Admin Panel",
      summary: "Update site settings & core page copy (AD8)",
      description: "Saves branding, disclaimer, social URLs, and `/`, `/jobs`, `/login` copy.",
      security: ADMIN_SEC,
      body: {
        example: {
          site_name: "Job Setu",
          logo_url: "/job-setu-logo.png",
          tagline: "Indian Government IT Jobs Discovery Platform",
          support_email: "support@jobsetu.in",
          disclaimer_text: "Independent platform.",
          social_links: { facebook: "", twitter: "", linkedin: "", telegram: "", instagram: "", youtube: "" },
          glance_stats: { active_jobs: null, registered_users: null, organizations: null, total_vacancies: null },
        },
      },
      okMessage: "Site settings updated.",
    }),
  },
  "/admin/settings/test-email": {
    post: buildOp({
      tag: "Admin Panel",
      summary: "Send SMTP test email (AD8)",
      description: "Verifies SMTP settings by sending a branded test email.",
      security: ADMIN_SEC,
      body: { example: { to: "admin@jobsetu.in" } },
      okMessage: "Test email sent.",
    }),
  },
  "/admin/settings/regenerate-sitemap": {
    post: buildOp({
      tag: "Admin Panel",
      summary: "Regenerate sitemap and purge public web cache (AD8)",
      description:
        "Triggers public web cache revalidation (`REVALIDATE_SECRET`) so newly published jobs and hub slugs appear immediately in `/sitemap.xml`.",
      security: ADMIN_SEC,
      okMessage: "Sitemap cache regenerated.",
      okData: { regenerated: true, regenerated_at: "2026-12-23T12:00:00.000Z" },
    }),
  },
  "/admin/ads": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "List ad slot placements for web and app (AD7)",
      description: "Returns configured AdSense, AdMob, and Manual banner placements across built-in and custom page routes.",
      security: ADMIN_SEC,
      okMessage: "Ad placements fetched.",
      okData: { items: [] },
    }),
    post: buildOp({
      tag: "Admin Panel",
      summary: "Create a manual or network ad placement (AD7)",
      description: "Creates a new AdSense, AdMob, or custom manual banner placement targeting built-in or custom page paths.",
      security: ADMIN_SEC,
      created: true,
      body: {
        example: {
          placement: "hub",
          platform: "web",
          provider: "manual",
          page_path: "/states/*",
          title: "Prepare for NIC & PSU IT Exams",
          description: "Download official notifications and track eligibility automatically.",
          target_url: "/jobs",
          cta_text: "Explore Jobs",
          is_enabled: true,
        },
      },
      okMessage: "Ad placement created.",
    }),
    put: buildOp({
      tag: "Admin Panel",
      summary: "Bulk update ad slot placements (AD7)",
      description: "Upserts AdSense/AdMob/Manual placements and triggers web cache revalidation.",
      security: ADMIN_SEC,
      body: {
        example: {
          items: [
            {
              placement: "home",
              platform: "web",
              provider: "adsense",
              ad_unit_id: "ca-pub-1234567890123456/1111111111",
              is_enabled: true,
            },
          ],
        },
      },
      okMessage: "Ad placements updated.",
      okData: { items: [] },
    }),
  },
  "/admin/ads/{id}": {
    put: buildOp({
      tag: "Admin Panel",
      summary: "Update an existing ad placement by ID (AD7)",
      description: "Updates a manual banner, page route target, or ad unit ID and purges web cache.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "AdPlacement ObjectId")],
      body: {
        example: {
          placement: "static_page",
          platform: "web",
          provider: "manual",
          page_path: "/about",
          title: "Official Alerts on Email",
          target_url: "/login",
          cta_text: "Create Account",
          is_enabled: true,
        },
      },
      okMessage: "Ad placement updated.",
    }),
    delete: buildOp({
      tag: "Admin Panel",
      summary: "Delete an ad placement permanently (AD7)",
      description: "Removes an ad placement from MongoDB and purges public web cache.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "AdPlacement ObjectId")],
      okMessage: "Ad placement deleted.",
      okData: { deleted: true },
    }),
  },
  "/admin/pages": {
    get: buildOp({
      tag: "Admin Panel",
      summary: "List managed static CMS pages (AD8)",
      description: "Returns About, Privacy, Terms, Disclaimer, and Contact page records.",
      security: ADMIN_SEC,
      okMessage: "Static pages fetched.",
      okData: { items: [] },
    }),
  },
  "/admin/pages/{slug}": {
    put: buildOp({
      tag: "Admin Panel",
      summary: "Update static CMS page (AD8)",
      description: "Sanitizes HTML content and saves page metadata and publish status.",
      security: ADMIN_SEC,
      parameters: [slugParam("slug", "about | privacy | terms | disclaimer | contact")],
      body: {
        example: {
          title: "About Job Setu",
          content: "<p>Verified Indian Government IT job discovery.</p>",
          status: "published",
        },
      },
      okMessage: "Static page updated.",
    }),
    delete: buildOp({
      tag: "Admin Panel",
      summary: "Reset static page to default copy",
      description: "Removes custom database override for the static page.",
      security: ADMIN_SEC,
      parameters: [slugParam("slug", "about | privacy | terms | disclaimer | contact")],
      okMessage: "Static page reset to default.",
    }),
  },

  // ---------------------------------------------------------------------------
  // Admin Users Management (super_admin only)
  // ---------------------------------------------------------------------------
  "/admin/users": {
    get: buildOp({
      tag: "Admin Users",
      summary: "List admin accounts (`super_admin` only)",
      description: "Lists active admin accounts (`super_admin`, `editor`, and `moderator`).",
      security: ADMIN_SEC,
      okMessage: "Admin users fetched.",
      okData: [],
    }),
    post: buildOp({
      tag: "Admin Users",
      summary: "Create admin account (`super_admin` only)",
      description: "Creates a new `super_admin`, `editor`, or `moderator` account with optional `permitted_modules` scoping and bcrypt-hashed password (min 12 chars).",
      security: ADMIN_SEC,
      created: true,
      body: {
        example: {
          name: "Content Editor",
          email: "editor@jobsetu.in",
          password: "StrongEditorPassword123!",
          role: "editor",
          permitted_modules: ["overview", "jobs", "organisations"],
        },
      },
      okMessage: "Admin user created.",
    }),
  },
  "/admin/users/{id}": {
    get: buildOp({
      tag: "Admin Users",
      summary: "Get admin account details (`super_admin` only)",
      description: "Fetches a single admin user record.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Admin ObjectId")],
      okMessage: "Admin user fetched.",
    }),
    patch: buildOp({
      tag: "Admin Users",
      summary: "Update admin name, email, role, or permitted modules (`super_admin` only)",
      description: "Updates admin fields and scoped module permissions; blocks self role-change and demotion of last super admin.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Admin ObjectId")],
      body: {
        example: {
          name: "Updated Editor",
          role: "moderator",
          permitted_modules: ["overview", "jobs", "candidates"],
        },
      },
      okMessage: "Admin user updated.",
    }),
    delete: buildOp({
      tag: "Admin Users",
      summary: "Permanently delete admin account (`super_admin` only)",
      description: "Hard-deletes the admin record from the database and revokes all sessions (blocks self-delete & last super admin).",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Admin ObjectId")],
      okMessage: "Admin user deleted.",
      okData: { deleted: true },
    }),
  },
  "/admin/users/{id}/reset-password": {
    post: buildOp({
      tag: "Admin Users",
      summary: "Reset admin password (`super_admin` only)",
      description: "Resets target admin's password and revokes all their active sessions.",
      security: ADMIN_SEC,
      parameters: [idParam("id", "Admin ObjectId")],
      body: { example: { new_password: "NewStrongPassword123!" } },
      okMessage: "Admin password reset.",
    }),
  },
} as const;
