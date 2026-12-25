# Job Setu — Screen Inventory & Page-wise Docs Requirements

Reference specification: [`docs/JobSetu_Web_features_and_modules.md`](./JobSetu_Web_features_and_modules.md)

## Summary Count

| App | Route Entry Points (`page.tsx` / `not-found.tsx`) | Distinct Screens / Tabs | Notes |
| --- | --- | --- | --- |
| **Candidate Web (`apps/web`)** | **22** (`21` pages + `not-found`) | **22** pages (+ `OtpModal` overlay, `opengraph-image.tsx`, `sitemap.ts`, `robots.ts`) | Covers modules `W1`–`W13` (`W14` is Phase 2) |
| **Admin Console (`apps/admin`)** | **4** (`/`, `/login`, `/admin`, `/admin/login`) | **13** main views (`1` Login + `12` workspace tabs + modals) | Covers modules `AD1`–`AD10` |
| **Total Distinct UI Screens** | **26 route screens** | **35 functional views** | Plus supporting modals (`OtpModal`, `AdminJobModal`, `AdminCandidateModal`, `CandidateDetailModal`, `CandidateLogsModal`, `ConfirmDialog`) |

---

## Part 1: Candidate Website Screens (`apps/web`)

| # | Screen / Route | Module | Source File | Docs Requirements (`JobSetu_Web_features_and_modules.md`) |
| --- | --- | --- | --- | --- |
| 1 | `/` (Home / Landing) | **W1**, **W13** | `apps/web/src/app/page.tsx` | Server-rendered (`use cache`, 10-min cache, revalidated on job publish/edit/expiry); Hero with CTA (`Find my jobs`), Latest, Closing Soon, Featured, By Organisation Type, By State sections; App store badges, phone mockups, trust row; Home leaderboard AdSlot; `GET /api/v1/home`. |
| 2 | `/jobs/[slug]` (Job Detail) | **W3**, **W13** | `apps/web/src/app/jobs/[slug]/page.tsx` | Server-rendered; displays all AD2 job fields in structured sections, days-left countdown, Eligibility Checklist when logged in (`GET /jobs/{slug}`), Apply & official Notification PDF buttons, share controls, related active jobs (`GET /jobs/{slug}/related`); expired jobs stay live with "Expired" banner & past `validThrough`; `JobPosting`, `BreadcrumbList`, `Organization` JSON-LD; OG/Twitter card (`opengraph-image.tsx`); Detail AdSlots. |
| 3 | `/organisations/[slug]` (Organisation Profile) | **W4** | `apps/web/src/app/organisations/[slug]/page.tsx` | Server-rendered and indexable; displays organisation name, logo, type, state, official website, active & past job list; canonical URL (`GET /organisations/{slug}`). |
| 4 | `/states/[slug]` (State Hub) | **W5** | `apps/web/src/app/states/[slug]/page.tsx` | Server-rendered hub per State/UT listing matching jobs (`GET /jobs?location=...`), breadcrumbs, related hubs links, sitemap inclusion. |
| 5 | `/qualifications/[slug]` (Qualification Hub) | **W5** | `apps/web/src/app/qualifications/[slug]/page.tsx` | Server-rendered hub per Degree/Qualification listing matching jobs (`GET /jobs?qualification=...`), internal links & sitemap inclusion. |
| 6 | `/roles/[slug]` (IT Role Hub) | **W5** | `apps/web/src/app/roles/[slug]/page.tsx` | Server-rendered hub per IT Role listing matching jobs (`GET /jobs?category=...`), internal links & sitemap inclusion. |
| 7 | `/organisation-types/[slug]` (Sector Hub) | **W5** | `apps/web/src/app/organisation-types/[slug]/page.tsx` | Server-rendered hub per Organisation Sector (`Central`, `State`, `PSU`, `Bank`, etc.), internal links & sitemap inclusion. |
| 8 | `/login` (Candidate Login + `OtpModal`) | **W6** | `apps/web/src/app/login/page.tsx` | Passwordless Email -> 6-digit OTP (`10m` expiry, max 5 attempts, `60s` resend cooldown, max 5/hour/email); Google button; Apple login flow; uniform email-existence response; JWT in `httpOnly` session cookie; zero ads. |
| 9 | `/onboarding` (7-Step Wizard) | **W7** | `apps/web/src/app/onboarding/page.tsx` | Mandatory after first signup before portal unlocks; 7 independent steps with progress bar: Basic Details, Category & Eligibility, Education, Skills & Certifications, Experience, Job Preferences, Resume Upload (PDF/DOC/DOCX, max 5 MB, private Vercel Blob); zero ads. |
| 10 | `/dashboard` (Portal Overview) | **W8** | `apps/web/src/app/dashboard/page.tsx` | Logged-in candidate portal landing with eligibility overview, quick links, and profile completion summary. |
| 11 | `/dashboard/jobs` (Matched / Search Jobs) | **W8**, **W2** | `apps/web/src/app/dashboard/jobs/page.tsx` | Displays `JobsBrowser`: eligible & recommended jobs ranked by role (`+40`), state/all-India (`+25`), org type (`+20`), matched skills/certs (`+10`), posted last 7d (`+5`); keyword search, filters, sort (newest, closing soon, most vacancies), "only eligible for me". *(Note: standalone public `/jobs` route from W2 is not currently mounted on `apps/web`; listing UI lives in `JobsBrowser` at `/dashboard/jobs`.)* |
| 12 | `/dashboard/alerts` (Closing Alerts) | **W9** / Portal | `apps/web/src/app/dashboard/alerts/page.tsx` | Candidate closing-soon alert feed inside portal. |
| 13 | `/dashboard/checklist` (Profile Checklist) | **W7** / **W10** | `apps/web/src/app/dashboard/checklist/page.tsx` | Candidate eligibility & profile readiness checklist inside portal. |
| 14 | `/saved` (Saved Jobs) | **W9** | `apps/web/src/app/saved/page.tsx` | Bookmarked jobs (`GET /me/saved-jobs`) with expired drives greyed out; supports 3-day & 1-day closing reminders (`runDeadlineReminders`). |
| 15 | `/profile` (Profile, Resume & Account Delete) | **W10** | `apps/web/src/app/profile/page.tsx` | Edit any of the 7 onboarding sections, see completion %, replace or download private resume via signed URL, trigger match recalculation on edits, and DPDP Act 2023 account deletion; zero ads. |
| 16 | `/settings/notifications` (Alert Settings) | **W11** | `apps/web/src/app/settings/notifications/page.tsx` | Per-type, per-channel (`push` / `email`) toggles (`job_alerts`, `deadline_reminders`, `announcements`, `marketing`); IST quiet hours (`22:00–07:00 IST`) + marketing one-click unsubscribe; zero ads. |
| 17 | `/about` | **W12** | `apps/web/src/app/about/page.tsx` | Server-rendered static CMS page (`StaticPageServer` + `StaticPageView`), editable from Admin AD8. |
| 18 | `/privacy` | **W12** | `apps/web/src/app/privacy/page.tsx` | Server-rendered DPDP Act 2023 Privacy Policy CMS page, editable from Admin AD8. |
| 19 | `/terms` | **W12** | `apps/web/src/app/terms/page.tsx` | Server-rendered Terms of Service CMS page, editable from Admin AD8. |
| 20 | `/disclaimer` | **W12** | `apps/web/src/app/disclaimer/page.tsx` | Server-rendered Disclaimer CMS page stating non-affiliation with government bodies. |
| 21 | `/contact` | **W12** | `apps/web/src/app/contact/page.tsx` | Server-rendered Contact Us CMS page with support email/phone/address/response-time card. |
| 22 | `not-found` (Custom 404) | **W12** | `apps/web/src/app/not-found.tsx` | Custom 404 recovery page linking back to verified listings. |
| — | Technical / SEO Routes | **W13**, **AD2** | `sitemap.ts`, `robots.ts`, `jobs/[slug]/opengraph-image.tsx`, `api/revalidate/route.ts` | Dynamic XML sitemap (`/sitemap.xml`), `/robots.txt`, per-job OG image, and secret-protected cache purge (`POST /api/revalidate`). |

---

## Part 2: Admin Console Screens (`apps/admin`)

### Route Entry Points
- `/login` (`apps/admin/src/app/login/page.tsx`) and `/admin/login` (`apps/admin/src/app/admin/login/page.tsx`) — **AD9** Admin Email/Password + TOTP 2FA Login screen with login throttling and isolated admin cookie session.
- `/` (`apps/admin/src/app/page.tsx`) and `/admin` (`apps/admin/src/app/admin/page.tsx`) — Main **`AdminWorkspace`** shell routing across **12 functional tab screens** (`?tab=...`):

### Workspace Tab Screens (`AdminWorkspace.tsx`)

| # | Tab (`?tab=...`) | Module | Component | Docs Requirements (`JobSetu_Web_features_and_modules.md`) |
| --- | --- | --- | --- | --- |
| 1 | `overview` (Dashboard) | **AD1** | `AdminDashboardOverview.tsx` | Total candidates, new signups (today / 7d / 30d), onboarding completion %, active jobs, jobs closing this week, top saved jobs, email/push sent today & failure counts linking to failed background jobs. |
| 2 | `jobs` (Jobs List + Modal + Preview) | **AD2** | `AdminWorkspace.tsx`, `AdminJobModal.tsx` | Filterable job list (status, organisation, type, last date, attention chips); Status quick-switcher pill (`Published` / `Unpublished`) & expanding hover action pills (`Feature`, `View`, `Edit`, `Copy`, `Delete`); Create/Edit modal with TipTap rich-text editor, post-wise vacancies, category relaxations, SEO fields; bulk publish/unpublish/archive/delete; matching recompute & `/api/revalidate` trigger. |
| 3 | `organisations` | **AD4** | `AdminWorkspace.tsx` | CRUD for recruiting organisations (name, slug, organisation type, state, logo, official website); prevents deleting in-use entries (deactivates instead). |
| 4 | `master` (Master Data) | **AD4** | `MasterDataManager.tsx` | CRUD + safe deactivation across states, cities, qualification levels, degrees, specialisations, job roles, skills, certifications, categories with default age relaxations, and organisation types. |
| 5 | `csv` (CSV Import) | **AD3** | `AdminWorkspace.tsx` | Template download, CSV upload, row-level validation preview, match on `advt_no` + `organisation` to update instead of duplicate, background queued import (`bg_jobs`), draft vs publish toggle, downloadable failed-rows CSV report. |
| 6 | `candidates` (Candidates + Modals) | **AD5** | `AdminWorkspace.tsx`, `CandidateDetailModal.tsx`, `CandidateLogsModal.tsx`, `AdminCandidateModal.tsx` | Filterable candidate list (signup date, state, degree, onboarding status, status); `Active`/`Blocked` pill toggle; expanding hover actions (`Resume` signed-URL download, `View` full profile + matched/saved jobs, per-user `Logs`, `Edit`, `Delete`); filtered CSV export. |
| 7 | `notifications` | **AD6** | `AdminNotificationsManager.tsx` | Compose email / push / both broadcast to All or filtered audience (state, degree, job role); background dispatch respecting per-type settings & IST quiet hours; delivery counts history. |
| 8 | `admin-users` | **AD9**, **AD10** | `AdminUsersManager.tsx` | Create/edit/delete admin accounts and assign scoped `role` values (`super_admin`, editor/moderator). |
| 9 | `activity` | **AD9** | `AdminWorkspace.tsx` | Searchable audit trail (`activity_logs`) of create/update/delete admin actions and security events. |
| 10 | `ads` | **AD7** | `AdminAdsManager.tsx` | Enable/disable ad placements (`home`, `listing`, `detail`, `hub`, `organisation`, `static_page`, `interstitial`), configure Google AdSense/AdMob unit IDs or manual banners, read via `GET /config`. |
| 11 | `settings` | **AD8** | `AdminSiteSettingsManager.tsx` | Manage site name, logos, glance statistics, social links, SMTP test email, static pages editor (`About`, `Privacy`, `Terms`, `Contact`, `Disclaimer`), and robots/sitemap cache regeneration. |
| 12 | `profile` (My Profile & Security) | **AD9** | `AdminProfileSettings.tsx` | Update admin profile details, change password, and enable/disable TOTP 2FA authenticator setup. |

---

## Docs Checklist Gaps / Status Notes

- **W2 (`/jobs`)**: `JobsBrowser` component is built and verified, currently mounted on `/dashboard/jobs` in `apps/web` rather than a public `/jobs` route.
- **W1 (Hero extras)**: `docs/` lists app store badges and phone mockups on `/` Home (`HeroSection.tsx`).
- **W14 (Multi-language)**: Marked Phase 2 in `docs/JobSetu_Web_features_and_modules.md` (not active on `main`).
