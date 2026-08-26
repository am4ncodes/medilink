# MediLink — Non-Invasive Anemia Screening
*An Omni_BioTech_2 Software product.*

**Now with a real backend** (`server/`): Express + Prisma, dual auth (Google OAuth bridge + SMS OTP),
rotating refresh tokens with reuse detection, HIPAA-style audit logging, Twilio/SendGrid/Stripe/
Firebase integrations that run in MOCK mode with zero keys, and FHIR R4 clinical endpoints.
See **`server/ARCHITECTURE.md`** for the full design + deployment checklist.

```bash
# backend (terminal 1)
cd server && npm install && cp .env.example .env
npx prisma db push && npm run db:seed && npm run dev   # :3001

# frontend (terminal 2) — Vite proxies /api → :3001
npm run dev                                             # :5173
```

React + Vite healthcare platform. **Flagship feature:** needle-free anemia screening — the
smartphone camera analyzes the eyelid, nail beds or skin to estimate hemoglobin signals in ~30
seconds, built for mass screening of children and pregnant women. Appointments, provider
directory, billing, admin CMS etc. orbit around that core.

## Admin: screening program oversight

The admin console has a dedicated **Screenings** tab — total scans, average hemoglobin,
flagged-for-follow-up %, scans-per-day chart, severity mix and CSV export for program reporting.

## Flagship: /scan

- Region picker (lower eyelid / fingernail beds / skin crease) with framing guidance
- **Live camera capture** (getUserMedia) with viewfinder frame + shutter, graceful permission-denied fallback
- Photo upload and one-click sample image so anyone can try instantly
- Analysis pipeline extracts a color-pallor signal → estimated hemoglobin (g/dL), WHO-aligned
  severity band (none/mild/moderate/severe), confidence, next-step guidance
- Save results to health records, download a text report, full scan history in the patient portal

> Demo analysis uses color-signal estimation in place of clinical CV models. Production requires
> validated models, regulatory clearance (SaMD), accuracy studies and encrypted image handling.


## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build to dist/
```

## Demo accounts (one click on /login)

| Role    | Lands on   | Access                        |
|---------|------------|-------------------------------|
| patient | /patients  | Portal, booking, appointments |
| doctor  | /providers | Directory + booking           |
| admin   | /admin     | Users, revenue, CMS           |

Or register a real account at `/register`. Auth state persists in `localStorage`
(`medilink-user`), appointments in `medilink-appts`, profile in `medilink-profile`.

## Routes

Public: `/`, `/features`, `/pricing`, `/providers`, `/contact`,
`/login`, `/register`, `/forgot-password`, plus informational pages
(`/about`, `/services`, `/enterprises`, `/testimonials`, `/resources`, `/help`,
`/careers`, `/privacy`, `/terms`, `/hipaa`, `/gdpr`) rendered by `GenericPage`.

Protected: `/patients` (patient portal: overview · booking · records · prescriptions · profile),
`/appointments` (full CRUD + reschedule/cancel/ICS calendar sync/CSV export),
`/admin` (admin-only). Unknown routes → 404 page.

## Structure

```
src/
├── main.jsx                  # entry
├── App.jsx                   # routes, guards, providers, scroll restore
├── styles.css                # token-based design system (dark mode = .dark class flips CSS vars)
├── utils.js                  # fake API latency, validation, ICS/CSV download, slot engine
├── context/
│   ├── ToastContext.jsx      # toast notifications
│   ├── AuthContext.jsx       # login/register/reset/logout + roles
│   └── DataContext.jsx       # appointments CRUD, users, announcement banner, feature flags
├── components/
│   ├── Layout.jsx            # sticky nav, theme toggle, auth chip, live banner
│   ├── Footer.jsx
│   ├── ui.jsx                # Modal, Field, Tabs, Badge, Stars, Spinner, EmptyState, Breadcrumbs…
│   ├── ErrorBoundary.jsx     # crash recovery per route tree
│   └── RequireAuth.jsx       # role guard + access-denied screen
├── data/
│   ├── content.js            # features, info pages, admin analytics seeds
│   ├── providers.js          # provider directory seed (8 clinicians)
│   └── pricing.js            # plans + comparison matrix
└── pages/
    ├── Home.jsx              # hero, trust indicators, personas, CTAs
    ├── Features.jsx          # searchable/filterable capability map
    ├── Pricing.jsx           # monthly↔annual toggle, comparison table, checkout modal
    ├── Providers.jsx         # search/filter/sort directory + detail modal w/ slot booking & reviews
    ├── Patients.jsx          # portal: dashboard, date/time booking, records, refills, profile
    ├── Appointments.jsx      # upcoming/past/cancelled tabs, reschedule, cancel, ICS, CSV, notif log
    ├── Login/Register/ForgotPassword.jsx
    ├── Admin.jsx             # KPIs, charts, user mgmt, appointment oversight, revenue, CMS banner + flags
    ├── Contact.jsx           # validated form, FAQ accordion, rule-based chat widget
    ├── GenericPage.jsx, NotFound.jsx
```

## Backend hooks (where real services plug in)

- **API calls:** every mutation lives in `DataContext` (`addAppointment`,
  `rescheduleAppointment`, `cancelAppointment`, `toggleUserStatus`,
  `publishAnnouncement`) and auth in `AuthContext` — swap their `api()` bodies for `fetch()`.
- **Payments:** `Pricing.jsx → pay()` → create Stripe Checkout session server-side; confirm via webhook.
- **Notifications:** email/SMS confirmation lines are marked in `Patients.jsx`, `Providers.jsx`,
  `Appointments.jsx` (`POST /api/notify {channel:'email+sms'}`).
- **Identity:** replace demo login with OAuth/MFA server endpoints; `RequireAuth` already enforces roles client-side.
- **Chat:** `Contact.jsx → ChatWidget.reply()` → point at Intercom/Zendesk/websocket agent.
- **Availability:** `utils.js → slotsFor()` is deterministic placeholder logic → replace with provider schedule API.
- **Analytics:** `data/content.js → ADMIN_SEED` → aggregated reporting endpoints.

## Notes

Authentication, payments, notifications and clinical integrations are simulated frontend flows.
Production requires approved backend services, credentials, security controls, contracts and
regulatory validation. Not medical advice or an emergency service.
