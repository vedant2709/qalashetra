# Deployment — Staging

Deploy order: **backend (Render) first**, then **frontend**. The frontend bakes
the backend URL into its build (`VITE_API_URL`), so the backend must exist first.

```
Branch:  development  →  staging  →  main (prod)
Staging: backend on Render   |   frontend TBD (local / Vercel / Render static)
Domain:  playarena.work (DNS on Namecheap)
```

---

## 1. Backend → Render (staging)

The repo ships `backend/render.yaml` (a Render Blueprint — that's the path the
Blueprint is pinned to). It defines BOTH services — the backend web service and
the frontend static site — each scoped by its own `rootDir` (`backend` /
`frontend`). Note: `rootDir` is always resolved from the repo root, so the
frontend service works even though the blueprint file lives in `backend/`.

1. **Render Dashboard → New → Blueprint**, connect the GitHub repo
   `vedant2709/qalashetra`, pick the `staging` branch. Render reads
   `backend/render.yaml` and creates `qalashetra-api-staging` (web) +
   `qalashetra-frontend-staging` (static).
2. **Set the secret env vars** (everything marked `sync: false`) in the Render
   dashboard — see the matrix below. `JWT_SECRET` / `CSRF_SECRET` are
   auto-generated; `NODE_ENV`, `SMTP_HOST/PORT/SECURE`, `EMAIL_FROM` are baked in.
3. Deploy. Health check is `GET /api/health` → `{ "status": "ok" }`.
4. (Optional) **Custom domain**: add `api-staging.qalashetra.playarena.work` in
   Render → Settings → Custom Domains, then add the CNAME it gives you at
   Namecheap. Using a subdomain of `playarena.work` keeps auth cookies same-site
   with the frontend.
5. **Seed the admin** once (from your laptop, pointing at the staging DB):
   `MONGO_URI=<staging> ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run seed:admin`

### Backend env vars (Render)

| Var | Value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | baked in — enables Secure + SameSite=None cookies |
| `MONGO_URI` | *(secret)* | staging MongoDB connection string |
| `JWT_SECRET` | *(auto)* | Render generates |
| `CSRF_SECRET` | *(auto)* | Render generates |
| `CLIENT_URL` | `https://<staging-frontend-url>` | canonical app URL; **used to build email verification links** |
| `CORS_ORIGINS` | *(optional)* | extra allowed origins, comma-separated (e.g. `http://localhost:5173`) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | *(secret)* | test keys for staging |
| `RAZORPAY_WEBHOOK_SECRET` | *(secret)* | must match the webhook you register (see §3) |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | *(secret)* | portfolio uploads |
| `EMAIL_FROM` | `Qalashetra <no-reply@playarena.work>` | baked in |
| `RESEND_API_KEY` | *(secret)* | Resend API key (resend.com → API Keys) |

> **Free plan note:** free Render web services sleep after ~15 min idle and
> cold-start on the next request (~30s). Razorpay retries webhooks, so a paid
> booking still flips to paid — but upgrade to a paid instance for prod.

---

## 2. Frontend → Render static site (staging)

Defined in the same `backend/render.yaml` as `qalashetra-frontend-staging`
(`runtime: static`, build `npm run build`, publish `frontend/dist`). Render
static sites are CDN-served and don't sleep.

| Var | Value |
|---|---|
| `VITE_API_URL` | baked into the build, points at the backend (`https://qalashetra-api-staging.onrender.com`) — edit in `render.yaml` if the backend URL changes |

- **SPA routing** is handled two ways: the `routes` rewrite in `render.yaml`
  (for Render) and `frontend/vercel.json` (if ever hosted on Vercel). Both send
  unmatched paths to `index.html` so `/verify-email?token=…` resolves on a hard
  load.
- Once the frontend URL is known, set the backend's `CLIENT_URL` (and
  `CORS_ORIGINS` if needed) to it and redeploy the backend (env change only).

> **Same-site cookies:** give both services custom subdomains of
> `playarena.work` (e.g. `qalashetra-staging.playarena.work` +
> `api-staging.qalashetra.playarena.work`). The `*.onrender.com` defaults are
> cross-site (onrender.com is a public suffix), so the auth cookie would be
> third-party and blocked by Safari.

---

## 3. Razorpay webhook (staging)

1. Razorpay Dashboard → Settings → Webhooks → **Add New Webhook**.
2. URL: `https://<backend-url>/api/payments/webhook`
3. Secret: a strong string — put the **same** string in Render as
   `RAZORPAY_WEBHOOK_SECRET`.
4. Active events: `payment.captured` (and optionally `order.paid`).

---

## 4. Email deliverability (Resend + Namecheap DNS)

Email is sent via **Resend** (HTTP API — no SMTP, no IP allowlisting, works from
Render out of the box). Setup:

1. resend.com → **Domains → Add Domain** → `playarena.work`.
2. Add the DNS records Resend shows (DKIM `TXT`, an SPF `TXT` + `MX` on the
   `send.` sending subdomain, and a DMARC `TXT`) at **Namecheap**. Resend's SPF
   lives on the `send.playarena.work` subdomain, so it doesn't collide with the
   root SPF.
3. resend.com → **API Keys → Create** → set as `RESEND_API_KEY` (Render + local `.env`).
4. `EMAIL_FROM=Qalashetra <no-reply@playarena.work>`.

Verify delivery any time with: `npm run test:email -- you@example.com`.

---

## Promote to production

Merge `staging → main`. Duplicate the Render service (or add a prod blueprint on
the `main` branch) with prod URLs/keys: `qalashetra.playarena.work` (frontend) +
`api.qalashetra.playarena.work` (backend), live Razorpay keys, and the prod
`CLIENT_URL`.
