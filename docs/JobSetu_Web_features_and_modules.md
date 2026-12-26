# Job Setu: Web features and modules

Govt IT Jobs Platform. Covers the candidate website, the Admin Console and the shared REST API. The mobile app has its own document.

## Architecture

```
apps/web   (candidate site, Next.js)  ─┐
apps/admin (admin console, Next.js)   ─┼─> apps/api (Express /api/v1) ─> MongoDB Atlas
apps/mobile (separate document)       ─┘
```

Only `apps/api` talks to the database. A job is entered once in the Admin Console and shows on web and app together.

## Technology stack

### Monorepo

| Area | Technology |
| --- | --- |
| Workspace | pnpm 10.28.0 (`pnpm-workspace.yaml`) |
| Dev runner | concurrently |
| Deployment config | `vercel.json` |

### Candidate website (`apps/web`)

| Area | Technology |
| --- | --- |
| Framework | Next.js 16.4.6 (App Router, Cache Components, Partial Prefetching), React 19.3.0 |
| Language | TypeScript ^5 |
| Styling | Tailwind CSS 4.3.3; Inter, Plus Jakarta Sans, Geist Mono |
| Icons | lucide-react |
| Forms and validation | react-hook-form, @hookform/resolvers, zod |
| Data | @tanstack/react-query, axios, native fetch with request deduplication and short-TTL cache |
| Lint | ESLint ^9, eslint-config-next |

### Admin Console (`apps/admin`, dev port 3001)

| Area | Technology |
| --- | --- |
| Framework | Next.js 16.4.6, React 19.3.0, TypeScript ^5 |
| Styling | Tailwind CSS 4.3.3, lucide-react, same fonts as web |
| Lint | ESLint ^9, eslint-config-next |

### REST API (`apps/api`)

| Area | Technology |
| --- | --- |
| Runtime | Node.js, Express 5.3.0, TypeScript ^5.9.3 (ES Modules), tsx |
| Database | MongoDB Atlas, Mongoose ^9.12.1 |
| Auth | jsonwebtoken, cookie-parser, bcryptjs, google-auth-library |
| Security | helmet, cors, express-rate-limit with MongoDB-backed limiters |
| Validation | zod |
| Email | nodemailer (SMTP, HTML + plain-text templates) |
| Uploads | multer, @vercel/blob (private resume storage) |
| Logging and docs | pino, pino-http, pino-pretty, swagger-ui-express, dotenv |
| Testing and lint | Vitest, supertest, ESLint, typescript-eslint |

### Additions needed (not in the current stack)

| Area | Technology |
| --- | --- |
| Rich text editor | TipTap |
| HTML sanitising | sanitize-html |
| CSV import | csv-parse |
| Admin 2FA | otplib |
| Apple sign-in token check | jose |
| Push notifications | firebase-admin (FCM) |
| Background jobs | `bg_jobs` collection with a worker process in `apps/api`; needs an always-running host or a scheduled trigger if deployed serverless |

## User roles

| Role | Application | Can see and do |
| --- | --- | --- |
| Guest (not logged in) | Web, App | Browse, search and read every job page; no save, no matches, no alerts |
| Candidate | Web, App | Sign up, complete profile, upload resume, see matched/recommended jobs, save jobs, manage notification settings, delete account |
| Super Admin | Admin Console | Manage jobs, CSV import, master data, candidates, notifications, ads settings, site settings, view dashboard |
| Editor / Moderator (phase 2) | Admin Console | Scoped admin access, e.g. jobs-only, once added on top of the existing `role` column |

## Admin Console modules

| Module | Detailed features | Phase |
| --- | --- | --- |
| AD1 Dashboard | Total candidates; new signups (today / 7 days / 30 days); onboarding completion %; active jobs; jobs closing this week; top saved jobs; email/push sent today and failures | 1 |
| AD2 Jobs | List with filters (status, organisation, type, last date); create/edit form with every job field; rich text editor; duplicate; preview; publish/unpublish; mark featured; bulk actions | 1 |
| AD3 CSV import | Template download; upload; row-level validation preview; queued import; result report (created, updated, failed rows); match on advertisement number + organisation to update instead of duplicate | 1 |
| AD4 Master data | Organisations, organisation types, states & cities, qualification levels, degrees, specialisations, job roles, skills, certifications, categories with default age relaxations | 1 |
| AD5 Candidates | List with filters (signup date, state, degree, onboarding status); full profile view; resume download; matched/saved jobs; block/unblock; delete; export to CSV | 1 |
| AD6 Notifications | Send a broadcast push/email to all or a filtered segment (state, degree, role); delivery history | 1 |
| AD7 Ads | Turn ad slots on/off per placement; store AdSense/AdMob unit IDs | 1 |
| AD8 Settings | Site name, logo, SMTP test email, social links, static pages (About, Privacy, Terms, Contact, Disclaimer), robots/sitemap regenerate | 1 |
| AD9 Admin account & security | Profile, change password, TOTP 2FA, activity log of every create/update/delete, login throttling | 1 |
| AD10 Editor/moderator roles | Scoped roles added on the existing `admins.role` column, so editors or moderators don't need a rewrite | 2 |

## Candidate website modules

| Module | Detailed features | Phase |
| --- | --- | --- |
| W1 Home / landing | Hero with one CTA ("Find my jobs"); latest, closing soon, featured, by organisation type, by state sections; app store badges; phone mockups; trust row | 1 |
| W2 Job search & listing | Keyword search; filters (organisation type, organisation, state, qualification, job role, last date range, "only eligible for me", status); sort (newest, closing soon, most vacancies) | 1 |
| W3 Job detail | All job fields in sections; days-left countdown; eligibility checklist when logged in; apply/notification buttons; share; related jobs; JobPosting JSON-LD, Open Graph/Twitter card | 1 |
| W4 Organisation page | Organisation profile with logo, type, state, website and its active/past jobs | 1 |
| W5 Hub pages | One page per state, qualification, job role and organisation type, each listing matching jobs; part of internal linking and the sitemap | 1 |
| W6 Login | Email → OTP code; Google button; Apple (web redirect flow); JWT in an httpOnly session cookie | 1 |
| W7 Onboarding (7 steps) | Basic details, category & eligibility, education, skills & certifications, experience, job preferences, resume upload; progress bar; mandatory before the matched-jobs home | 1 |
| W8 Jobs for you / recommended | Only eligible jobs, ranked by role, state/all-India, org type, skill overlap and recency; recalculated on job change or profile change | 1 |
| W9 Saved jobs | Save/unsave from any card or detail page; Saved tab with expired jobs greyed out; deadline reminders | 1 |
| W10 Profile | Edit any onboarding section; profile-completion %; replace resume; editing education/category/DOB/preferences re-runs matching | 1 |
| W11 Notification settings | Per-type, per-channel (push/email) toggle; quiet hours still apply; one-click unsubscribe on marketing email | 1 |
| W12 Static pages | About, Privacy, Terms, Disclaimer, Contact, 404, from the admin's simple editor | 1 |
| W13 SEO, sitemap & ads | XML sitemaps and robots.txt from the API's sitemap endpoints via `sitemap.ts`; cache purge on job publish/edit/expiry; in-feed/leaderboard ad slots; cookie/consent banner | 1 |
| W14 Multi-language | Hindi and regional-language versions of every public page | 2 |

## Web routes

| Module | Route |
| --- | --- |
| W1 | `/` |
| W2 | `/jobs` |
| W3 | `/jobs/[slug]` |
| W4 | `/organisations/[slug]` |
| W5 | `/states/[slug]`, `/qualifications/[slug]`, `/roles/[slug]`, `/organisation-types/[slug]` |
| W6 | `/login` |
| W7 | `/onboarding` |
| W8 | `/dashboard` |
| W9 | `/saved` |
| W10 | `/profile` |
| W11 | `/settings/notifications` |
| W12 | `/about`, `/privacy`, `/terms`, `/disclaimer`, `/contact`, `not-found` |
| W13 | `sitemap.ts`, `robots.ts` |

## Admin Console: module details

### AD1 Dashboard

- **Users:** Super Admin
- **Screens:** dashboard home with cards and charts
- **Fields:** total candidates, new signups (today/7 days/30 days), onboarding completion %, active jobs, jobs closing this week, top saved jobs, email/push sent today and failures
- **Rules:** cards refresh on page load; failure counts link to the failed background jobs list
- **Collections:** reads from `candidates`, `jobs`, `saved_jobs`, `bg_jobs`; none of its own
- **API:** `/api/v1/admin/*`

### AD2 Jobs

- **Users:** Super Admin
- **Screens:** job list (filters: status, organisation, type, last date); create/edit form; preview; duplicate
- **Fields:** title\*, organisation\*, advertisement number, total and post-wise vacancies, pay scale, dates\*, structured eligibility (degrees, specialisations, min %, age, category relaxation), rich text (eligibility/selection/how to apply), links, SEO fields, status\*, featured
- **Rules:** rich text via TipTap (new dependency), HTML sanitised on the API; bulk publish/unpublish/archive/delete; publishing or editing re-runs matching as a background job and revalidates web cache tags via a secret-protected `POST /api/revalidate` in `apps/web`
- **Collections:** `jobs`, `job_posts`, `job_degree`, `job_specialisation`, `job_state`, `job_domicile_state`, `job_role`, `job_certification`, `job_age_relaxations`
- **API:** `/api/v1/admin/*`; result appears on public `GET /jobs`, `GET /jobs/{slug}`

### AD3 CSV import

- **Users:** Super Admin
- **Screens:** download template; upload; preview with row-level errors; confirm; result report
- **Fields:** CSV rows matching every AD2 job field; multi-value fields separated by `|`
- **Rules:** matches on advertisement number + organisation to update instead of duplicate; runs as a background job (`bg_jobs` collection); imported rows land as draft unless "publish on import" is ticked; failed rows downloadable
- **Collections:** `csv_imports` (file, status, totals, error_report_path), `jobs`
- **API:** `/api/v1/admin/*` only

### AD4 Master data

- **Users:** Super Admin
- **Screens:** organisations; states & cities; qualification levels; degrees; specialisations; job roles; skills; certifications; categories with default age relaxations; organisation types
- **Fields:** name\*, code, logo, website, state, parent (city → state), default relaxation years
- **Rules:** a value already used on a job or a candidate cannot be deleted, only deactivated
- **Collections:** `organisations`, `states`, `cities`, `organisation_types`, `categories`, `qualification_levels`, `degrees`, `specialisations`, `job_roles`, `skills`, `certifications`, `category_relaxations`
- **API:** `/api/v1/admin/*`; the same data is read publicly via `GET /lookups`, `GET /organisations`, `GET /organisations/{slug}`, `GET /states`

### AD5 Candidates

- **Users:** Super Admin
- **Screens:** candidate list (filters: signup date, state, degree, onboarding status); full profile view; resume download; matched/saved jobs view
- **Fields:** name, email, onboarding status, profile completion %, matched/saved job counts
- **Rules:** block/unblock; delete; export filtered list to CSV
- **Collections:** `candidates`, `candidate_profiles`, `candidate_educations`, `candidate_experiences`, `candidate_skills`, `candidate_certifications`, `candidate_preferences`, `resumes`, `job_matches`, `saved_jobs`
- **API:** `/api/v1/admin/*`; resume served through the same signed-URL mechanism as 🔒 `GET /profile/resume`

### AD6 Notifications

- **Users:** Super Admin
- **Screens:** compose broadcast (all or filtered by state, degree, role); delivery history
- **Fields:** title\*, body\*, channel (push/email/both), audience filter
- **Rules:** processed in the background and logged like every other alert; still respects each candidate's per-type channel settings and quiet hours
- **Collections:** `notifications`, `notification_settings`, `devices`
- **API:** `/api/v1/admin/notifications` triggers the same FCM/email pipeline candidates manage at 🔒 `GET/PUT /notification-settings`

### AD7 Ads

- **Users:** Super Admin
- **Screens:** ad placement on/off switches; AdSense/AdMob unit ID fields
- **Fields:** placement\* (listing, detail, home, interstitial), enabled, unit ID
- **Rules:** web and app read these through `/config`; interstitials capped to once per session and never before "Apply"
- **Collections:** `ad_placements`, `settings`
- **API:** `GET /config` (public, read by Web Frontend and Mobile App)

### AD8 Settings

- **Users:** Super Admin
- **Screens:** site name/logo; SMTP test email; social links; static pages (About, Privacy, Terms, Contact, Disclaimer); robots/sitemap regenerate
- **Fields:** site name, logo, social URLs, static page title/body (simple editor)
- **Rules:** sitemap regeneration triggers the web app's cache purge
- **Collections:** `settings`, `pages`
- **API:** `/api/v1/admin/*`; static pages served to `apps/web` via the API

### AD9 Admin account & security

- **Users:** Super Admin
- **Screens:** profile; change password; TOTP 2FA setup; activity log
- **Fields:** email\*, password\*, 2FA secret, role
- **Rules:** every create/update/delete logged (Express middleware writing to `activity_logs`); login throttling; separate admin session cookie, isolated from candidate auth
- **Collections:** `admins`, `activity_log`
- **API:** `/api/v1/admin/*`, admin session cookie

### AD10 Editor/moderator roles (phase 2)

- **Users:** future editor/moderator roles
- **Screens:** role assignment; scoped permissions (e.g. jobs-only access)
- **Fields:** role\*, permitted modules
- **Rules:** possible without a rewrite because `admins` already carries a `role` column from phase 1
- **Collections:** `admins`
- **API:** `/api/v1/admin/*` only

## Candidate website: module details

### W1 Home / landing

- **Users:** guest, candidate
- **Screens:** hero with one CTA ("Find my jobs"); latest, closing soon, featured, by organisation type, by state sections; app store badges; phone mockups; trust row
- **Fields:** job cards: title, organisation + logo, vacancies, last date with days left, location, Eligible badge (logged in), save icon
- **Rules:** server-rendered for SEO; cached with Next.js `use cache` for 10 minutes, revalidated on job publish/edit/expiry
- **Collections:** none of its own; reads from `apps/api`
- **API:** `GET /home`

### W2 Job search & listing

- **Users:** guest, candidate
- **Screens:** search bar; filter sidebar; sorted result list; pagination
- **Fields:** keyword; organisation type, organisation, state, qualification, job role, last date range, "only eligible for me" (logged in), status
- **Rules:** sort by newest / closing soon / most vacancies; "only eligible" filter needs a token
- **Collections:** none of its own
- **API:** `GET /jobs`

### W3 Job detail

- **Users:** guest, candidate
- **Screens:** all job fields in sections; days-left countdown; eligibility checklist (logged in); apply/notification buttons; share; related jobs
- **Fields:** every AD2 job field; eligibility block ("Age ✓, Qualification ✓, Category relaxation applied ✓") when a token is sent
- **Rules:** expired jobs stay live with an "Expired" banner and keep ranking; `validThrough` moves to the past; JobPosting JSON-LD plus BreadcrumbList and Organization; Open Graph/Twitter card with a per-job share image
- **Collections:** none of its own
- **API:** `GET /jobs/{slug}` (adds `eligibility` when a token is sent), `GET /jobs/{slug}/related`

### W4 Organisation page

- **Users:** guest, candidate
- **Screens:** organisation profile; its active and past jobs
- **Fields:** name, logo, type, state, website, job list
- **Rules:** server-rendered and indexable; canonical URL; slug never changes after publish
- **Collections:** none of its own
- **API:** `GET /organisations/{slug}`

### W5 Hub pages

- **Users:** guest, candidate
- **Screens:** one page per state, qualification, job role and organisation type, each listing matching jobs
- **Fields:** hub title, description, job list
- **Rules:** internal links via breadcrumbs and related-job cards; included in the sitemap
- **Collections:** none of its own
- **API:** `GET /jobs` (filtered), `GET /states`, `GET /lookups`

### W6 Login

- **Users:** guest
- **Screens:** email entry → code entry; Google button; Apple (web redirect flow)
- **Fields:** email\*, OTP code\* (6 digits)
- **Rules:** 10-minute expiry, max 5 wrong attempts, resend after 60 seconds, max 5 sends per email per hour; same response whether or not the email exists; JWT stored only in an httpOnly session cookie
- **Collections:** `candidates`, `email_otps`, `social_accounts`
- **API:** `POST /auth/email/request-otp`, `POST /auth/email/verify-otp`, `POST /auth/google`, `POST /auth/apple`

### W7 Onboarding (7 steps)

- **Users:** candidate (first login)
- **Screens:** basic details → category & eligibility → education → skills & certifications → experience → job preferences → resume upload; progress bar
- **Fields:** full name, DOB, gender, mobile, domicile state, city; category, PwBD, ex-serviceman; education level, degree, specialisation, university, passing year, score, status; skills, certifications, typing speed; experience entries; preferred states, org types, roles, open-to-all-India; resume (PDF/DOC/DOCX, max 5 MB)
- **Rules:** mandatory before the matched-jobs home opens; each step saves on its own so the candidate can resume; resume stored privately, viewable only by the admin and through a signed URL
- **Collections:** `candidate_profiles`, `candidate_educations`, `candidate_experiences`, `candidate_skills`, `candidate_certifications`, `candidate_preferences`, `resumes`
- **API:** 🔒 `PUT /profile/basic`, `PUT /profile/category`, `GET/POST/PUT/DELETE /profile/educations`, `PUT /profile/skills`, `GET/POST/PUT/DELETE /profile/experiences`, `PUT /profile/preferences`, `POST /profile/resume`, `POST /profile/complete-onboarding`

### W8 Jobs for you / recommended

- **Users:** candidate
- **Screens:** "Jobs for you" tab; ranked list
- **Fields:** job cards ranked by preferred role (+40), preferred state/all-India (+25), preferred organisation type (+20), skill overlap (+10), posted in last 7 days (+5)
- **Rules:** only eligible jobs shown; ties break by closing soonest; recalculated when a job is published/edited or the profile changes
- **Collections:** `job_matches`
- **API:** 🔒 `GET /me/matched-jobs`, 🔒 `GET /me/recommended-jobs`

### W9 Saved jobs

- **Users:** candidate
- **Screens:** save/unsave icon on any card or detail page; Saved tab
- **Fields:** job card, expired ones greyed out
- **Rules:** deadline reminder sent 3 days and 1 day before the last date
- **Collections:** `saved_jobs`
- **API:** 🔒 `GET /me/saved-jobs`, 🔒 `POST /jobs/{id}/save`, 🔒 `DELETE /jobs/{id}/save`

### W10 Profile

- **Users:** candidate
- **Screens:** edit any onboarding section; profile-completion %; replace resume
- **Fields:** same fields as W7
- **Rules:** editing education, category, DOB or preferences re-runs matching for that candidate
- **Collections:** same as W7
- **API:** 🔒 `GET /profile`, same PUT/POST routes as W7, 🔒 `GET /profile/resume` (signed URL)

### W11 Notification settings

- **Users:** candidate
- **Screens:** per-type, per-channel toggle (push/email)
- **Fields:** type, push (bool), email (bool)
- **Rules:** quiet hours still apply (no push 10 PM–7 AM IST); marketing emails carry a one-click unsubscribe
- **Collections:** `notification_settings`
- **API:** 🔒 `GET/PUT /notification-settings`

### W12 Static pages

- **Users:** guest, candidate
- **Screens:** About, Privacy, Terms, Disclaimer, Contact, 404
- **Fields:** title, body (from the admin's simple editor)
- **Rules:** disclaimer states the app is not affiliated with any government body (store compliance)
- **Collections:** `pages`
- **API:** read from `apps/api` (admin-managed pages)

### W13 SEO, sitemap & ads

- **Users:** automatic; guest and candidate see ads
- **Screens:** none of its own; applies across every public page
- **Fields:** sitemap URLs by month/hub/static page; ad slots (in-feed listing, detail, home leaderboard)
- **Rules:** sitemap and robots.txt built from the API's sitemap endpoints; cache purge on job publish/edit/expiry; no ads on login, onboarding, profile or settings; cookie/consent banner
- **Collections:** none of its own
- **API:** `GET /seo/sitemap/jobs?month=`, `GET /seo/slugs`, `GET /config`

### W14 Multi-language (phase 2)

- **Users:** guest, candidate
- **Screens:** Hindi and regional-language versions of every public page
- **Fields:** translated strings per page
- **Rules:** English-only in phase 1
- **Collections:** none yet
- **API:** to be designed

## Workflows

| Workflow | Starts in | Next action | Result |
| --- | --- | --- | --- |
| Job published or edited | AD2 | Matching re-runs in background; web cache tags revalidated | W1, W2, W3, W8 and the app update |
| CSV import | AD3 | Validate, import as draft or published, re-run matching | Admin job list, then web and app |
| Candidate signup | W6 | Onboarding W7 must be completed | W8 shows matched jobs |
| Profile edit | W10 | Matching re-runs for that candidate | Recommendations update |
| Saved job closing soon | W9 | Reminder 3 days and 1 day before last date | Email and push |
| Account deletion | Candidate settings | Soft delete, remove resume and tokens, hard delete after 30 days | Removed from AD5 |

## Security

- Resumes stay private in Vercel Blob and are served only through short-lived signed access.
- OTPs are hashed with bcryptjs; upload type and size are validated.
- Rate limits: OTP 3/min and 10/hour per email and IP; general API 60/min per user; admin login throttled.
- Admin: TOTP 2FA, separate collection and session from candidates, full activity log.
- Privacy (DPDP Act 2023): consent at signup, privacy policy, account deletion, data export on request.
- Disclaimer: the platform is not affiliated with any government body.

## Build order

1. Check existing code against this document and list what is already built.
2. API: models, master data seeders, auth (email OTP, Google, Apple).
3. Admin: AD9, AD4, AD2, AD3.
4. Profile and onboarding API, resume upload, eligibility matching with Vitest tests.
5. Jobs API: search, detail, saved, recommended.
6. Notifications: AD6, email templates, settings.
7. Web: public SEO pages, login, onboarding, logged-in pages.
8. AD1, AD5, AD7, AD8, sitemap, staging QA, launch.

Verify each step:

```bash
pnpm --filter web build
pnpm --filter admin build
pnpm --filter @job-setu/api build:ci
```

## Development rules

- All changes are additive. Existing routes and behaviour must keep working.
- Check existing Mongoose models and routes before adding collections or endpoints; names in this document are proposals until then.
