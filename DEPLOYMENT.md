# AGACIRO Website – Deployment Guide

This document lists common causes of deployment errors and what to change before going live.

---

## 1. Environment variables (backend)

The backend **requires** these in your host’s environment (e.g. Render, Railway, Heroku). If any are missing, the app can fail at startup or at runtime.

| Variable | Required | Notes |
|----------|----------|-------|
| `MONGO_URI` | **Yes** | MongoDB connection string (e.g. Atlas). |
| `JWT_SECRET` | **Yes** | Strong random string for JWT signing. |
| `PORT` | No | Often set by the host (e.g. Render). Fallback: `3000`. |
| `NODE_ENV` | **Yes** (prod) | Set to `production` in production. |
| `CLOUDINARY_CLOUD_NAME` | **Yes** (prod) | Needed when using Cloudinary for uploads. |
| `CLOUDINARY_API_KEY` | **Yes** (prod) | From Cloudinary dashboard. |
| `CLOUDINARY_API_SECRET` | **Yes** (prod) | From Cloudinary dashboard. |
| `SUPERADMIN_EMAIL` | No | Defaults to the existing seeded account email. Set this to choose the designated super admin. |
| `SUPERADMIN_PASSWORD` | Required for first seed | Password for creating a new super admin. Existing accounts keep their current password. There is no insecure default password for new accounts. |
| `SUPERADMIN_PHONE` | No | Optional phone number used when creating the super admin. |
| `FRONTEND_ORIGINS` | Recommended (prod) | Comma-separated exact frontend origins for CORS. `FRONTEND_URL` is also accepted for one origin. |
| `FRONTEND_URL` | Recommended | Frontend origin used to build staff invitation links (e.g. `https://agaciro.vercel.app`). |
| `SMTP_HOST` | Required for staff invitations, password resets, and order notifications | SMTP server hostname. |
| `SMTP_PORT` | No | SMTP port; defaults to `587` (`465` implies secure TLS). |
| `SMTP_SECURE` | No | Set `true` for implicit TLS when required by the provider. |
| `SMTP_USER` | Required for staff invitations, password resets, and order notifications | SMTP account username. |
| `SMTP_PASS` | Required for staff invitations, password resets, and order notifications | SMTP account password or app password. |
| `SMTP_FROM` | Required for staff invitations, password resets, and order notifications | Verified sender address, e.g. `Agaciro Shop <no-reply@example.com>`. |

**Common mistakes:**
- `.env` only on your machine → set the same variables in the host’s “Environment” / “Config vars”.
- `NODE_ENV` not set to `production` → uploads and CORS may behave like in dev.
- `MONGO_URI` typo or IP not whitelisted in MongoDB Atlas → “MongoServerError” / connection timeout.

---

## 2. Image uploads in production (Cloudinary vs local)

- In production the app uses **Cloudinary** when `NODE_ENV=production` and `CLOUDINARY_*` are set.
- On platforms like **Render** or **Heroku** the filesystem is **ephemeral**: anything in `uploads/` is lost on restart. You must use Cloudinary (or another external storage) in production.
- If `CLOUDINARY_*` are missing in production, the code falls back to local disk; uploads will disappear after a redeploy or restart.

**What to do:**  
- Set `NODE_ENV=production` and all `CLOUDINARY_*` variables in the production environment.  
- Ensure the code paths for “Cloudinary” vs “local” are correct (see code changes in this repo).

---

## 3. CORS

- Backend CORS must include the **exact** frontend URL (scheme + host, no trailing slash), e.g. `https://agaciro.vercel.app`.
- A placeholder like `https://yourdomain.com` will block real requests.
- `http://localhost:5173` and `http://localhost:3000` are only for local development.

**What to do:**  
- Set `FRONTEND_ORIGINS` in the backend’s production environment to your frontend origin(s), separated by commas. `FRONTEND_URL` is supported for one origin.
- Local development accepts localhost and private Wi-Fi network origins; production uses only configured origins.

---

## 4. Frontend API base URL and secure sessions

- Authentication uses an HTTP-only, six-hour session cookie; JavaScript cannot read or persist the session credential.
- Production frontend requests use the same origin and `vercel.json` proxies `/api/*` to `https://agaciro.onrender.com`. This avoids third-party cookie blocking on mobile browsers.
- If the API host changes, update the `/api/*` rewrite in `vercel.json`. `VITE_API_BASE_URL` can override the frontend API origin when a same-site proxy is configured.
- In development, the API uses the current page hostname on port `3000`, so a phone on the same Wi-Fi can reach the laptop-hosted API.

**What to do:**  
- Keep the backend URL in `vercel.json` current. For another frontend host, configure an equivalent same-origin `/api/*` proxy and point the frontend at that origin.

---

## 5. Frontend (Vite/React) – SPA routing

- The app uses client-side routing (`/login`, `/products`, `/admin/dashboard`, etc.).
- If the server returns 404 for those paths instead of `index.html`, refreshes or direct links will fail.

**What to do (examples):**

- **Vercel:** the included `vercel.json` proxies `/api/*` to the backend and sends other paths to `index.html`:
  ```json
  {
    "rewrites": [
      { "source": "/api/:path*", "destination": "https://agaciro.onrender.com/api/:path*" },
      { "source": "/(.*)", "destination": "/index.html" }
    ]
  }
  ```
- **Netlify:** add `public/_redirects` or `netlify.toml`:
  ```
  /*    /index.html   200
  ```

---

## 6. Backend entry and `uploads` in production

- `package.json` `start` runs `node server.js` (correct).
- `app.use('/uploads', express.static(...))` serves local files from `uploads/`. In production with Cloudinary, image URLs are Cloudinary URLs, so `/uploads` is only for default images.

**What to do:**  
- Ensure `uploads/default/` (and any default images) are committed and deployed with the backend, or that default image URLs are absolute (e.g. from Cloudinary or a CDN).  
- If the host builds from a clean checkout, `uploads/products/` should not be required at runtime when using Cloudinary.

---

## 7. MongoDB and `mongoose` options

- `useNewUrlParser` and `useUnifiedTopology` are no longer needed in recent Mongoose versions (they are defaults). They are harmless to keep.

**What to do:**  
- Ensure `MONGO_URI` uses the correct scheme (`mongodb+srv://` for Atlas) and that the Atlas project allows connections from your host’s IP (or `0.0.0.0/0` for “any” during setup).

---

## 8. `sharp` and native dependencies

- `sharp` uses native binaries. Some hosts (e.g. Render) support it; others may need extra build steps.

**What to do:**  
- If you see `sharp`-related errors on deploy, check the host’s docs for Node/native addons.  
- In production with Cloudinary, `sharp` is mainly used when you *don’t* use `multer-storage-cloudinary` for a given upload path; the code changes ensure we avoid `fs.unlink` on Cloudinary URLs and handle local vs Cloudinary correctly.

---

## 9. Security and secrets

- Never commit `.env` or real secrets. Use `.env.example` as a template and set real values only in the host.
- Set a strong `SUPERADMIN_PASSWORD` when creating the initial super admin; no default password is used.
- The seeded account is promoted to super admin on startup. It can invite existing customer accounts; SMTP sends a one-time setup link that expires after 24 hours. The recipient verifies their current password before choosing a strong replacement and activating staff access.
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` to enable staff invitations, password resets, and customer order emails. `FRONTEND_URL` is used for invitation and password-reset links.
- Registration creates customer accounts. Staff access begins only after an invite is accepted. Customers and pending staff can browse `/shop`; its API response never includes quantities.
- Login sessions use HTTP-only cookies and expire after six hours. Stock changes and product creation, editing, and removal record the acting account; new-product history also records the initial seller when opening stock is entered.
- Customer orders are created as pending and do not reduce stock at checkout. When a manager or admin accepts an order, stock is checked and reserved; cancelling an accepted order restores stock. Replica-set or Atlas MongoDB uses transactions for stock reservation, restoration, and history. Standalone local MongoDB uses guarded writes with compensating stock updates.
- Payment is arranged manually with the shop. The app records whether staff confirmed payment; it does not process mobile-money or card payments.
- Password reset links use the configured SMTP service, expire after 30 minutes, and invalidate existing sessions when used.
- Use strong, random `JWT_SECRET`.

---

## 10. Build and start commands

**Backend (e.g. Render):**
- Build: (none, or `npm install` if the host runs it).
- Start: `npm start` (runs `node server.js`).
- Root directory: `backend` if the repo root contains both frontend and backend.

**Frontend (e.g. Vercel/Netlify):**
- Root: `Frontend` (or the folder that contains `package.json` and `vite.config.ts`).
- Build: `npm run build`.
- Publish: `dist` (Vite’s default output).

---

## Quick pre-deploy checklist

- [ ] Backend: `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `CLOUDINARY_*`, `FRONTEND_ORIGINS`, and `SUPERADMIN_PASSWORD` set in the host.
- [ ] Backend: SMTP settings set for order notifications, password resets, and staff invitations.
- [ ] Backend: `FRONTEND_URL` set to the deployed frontend for invitation and password-reset links.
- [ ] Backend: CORS `origin` includes the real `FRONTEND_URL` (no `yourdomain.com`).
- [ ] Frontend: the `/api/*` rewrite in `vercel.json` targets the deployed backend; backend CORS allows the exact frontend origin.
- [ ] Frontend: SPA redirect/rewrite so `/*` → `index.html`.
- [ ] MongoDB Atlas: network access allows the host’s IP (or 0.0.0.0/0 for testing).
- [ ] Cloudinary: `CLOUDINARY_*` from the correct Cloudinary project.
- [ ] Initial super admin password set securely; no default password is used.
- [ ] Smoke-check customer registration, sign-in, basket checkout, order tracking, manager processing/cancellation, stock restoration, and manual payment recording.
- [ ] Confirm automated MongoDB backups and test a restore before real customer orders are accepted.
