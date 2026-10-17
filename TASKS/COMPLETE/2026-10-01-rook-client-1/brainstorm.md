# Brainstorm: Rook client — 1

Official task: [rook-client-1](rook-client-1.md)
Planning directory: `TASKS/WIP/2026-10-01-rook-client-1/`
Execution plan: [todos.md](todos.md)
Status: brainstorming complete; execution plan authorized. Implementation not yet dispatched.

## Starting point

[Environment service — 1](../../KANBAN/environment-service-1.md) is complete: local Fastify API with activate/deactivate/list/detail, SQLite artifacts, materialized files, restart-safe persistence. [Demo — 1](../../KANBAN/youtube-demo.md) needs the client to show the active website and its capabilities.

[Rook client architecture](../../../ARCHITECTURE/rook-client.md): list environments, show details, no chat, no separate source of truth. Approvals, ordering, search, and rich inspection are future work.

Per skill rules, `todos.md` stays unchanged until the user declares brainstorming complete.

## Round 2 synthesis

- Stack: Vite + React + TS + React Router + Tailwind + plain fetch. No full-stack framework.
- List polls 5s; detail loads once + refresh button.
- Detail groups capabilities/reminders/metadata with per-type views + capability drill-down.
- Fastify serves `client/dist/`; same-origin `/rook/*` fetches. No CORS, no browser env config.
- Service changes in this ticket: port → 7665, `/rook` prefix, `ROOK_HOME/config/settings.yml`. No compatibility shims.
- Per-capability endpoint recorded in environment-service-future; not discussed further here.
- Seed + isolated homes: `service/`-owned seed entrypoint, throwaway dirs auto-created and gitignored.
- Skill updated: root `scripts/` recommended with terse README + `run.sh` convention (committed `dbd0ef1`).
- Cross-cutting: route-hosting exploration filed as `route-hosting-future`; artifact-service rename deferred to repository-service-1 planning.

## Round 1 synthesis

- React browser app; modern scaffolding/design-system advice owed in Round 2.
- One list page + detail view; detail shows all capabilities/reminders/metadata with per-type presentation and per-capability drill-down.
- List polls every 5s; updates must not flicker on no-change refreshes.
- Reuse env vars (`ROOK_PORT`); default port becomes **7665**; API root namespaced under `/rook` (e.g. `/rook/environments`); settings file at `ROOK_HOME/config/settings.yml`.
- Read-only iteration 1; editing/approvals deferred to `-future`.
- Seed data + isolated `ROOK_HOME` for dev/demo/test; never use production data.
- New cross-cutting proposals to record: per-capability get endpoint, artifact-service naming, port/prefix/settings changes.

## Round 1 — Client shape

1. **Stack:** Preferred UI technology? Native macOS, webview, browser page, CLI/TUI? Local-only, talking to loopback service?
   **Answer:** Let's make a React app so we can view all this information in the browser. you'll have to tell me or advise me on kind of the modern way of putting together a React app now. I'll need your advice about design systems and how we can make this look good, what frameworks we should use, tail wind maybe, maybe. I don't know.

2. **Views:** Environment list + detail enough? Show capabilities, reminders, metadata? Which fields per capability (type, path, headers)?
   **Answer:**Yeah, for now we have one page that lists the environments. If you click an environment, then you go to basically the get details page. And it does need to show all the capabilities, all the reminders, and all the metadata. So probably the details page Is actually another menu, and when you click on a particular capability, you see the full details of that capability.Which fields? All of them. But we need to find a way of presenting them so that they're customized per type, for example. -- As an aside, can you update environment service future task and propose the idea of having a get endpoint on the API to get a specific capability rather than having a list a get that returns all the capabilities for a particular environment. That might be too big.

3. **Refresh:** Manual refresh button, polling, or live updates? Error/empty/disconnected states?
   **Answer:**The list page should have. Polling. At five second intervals. And we need to make sure that there's no flicker when it rewrites the whole page. So it shouldn't hopefully look like a rewrite of the whole page, it'd just be an update of the existing page. Which is typically going to be a null update. But I don't know how to achieve this.

4. **Config:** How does the client find the service (host/port)? Reuse `.env`/env vars, config file, or fixed loopback default?
   **Answer:** Definitely reuse the env (.env) vars. ROOK_PORT is a great idea. (And the default rook port must be 7665 (it spells ROOK on an old phone pad)). I would actually also like to have. The root of every service API be rook, for example GET 127.0.0.1:7665/rook/environments. Because I want to start namespacing all the little apps that I'm making. GET 127.0.0.1:7665/rook/artifacts might be another one once we get the environment repository up and running (maybe we even call it the artifact service! make not of that in repository-service-1). I like the idea of having a config file as well inside of ROOK_HOME/config/settings.yml.

5. **Scope:** Read-only list/detail for iteration 1? Any editing, approval buttons, or search now, or all deferred?
   **Answer:** No editing or approval buttons for now. That could be future work. You could stick that in the future task for the rook client.

6. **Verification:** Run against the real service with seeded environments? Scripted or manual walkthrough plus automated tests?
   **Answer:** We'll need to set up some seed files to dump example contents in, explore stuff, and whenever we're exploring stuff, we need to make sure that we're not using the production database. So, as part of this task, let's go ahead and add a little subtask so that we can have a different rook home. Both for the work trees when we're actually implementing stuff, but also when we want to demo something.

## Round 2 — Stack, API changes, and data flow

1. **Scaffold:** Modern React baseline is Vite + TypeScript + React Router for list/detail routes. Styling via Tailwind CSS; component library only if needed (headless Radix/shadcn over a heavy kit). Fetch with plain `fetch` + small typed API module; no data-fetching library for polling list/detail. Sound good, or prefer Next.js/Remix full-stack?
   **Answer:**This sounds good. I like it.

2. **Polling without flicker:** Poll list every 5s; skip re-render when payload deep-equals previous (stable JSON compare); React keys by environment ID; detail page polls too or loads once with manual refresh? Recommendation: list polls, detail loads once + refresh button (avoids mid-read jumps). Agree?
   **Answer:**Sure, good enough

3. **Per-type detail:** List rows show ID + capability-type chips + counts. Detail groups by capabilities/reminders/metadata; skill shows full header + file tree, llms_txt shows text preview, reminder shows text, metadata shows JSON. Click a capability for full-screen content view. Enough, or trim for iteration 1?
   **Answer:**This sounds about right

4. **Service URL:** Browser app can't read server env vars. Dev-server proxy (`/rook/*` → `127.0.0.1:7665`) with same-origin fetch in dev; production build served by Fastify static or separate static server with configurable `VITE_ROOK_API_BASE`. Prefer Fastify-served SPA (single port, no CORS)?
   **Answer:** Fastify serves the SPA (my recommendation): the React build output lives in  client/dist/, and the service serves it as static files on the same port. The     browser just calls same-origin /rook/environments — no URL config needed at    all. One port, no CORS, and .env stays server-only.

5. **Port/prefix/settings:** Confirm three service changes belong in this ticket (not a separate service ticket): default port `7340` → `7665`; routes move under `/rook` (`/rook/environments`, `/rook/environments/detail`, same for activate/deactivate); `ROOK_HOME/config/settings.yml` overrides env/file defaults. Breaking change to existing callers accepted?
   **Answer:** Yes, seven six six five. Make that change. Yep, everything will be under a rook route. We need to use routes to start clumping things together. Breaking change to existing callers is accepted. Don't leave compatibility code.

6. **Per-capability endpoint:** Proposal for the environment-service future card: `GET /rook/environments/capability?environment_id=...&type=...&name=...` returning one artifact + path. Iteration 1 uses full detail response only; endpoint deferred. Record as future candidate?
   **Answer:** Sure, this is fine. This is just something to add to. The environment service future task. We don't need to talk any more about it here. Go ahead and add it and we'll get to it later.

7. **Seeds + isolated homes:** Seed script posts 2–3 sample environments (skills + llms.txt + reminders + metadata) to a temp `ROOK_HOME`; dev/demo/test each get their own home via env var. Seed script lives in `client/` or `service/`? Recommendation: `service/scripts/seed.mjs` callable by client dev setup. Agree?
   **Answer:** I think that sounds pretty good. Let's make sure that if we add a dev demo test, whatever, if we add a new directory for these throwaway environments, that it's get ignored. And if whatever directory you decide on isn't there, that it it automatically puts it there at the time of. seed script should live in service but I want it to be kind of separated from the production code. So I don't know. Is that in a dev directory or something? You recommend. Also, something that we need at this point is a scripts directory, which I think I mentioned in the software factory. Let's flesh out the scripts directory idea a little bit more in the software factory and then commit the change to To the software factory work tree with the context and the rationale that informed our decision. The basic idea of the scripts directory is one scripts directory to rule them all. We have all the important things that we can do with our application lives in a scripts directory so that we don't have to remember how to do it, or ask an agent how to do it as part of the agents.md that gets injected during our software factory setu, it should mention the scripts directory and how you should look in that directory to figure out what capabilities exist. The scripts directory should have a README, which has a very terse explanation of all the scripts. And the template for that, the scripts directory readme, so it should just say, you know, what it is, and just every time we add a new script or modify the script, we update the README to inform what's going on here. As always, the readme should be very concise, maybe even a little terse, just to get the point across quickly, so that humans and agents can read them. Inside the scripts directory, one thing that I almost want with every single project is a run dot sh script which does all the right things to optionally install all the requirements if they're not installed already. To start the various services if they're not started already. If they are started, then it can keep them running. If you do `run.sh stop` It will stop all the services. `run.sh` by default runs all the services in the background. As we get new services spun up for the same repo, then you need to add those services to the startup so that just starts them all up correctly. If there are different things that we can use, like different application home directories (in this case ROOK_HOME) Then you can use those as environment variables. It doesn't have to be arguments, I guess. Just environment variables that are used inside that script. the script is aware of .env but doesn't overwrite variables that are already in the environment. See where I'm getting at?

## Round 3 — Implementation details

The stack, five-second list refresh, read-only views, port 7665, and `/rook` API prefix are agreed. These questions cover the remaining behavior and setup choices—not a request to decide those again.

1. **Settings: which source wins?** We have three places a setting could come from: `ROOK_HOME/config/settings.yml`, the project's `.env` file, or variables supplied when starting the app. I recommend explicit environment variables first, then `.env`, then settings.yml, then built-in defaults. This lets a demo command override your usual settings without editing files. `ROOK_HOME` itself must come from the environment or `.env` (default `~/.rook`), since we need it to locate settings.yml. Does that order work, and is the port the only setting we need in the YAML file for now?
   **Answer:** If actual environment variables exist (e.g. ROOK_HOME) they take priority, .env-defined variables next, $ROOK_HOME/config/settings.yml next

2. **Where do you open the UI?** Fastify will serve the built React files as well as the API, so you only need one running server. To keep everything under `/rook` without colliding with API URLs such as `/rook/environments`, I recommend opening the app at `/rook/ui/`, with environment detail pages beneath that. Direct links and browser refresh should work on those pages too. Does that address layout sound good? We'll update affected tests, scripts, and current documentation for the new port and URLs; no old-route compatibility code.
   **Answer:** sure but use `/rook/client/` And definitely no old route compatibility code.

3. **What happens when the service is unavailable?** The list will refresh every five seconds without clearing or flashing the existing rows. If a refresh fails, I recommend keeping the last successful results visible, marking them as potentially stale, and showing a connection-error banner until the service recovers. If the service responds successfully but has no active environments, show “No active environments.” Does that behavior work for you?
   **Answer:** Yep, keep the last successful if it's unavailable. Don't worry about marking them as potentially stale, but do show a connection error banner until the service recovers.Yes, this makes sense

4. **How do you explore a capability?** The environment detail page will group capabilities, reminders, and metadata. Clicking a capability would open its own detail page with a Back link. For a skill, show its header and file list, and let you select a file to read its full contents; for llms.txt, show the full text. Reminders appear as text and metadata as formatted JSON. These pages load when opened and have a Refresh button, rather than changing while you're reading. Does this match what you have in mind? A missing environment would show a clear “Environment not found” message with a link back to the list.
   **Answer:** For a skill show its file names, including their path, in an accordion style drop down where if you expand the accordion bit you get a scrollable sub pane of the contents in plain text.For lllms. txt share the full text, that makes sense And what you said for the reminders and metadata also makes sense. Don't worry about a refresh button. They won't be changing that quickly. And don't worry about Paging or anything to look for updates. If it gets stale, it doesn't matter because it'll be closed within a minute, anyways. A missing environment would be an error. And it needs to look like an error. Maybe another banner to say that something's wrong.

5. **How should startup and demo data work?** I recommend root `scripts/run.sh` install missing project dependencies, build the UI when needed, and start Fastify in the background; `scripts/run.sh stop` stops only the processes that script manages. This gives you one command and one URL. A separate root seed script can call development-only code in `service/dev/` to load example environments. For manual development and demos, use auto-created, gitignored `.rook-dev/` and `.rook-demo/` directories; automated tests use temporary directories. Seed commands should refuse your normal production home, and each running instance needs its own home and port. Does that layout work? Should plain `run.sh` default to the isolated development home, leaving your normal home an explicit choice?
   **Answer:** Sounds good. Make sure we can run `ROOK_ROOT=bla ROOK_PORT=bla scripts/run.sh`. If someone runs `scripts/seed.sh` and internally the ROOK_HOME is ~/.rook or the ROOK_PORT is 7665 then it will error out and Indicate that you can't push seed data to the production service. `run.sh` should run dev or production - it should just obey whatever ROOK_HOME and ROOK_PORT are

6. **How would you like to verify it?** I recommend automated tests plus exercising the actual UI against a service with example data: browse environments and every capability type, activate another environment and watch it appear, then stop/restart the service to check error and recovery behavior. Separately, would you like a **“show me” approval gate** before we call the task done—where I start an isolated demo, open the list/detail screens, and tell you what to click and watch for? That would let you try the UI yourself, rather than relying only on the agent's QA report.
   **Answer:** I want to make sure that in our to-dos we indicate that we are going to do test-driven development so that it's harder to cheat and create a test after the fact. When you are implementing the tests, then let's adopt Playwright so that you can easily click through stuff and interact with it. (See the commentary on the way to write the html below so that it works well with Playwright.) - Before the final merge though, when we're writing the to-do list, we do need to have a show-me approval gate where you open up the application and in the conversation, tell me what I should click on and interact with. Since this work will be done by a sub-agent, then this information needs to be propagated back to the orchestrator agent Which will then be shared with the user. And then once the user responds, this information goes back to the sub-agent. We'll try it and see how it works.


Write HTML so interactive elements are easy to identify and operate through Playwright.

- Prefer semantic HTML: use `<button>`, `<a>`, `<input>`, `<select>`, `<form>`, `<nav>`, etc. instead of generic `<div>` elements with click handlers.
- Give every interactive element a clear, unique accessible name.
- Give form controls explicit `<label>` elements.
- Give icon-only controls descriptive `aria-label` attributes.
- Use ARIA when native HTML cannot express the required semantics, but prefer native semantics when possible.
- Make repeated actions distinguishable. Prefer accessible names such as `"Delete Project Alpha"` over multiple buttons named `"Delete"`.
- Represent state semantically using attributes such as `disabled`, `checked`, `selected`, `aria-expanded`, and `aria-current`.
- Use meaningful headings and landmarks to give the page semantic structure.
- Add stable `data-testid` attributes to important controls as a deterministic fallback.

Design HTML so Playwright can preferably locate elements with:

`getByRole()` → `getByLabel()` → `getByText()` → `getByTestId()`

Avoid requiring brittle CSS selectors, XPath, DOM position, visual coordinates, or screenshot interpretation.

A good test is: **could an agent understand and operate the page from its accessibility tree without seeing the rendered page?**

## Round 4 — Logging and final clarifications

Round 3 establishes `/rook/client/`, retained list data plus an error banner on connection failure, skill-file accordions with scrollable plain text, and no detail refresh button or polling. Use test-driven development and Playwright with the accessibility conventions above. Before merge, the worker supplies a runnable demo and walkthrough to the orchestrator; the orchestrator opens it for the user, relays feedback to the worker, and waits for user approval. These requirements will enter `todos.md` only after brainstorming is complete.

1. **Environment-variable name:** Your startup example uses `ROOK_ROOT`, but the rest of the answers use `ROOK_HOME`. I assume `ROOK_ROOT` was a typo and the command should be `ROOK_HOME=bla ROOK_PORT=bla scripts/run.sh`, with no new variable or alias. Correct? Startup will honor the resolved settings rather than force a development mode. Seeding will refuse either the normal `~/.rook` home or port 7665, as requested.
   **Answer:** ROOK_ROOT was a typo - should be ROOK_HOME

2. **Application logging:** For a browser app, the standard starting point is browser DevTools Console for client errors and the existing Fastify/Pino logs for server errors. I recommend logging failed API requests and rendering errors, including operation, HTTP status, and the server request ID when available, but never capability contents, reminders, metadata, or secrets. Show a friendly error banner in the UI; keep diagnostic details in logs. Repeated polling failures should not flood the console—log the initial failure and recovery. No browser-log upload service for this iteration. Does that sound right? We will document where to look and demonstrate diagnosing a failure.
   **Answer:** For the server side logging, make sure to follow whatever standards we established with the environment service, which I think you are also mentioned in the architecture directory for browser logging. The DevTools console makes sense. And I like the idea of the friendly error banner. And I like the idea of only sparsely using logs initially. Enough logs to provide good examples, but definitely don't want to flood the console log with polling failures, for example. No browser log, upload service, that's fine.

3. **Seed safety:** Checking the seed script's own home and port catches common mistakes, but doesn't prove which home an already-running server actually uses. I recommend the seed script only target an instance started by our scripts, verifying its recorded home/port and refusing if it cannot establish that match; it must never reuse an unrelated process just because the port is occupied. Is that conservative restriction acceptable?
   **Answer:** Sure.

4. **Visual direction:** We chose the tools but not the look. I recommend a clean, light interface with restrained colors, readable spacing, clear section headings, and monospace text for paths and file contents; obvious error banners, no theme switcher for now. Is that a good starting point, or is there an app/style you want us to follow?
   **Answer:**Sounds perfect

## Agreement and readiness

User approved completion of brainstorming and population of `todos.md` after Round 4. Later answers supersede earlier summaries: use `/rook/client/`, no detail refresh/polling, ROOK_HOME (not ROOK_ROOT), environment-first configuration, and the specified seed guards. Scope is the read-only React client, namespaced service/config changes, and repeatable startup/seed tooling. Editing, capability approvals, per-capability API, and multi-app route hosting remain deferred.

Acceptance and validation are detailed in [todos.md](todos.md): test-driven implementation, accessible Playwright interactions, independent running-product QA, sparse privacy-safe logging, and an explicit user show-me approval gate before merge. No further user-level questions remain; dispatch/isolation checks still apply.
---
after initial work from subagent
---
For the scripts directory I want the top level to contain only the .sh files that are intended to be run, a README, and a lib directory that contains supporting files. The libdirectory itself can contain subfolders, so that the code is appropriately segregated. We'll need to make this change in the implementation and also update the software factory skill and make a commit on the software factories work tree. You can see where it's sim linked to and Make sure the commit message contains the context in this decision and the rationale for the the decision. (The orchestrator should be responsible for the software factory changes, and everything else here should be the responsibility of the sub-agent once we get it started again.)


 App.tsx contains separate React components, but they’re all in one file, with fetching and rendering mixed together. I’d separate it into:          

 ```text           
   client/src/     
     App.tsx                    # Layout and route wiring                   
     api.ts                     # HTTP boundary and response types          
     logging.ts                 # Browser diagnostics                       
     pages/        
       EnvironmentListPage.tsx        
       EnvironmentDetailPage.tsx      
       CapabilityPage.tsx             
     components/   
       ErrorBoundary.tsx              
       Banner.tsx  
       CapabilityView.tsx             
     hooks/        
       useEnvironmentList.ts    # Polling, cancellation, recovery           
       useEnvironmentDetail.ts # Snapshot loading                           
 ```               

 This gives us clear places to add new capability presentations or change refresh behavior without entangling everything.                            

 My recommendation: make that modest separation now, retaining existing behavior and tests. Don’t introduce plugin registries, elaborate state management, or extra packages yet. The backend’s existing layering is a reasonable foundation.   


We're gonna have to make some changes to the Rook application, for example look in old Rook (/Users/johnberryman/projects/github/arcturus-labs/old-rook) - You will see the style was considerably different. I don't think I want to bring back a deep purple interface, but do visually look at the rook logo. I would like to retain that. It's not a rook chess piece, it's a rook bird. We can directly copy over that logo and update the styling so that it at least matches the color scheme of that logo, even if it's a bit more subdued. (Like I said, no deep purples Except for maybe like in the header.)

The app itself is to spaced out on all surfaces. For example /Users/johnberryman/Library/Application\
Support/Tortie/gmux/dropped-images/1791323568402-a6d3aafb-image.png this should be a tabular list with all metadata for a particular environment on a single line. The entirety of the row needs to be clickable, not just the text.

"Updates every 5 seconds · Inspection does not grant permission to execute capabilities." - I don't want little annotations like that unless I explicitly say to add them. Ditto "Local to this device · Read-only inspection" and "What Rook sees right now. Explore the capabilities and context available in each environment." and really even "Environment observer" doesn't make sense. Remove it too. "Supplied content is shown as plain text. Nothing is executed." - remove this too. "Observer supplied" remove this. "Capability snapshot" remove

Replace "Active environments" with just "Environments" and make the text smaller. This serves as the start of the breadcrumb menu at the top of the page rather than a title. (It's doing double duty of breadcrumb and title, but I don't want it to be giant and I want you to move it more towards the top. Remember too much free space.) The breadcrumb should be "Environments / <environment display name> / <capability name>" Since we don't have a notion of a display name yet, just use the environment id.

"Read-only" on the http://127.0.0.1:17665/rook/client doesn't make sense to me, remove it.

http://127.0.0.1:17665/rook/client/environments/id-web%3Ahttps%3A%2F%2Fdocs.example.test/capabilities/0 - There are a couple of problems with the URL. Use this instead http://127.0.0.1:17665/rook/client/environments/web%3Ahttps%3A%2F%2Fdocs.example.test/capabilities/llms.txt - I've removed the ID prefix to the environment ID because it's redundant. It is the environment ID. And I've replaced the numerical identifier with the actual name of the capability or a minor. These should have unique identifiers. If it is a skill, we would use the skill name.

/Users/johnberryman/Library/Application\ Support/Tortie/gmux/dropped-images/1791324770240-31de5b73-image.png This display again should be tabular.I don't want a big section for capabilities and reminders and metadata. We're just going to try out. One table for each of these. For on the left column of the table, it says the type, which can be agent skill, llms.txt or reminder. And to the right after that is the name of it. And we might decide for some other fields later. such as number of files or memory taken up.

We definitely don't need the full contents of any artifacts in this page. That's for if you click on the row

The metadata is kind of a separate thing and it needs to appear at the bottom, as a different link.

When I say table, I don't want it to be big dorky Excel spreadsheet type tables, and I don't think we need headers, it needs to be self-explanatory. But it needs to be something compact and good looking. A simple modern design. The full row is clickable, not just the text in the row.

If you click on any row, then it goes to the full content of that capability or reminder or the metadata

We don't need full paths anywhere like this. /Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/rook-client-1/.rook-demo/capabilities/web%3Ahttps%3A%2F%2Fdocs%2Eexample%2Etest/documentation Earlier I said we needed this, but I've changed my mind.

For the actual artifacts, the lms.text type will be presented basically as just the page of text underneath the breadcrumb. For reminders, this will be presented as a page of text underneath the breadcrumb. For an agent skill, this will be presented as something a little bit more complex. I like having the skill header there and then having the accordion style pages to see the contents of the individual skill files. /Users/johnberryman/Library/Application\ Support/Tortie/gmux/dropped-images/1791325433920-a079da73-image.png  This is almost good, but instead of having independent boxes, again make them look tabular so that they are connected to one another. Only the top and bottom element should have rounded corners. The intermediate quarters should not be rounded because these things are touching, like they're a table. Take away the text "Expand a file to inspect its complete contents." but keep the arrows which serve the purpose of indicating that they can be clicked on. Also, since everything that's clickable follows this kind of same r row tabular format it should be self-explanatory just by the shared UI. 


## Revision round — branding, density, and URLs

Added after the first implementation pass. The task is **not mergeable** until this round is complete and the show-me gate is repeated on the revised UI. The worker must re-read this document and `todos.md` before resuming, and treat later notes as superseding earlier ones.

### Rook assets (brand)

Copied from old Rook into `client/src/assets/rook/`:

- `rook-logo-purple.svg` — the rook **bird** mark; this is the logo to use in the header.
- `rook-logo-white.svg`, `rook-logo.svg`, `rook-logo-gradient.svg`, `rook-logo-gradient.png`, `rook-head.svg`, `rook-head-white.svg`, `taming-the-rook.svg` — additional brand marks kept for reuse.

Palette derived from the bird: accent `#7c3aed` / `#8b5cf6`, ink `#2f263b`. Subdued overall; purple mainly in the header. Replace the current chess-piece glyph and the teal/slate palette.

### Mockups

Static HTML/CSS explorations live in `TASKS/WIP/2026-10-01-rook-client-1/mockups/` (`.html` plus rendered `.png`), with the shared stylesheet and a copy of the bird asset. They are reference material for the worker, not committed application code: `01-environments`, `02-environment`, `03-skill`, `04-llms-txt`.

### Revision decisions (built as recorded)

- Skill identifier in routes is the service's stored skill name (`name` added to list/detail capability payloads, additive only; existing fields kept). Verified in `service/services/environment/files.ts` that the materialized skill directory is named after that same stored name, so name and directory cannot diverge.
