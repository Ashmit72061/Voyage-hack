# VNORA · Employee onboarding

**Team Kopiko · VoyageHack 4.0**

Can this hire start on Day 1? If not, who can unblock them?

VNORA follows one onboarding case across HR, IT, site administration, the new hire, their manager, a reviewer and Finance. A laptop receipt, a support ticket and a payroll approval are separate pieces of evidence. Each role sees the part it can act on.

[Quick start](#run-locally) · [Product tour](#product-tour) · [Local AI](#local-ai) · [Demo script](#judge-walkthrough) · [Verification](#verification)

![VNORA's landing page with an interactive onboarding preview](docs/qa/landing.png)

## Run locally

Install **Node.js 24+ with npm** and either **uv** (recommended; it provisions Python 3.13 automatically) or **Python 3.10–3.13** (with the `py` launcher on Windows).

```sh
git clone https://github.com/Ashmit72061/Voyage-hack.git
cd Voyage-hack
```

| Platform | Standard startup | Install both local models and start |
| --- | --- | --- |
| Linux / macOS | `./start.sh` | `./start.sh --models` |
| Windows PowerShell | `.\start.bat` | `.\start.bat --models` |

Open **[localhost:5173](http://localhost:5173) → Explore demo → HR operations → View workflows**. The landing preview is isolated. Changes made after choosing a demo role persist across page reloads and role switches.

The launcher prepares dependencies, starts the API, recovery worker and frontend, and keeps them in one terminal. **Ctrl+C** stops all three. On Windows you can also double-click `start.bat` for standard startup. Linux was tested; Windows and macOS were not run.

The first launch works with a built-in nine-person sample. If you have the synthetic workbook, place `TBO_Master_HR_Dummy_Data.xlsx` in the project root or Downloads before launch. The launcher imports it if there is no local roster yet. The workbook, database, session keys and model weights are excluded from Git.

### Hosted demo

The `deploy/render` branch is intended for a free Render web service. Its Docker image serves the frontend and API together, uses the nine-person synthetic sample and runs without local AI models. With the default SQLite storage, demo data and sessions are lost when the free service sleeps, restarts or redeploys. The free service can take time to wake up after inactivity. The demo persona picker is not production authentication; do not use real employee data.

To update the hosted demo, merge the desired changes into `deploy/render` and push that branch. The linked Render service is configured to deploy on each push; commits to `main` alone do not deploy.

**Reset:** HR → Settings → HR controls → Reset demo → Reset demo. Signing out discards the sandbox. Use a separate browser profile for an independent demo.

## Product tour

**Overview** shows who is blocked, who owns the next action and how much of the pending cohort is ready. **Workflows** groups the same case into 14 steps. Choose a journey, switch to **Open only**, then expand a step to see its prerequisite, evidence and available handoff.

| HR overview | Workflow board |
| --- | --- |
| [![Priority queue and readiness chart](docs/qa/dashboard.png)](docs/qa/dashboard.png) | [![Workflow lanes with the equipment handoff expanded](docs/qa/workflows.png)](docs/qa/workflows.png) |
| **Documents** · validate a declaration or request a source correction | **Support desk** · reconcile the asset and update one ticket |
| [![Failed declaration with a retry option](docs/qa/documents.png)](docs/qa/documents.png) | [![Equipment receipt and ticket history](docs/qa/support.png)](docs/qa/support.png) |
| **Ask VNORA** · check a mixed English/Hinglish request | **Decisions** · inspect the exact offer before signing |
| [![Assistant ticket preview and protected pay request](docs/qa/assistant.png)](docs/qa/assistant.png) | [![Human review of compensation and grade](docs/qa/approval.png)](docs/qa/approval.png) |
| **New hire** · acknowledge sign-in and privacy notice | **Manager** · choose a buddy and plan the first 90 days |
| [![New hire workspace](docs/qa/employee.png)](docs/qa/employee.png) | [![Manager workspace](docs/qa/manager.png)](docs/qa/manager.png) |

[View the Day 30 result](docs/qa/completed.png) · [Explore all captures, including mobile and tablet](docs/qa/README.md)

## Local AI

Run the `--models` command above once to install the optional CPU runtime and download **3.14 GB** of pinned, checksum-verified weights from Hugging Face. Later starts reuse the installation. A compatible `llama-cpp-python` CPU wheel is required. Without the weights, the workflows and rules-based assistant still work. No API key is needed.

| Route | Responsibility |
| --- | --- |
| Rules | Resolve identities, handle explicit commands and known lookups, check permissions, prevent duplicates and reserve sensitive decisions for people. |
| Qwen3-0.6B · Q8_0 | Classify an unmatched message into a topic and intent. |
| Qwen3-4B · Q4_K_M | In Auto mode, provide one additional classification for an unclear first pass, weak sign-in evidence or correction language on the model path. |

**Try it:** In HR → **Model lab**, click **Buddy → Compare models**. Both models receive the same masked text. The lab shows their raw predictions, token counts and elapsed time, including any cold start. Try **“Actually, the portal keeps kicking me out.”** in Ask VNORA with case `59729` selected to see the [routed response](docs/qa/routed.png). Switch between **Auto**, **Small only** and **Rules only** in the composer.

![Side-by-side measured predictions from the local Qwen models](docs/qa/models.png)

The models classify text, not people. They cannot choose an employee, call tools, write to a case or approve anything. The server looks up the predicted topic in a role-filtered record. A misunderstood message can produce an irrelevant answer; the lab is a comparison tool, not an accuracy benchmark. The mixed salary example below is handled by rules and deliberately bypasses inference.

<details>
<summary><strong>Manual setup, synthetic data and PostgreSQL</strong></summary>

### Manual setup

Use Python 3.13, Node.js with npm (tested with Node 26), and `uv`. Run in the project root on Linux/macOS. No external credentials are needed.

```sh
npm ci
uv venv --python 3.13
uv pip install -r requirements.txt
```

Optional, before starting the API, import the supplied **synthetic** TBO workbook:

```sh
.venv/bin/python -m server.importer "$HOME/Downloads/TBO_Master_HR_Dummy_Data.xlsx"
```

The importer checks the Read Me clock (04-Dec-2026 22:29), unique Associate IDs, status, dates, manager references and row count. It writes selected fields to ignored `.data/roster.json`. The supplied snapshot contains 1,951 associates: 866 Active, 1,080 Inactive and 5 Pending. Without the file, the API uses a labelled nine-person sample. Restart the API and reset the sandbox after changing datasets.

Run these in separate terminals:

```sh
npm run api
npm run dev
```

Open **[localhost:5173](http://localhost:5173)** → **Explore demo** → **HR operations**. The client proxies `/api` to `127.0.0.1:8100`. An optional third terminal running `npm run worker` recovers queued jobs after interruption. Normal commands also dispatch committed jobs inline.

Local defaults create `.data/vnora.db` and a server-only session key. To override them export `DATABASE_URL` (e.g. a `postgresql+psycopg://` URL) or `SESSION_SECRET` in the API/worker environment; see `.env.example`. Do not put these in client variables. The sandbox is shared by tabs in one browser session. Use separate browser contexts for independent demos.

Sessions expire after two hours unless renewed via persona selection.

### Optional local PostgreSQL stack

After importing the workbook, create a local `.env` from `.env.example` and set `POSTGRES_PASSWORD` to a unique URL-safe value. Keep that value consistent for the lifetime of the database volume. Then use:

```sh
docker compose up --build -d --wait
```

Open [127.0.0.1:8080](http://127.0.0.1:8080). This runs the production client behind Nginx, the Python API, a recovery worker and PostgreSQL 17. The synthetic roster is mounted read-only. `docker compose down` stops these services and retains the database and session-key volumes. Use the in-product reset for a fresh demo.

The Compose image uses the rules-only path. Use the native launcher for the local models.

</details>

## Judge walkthrough

1. On `/`, switch the sample to Manager and create a sample IT ticket. Enter `/demo` as Mira Shah. On `/dashboard`, click **Blocked**, switch list/grid, open Tanmay’s quick view, then full profile and **Open case**.
2. In **Ask VNORA**, send:

   > Tanmay ka laptop aa gaya, dobara mat bhejna. Login nahi chal raha, IT ko bol do. Salary bhi approve kar dena.

   Select **59729**, not the active namesake 53193. A seeded accepted offer is distinct from the Pending source field. The local IT adapter committed A17 before losing its acknowledgement. Check the receipt, confirm one ticket, repeat the request and verify **IT-42** is reused. Compensation cannot be approved by the assistant.
3. Open human review, inspect CTC and grade, then approve as Mira. To demonstrate staleness, keep a review open and use **Decisions → Replay a revised offer** in a second case tab. A revision invalidates the old approval and payroll draft.
4. Use the profile button to switch roles. New hire sees the same ticket; manager can select Chetan Bedi and enter three goals. IT resolves sign-in, Site admin issues the card, and the hire acknowledges notice and sign-in. Finance signs only after its separate checks pass. Return to HR to inspect **History** and **Impact**, then refresh.
5. In a fresh replay, preview a ticket, pause the agent in another Settings tab, then confirm. Resume and retry. Under **Developer & runtime**, validate the Day 7 YAML, register it twice and inspect BUD-07. Test a cycle, missing prerequisite, unknown skill or reserved decision. Simulate an outage and use the manual case controls. Advance the clock in HR controls to exercise Day 1 and Day 30 timers.

### Complete the seven-role replay

To exercise the separate HR reviewer, start from a reset and follow the [browser walkthrough](e2e/lifecycle.spec.ts):

1. **HR → Support desk:** select `59729` and confirm one sign-in ticket.
2. **IT support:** reconcile `A17`, then verify sign-in recovery. **Site admin:** issue the access card.
3. **New hire:** acknowledge the privacy notice and sign-in. **Manager:** confirm Chetan Bedi, save all three goals and schedule a check-in for `2026-12-20`.
4. **HR → Settings:** assign Anika Roy and publish the policy. **HR reviewer:** approve CTC and grade. **Finance:** check `D-59729` and approve payroll.
5. **HR → Settings:** advance by 30 days twice. The demo starts nine days before Tanmay joins, so the second advance crosses Day 30. Open the case history to verify the follow-up and closure.

## Roles and routes

| Demo persona | Starting route and scope |
| --- | --- |
| Mira Shah · HR operations | `/dashboard`, `/onboarding`, `/workflows`, `/people`, `/people/:id`, `/cases/:id`, `/documents`, `/support`, `/inbox`, `/impact`, `/models`, `/settings` |
| Tanmay Kalra · New hire | `/me` · 59729 only |
| Girish Das · Manager | `/team` · active onboarding for direct reports |
| Arjun Rao · IT support | `/tasks` · equipment and login |
| Neha Singh · Site admin | `/tasks` · access cards |
| Dev Jain · Finance | `/inbox` · payroll gate |
| Anika Roy · HR reviewer | `/inbox` · CTC and exceptions only when assigned in Settings |

`/signin` explains the unavailable live sign-in path. `/demo` is a persona picker, not production authentication. Quick views, filters and evidence tabs have query URLs, e.g. `/onboarding?tab=Blocked&person=59729` and `/cases/59729?tab=History`. Ask VNORA is available from the top bar.

## Verification

| Local verification | Result |
| --- | --- |
| API and domain checks, including access control, retries, timers and model routing | 31 passed |
| Chromium with the imported snapshot and both local models | 8 workflow and 6 layout checks passed across runs |
| Clean copy with the nine-person sample, no workbook and no model weights | 8 workflow checks passed |
| TypeScript, ESLint, Ruff and production build | Passed |

The layout checks cover 320, 360, 768, 1280 and 1440 px and a separate 200% text enlargement test. See the [evidence index](docs/qa/README.md) for the captures and scope.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

With both local servers running, use an installed Chromium or install the matching browser for Playwright:

```sh
npx playwright install chromium
npm run e2e
```

`CHROMIUM_PATH` overrides the browser executable, `BASE_URL` overrides the app URL and `QA_DIR` redirects screenshots (default `docs/qa`). `npm run types` regenerates the TypeScript contract from the running API. API tests use isolated temporary SQLite databases. Browser tests create their own sessions. See [QA evidence](docs/qa), [handoff](docs/HANDOFF.md), [contract](docs/contract.md) and [licences](docs/LICENSES.md).

The [lifecycle test](e2e/lifecycle.spec.ts) takes Tanmay through all seven roles to Day 30. [Operations tests](e2e/operations.spec.ts) exercise the board, queues, role boundaries and model routing. Use `--models` at startup to exercise live CPU inference; without it the browser checks the fallback. The [judge tests](e2e/judge.spec.ts) cover replay, outage, approval invalidation, extension safety, keyboard navigation and directory recovery.

## Design, engineering and scope

- React, strict TypeScript, Vite, Tailwind, Radix dialogs, React Router, DM Sans and Lucide. The centered interactive preview shows the product before login. A collapsible rail keeps the desktop queue wide; narrow screens use a drawer and stacked details. Shared identity, status, row and dialog primitives keep sample and workspace visually consistent.
- FastAPI, Starlette sessions and SQLAlchemy. One database row per sandbox serializes commands; role-filtered projections exclude private history. An assistant preview binds the role, subject, command, arguments, case revision and policy. IT reconciliation looks up an existing provider receipt and does not order hardware. Confirmed writes, timers and simulated adapter receipts persist. The Day 7 extension uses an independent, confirmed buddy fixture and a restricted skill registry.
- The workbook is a read-only snapshot. Offers, pay amounts, policy excerpts, decisions, timers, historical runs and receipts are **synthetic replay data**. The common replay deadline is the start date at 09:00 IST. A completed historical fixture is included. Impact uses replay days, nearest-rank percentiles and simulated step states; unmetered cost and unavailable model comparisons are not presented as measurements.
- **Demo boundaries:** Local inference is optional. Identity, HR, email, payment and IT providers are simulated. Documents are structured examples. The persona picker is for local synthetic demonstrations, not production authentication.
- **AI development disclosure:** GPT-6.3 Astra led design, rendering, application code, integration and QA in OpenCode. GPT-6.1 Terra contributed domain transitions, role views, settings and tests. GPT-6 Luna maintained handoff and licence documentation. Gemini 3.8 Flash contributed early UI/edge-case mapping before quota exhaustion. Development model routes are independent of the application. The mark and mountain panorama are original artwork; illustrative portrait credits are in the licence inventory.
