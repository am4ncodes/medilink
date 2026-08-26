# MediLink Backend — Battle-Tested Architecture

> Omni_BioTech_2 Software · Non-invasive anemia screening platform
> Status: **running, curl-verified end-to-end** — every flow in this doc has a passing test.

---

## 0. The 3 AM rules (learned the hard way)

1. **Mock-first everything.** Every integration (Twilio, SendGrid, Stripe, Firebase) runs in MOCK
   mode with zero credentials and flips to LIVE the moment its env vars exist. Your demo must
   never die because someone forgot to share an API key. `GET /health` tells you exactly which
   mode each service is in.
2. **The client is never trusted.** Hemoglobin banding (No/Mild/Moderate/Severe) and flagging are
   computed server-side (`routes/screenings.js`). The frontend's copy is UX; the API is truth.
3. **If it touches PHI, it writes an audit row.** One `audit()` helper, called everywhere.
   HIPAA §164.312(b) wants who/what/when/from-where — we log exactly that.
4. **Rate-limit auth like you mean it.** Global 500/15min, login 20/15min, OTP 5/15min per IP
   *plus* 4 codes/hour per phone (shared clinic phones are real).
5. **Fail closed on secrets.** `config.js` throws if you boot production with a dev JWT secret.

---

## 1. Database schema (Prisma / SQLite → Postgres)

```
User ──┬── RefreshToken[]   (hashed, family-linked for theft detection)
       ├── OtpCode[]        (bcrypt-hashed codes, attempt counters)
       ├── Screening[]      (hb, level, confidence, region, flagged)
       ├── Appointment[]    (patient ↔ provider slot)
       ├── Payment[]        (Stripe refs)
       ├── Consent[]        (tos | hipaa_data_processing | image_analysis …)
       └── Notification[]   (outbox pattern: every SMS/email sent or mocked)

Provider ── Appointment[]
AuditLog               (actor, action, resource, ip, UA)  ← compliance backbone
```

Decisions that matter:

| Decision | Why |
|---|---|
| **Soft deletes** (`deletedAt`) | HIPAA retention vs. "right to disappear" — you need both |
| **Refresh tokens stored SHA-256 hashed** | A stolen DB dump ≠ stolen sessions |
| **Refresh token families** | Reuse of rotated token ⇒ revoke whole family (theft response) |
| **OTP bcrypt-hashed + attempts + TTL** | Plaintext OTP tables are how SMS auth gets pwned |
| **`Notification` as outbox** | Debugging "did the patient get the reminder?" becomes a SELECT |
| **Nullable email/phone on User** | OAuth-only and SMS-only users both fit one table |
| **CSV fields (`modes`) not join tables** | Hackathon pragmatism — normalize only what you query |

Migrate to Postgres by changing one line in `schema.prisma` + `DATABASE_URL`. Nothing else moves.

## 2. Auth architecture (dual-path)

```
Google path:  Client → Firebase Auth SDK → idToken → POST /auth/google
              Server validates token against Google Identity Toolkit → upsert User → JWT pair

SMS path:     POST /auth/otp/request {phone} ──► 6-digit code, bcrypt-hashed, 10-min TTL
                                              Twilio SMS (or [MOCK] log + devCode in dev)
              POST /auth/otp/verify {phone,code} ──► verify ≤5 attempts → auto-provision user
                                                     (passwordless signup = accessibility win)

Both paths return: { accessToken (JWT, 15 min), refreshToken (opaque, 30 d, rotating) }
```

Token management — the part most demos get wrong:
- Access tokens are **short** (15 min). They leak constantly (browser memory, logs).
- Refresh tokens are **long but rotating**: every refresh revokes the presented token and issues
  a new one from the same `family`.
- **Reuse detection:** presenting an already-rotated refresh token = it was copied = revoke the
  entire family instantly. Tested above — second reuse attempt returns `Invalid refresh token`.

```js
// middleware/auth.js — the whole guard is 10 lines
export async function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '') || null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch { res.status(401).json({ error: 'Invalid or expired token.' }); }
}
export const requireRole = (...roles) => (req,res,next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ error: `Requires role: ${roles}` });
```

## 3. API surface

| Route | Auth | Notes |
|---|---|---|
| `GET /health` | – | mode of every integration |
| `POST /auth/register` `/login` `/google` `/logout` `/me` | mixed | zod-validated |
| `POST /auth/otp/request` `/otp/verify` | rate-limited | dual limiters (IP + per-phone) |
| `POST /auth/token/refresh` | – | rotation + family revocation |
| `POST/GET/PATCH/DELETE /appointments…` | JWT | double-book guard (409), role-scoped reads, cancel-notifications |
| `POST /screenings` | JWT | server-side banding + flagging |
| `GET /screenings/mine` `/stats` | JWT/admin | IDOR-checked detail route |
| `GET /fhir/Patient/:id` `/fhir/Observation?patient=` | doctor/admin | LOINC 718-7 hemoglobin Observations |
| `POST /billing/checkout` `/billing/webhook` | JWT | Stripe Checkout via REST; mock completes flow keyless |

Error shape is uniform JSON `{error}`; `asyncH()` wrapper funnels every rejection into one handler
so demo-day 500s come back as clean JSON, never hung sockets.

## 4. Middleware stack (order matters)

```js
app.set('trust proxy', 1);          // correct IPs behind Render/Railway
app.use(helmet());                  // sane security headers in one line
app.use(cors({ origin: [FRONTEND_URL], credentials: true })); // strict allowlist — no * with PHI
app.use(express.json({limit:'1mb'}));                         // images stay client-side
app.use(rateLimit({ windowMs:15*60e3, max:500 }));            // global budget
// then routes, each adding its own stricter limiter (auth/otp/billing)
app.use(errorHandler);             // last: single JSON error funnel
```

## 5. Environment variables

Everything lives in `server/.env.example`, grouped core / DB / integrations.
**Blank integration keys = mock mode**, so `.env.example` doubles as working config.
Production hard requirements: `JWT_SECRET` (32+ random bytes), `DATABASE_URL` (Postgres),
`NODE_ENV=production` (kills `devCode` leakage and mock shortcuts).

## 6. Deployment checklist (`git clone` → live demo)

```bash
# Local (90 seconds)
cd server && npm install
cp .env.example .env
npx prisma db push && npm run db:seed
npm run dev                    # :3001, all integrations MOCK

# Deploy (Railway/Render/Fly — all fine)
# 1. Push repo; create service from server/, root dir = server
# 2. Add env: NODE_ENV=production, JWT_SECRET=$(openssl rand -hex 32),
#    DATABASE_URL=<Neon/Supabase postgres>, FRONTEND_URL=<vite deploy URL>
# 3. Build: npm install && npx prisma db push && node src/index.js
# 4. Flip live keys when ready: TWILIO_*, SENDGRID_API_KEY, STRIPE_SECRET_KEY, FIREBASE_API_KEY
#    (restart once; /health shows LIVE per service)
# 5. Stripe dashboard → webhook endpoint /billing/webhook (checkout.session.completed)
# 6. Smoke test: GET /health, register→login→scan→book, check AuditLog rows exist
# 7. Frontend: set VITE_API_TARGET to backend URL; Vite proxies /api/*
```

## 7. What separates this from amateur demos

- **Audit trail you can show judges**: `SELECT action, resource FROM AuditLog` after any click.
- **Reuse-detection story**: "we detect a stolen refresh token and nuke its whole session family."
- **FHIR endpoints with real LOINC codes** — interoperability isn't a slide, it's `curl`-able.
- **Mock-first integrations**: judges see full SMS/email/payment flows in server logs without keys.
- **Clinical logic server-side**: tamper the client all you want; severity bands can't be faked.
- **Accessibility as architecture**: SMS-only accounts (no smartphone needed) are first-class,
  because anemia screening targets populations where they aren't.

## Verified flows (this exact build)

register → login → refresh rotation → reuse rejected ·
SMS OTP to unknown phone → passwordless account created → wrong code rejected ·
Google bridge upserts user · screening hb 9.4 → "Moderate anemia" flagged, 13.1 → normal ·
patient blocked from admin stats (403) · booking creates Pending appointment + returns related
flagged screening context + mock SMS/email logged · double-booking returns 409 ·
FHIR Patient + Observation bundle (LOINC 718-7, g/dL) · Stripe mock checkout session issued ·
every step written to AuditLog.
