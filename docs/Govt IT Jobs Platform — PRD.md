# Govt IT Jobs Platform — Product Requirements

Oct 12, 2026 · @Anak

## 1. Overview

Phase 1 ships a free, ad-supported job discovery platform for IT jobs in Indian government organisations, on web and on Android and iOS apps. Candidates build a profile once and get jobs matched to their eligibility. They apply on the official site. Target: 10,000 registered users in year one.

**Coverage:** central government, state governments, PSUs, public sector banks and other government bodies across India. IT roles only (developer, network, database, cyber security, data entry, IT officer, scientist/engineer – CS/IT, etc.).

**Phase 1 goals**

1. A candidate can sign up in under a minute with Google, Apple or an email code.
2. A candidate completes a profile (manual entry plus resume upload) and immediately sees jobs they are eligible for.
3. Every job has a fast, indexable web page that ranks on Google for its job title and organisation.
4. Candidates get push and email alerts when a new matching job is posted or a saved job's deadline is near.
5. Admins can publish a job manually or in bulk via CSV in minutes.

**In scope (phase 1)**

- Laravel REST API + Laravel (Blade) admin panel
- Laravel web frontend (Blade, server-rendered for SEO) that gets all its data from the same API
- React Native app (Android + iOS) on the same API
- Passwordless auth: Google, Apple, email OTP
- Candidate profile, resume upload, eligibility matching, recommendations
- Job listing, search, filters, job detail, save job
- Push + email notifications
- Ads (AdSense on web, AdMob in app)
- English only

**Out of scope (phase 1)**

- Applying through the platform; department/recruiter accounts
- Auto-scraping of job sources
- Admit cards, results, syllabus, exam calendar, mock tests
- Application tracker
- WhatsApp alerts (phase 2)
- Paid plans, other languages

## 2. Users & roles

There are only two roles in phase 1. The two never share a login.

| Role | Where they log in | Auth | Can do |
| --- | --- | --- | --- |
| Candidate | Laravel web frontend + React Native app | Google, Apple, email OTP (via API, Sanctum token) | Browse/search jobs (no login needed), sign up, complete profile, upload resume, see matched jobs, save jobs, manage notification preferences, delete account |
| Super Admin | Laravel admin panel (`/admin`) | Email + password + optional 2FA (session auth, separate `admins` table) | Manage jobs, CSV import, master data, candidates, notifications, ads settings, site settings, view dashboard |

Guests (not logged in) can browse, search and read every job page. Login is required only to save a job, see eligibility matches and get alerts.

## 3. Tech stack & architecture

There are two Laravel apps. The **API app** owns the database, all business logic and the admin panel (plain Blade, no Filament or Nova). The **web app** is a separate Laravel frontend that renders Blade pages from API data only and has no database access, so the website and the mobile app always use the same endpoints and behave the same.

| Layer | Choice | Notes |
| --- | --- | --- |
| API + admin | Laravel 12, PHP 8.3 (`api` app) | REST, JSON, versioned under `/api/v1`; admin panel at `/admin` in the same app |
| Admin UI | Blade + Tailwind CSS + Alpine.js | Custom-built, session auth, `admin` guard |
| API auth | Laravel Sanctum (personal access tokens) | Same token flow for web frontend and app |
| Social login | Laravel Socialite (Google) + Apple ID token verification | Token verified server-side |
| Database | MySQL 8 | Used by the API app only; utf8mb4, InnoDB |
| Cache, queues, rate limits | Redis + Laravel Horizon | Emails, push, CSV import, matching run as queued jobs |
| Search | MySQL full-text (phase 1) | Move to Meilisearch if search gets slow past \~50k jobs |
| File storage | Local disk on VPS (`storage/app/private` for resumes, `public` for logos) | Behind Laravel `Storage` facade so S3 can be swapped in later |
| Email | SMTP via Laravel Mail, queued | SPF, DKIM, DMARC set on the sending domain |
| Push | Firebase Cloud Messaging (FCM) for Android + iOS (APNs via FCM) | `kreait/laravel-firebase` |
| Web frontend | Laravel 12, PHP 8.3 (`web` app): Blade components, Tailwind CSS, Alpine.js, Vite | Server-rendered pages for SEO; all data through one `ApiClient` service (Laravel HTTP client); interactive actions (save job, filters, OTP) go through web-app routes that call the API, so the token never reaches browser JS; Redis for sessions and page cache only |
| Mobile | React Native (Expo, TypeScript), Expo Router | EAS Build for Android and iOS |
| API contract | OpenAPI spec generated from the API app (Scribe) | TypeScript types generated for the mobile app; the web `ApiClient` follows the same spec |
| Hosting | Single VPS: Nginx, PHP-FPM, MySQL, Redis, Supervisor | Two Nginx sites: `api.<domain>` (API + admin) and `<domain>` (web); daily DB + storage backup off-site |
| Ads | Google AdSense (web), Google AdMob (app) |  |

**API design rules**

- All endpoints under `/api/v1`, JSON only, consistent envelope: `{ data, meta, message }`; errors return `{ message, errors }` with proper HTTP codes.
- Laravel API Resources for every response; no raw models.
- Form Request classes for validation; same rules for web and app.
- Cursor or page pagination with `meta.current_page`, `meta.last_page`, `meta.total`.
- OpenAPI (Scribe or L5-Swagger) docs generated from code.
- Rate limits: OTP request 3/min and 10/hour per email + IP; general API 60/min per user.

## 4. Authentication

Login and signup are one flow: if the email exists the user is logged in, otherwise an account is created. There are no passwords for candidates. Every method ends with the API issuing a Sanctum token and a flag telling the client whether onboarding is complete.

**Email OTP flow**

1. User enters email → `POST /auth/email/request-otp`.
2. API generates a 6-digit code, stores a hash (not the code) with 10-minute expiry, and queues the email via SMTP.
3. User enters code → `POST /auth/email/verify-otp` with `email`, `otp`, `device_name`.
4. On success: find or create user by email, mark `email_verified_at`, delete the OTP, return `{ token, user, is_new_user, onboarding_completed }`.
5. Client routes to onboarding if `onboarding_completed = false`, otherwise to the matched-jobs home.

OTP rules: 6 digits, 10-minute expiry, max 5 wrong attempts per code (then code is invalidated), resend allowed after 60 seconds, max 5 sends per email per hour. A new request invalidates the previous code. The same response is returned whether or not the email exists.

**Google**

- Web: Google Identity Services button → ID token sent to `POST /auth/google`.
- App: `@react-native-google-signin/google-signin` → ID token sent to the same endpoint.
- API verifies the ID token (audience = web + Android + iOS client IDs), reads `sub`, `email`, `name`, `picture`.

**Apple**

- App (iOS): `expo-apple-authentication`. Required by App Store rules because Google login is offered.
- Web and Android: Sign in with Apple JS (web redirect flow).
- API verifies the identity token against Apple's public keys at `POST /auth/apple`. Apple sends name and email only on first login, so save them then. Handle "Hide my email" relay addresses as normal emails.

**Account linking**

- Accounts are keyed by email. If a Google or Apple login returns an email that already exists, link the provider to that user (`social_accounts` table) instead of creating a duplicate.
- An Apple relay email that doesn't match any account creates a new account.

**Sessions**

- One Sanctum token per device (`device_name` = platform + model). Logout deletes the current token; "Log out all devices" deletes all.
- The web frontend keeps the token in its encrypted server-side session (Redis); the browser only gets an httpOnly session cookie. App stores it in `expo-secure-store`.
- Account deletion (required by both app stores): `DELETE /me` soft-deletes, removes resume file and tokens, hard-deletes after 30 days.

## 5. Candidate onboarding & profile

Onboarding is mandatory after first login: the candidate cannot reach the matched-jobs home until the required steps are done. Each step saves on its own, so the user can quit and resume. A progress bar shows completion %.

**Onboarding steps (same order on web and app)**

1. **Basic details** (required): full name, date of birth, gender, mobile number (optional, not verified in phase 1), domicile state, current city.
2. **Category & eligibility** (required): category (General / OBC-NCL / SC / ST / EWS), PwBD yes/no + type, ex-serviceman yes/no.
3. **Education** (required, at least one): level (10th, 12th, Diploma, Graduation, Post-graduation, PhD), degree (from master list, e.g. B.E./B.Tech, BCA, MCA, M.Sc IT), specialisation/branch (e.g. CSE, IT, ECE), university/board, passing year, percentage or CGPA, status (completed / final year).
4. **Skills & certifications** (optional): IT skills (multi-select from master list + free text), certifications (CCNA, AWS, O Level, CCC, etc.), typing speed (English/Hindi wpm) for data entry roles.
5. **Experience** (optional): total years, list of roles (organisation, title, from, to, current).
6. **Job preferences** (required): preferred states (multi), organisation types (Central / State / PSU / Bank / Other), preferred job roles, open to all-India posting yes/no.
7. **Resume upload** (required): PDF, DOC or DOCX, max 5 MB. Stored privately; downloaded only through an authenticated, signed URL.

**Resume parsing:** not in phase 1. The resume is stored and viewable by the admin only. Manual entry is the source of truth for matching. (Phase 2 option: auto-fill the profile from the resume.)

**Profile page:** the candidate can edit any section later, replace the resume, and see a profile-completion %. Editing education, category, DOB or preferences re-runs matching for that user.

**Age** is always calculated from date of birth against each job's age-cutoff date, never stored as a number.

## 6. Jobs

Jobs are notifications entered by admins; candidates read them here and apply on the official site via an "Apply on official website" button. A job is marked expired automatically after its last date.

**Job fields**

- Title, slug, organisation (from master list), organisation type, department
- Advertisement number, notification date, total vacancies, post-wise vacancies (post name + count + category-wise split, optional)
- Job roles/tags (e.g. Software Developer, Network Admin)
- Location: all-India or specific states/cities
- Pay scale / pay level text, salary min/max (optional, for filters)
- Dates: application start, last date, fee last date, exam date (optional, text allowed e.g. "To be announced")
- Application fee by category (text or structured)
- **Eligibility (structured, used for matching):** allowed degrees, allowed specialisations, minimum % (optional), final-year allowed yes/no, min age, max age, age cutoff date, category-wise age relaxation (years), required certifications (optional), min experience years (optional), domicile states (optional, for state-only jobs)
- Eligibility as rich text (shown on page, admin's full wording)
- Selection process (rich text), how to apply (rich text)
- Links: official notification PDF, apply link, official website
- SEO: meta title, meta description (auto-generated if empty)
- Status: draft / published / expired / archived; featured yes/no

**Listing & search (web + app)**

- Home: latest jobs, closing soon, featured, by organisation type, by state.
- Search: keyword over title, organisation, roles, qualifications.
- Filters: organisation type, organisation, state, qualification, job role, last date range, "only jobs I'm eligible for" (logged in), status (active by default).
- Sort: newest, closing soon, most vacancies.
- Each card: title, organisation + logo, vacancies, last date with days left, location, "Eligible" badge if logged in and matched, save icon.

**Job detail page:** all fields above in clear sections, days-left countdown, eligibility checklist for logged-in users ("Age ✓, Qualification ✓, Category relaxation applied ✓"), apply / notification buttons, share (WhatsApp, copy link, native share in app), related jobs.

**Eligibility matching rules**

A candidate is eligible for a job when every rule the job defines passes. A rule left empty on the job is ignored.

1. **Qualification:** candidate has at least one education entry whose degree is in the job's allowed degrees; if specialisations are set, the branch must match too. Final-year students pass only if the job allows final year.
2. **Minimum marks:** candidate's % (CGPA converted ×9.5 unless entered as %) ≥ job minimum.
3. **Age:** age on the job's cutoff date ≥ min age and ≤ max age + relaxation for the candidate's category, PwBD and ex-serviceman status.
4. **Domicile:** if the job lists domicile states, candidate's domicile state must be in it.
5. **Experience / certification:** candidate meets minimum years and holds required certifications.

Matching runs as a queued job (a) when a job is published or edited, against all candidates, and (b) when a candidate's profile changes, against all active jobs. Results are stored in `job_matches` with a score so lists load fast.

**Recommendations ("Jobs for you")**

Only eligible jobs are shown, ranked by a simple score: preferred job role match (+40), preferred state or all-India (+25), preferred organisation type (+20), skill tag overlap (+10), posted in last 7 days (+5). Ties break by closing soonest.

**Saved jobs:** logged-in users save/unsave from any card or detail page. A "Saved" tab lists them with expired ones greyed out. Saved jobs get a deadline reminder (see Notifications).

## 7. Notifications

Phase 1 sends push (app only) and email; every alert is queued and logged. Users control each type per channel in Settings.

| Trigger | Push | Email | Timing |
| --- | --- | --- | --- |
| OTP code | — | Yes (always) | Instant |
| Welcome after signup | — | Yes | Instant |
| New job matches my eligibility | Yes | Yes | Push instant (max 3/day, then grouped); email as daily digest at 8:00 AM IST |
| Saved job closing soon | Yes | Yes | 3 days and 1 day before last date, 9:00 AM IST |
| Profile incomplete reminder | Yes | Yes | 2 and 7 days after signup if not complete |
| Admin broadcast | Yes | Optional | When admin sends |

**Rules**

- Device tokens registered via `POST /devices` with platform and FCM token; removed on logout or when FCM reports them invalid.
- In-app notification inbox (list + unread count) backed by Laravel database notifications, so push is never the only record.
- Push payload carries a deep link (`app://jobs/{slug}`) that opens the job in the app.
- Every marketing-type email has a one-click unsubscribe link.
- Quiet hours: no push between 10:00 PM and 7:00 AM IST; held and sent at 7:00 AM.
- Web push: not in phase 1.

## 8. Admin panel (Laravel Blade)

The admin panel lives at `/admin` in the Laravel app, built with Blade, Tailwind and Alpine.js, with server-side tables (search, sort, filter, paginate). Only Super Admins exist in phase 1, but use a `role` column so editors can be added later without a rewrite.

**Modules**

1. **Dashboard:** total candidates, new signups (today / 7 days / 30 days), onboarding completion %, active jobs, jobs closing this week, top saved jobs, email/push sent today and failures.
2. **Jobs:** list with filters (status, organisation, type, last date), create/edit form with all fields from section 6, rich text editor (TinyMCE or Trix), duplicate job, preview, publish/unpublish, mark featured, bulk actions (publish, archive, delete).
3. **CSV import:** download template → upload CSV → preview with row-level validation errors → confirm import → runs as queued job → result report (created, updated, failed rows downloadable). Match on `advertisement_no + organisation` to update instead of duplicating. Multi-value fields (degrees, states, roles) separated by `|`. Imported jobs land as draft unless "publish on import" is ticked.
4. **Master data:** organisations (name, type, logo, website, state), organisation types, states & cities, qualification levels, degrees, specialisations, job roles, skills, certifications, categories with default age relaxations.
5. **Candidates:** list with filters (signup date, state, degree, onboarding status), view full profile, download resume, see matched and saved jobs, block/unblock, delete. Export list to CSV.
6. **Notifications:** send a broadcast push/email to all or a filtered segment (state, degree, role); history with delivery counts.
7. **Ads:** turn ad slots on/off per placement; store AdSense/AdMob unit IDs; app reads them from `/config`.
8. **Settings:** site name, logo, SMTP test email, social links, static pages (About, Privacy, Terms, Contact, Disclaimer) with a simple editor, robots/sitemap regenerate.
9. **Admin account & security:** profile, change password, TOTP 2FA, activity log of every create/update/delete (`spatie/laravel-activitylog`), login throttling.

## 9. Web SEO

Every public page must render full HTML on the server, because organic Google traffic is the main acquisition channel.

**Rendering**

- All public pages are rendered server-side in Blade by the web app from API data; no indexable content depends on client-side JavaScript.
- Job, hub and listing pages are cached in the web app's Redis for 10 minutes and purged on demand when the API calls the web app's `POST /internal/cache/purge` (signed secret) on job publish, edit or expiry.
- Logged-in pages (profile, saved, matches): server-rendered with the user's token, `noindex`.

**URL structure**

- `/jobs/{slug}` e.g. `/jobs/isro-scientist-engineer-sc-computer-science-2026`
- `/organisations/{slug}`, `/states/{slug}`, `/qualifications/{slug}` (e.g. `/qualifications/btech-cse`), `/roles/{slug}`, `/organisation-types/{slug}` (e.g. `/organisation-types/bank`)
- Slugs never change after publish; if a title changes, the old slug 301-redirects.

**On-page**

- Unique `<title>` and meta description per page (auto template: "{Title} – {Vacancies} Posts, Last Date {date}").
- `JobPosting` JSON-LD on every job (title, description, datePosted, validThrough, hiringOrganization, jobLocation, employmentType, baseSalary when known), plus `BreadcrumbList` and `Organization`.
- Open Graph + Twitter cards with a share image generated per job by the API on publish (Intervention Image) and served from public storage.
- Canonical URLs; expired jobs stay live with an "Expired" banner and related active jobs (they keep ranking), and `validThrough` in the past.
- Internal links: breadcrumbs, related jobs, organisation and state hub pages.

**Technical**

- XML sitemaps (jobs split by month, hubs, static pages) built by the web app from the API's sitemap endpoints, auto-updated; `robots.txt`.
- Core Web Vitals targets: LCP < 2.5 s, CLS < 0.1, INP < 200 ms on mobile 4G. Vite-built minified CSS/JS, responsive images with `srcset` and lazy loading, self-hosted fonts with `font-display: swap`, ad slots with reserved height so they don't shift layout.
- Google Search Console + GA4 set up at launch.
- Optional: Google Indexing API ping on publish (JobPosting is a supported type).

## 10. Ads

The product is free; revenue comes from Google AdSense on web and AdMob in the app. Ads must not hurt SEO or block the main action.

| Placement | Web (AdSense) | App (AdMob) |
| --- | --- | --- |
| Job listing | In-feed ad every 8 cards | Native ad every 8 cards |
| Job detail | One unit after the summary, one before related jobs | Banner at bottom of detail screen |
| Home | One leaderboard below hero | Banner below "Jobs for you" |
| Interstitial | Never | Max once per session, not on first launch, never before "Apply" |

- No ads on login, onboarding, profile or settings screens.
- Ad unit IDs and on/off switches come from the admin Ads module via `/api/v1/config`.
- Cookie/consent banner on web; App Tracking Transparency prompt on iOS before personalised ads.

## 11. Data model outline

Main tables only; timestamps and soft deletes on every user-facing table. Many-to-many links use pivot tables named `job_degree`, `job_state`, etc.

| Table | Key columns |
| --- | --- |
| `users` | id, name, email (unique), email\_verified\_at, avatar, onboarding\_completed\_at, onboarding\_step, status, last\_login\_at |
| `social_accounts` | user\_id, provider (google/apple), provider\_user\_id, email |
| `email_otps` | email, code\_hash, expires\_at, attempts, sent\_count, ip |
| `candidate_profiles` | user\_id, dob, gender, mobile, domicile\_state\_id, city\_id, category\_id, is\_pwbd, pwbd\_type, is\_ex\_serviceman, total\_experience\_months, open\_to\_all\_india, typing\_speed\_en, typing\_speed\_hi, completion\_percent |
| `candidate_educations` | user\_id, level, degree\_id, specialisation\_id, institution, passing\_year, score, score\_type (percent/cgpa), status |
| `candidate_experiences` | user\_id, organisation, title, from, to, is\_current |
| `candidate_skills` / `candidate_certifications` | user\_id, skill\_id / certification\_id |
| `candidate_preferences` | user\_id, state\_ids, org\_type\_ids, job\_role\_ids (pivot tables) |
| `resumes` | user\_id, path, original\_name, mime, size |
| `organisations` | name, slug, organisation\_type\_id, state\_id, logo, website |
| `jobs` | title, slug, organisation\_id, department, advt\_no, total\_vacancies, pay\_scale, salary\_min, salary\_max, start\_date, last\_date, exam\_date\_text, fee\_text, min\_age, max\_age, age\_cutoff\_date, min\_percent, final\_year\_allowed, min\_experience\_months, eligibility\_html, selection\_html, how\_to\_apply\_html, notification\_url, apply\_url, meta\_title, meta\_description, status, is\_featured, published\_at |
| `job_posts` | job\_id, post\_name, vacancies, category\_split (json) |
| Job pivots | `job_degree`, `job_specialisation`, `job_state` (location), `job_domicile_state`, `job_role`, `job_certification` |
| `category_relaxations` | category\_id, years (default); `job_age_relaxations` to override per job |
| `job_matches` | user\_id, job\_id, score, matched\_at (unique user+job) |
| `saved_jobs` | user\_id, job\_id |
| `devices` | user\_id, platform, fcm\_token, device\_name, last\_seen\_at |
| `notification_settings` | user\_id, type, push (bool), email (bool) |
| `notifications` | Laravel default database notifications |
| Master tables | `states`, `cities`, `organisation_types`, `categories`, `qualification_levels`, `degrees`, `specialisations`, `job_roles`, `skills`, `certifications` |
| Admin | `admins`, `csv_imports` (file, status, totals, error\_report\_path), `broadcasts`, `settings`, `pages`, `ad_placements`, `activity_log` |

## 12. API outline (`/api/v1`)

Public endpoints work without a token; 🔒 endpoints need a Sanctum bearer token.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/email/request-otp` · `POST /auth/email/verify-otp` · `POST /auth/google` · `POST /auth/apple` · 🔒 `POST /auth/logout` · 🔒 `POST /auth/logout-all` |
| Me | 🔒 `GET /me` · 🔒 `DELETE /me` |
| Onboarding/profile | 🔒 `GET /profile` · 🔒 `PUT /profile/basic` · 🔒 `PUT /profile/category` · 🔒 `GET/POST/PUT/DELETE /profile/educations` · 🔒 `PUT /profile/skills` · 🔒 `GET/POST/PUT/DELETE /profile/experiences` · 🔒 `PUT /profile/preferences` · 🔒 `POST /profile/resume` · 🔒 `GET /profile/resume` (signed URL) · 🔒 `POST /profile/complete-onboarding` |
| Jobs | `GET /jobs` (search, filters, sort, page) · `GET /jobs/{slug}` (adds `eligibility` block when a token is sent) · `GET /jobs/{slug}/related` · `GET /home` (sections) |
| Matches | 🔒 `GET /me/matched-jobs` · 🔒 `GET /me/recommended-jobs` |
| Saved | 🔒 `GET /me/saved-jobs` · 🔒 `POST /jobs/{id}/save` · 🔒 `DELETE /jobs/{id}/save` |
| Notifications | 🔒 `POST /devices` · 🔒 `DELETE /devices/{token}` · 🔒 `GET /notifications` · 🔒 `POST /notifications/read` · 🔒 `GET/PUT /notification-settings` |
| Lookups (cached) | `GET /lookups` (all master lists in one call, with version hash) · `GET /organisations` · `GET /organisations/{slug}` · `GET /states` |
| SEO helpers (for the web app) | `GET /seo/sitemap/jobs?month=` · `GET /seo/slugs` |
| App config | `GET /config` (ad units, min app version, force-update flag, support email) |

Cache purge: when a job is published, edited or expires, the API calls the web app's `POST /internal/cache/purge` with a signed secret and the affected URLs.

## 13. Design direction & screens

The look follows [peppi.ai](https://peppi.ai): warm, friendly and modern rather than the cluttered style of typical sarkari-job sites. Build one design system and use it on web and app.

**Taken from the reference**

- Primary accent: warm coral, `#FF6B5A` (peppi.ai's theme colour); neutrals for text and backgrounds; green for "Eligible", amber for "Closing soon", red for "Expired".
- Big, friendly headlines with one emphasised word in italic accent (e.g. "Government IT jobs, *matched to you.*").
- Generous white space, rounded cards (12–16 px radius), soft borders, light shadows.
- Phone mockups on the landing page showing the app; trust row under the hero ("Free forever · Verified official links · Daily updates").
- Short, plain, human copy; clear primary buttons; sticky header with one main CTA ("Find my jobs").
- Light and dark mode.

**Design tokens:** colours, type scale, spacing (4 px grid), radius and shadows defined once (Tailwind config on web, a theme file in the app) so both clients match.

**Web pages:** Home/landing · Job search/list · Job detail · Organisation page · State / qualification / role / org-type hub pages · Login (email → code, Google, Apple) · Onboarding (7 steps) · Jobs for you · Saved jobs · Profile · Notification settings · Static pages (About, Privacy, Terms, Disclaimer, Contact) · 404.

**App screens:** Splash · Intro (3 slides, first launch) · Login · OTP · Onboarding (7 steps) · Home (Jobs for you, latest, closing soon) · Search + filters (bottom sheet) · Job detail · Saved · Notifications inbox · Profile + edit sections · Settings (notifications, logout, delete account, privacy, terms). Bottom tabs: Home, Search, Saved, Profile.

**Accessibility:** WCAG 2.1 AA contrast, minimum 44 px tap targets, labels on every input, screen-reader labels on icons.

## 14. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | API p95 < 300 ms for list/detail; job list cached in Redis 5 min; lookups cached and versioned |
| Scale | Sized for 10k users and \~5k active jobs on one VPS (suggested 4 vCPU, 8 GB RAM, 160 GB SSD) |
| Security | HTTPS only (Let's Encrypt), CORS limited to web domain, OTP and login throttling, hashed OTPs, resumes outside public folder and served via signed URLs, file type + size validation, admin 2FA, `.env` secrets never in git, OWASP top-10 checks |
| Privacy | Privacy policy and terms; consent at signup; in-app account deletion; data export of own profile on request (DPDP Act 2023 compliance) |
| Reliability | Supervisor keeps queue workers and Horizon running; failed jobs alerted to admin email; daily DB + storage backups kept 14 days off-server; tested restore |
| Monitoring | Laravel Telescope (staging only), Sentry for API, web and app crashes, uptime monitor on API and website |
| Environments | Local, staging, production; staging uses separate DB and FCM project |
| Mobile | Android 8+ and iOS 15+; OTA updates via Expo EAS Update for JS changes; force-update check from `/config` |
| Code quality | PSR-12 + Laravel Pint, ESLint + Prettier, Pest feature tests on auth, matching and CSV import; GitHub Actions CI |
| Store compliance | Sign in with Apple, account deletion, privacy labels / Data safety form, ATT prompt for ads, disclaimer that the app is not affiliated with any government body |

## 15. Build order, phase 2 & .md file breakdown

Build the API first, then the admin so real jobs exist, then web and app in parallel on the finished API.

**Phase 1 build order**

1. Laravel setup, DB schema, master data seeders, auth (OTP, Google, Apple), Sanctum.
2. Admin panel: auth, master data, jobs CRUD, CSV import.
3. Candidate profile API, resume upload, eligibility matching engine + tests.
4. Jobs API: list, search, filters, detail, saved jobs, recommendations.
5. Notifications: FCM, email templates, digests, settings.
6. Laravel web frontend: API client, design system, public SEO pages, auth, onboarding, logged-in pages.
7. React Native app: same features, push, deep links, AdMob.
8. Ads, analytics, Sentry, sitemaps, store listings, staging QA, launch.

**Phase 2 (later)**

WhatsApp alerts · apply on platform + department/recruiter accounts · auto-scraping job sources · resume parsing to auto-fill profile · admit cards, results, syllabus, exam calendar · mock tests · application tracker · Hindi and regional languages · web push · editor/moderator admin roles.

**Suggested .md files for Antigravity**

Generate one file per row from this document; each file should restate only the parts of this PRD it needs, so an agent can work from that file alone.

| File | Built from sections | Contents |
| --- | --- | --- |
| `00-overview.md` | 1, 2, 15 | Product summary, scope, roles, build order, conventions |
| `01-architecture.md` | 3, 14 | Stack, repo layout (`/api`, `/web`, `/mobile`), environments, VPS setup, non-functional rules |
| `02-database-schema.md` | 11 | All tables, columns, types, indexes, relations, seeders |
| `03-api-auth.md` | 4 | OTP, Google, Apple, linking, tokens, account deletion |
| `04-api-profile-onboarding.md` | 5 | Onboarding steps, validation rules, resume storage |
| `05-api-jobs-matching.md` | 6 | Job fields, search/filters, eligibility rules, scoring, saved jobs |
| `06-api-notifications.md` | 7 | Triggers, schedules, FCM, email templates, settings |
| `07-api-endpoints.md` | 12 | Full endpoint list with request/response examples |
| `08-admin-panel.md` | 8 | Every admin module, CSV template and import flow |
| `09-web-frontend.md` | 9, 10, 13 | Pages, routes, Blade components, ApiClient service, SEO, page cache + purge, AdSense, session auth flow |
| `10-mobile-react-native.md` | 10, 13 | Screens, navigation, auth, push + deep links, AdMob, store requirements |
| `11-design-system.md` | 13 | Tokens, components, screen list, peppi.ai reference notes |

**Open questions**

- Product name and domain (needed for slugs, emails, store listings).
- Who maintains master data like degree lists before launch?
- Apple Developer and Google Play accounts: under NGT or a new company?
