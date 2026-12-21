# JobTrack – Internship Application Tracker

JobTrack is a full-stack MERN application that helps students and early-career developers keep track of the jobs and internships they apply to.

**Live demo:** https://jobtrack-ke2z.onrender.com. Log in with the demo account **`demo@jobtrack.dev` / `demo1234`** (5 sample applications), or register your own account. It runs on Render's free plan, so the first visit after a quiet period can take about 50 seconds to wake up.

![JobTrack dashboard](docs/screenshots/dashboard.png)

## The problem

When you apply to dozens of internships, the details end up spread across spreadsheets, email and memory: where you applied, when, what stage each one is at, and when to follow up. Follow-ups get missed and it is hard to see whether your applications are getting responses.

JobTrack puts all of this in one place, with a dashboard that shows where every application stands and which follow-ups are due.

## Features

- **User accounts**:
  - Register and log in with an email and password.
  - Every user has their own private list of applications.
- **Email reminders for follow-ups**:
  - JobTrack emails you **the day before** and **on the day** of each follow-up date, so the reminder reaches your phone.
  - Only applications still waiting on a reply (Applied or Interviewing) get reminders, and each reminder is sent only once.
  - You can turn reminders on or off, send yourself a test email, or check for due follow-ups right away.
- **Track applications**: company, role, status, location, job-posting link, stipend/salary, applied date, follow-up date and notes.
- **Status pipeline**: Wishlist → Applied → Interviewing → Offer / Rejected. You can change the status straight from a card.
- **Dashboard stats**: counts per status, **response rate** (share of submitted applications that got any response) and the number of **follow-ups due**. Click a stat to filter by that status.
- **Search, filter, sort and paginate**: debounced, case-insensitive search across company, role and location, plus status filter, sort order and server-side pagination.
- **Upcoming follow-ups panel**: lists every Applied or Interviewing application with a follow-up in the next 7 days, sorted by date. It loads from its own API route, so searching or filtering the main list never hides an upcoming follow-up.
- **Overdue follow-ups** are highlighted on the card.
- **Two layers of validation**:
  - The client gives instant per-field feedback.
  - The server validates every request with Joi, strips unknown fields and returns field-level error details. The form shows these errors next to the matching inputs.
- **Business rules enforced on the server**:
  - An application past "Wishlist" must have an applied date.
  - A follow-up date can't be before the applied date.
  - An applied date can't be in the future.
- **Error handling**: consistent JSON error format, 400 for bad ids and malformed JSON, 404 for unknown resources and routes, a friendly message plus a Retry button when the API is unreachable, and toast notifications.
- **Dark mode**: a toggle in the account menu. It follows the operating system setting until you choose, remembers your choice, and avoids a white flash when the page loads.
- **Responsive UI** with no UI framework, just plain CSS.

## Screenshots

| Login | Dashboard |
|---|---|
| ![Login page](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| **Search with "Clear filters"** | **Form validation** |
| ![Search and filters](docs/screenshots/filters.png) | ![Validation errors](docs/screenshots/validation.png) |
| **Account menu: dark mode and automatic reminders** | **Mobile view** |
| ![Account menu](docs/screenshots/account-menu.png) | <img src="docs/screenshots/mobile.png" alt="Mobile view" width="260"> |
| **Dark mode** | |
| ![Dark mode](docs/screenshots/dark-mode.png) | |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, plain CSS |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Authentication | JSON Web Tokens (httpOnly cookie), bcryptjs, express-rate-limit |
| Email reminders | Nodemailer (Gmail SMTP), node-cron |
| Validation | Joi (server), custom validators (client) |
| Security / logging | helmet, cors, cookie-parser, morgan |
| Testing | Jest, Supertest, mongodb-memory-server (API); Vitest, React Testing Library (UI) |

## Architecture

```
┌──────────────────────┐   /api (Vite proxy)  ┌───────────────────────────────────┐      ┌─────────┐
│ React (Vite)         │ ───────────────────▶ │ Express API                       │ ───▶ │ MongoDB │
│ components / hooks   │ ◀─────────────────── │ routes → validate → controllers   │ ◀─── │         │
└──────────────────────┘        JSON          │ → Mongoose model → error handler  │      └─────────┘
                                              └───────────────────────────────────┘
```

```
├── client/                      React frontend
│   └── src/
│       ├── api/client.js        fetch wrapper + ApiError (carries field-level details)
│       ├── context/             AuthContext (session state, login/register/logout)
│       ├── hooks/               useApplications (data loading, abort on change), useDebounce
│       ├── components/          AuthPage, Dashboard, UserMenu, StatsBar, Filters, ApplicationCard/List,
│       │                        ApplicationForm, Modal, Toast, Pagination
│       ├── utils/               constants, date formatting, client-side validation
│       └── __tests__/           Vitest + React Testing Library
├── server/                      Express API
│   ├── src/
│   │   ├── app.js               builds the Express app (imported by tests without starting a server)
│   │   ├── server.js            loads env, connects DB, starts HTTP server, graceful shutdown
│   │   ├── config/db.js         Mongoose connection
│   │   ├── models/              User and Application schemas
│   │   ├── validators/          Joi schemas + cross-field business rules
│   │   ├── middleware/          auth (requireAuth), validate, validateObjectId, notFound/errorHandler
│   │   ├── services/            mailer (Nodemailer), reminderService (finds due follow-ups, sends digests)
│   │   ├── jobs/                reminderJob (node-cron schedule)
│   │   ├── controllers/         request handlers
│   │   ├── routes/              route definitions
│   │   └── utils/               ApiError, token (JWT cookie), dates, seed script
│   └── tests/                   Jest + Supertest against an in-memory MongoDB
└── docker-compose.yml           optional local MongoDB
```

Key design decisions:

- **Sessions use a JWT in an httpOnly cookie**, so page JavaScript (and any injected script) can't read the token.
  - Passwords are hashed with bcrypt.
  - Login gives the same error for an unknown email and a wrong password, so attackers can't find out which emails are registered.
  - Login attempts are rate-limited.
- **Every query is scoped to the logged-in user.** Another user's application returns 404 (not 403), so ids can't be probed.
- **Reminders are reliable:**
  - An hourly job sends each user one email listing everything due today or tomorrow.
  - A reminder is marked as sent only after the email succeeds, so a failed send is retried on the next run.
  - Changing the follow-up date re-arms its reminders.
  - "Today" is calculated in the configured timezone (`REMINDER_TIMEZONE`).
  - Without SMTP settings, emails are printed in the API terminal, so the app runs with no email account.

- **`app.js` is separate from `server.js`**, so the tests exercise the real Express app and middleware against an in-memory database without opening a port.
- **Validation runs in layers.**
  - Joi checks the shape and types of each field.
  - `checkBusinessRules()` checks cross-field rules against the *final* state of the document. For a `PATCH`, that means the stored document merged with the patch, so sending only `{ status: "applied" }` can't get around the applied-date rule.
  - Mongoose schema constraints are the last line of defence.
- **Dates are calendar days.** `<input type="date">` sends `YYYY-MM-DD`, which is stored as UTC midnight and displayed in UTC, so a date never shifts by a day across timezones.
- **Stale responses can't overwrite fresh ones.** `useApplications` aborts the in-flight request whenever the filters change.

## REST API

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | API and database status |
| POST | `/auth/register` | Create an account (`name`, `email`, `password`) and log in |
| POST | `/auth/login` | Log in (sets the session cookie) |
| POST | `/auth/logout` | Log out |
| GET | `/auth/me` | Current user |
| PATCH | `/auth/me` | Update `name` or `emailReminders` |
| GET | `/notifications/status` | Whether email is configured |
| POST | `/notifications/test` | Send a test email to yourself |
| POST | `/notifications/check` | Run the reminder check now (for your account) |
| GET | `/applications` | List. Query: `status`, `search`, `sort` (`-createdAt`, `createdAt`, `-appliedDate`, `appliedDate`, `company`, `-company`), `page`, `limit` (≤100) |
| GET | `/applications/stats` | Counts by status, response rate, follow-ups due |
| GET | `/applications/upcoming?from=&to=` | Applied/Interviewing applications with a follow-up date in the range (max 31 days), sorted by date |
| GET | `/applications/:id` | Get one |
| POST | `/applications` | Create (`company`, `role` required) |
| PATCH | `/applications/:id` | Partial update |
| DELETE | `/applications/:id` | Delete (204) |

Every `/applications` and `/notifications` route requires login. Without it they return 401.

Successful responses look like `{ "data": ..., "pagination"?: ... }`. Errors look like this:

```json
{ "error": { "message": "Validation failed",
             "details": [{ "field": "role", "message": "role is required" }] } }
```

## Setup and installation

**Prerequisites:** Node.js 20+ and a MongoDB instance. Any of these works:
- MongoDB installed locally
- Docker, using `docker compose up -d`
- A free MongoDB Atlas cluster
- **No install at all:** `npm run db:local`. This runs MongoDB on port 27017 using the binary that `mongodb-memory-server` downloads. Data is kept in `server/.local-db`. Keep the terminal open while you use the app.

```bash
git clone <your-repo-url> jobtrack && cd jobtrack

# 1. Install dependencies for both apps
npm run install:all

# 2. Configure the API
cp server/.env.example server/.env      # set JWT_SECRET; edit MONGODB_URI if needed

# 3. (Optional) start MongoDB with Docker
docker compose up -d

# 4. (Optional) load sample data and a demo account
npm run seed          # demo login: demo@jobtrack.dev / demo1234
```

### Setting up email reminders (Gmail)

Without this step, reminder emails are printed in the API terminal instead of being sent.

1. Turn on **2-Step Verification** for your Google account.
2. Create an **App Password** at https://myaccount.google.com/apppasswords.
3. In `server/.env`, set:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=you@gmail.com
   SMTP_PASS=your16charapppassword
   MAIL_FROM=JobTrack <you@gmail.com>
   REMINDER_TIMEZONE=Asia/Kolkata
   ```
4. Restart the API, log in, open the account menu (top right) and click **Send me a test email**. It arrives on your phone through the Gmail app.

## Running the application

Open two terminals:

```bash
npm run dev:server    # API on http://localhost:5000
npm run dev:client    # UI  on http://localhost:5173
```

Then open http://localhost:5173. In development, Vite proxies `/api` to the Express server.

For a production build of the UI, run `npm run build --prefix client`. The output goes to `client/dist`.

## Deployment

The app is deployed as **one web service**. In production (`NODE_ENV=production`), Express serves the React build from `client/dist` as well as the API. Because the UI and the API share one origin, the login cookie is first-party, so CORS isn't needed and browsers that block third-party cookies (Safari) still work.

| Part | Service | Free tier |
|------|---------|-----------|
| Database | MongoDB Atlas (M0 cluster) | 512 MB |
| App (API + UI) | Render web service, defined in [`render.yaml`](render.yaml) | Sleeps after 15 min idle; the first request then takes about 50 s |
| Reminder emails | GitHub Actions, [`.github/workflows/reminders.yml`](.github/workflows/reminders.yml) | Runs at 9 AM, 2 PM and 7 PM IST |

**Why reminders don't run inside the web service:** a sleeping server can't run an hourly timer. So in production `DISABLE_REMINDER_JOB=true` turns the in-process job off, and a scheduled GitHub Actions workflow runs `npm run reminders` three times a day (9 AM, 2 PM and 7 PM IST). Each reminder is recorded when it is sent, so the extra runs never send duplicates. That one-shot script connects, sends the due reminders and exits. The account menu then says reminders are automatic and hides the "Send me a test email" and "Check for due follow-ups now" buttons: without email on the server, a manual check would mark reminders as sent that were never delivered.

### 1. MongoDB Atlas
1. Create a free **M0** cluster at https://cloud.mongodb.com.
2. **Database Access:** add a database user with a password.
3. **Network Access:** add `0.0.0.0/0`. Render and GitHub Actions don't have fixed IP addresses.
4. **Connect → Drivers:** copy the connection string and add a database name before the `?`, for example
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/jobtrack?retryWrites=true&w=majority`

### 2. Render
1. Push the repository to GitHub, then go to https://dashboard.render.com → **New → Blueprint** and pick the repository. Render reads `render.yaml`.
2. Fill in the values it asks for:
   - `MONGODB_URI`: the Atlas string from step 1.
   - `APP_URL`: the site address, e.g. `https://jobtrack-xxxx.onrender.com`. You can set it after the first deploy, once you know the address.
   - The `SMTP_*` and `MAIL_FROM` values (optional): the same Gmail App Password settings as in [Setting up email reminders](#setting-up-email-reminders-gmail).
   - `JWT_SECRET` is generated automatically.
3. Render runs `npm run build` (installs both packages and builds the UI) and then `npm start`. The health check is `/api/health`.

### 3. GitHub Actions (reminder emails)
In the GitHub repository go to **Settings → Secrets and variables → Actions** and add these secrets: `MONGODB_URI`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `APP_URL`.
To test it, open **Actions → Follow-up reminders → Run workflow**.
GitHub pauses scheduled workflows after 60 days without commits to the repository. Re-enable it from the Actions tab if that happens.

### Checking a production build locally
```bash
npm run build --prefix client
NODE_ENV=production npm start --prefix server   # serves the app on http://localhost:5000
```

## Testing

```bash
npm test              # runs both suites
```

- **API: 56 tests** (Jest + Supertest + mongodb-memory-server). They need no external database; the first run downloads a MongoDB binary.
  - Authentication:
    - Registration and validation; passwords are stored hashed; duplicate emails get a 409.
    - Login with a case-insensitive email; the same error for a wrong password and an unknown email.
    - Logout; missing, forged and expired tokens are rejected.
  - Data isolation: one user can never read, edit or delete another user's applications.
  - Reminders:
    - Today and tomorrow are included in one email; the same reminder is never sent twice.
    - Day-before, then day-of; reminders re-arm when the date changes.
    - Closed applications and users who turned reminders off are skipped; a failed send is retried.
    - The timezone is handled correctly, and user content is escaped in the HTML email.
  - Create, read, update and delete, with checks that each change is persisted in the database.
  - Required and invalid fields: status, URL, salary, future dates.
  - Cross-field rules on create and on partial update.
  - Unknown fields are stripped and malformed JSON is rejected.
  - Filtering, case-insensitive partial search, regex-safe search, sorting and pagination.
  - Invalid query parameters, 400 vs 404 for bad or unknown ids, stats on an empty database, health check, unknown routes.
- **UI: 29 tests** (Vitest + React Testing Library).
  - Login and registration validation, and server errors shown on the login form.
  - The dashboard opens after a successful login.
  - The "Clear filters" button appears only when a filter is active and resets every filter.
  - Dark mode follows the system setting until a choice is saved, and the choice persists.
  - The upcoming follow-ups panel: date range, status filtering, sorting and empty state; and on the full dashboard it keeps every follow-up while the main list is searched.
  - Client-side validation rules.
  - The form blocks invalid submits and sends a normalised payload.
  - The applied date is auto-filled when the status moves past Wishlist.
  - Server-side field errors are mapped back onto the form inputs.

Manual test checklist for the main workflows in the browser:
1. Register a new account, log out, and log in again.
2. Add an application with a follow-up date of tomorrow. In the account menu, click **Check for due follow-ups now**, and check that the email arrives (or is printed in the API terminal).
3. Add an application.
4. Edit it.
5. Change its status from the card.
6. Search, filter and sort.
7. Paginate.
8. Delete it.
9. Stop the API and check that the error panel and Retry button appear.

## Bugs found and fixed during development

- **API tests failed with `Missing required sub-document 'driver' in the client metadata document`.**
  - Cause: MongoDB Node driver 7 loads `os` with a dynamic `import()`, which Jest's VM sandbox rejects unless Node runs with `--experimental-vm-modules`. The driver silently swallowed that error and sent an empty client-metadata document, which MongoDB 8 rejects.
  - Fix: the `test` script now runs Jest with `--experimental-vm-modules`.
- **Partial updates could break a business rule.** A `PATCH { status: "applied" }` on a wishlist item that had no applied date would have passed validation on the request body alone. The rules now run against the stored document merged with the patch, and a test covers this case.
- **"Today" was rejected as a future date** for users east of UTC early in the morning, because `YYYY-MM-DD` parses as UTC midnight. Dates are now treated as calendar days with one day of tolerance, and displayed in UTC.
- **Search input was used as a regex.** Typing `.*` matched everything. User input is now escaped, and a test covers this case.
- **The reminder job crashed with `Cannot read properties of undefined`.**
  - Cause: applications created before user accounts were added had no `owner`, and the job tried to look one up.
  - Fix: the job now skips records with no owner, and a test covers this case.
- **Phone layout squeezed the filter dropdowns** into empty boxes beside the search field. Found while taking screenshots in a mobile viewport. On phones the search box now takes its own row.
- **The upcoming follow-ups panel hid follow-ups during a search.** It was built from the main list, which is filtered and paginated: searching "front" removed the Frigga Cloud follow-up from the panel while the stat tile still said 2. The panel now loads from `GET /api/applications/upcoming`, and a dashboard test that fails on the old version guards against it.

## Known limitations

- **No password reset or email verification yet.** A forgotten password can't be recovered from the app.
- **Reminders depend on a scheduler.** Locally, the job runs inside the API process, so a reminder is missed if the computer is off for the whole day before or the day of a follow-up. In the deployed version, GitHub Actions sends them instead, at 9 AM, 2 PM and 7 PM IST (see [Deployment](#deployment)). GitHub can start scheduled runs 10–30 minutes late.
- Reminders are sent by email only. Native push notifications would need the app deployed over HTTPS as a PWA.
- Delete uses the browser's `confirm()` dialog rather than a custom dialog, and there is no undo.
- Search uses a case-insensitive regex. That is fine for a personal-scale dataset but can't use an index. For large data, a MongoDB text or Atlas Search index would be better.
- There are no end-to-end browser tests (for example Playwright). The UI is covered by component tests and manual testing.

## AI development experience: Code0

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) during development:
- to understand the codebase
- to plan and build three features

Code0 works in two steps. It first writes a **plan** (context, approach and verification) that I approve. Then it implements the plan on a branch and runs the test command named in the plan.

I built JobTrack with two AI tools:
- **Code0** (the tool required by the assessment) for the four activities below.
- **Claude Code**, which helped write and review most of the codebase: the API, the React UI, the tests and the deployment setup. I also used it to review Code0's output: it ran the full test suite, checked the UI in a browser at desktop and phone sizes, and compared the code with the plan.

I reviewed every plan and every change before merging, ran the tests, and can explain each part of the implementation. The commit history keeps Code0's code and the review fixes in separate commits, so each change can be traced.

### Activity 1: Understanding the architecture and the reminder system

- **What I asked:**
  - "Explain the overall architecture of this MERN project."
  - "How does the reminder system decide which applications get a reminder email, and how does it avoid duplicates?"
- **How Code0 helped:** it read the code and explained the request flow, from the route through middleware to the controller and model. It then explained the reminder pipeline step by step:
  - "today" is worked out in `REMINDER_TIMEZONE`
  - the MongoDB filter (status, owner, date range, `remindersSent`)
  - reminders are marked with `$addToSet` only after the email succeeds
  - the `pre('save')` hook re-arms reminders when the date changes
  - the hourly cron job never runs twice at the same time
- **What I verified:** I compared each point with `reminderService.js`, `reminderJob.js` and the `Application` model. All of them were accurate. Code0 also pointed out on its own that missed runs are not caught up later, which matches the limitation listed in this README.
- **Outcome:** I understood the parts I needed to change safely, especially how the dashboard loads its data. That understanding helped in Activity 4.

### Activity 2: Component development, a "Clear filters" button

- **What I asked:** add a button that resets search, status and sort, and only appears when a filter is active.
- **How Code0 helped:**
  - It generated the `hasActiveFilter` check and the button in `Filters.jsx`.
  - It wrote two component tests: the button is hidden by default, and clicking it resets everything.
- **What I verified:**
  - I tried every filter type in the browser, and checked that clearing also returns to page 1.
  - I ran the full test suite.
  - The review found two gaps:
    - The default sort `'-createdAt'` was now written out in several files, so they could drift apart.
    - The tests only covered the case where all three filters were active at once.
- **Outcome:** the feature was merged. The default moved into a shared `DEFAULT_SORT` constant, and I added 3 tests for a single active filter.

### Activity 3: Planned feature, dark mode

- **What I asked:** a dark mode toggle in the account menu that follows the OS setting until the user chooses, remembers the choice, works on the login page and avoids a white flash on load.
- **How Code0 helped:**
  - Its plan was solid: a `ThemeContext`, a `data-theme` attribute on `<html>`, all colours moved to CSS variables, and a small script in `index.html` that sets the theme before React loads.
  - The implementation followed the plan.
  - It included 3 tests for system preference, saved choice and persistence.
- **What I verified:**
  - Code0's plan only allowed it to run its own test file (`Theme.test.jsx`). Running the **full** suite showed that an existing login test now crashed: that test rendered the app without the new `ThemeProvider`.
  - I checked every screen in dark mode, including the form errors, toasts, account menu and phone view. All were readable.
  - Saving the theme could throw an error when browser storage is blocked.
- **Outcome:** dark mode was merged, with the test fix and the storage fix in a separate commit.

### Activity 4: Reviewing a plan, the "Upcoming follow-ups" panel

- **What I asked:** a dashboard panel listing applications with a follow-up date in the next 7 days.
- **How Code0 helped:** it planned and built a clean component: correct 7-day range, only active statuses, sorted by date, an empty state, and 3 component tests.
- **What I verified:**
  - The plan said the panel would use "the applications already loaded by `useApplications`". That list is **filtered and paginated**, so I expected the panel to miss follow-ups.
  - I reproduced it in the browser. Searching "front" removed the Frigga Cloud follow-up (due tomorrow) from the panel, while the "Follow-ups due" tile still said 2.
  - Code0's own tests passed, because they test the component on its own, not the data it receives.
- **Outcome:**
  - I added a `GET /api/applications/upcoming` route with API tests (date range, statuses, owner isolation, validation). The panel now loads from it.
  - I added a dashboard test that reproduces the bug. I confirmed it **fails on Code0's version** and passes on the fix.
  - Code0's component and tests were kept unchanged.

### What I learned about working with Code0

- **It's fast and accurate at explaining code and scaffolding features.** The plan-then-approve flow makes its intent easy to review before any code changes.
- **Its verification is narrow by design.** Each plan names one test command, so it never saw the failure it caused in another test file. Always run the whole suite after an AI change.
- **Reviewing the plan is the cheapest place to catch design mistakes.** The follow-ups bug was visible in the plan's wording before any code was written. Code0's tests couldn't catch it, because they tested the component on its own.
