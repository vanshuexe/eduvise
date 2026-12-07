# Eduvise Global — Node.js Website

The approved V21 single-file website, converted into a production-ready Node.js app. The design, copy, logo watermark, founder section, student stories and event photos are preserved. The university gallery is now a country and state browser.

The original file is kept unchanged at `legacy/index.html`.

## What is included

- **Express + EJS website** — the page is split into maintainable partials instead of a 3.4 MB HTML file.
- **Extracted assets** — all 26 embedded image references (22 unique files) are now real files in `public/images`, and 23 style blocks are one stylesheet.
- **Working enquiry backend** — student, university partnership, Class 12 Board, CUET and career forms are validated server-side and stored in SQLite.
- **Owner dashboard with two-factor authentication** — password + TOTP authenticator code, CSRF protection, rate limiting, search/filter, status updates and CSV export.
- **Privacy notice** — `/privacy`, linked from the footer and consent copy.
- **Email notifications (optional)** — SMTP alert to the team and optional acknowledgement to the student.
- **Security baseline** — Helmet CSP, HSTS in production, HttpOnly sessions, login rate limiting, honeypot spam trap, parameterised SQL, escaped templates.
- **Tests** — `npm test` covers the public page, validation, storage, login, 2FA, status updates and CSV export.

## Requirements

- Node.js **24 or newer** (the app uses the built-in `node:sqlite` module).
- No external database server is required.

## Quick start

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run create-admin -- --email owner@example.com
npm start
```

Open:

- Website: `http://localhost:3000`
- Admin: `http://localhost:3000/admin/login`

`create-admin` asks for a password (minimum 12 characters), saves the bcrypt hash and TOTP secret to `.env`, and writes `admin-2fa.png`. Scan that QR code with Google Authenticator, Microsoft Authenticator, 1Password or Authy.

> Treat `.env` and `admin-2fa.png` as secrets. They are already in `.gitignore`.

### Replacing a lost authenticator

Run the setup again with `--force`, then delete and re-scan the new QR code:

```bash
npm run create-admin -- --email owner@example.com --force
```

## Project structure

```
server.js                 app entry point / graceful shutdown
src/
  app.js                  Express, Helmet, sessions, static assets, errors
  config.js               environment configuration
  db.js                   SQLite schema, enquiry queries, session store
  validation.js           Zod schemas and normalisation
  auth.js                 password, TOTP, CSRF and admin guards
  totp.js                 dependency-free TOTP implementation
  mailer.js               optional SMTP notifications
  whatsapp.js             prefilled WhatsApp hand-off messages
  routes/public.js        public pages + POST /api/enquiries
  routes/admin.js         login, 2FA, dashboard, CSV export
views/
  index.ejs               page shell
  partials/               header, hero, services, universities, … footer
  admin/                  login, 2FA, dashboard, enquiry detail
  privacy.ejs, error.ejs
public/
  css/styles.css          extracted site design
  css/admin.css           dashboard design
  js/main.js              navigation, gallery, tabs, forms
  images/                 extracted logos and photographs
scripts/
  create-admin.js         owner credentials + QR code
  convert-legacy.js       one-time HTML → EJS/asset converter
legacy/index.html         original V21 source (untouched)
data/                     SQLite database (created on first run, git-ignored)
test/app.test.js          integration tests
```

## Enquiry forms

All five forms post to `POST /api/enquiries` and are stored with a reference number, type, status and timestamp.

| Form | `type` | Stored in dashboard |
|---|---|---|
| Student admissions enquiry | `student` | Yes |
| Class 12 Board study material | `study_board` | Yes |
| CUET study material | `study_cuet` | Yes |
| University partnership | `partnership` | Yes |
| Careers / expression of interest | `career` | Yes |

After a successful submission the visitor sees a confirmation. Existing WhatsApp hand-off links remain available: the confirmation includes a "Continue on WhatsApp" link prefilled with the same details, so the workflow the owner already uses is preserved.

Protection included:

- Server-side validation and length limits (`zod`).
- Consent checkbox required on every form.
- 10 submissions per 15 minutes per IP by default.
- Hidden honeypot field; bot submissions are silently discarded.
- Same-origin check on the API.
- SQL parameters throughout.

Notifications are sent **after** the response, so a mail outage never loses an enquiry.

## Email notifications

Set these values in `.env` (or the hosting environment):

```ini
SMTP_HOST=smtp.yourprovider.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM=Eduvise Global <no-reply@eduviseglobal.in>
NOTIFY_EMAIL=Eduvise.Career@gmail.com
```

`SMTP_AUTO_REPLY=true` additionally emails the student. Leave it off until SPF/DKIM/DMARC are configured for the domain, otherwise messages may be marked as spam.

Without SMTP the site still works: submissions are stored in the dashboard.

## Database and backups

The university and scholarship directory is managed at `/admin/catalog`. Add countries and Indian states, then universities, courses, and scholarships. The public filters read these records from `/api/catalog`; course, fee, eligibility, and funding information appears only after it is entered. The country browser contains 360 distinct institution names extracted from the supplied 2027 TIE workbook, plus existing site records. Only names and countries were imported; B2B payout, commission, and payment terms are never published. The workbook has no India sheet, so India currently uses the two verified Indian university locations. Add more Indian institutions and their states in the admin panel. Keep admission and scholarship details current using official programme information.

The Google location section links to the supplied Business profile and provides map directions. To show live rating, review count, and available review excerpts, enable the Google Places API and set `GOOGLE_PLACES_API_KEY` and `GOOGLE_PLACE_ID` in the server environment. The key stays on the server; successful results refresh every hour. Until those values are provided, visitors can still open the Business profile to read reviews on Google.

- Default file: `data/eduvise.sqlite` (WAL mode), configurable with `DATABASE_PATH`.
- Sessions are stored in the same database, so logins survive restarts.
- Back up the `data/` directory regularly and **store backups outside the web root**.
- For a consistent backup, use SQLite's backup command or stop the app briefly before copying. Example: `sqlite3 data/eduvise.sqlite ".backup 'backup-2026-11-25.sqlite'"`.
- Test restoring a backup before launch.
- The privacy notice promises a 24-month retention period. Schedule `npm run prune-enquiries` monthly (add `--dry-run` to preview). Example cron line: `0 3 1 * * cd /app && npm run prune-enquiries >> prune.log 2>&1`.

## Deployment

### Vercel static frontend

This project can also be deployed as a static frontend with `npm run build:static` and the included `vercel.json`. No `.env` values are needed for this build. The generated `dist/` contains the homepage, privacy notice and public assets only; `.env` and `data/` stay in the local workspace and are excluded from deployment.

On the static site, enquiry forms open WhatsApp with the visitor's details prefilled for **+91 9707612678**. The visitor must review and tap Send. The static site does not store enquiries or serve the dynamic directory, live reviews, and owner dashboard. Use the persistent-server deployment below for those features.

### Render / Railway / similar

1. Push the project to a private Git repository.
2. Create a Node web service; build `npm ci`, start `npm start`.
3. Add the environment variables from `.env.example`. At minimum:
   - `NODE_ENV=production`
   - `SITE_URL=https://eduviseglobal.in`
   - `SESSION_SECRET` (48+ random bytes)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET`
   - `COOKIE_SECURE=true`
   - `TRUST_PROXY=1`
4. Attach a **persistent disk** mounted at `/app/data` (or set `DATABASE_PATH` to the mounted path). Without persistent storage the database is lost on redeploy.
5. Point the domain and `www` at the service, enable HTTPS, and redirect to one canonical host.

Run `npm run create-admin` locally to generate the three `ADMIN_*` values, then paste them into the hosting dashboard. Do not commit them.

### Docker

```bash
docker build -t eduvise-global .
docker run -d --name eduvise \
  -p 3000:3000 \
  --env-file .env \
  -v eduvise-data:/app/data \
  eduvise-global
```

The image runs as the non-root `node` user and exposes `/healthz` for health checks. Mount a volume at `/app/data`.

### VPS with Nginx

Proxy `127.0.0.1:3000`, terminate TLS with Let's Encrypt, set `TRUST_PROXY=1` and `COOKIE_SECURE=true`, and keep the Node process alive with `systemd` or PM2. Only expose ports 80/443 publicly; never expose the SQLite file.

## Environment reference

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default `3000`) |
| `SITE_URL` | Canonical public URL, used in emails and metadata |
| `SESSION_SECRET` | Signs session cookies; required in production |
| `ADMIN_EMAIL` | Owner login email |
| `ADMIN_PASSWORD_HASH` | bcrypt hash generated by `create-admin` |
| `ADMIN_TOTP_SECRET` | Base32 authenticator secret |
| `COOKIE_SECURE` | Set `true` behind HTTPS |
| `TRUST_PROXY` | `1` behind a reverse proxy / platform load balancer |
| `DATABASE_PATH` | SQLite file location |
| `WHATSAPP_NUMBER` | Number for public WhatsApp links |
| `GOOGLE_PLACES_API_KEY`, `GOOGLE_PLACE_ID` | Live Google rating, count, and review excerpts |
| `SMTP_*`, `NOTIFY_EMAIL` | Optional email delivery |
| `ENQUIRY_RATE_LIMIT`, `LOGIN_RATE_LIMIT` | Abuse limits |

## Scripts

```bash
npm start              # production server
npm run dev            # restart on file changes (Node --watch)
npm test               # integration tests
npm run create-admin   # owner password + TOTP + QR
npm run prune-enquiries # delete enquiries older than 24 months
npm run convert-legacy # regenerate views/assets from legacy/index.html
```

`convert-legacy` overwrites the generated partials and stylesheet. It is kept for reference only; after this conversion, edit the EJS partials directly.

## Security notes

- The dashboard is available only at `/admin/login` and is never linked publicly. It requires both the owner password and a TOTP code.
- Five wrong 2FA codes end the pending login; sessions expire after 8 hours and are regenerated on login.
- Admin POSTs require a per-session CSRF token.
- The CSP allows only same-origin scripts; inline event handlers were removed. Inline `style` attributes are still permitted because the approved design uses them.
- Error pages do not expose stack traces in production.
- Rate limits are in-memory per process. For multi-instance deployments, move limits to a shared store (e.g. Redis).

## Before launch checklist

1. Confirm every phone number, email address, university name, logo permission, student photo consent and social URL with the owner.
2. Confirm current representation and admission availability for institutions shown in the university browser.
3. Configure a production `SESSION_SECRET`, admin credentials and HTTPS; verify `/admin` is not discoverable or indexable.
4. Set up SMTP and test delivery to the owner's inbox, including spam placement.
5. Submit each of the five forms on mobile and desktop; confirm storage, dashboard visibility and WhatsApp hand-off.
6. Back up and restore the database once; confirm the process.
7. Add the final domain to `SITE_URL`, verify canonical URLs, favicon, Open Graph image and `robots` behaviour.
8. Publish the privacy notice with the owner-approved contact details and retention period.
9. Keep domain, hosting, database and admin accounts under the owner's ownership.

## Not included (recommended next phase)

- **Protected study-material library / PDF downloads.** The current forms register interest only. A file library needs authenticated or signed-link delivery so paid or private material is not publicly downloadable.
- **Automated WhatsApp Business API messaging.** Current behaviour is a prefilled `wa.me` hand-off plus stored enquiry; automated messages require a Meta/Twilio account and template approval.
- **Automated backups and uptime monitoring.** Configure these at the hosting level.
- **Privacy-friendly analytics.** If traffic reporting is needed, use a cookie-less tool and update the privacy notice.

## Likely running costs

Costs vary by provider and are the owner's decision. A small site like this typically needs:

- Hosting: free tier to roughly US$7–15/month for a small always-on instance with a persistent disk.
- Domain: already owned at GoDaddy; renewal only.
- Transactional email: free tiers are usually enough; paid plans start around US$10–15/month.
- Backups/monitoring: often included; external storage is a few dollars per month.
- Optional WhatsApp Business API: per-conversation pricing from Meta/Twilio.

No paid service is required to run the site locally or to store enquiries.
