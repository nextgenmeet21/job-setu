# Job Setu — UI/UX Audit & Step 2 Fix Report

> **Updated after completing Step 2 items (1–6).** No git commits or pushes were performed.

## Documents Checked
- `docs/Govt IT Jobs Platform — PRD.md` (Oct 12, 2026)
- `docs/JobSetu_Web_features_and_modules.md`
- `docs/SCREEN_INVENTORY_AND_REQUIREMENTS.md`

### Actual Workspace Package Names
- `web` (`apps/web/package.json`)
- `admin` (`apps/admin/package.json`)
- `@job-setu/api` (`apps/api/package.json`)

---

## Document Conflicts (PRD vs `JobSetu_Web_features_and_modules.md` vs `SCREEN_INVENTORY_AND_REQUIREMENTS.md`)

| Area | `Govt IT Jobs Platform — PRD.md` | `JobSetu_Web_features_and_modules.md` | `SCREEN_INVENTORY_AND_REQUIREMENTS.md` / Code | Resolution |
| :--- | :--- | :--- | :--- | :--- |
| **Tech stack & cache purge** | §3, §9, §12: Laravel 12 + MySQL 8 + Sanctum + Blade + Redis/Horizon + `POST /internal/cache/purge` | Next.js 16 + Express 5 + MongoDB/Mongoose + httpOnly session cookie + `POST /api/revalidate` | Matches `web-features.md` | `web-features.md` & existing stack win |
| **Admin roles** | §2: Super Admin only | AD10: `Editor / Moderator` (phase 2) | `super_admin` and `editor` active (`moderator` removed) | Matches code |
| **Color palette & Dark mode** | §13: Coral `#FF6B5A` (peppi.ai) + Light & Dark mode | Not specified | Cobalt/Navy (`#2563EB` / `#0B192C`), Light mode only | **Approved:** Keep Cobalt/Navy; **Dark mode deferred** (known deviation from PRD §13) |
| **Notification inbox on web** | §13: Mobile app screen only | Not specified as a web page | Embedded inside `/settings/notifications` | **Approved:** Keep in `/settings/notifications` |
| **Extra web routes** | §13: Does not list `/features`, `/how-it-works`, `/dashboard/jobs`, `/dashboard/alerts`, `/dashboard/checklist` | Route table omits those routes | Present and active in `apps/web/src/app/` | Additive routes retained |
| **Build command** | N/A | Used `pnpm --filter @post-sync/<app> build` | Real names are `web`, `admin`, `@job-setu/api` | **Fixed** in `JobSetu_Web_features_and_modules.md` |

---

## Verified WCAG 2.1 AA Contrast Ratios

| Pair | Ratio | WCAG AA (4.5:1 normal text) | Action Taken |
| :--- | :--- | :--- | :--- |
| `#FFFFFF` on `#2563EB` | **5.17:1** | PASS | Kept |
| `#FFFFFF` on `#1D4ED8` | **6.70:1** | PASS | Kept |
| `#0B192C` on `#FFFFFF` | **17.65:1** | PASS | Kept |
| `#475569` on `#FFFFFF` | **7.58:1** | PASS | Kept |
| `#2563EB` on `#EFF6FF` | **4.75:1** | PASS | Kept |
| `#FFFFFF` on `#F97316` | **2.80:1** | **FAIL** | Replaced with **`#C2410C`** (`5.18:1`) |
| `#FFFFFF` on `#10B981` | **2.54:1** | **FAIL** | Replaced with **`#047857`** (`5.48:1`) |
| `#047857` on `#ECFDF5` | **5.21:1** | PASS | Used for emerald badges/text |
| `#C2410C` on `#FFF7ED` | **4.88:1** | PASS | Used for amber/orange badges/text |
| `#C2410C` on `#0B192C` (dark card icon in `HeroSection.tsx`) | **~3.3:1** | **FAIL** | Fixed to **`#FB923C`** (~7.9:1 on `#0B192C`) |

---

## Audit & Fix Status Table

| ID | Module / page | Requirement (PRD / doc section) | What exists now (file) | Severity | Status | Fix / Note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **UI-01** | Global theme (`web`, `admin`) | PRD §13: Coral `#FF6B5A` + Light/Dark mode | `apps/web/src/app/globals.css`, `apps/admin/src/app/globals.css` | **P1** | **Skipped (approved)** | Keeping Cobalt/Navy (`#2563EB` / `#0B192C`). **Dark mode deferred** (known deviation from PRD §13). |
| **UI-02** | W1 Home (`/`) | PRD §13 & `web-features.md` W1: `"Find my jobs"` CTA, trust row (`Free forever · Verified official links · Daily updates`), phone mockups, store badges | `apps/web/src/components/home/HeroSection.tsx`, `LanguageContext.tsx` | **P2** | **Partial (phone mockups & store badges Deferred, not approved)** | Primary CTA changed to **`"Find my jobs"`** and trust row updated & ordered verbatim to PRD §13 (`Free forever · Verified official links · Daily updates`). Layout kept. Phone mockups and app store badges are marked **Deferred, not approved**. |
| **UI-03** | W2 Search (`/jobs`) | `web-features.md` W2 / PRD §6: Keyword, all filters, last-date range, `"only eligible"`, 3 sorts, pagination, URL sync, mobile drawer, SSR | `apps/web/src/app/jobs/page.tsx`, `apps/web/src/features/jobs/components/JobsBrowser.tsx` | **P1** | **Fixed** | Moved `/jobs` onto `JobsBrowser` with server-rendered initial `jobs`, `lookups`, and `organisations`, URL-persisted filters (`window.history.replaceState`), mobile filter drawer (`Filters` dialog), all filters + last-date range + `only_eligible` (signed-in) + 3 sorts + pagination (`min-h-[44px]`), shimmer skeletons, org logo `JobCard`, and in-feed `AdSlot` every 8 cards. |
| **UI-04** | W3 Job Detail (`/jobs/[slug]`) | PRD §9: `{Title} – {Vacancies} Posts, Last Date {date}` meta title + canonical | `apps/web/src/app/jobs/[slug]/page.tsx` | **P1** | **Fixed** | Added `{vacancies} Posts, Last Date {last_date}` template and `alternates.canonical` in `generateMetadata`. |
| **UI-05** | W3 Job Detail (`/jobs/[slug]`) | PRD §6 / §13: WhatsApp + Copy Link share | `apps/web/src/features/jobs/components/JobDetailView.tsx` | **P1** | **Fixed** | Added explicit **WhatsApp (`https://wa.me/?text=...`)** and **Copy Link** buttons (`min-h-[44px]`). |
| **UI-06** | W6 Login & W11 Settings | PRD §9 / `web-features.md` W13: `noindex` on auth/logged-in pages | `apps/web/src/app/login/page.tsx`, `apps/web/src/app/settings/notifications/page.tsx` | **P1** | **Fixed** | Added `robots: { index: false, follow: false }` metadata to both routes. |
| **UI-07** | W13 Public SEO | PRD §9: Canonical URLs on hub, organisation, and static pages | `organisations/[slug]/page.tsx`, `states/[slug]/page.tsx`, `qualifications/[slug]/page.tsx`, `roles/[slug]/page.tsx`, `organisation-types/[slug]/page.tsx`, `StaticPageServer.tsx`, `jobs/page.tsx`, `jobs/[slug]/page.tsx` | **P1** | **Fixed** | Added `generateMetadata` with `alternates.canonical` to `/organisations/[slug]` and all 4 hub routes (static pages already emitted `alternates.canonical`). |
| **UI-08** | W3 JSON-LD | PRD §9: Server-rendered `JobPosting`, `BreadcrumbList`, `Organization` (single `BreadcrumbList`) | `apps/web/src/app/jobs/[slug]/page.tsx`, `JobDetailView.tsx` | **P2** | **Fixed** | Moved JSON-LD to a single server-rendered `@graph` (`JobPosting` + `Organization` + 1 `BreadcrumbList`) in `jobs/[slug]/page.tsx` and removed both duplicate client `<script>` blocks from `JobDetailView.tsx`. |
| **UI-09** | W6 Login (`/login`) | PRD §4 / §14: Apple Sign-In (App Store compliance) | `apps/web/src/features/auth/components/LoginPage.tsx` | **P0** | **Launch blocker (approved)** | Kept hidden until Apple Developer credentials (`NEXT_PUBLIC_APPLE_CLIENT_ID`) are configured. |
| **UI-10** | W6 Login (`/login`) & Consent (`/consent`) | PRD §14 / DPDP Act: Explicit consent at signup | `apps/web/src/features/auth/components/LoginPage.tsx`, `apps/web/src/features/auth/components/ConsentGatePage.tsx`, `apps/api/src/middleware/terms-consent.middleware.ts` | **P0** | **Fixed** | Replaced the `/login` checkbox with a one-time `/consent` gate (`termsAcceptedAt`, `termsVersion`, `POST /api/v1/me/consent`). API enforces `403 TERMS_CONSENT_REQUIRED` on protected candidate routes (never blocking guests or public job pages). Web API client redirects centrally to `/consent?returnTo=...` (same-site paths only), with Decline & Log Out. |
| **UI-11** | W10 Profile (`/profile`) | PRD §4 & §12: **Log out** and **Log out of all devices** | `auth.service.ts`, `SessionSecuritySection.tsx`, `CandidateProfilePage.tsx`, `apps/api/src/middleware/auth.middleware.ts` | **P0** | **Fixed (code-verified; live 2-device runtime test pending)** | Verified backend uses **opaque 64-hex DB-backed session tokens** checked via `sessionRepo.findActiveByTokenHash(tokenHash, currentTime)` on **every request** with no refresh token and no server-side cache — so `POST /api/v1/auth/logout-all` revokes all sessions with **0 ms server survival**. Live 2-session runtime test against live MongoDB not executed in this sandbox. |
| **UI-12** | W11 Notification Settings | PRD §7 / §13: Clarify push applies to mobile app | `apps/web/src/features/notifications/components/NotificationSettingsView.tsx` | **P1** | **Fixed** | Clarified Push applies to the mobile app (not web push), while Email applies on web and mobile. |
| **UI-13** | W13 Ads (`AdSlot.tsx`) | PRD §10: Home leaderboard below hero, 2 detail slots, in-feed every 8 cards, reserved height | `apps/web/src/app/page.tsx`, `JobDetailView.tsx`, `JobsBrowser.tsx`, `JobCard.tsx` | **P1** | **Fixed** | Home `AdSlot` below hero (`min-h-[90px]`), 2nd detail slot after summary, in-feed `AdSlot` after every 8 cards. |
| **UI-14** | Offline state | Gap 1D.6: Offline feedback | `apps/web/src/components/common/OfflineBanner.tsx`, `apps/web/src/app/layout.tsx` | **P2** | **Fixed** | Added non-intrusive `OfflineBanner`. |
| **UI-15** | Docs build commands | Build verification docs | `docs/JobSetu_Web_features_and_modules.md` | **P2** | **Fixed** | Replaced `@post-sync/<app>` with `web`, `admin`, and `@job-setu/api`. |
| **UI-16** | Contrast (`#F97316` / `#10B981` + dark cards) | PRD §13: WCAG 2.1 AA contrast | 17 `apps/web/src` files, 3 `apps/admin/src` files, `HeroSection.tsx` | **P0** | **Fixed** | Replaced failing `#10B981`/`#F97316` text & white-text fills with `#047857` / `#C2410C`; fixed `HeroSection.tsx:388` dark `#0B192C` card icon from `#C2410C` to **`#FB923C`**. |

---

## Not Verified
- **360 px, 768 px, and 1440 px browser checks** across guest, new candidate, onboarded candidate, and admin — no browser run performed in this step.
- **Live 2-session `logout-all` runtime test** against running API + MongoDB — code-verified (`0 ms` API survival, opaque DB-backed token checked on every request, no refresh endpoint), live HTTP test pending.
- **Lighthouse mobile metrics** (LCP < 2.5 s, CLS < 0.1, INP < 200 ms).
- **`next build` (not reported as passed):** Run locally outside sandbox:
  ```bash
  pnpm --filter web exec next build --webpack
  pnpm --filter admin exec next build --webpack
  ```
