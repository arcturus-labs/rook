# Fresh October 14 audit

## Provenance and scope

Reviewed current checkout only, without earlier audit commits, deleted reports or past sessions. Initial `pwd`: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/october-14-audit`; branch `october-14-audit`; `git status --short` empty. Read AGENTS.md, audit card, brainstorm, checklist and software-factory audit guidance first. Read current PRODUCT/ and ARCHITECTURE/, scripts/README.md, current task cards and task layout; inspected selected service, observer and plugin seams. This is review-only, not exhaustive implementation/security review.

Authoritative output override places this report in `/tmp/rook-october-14-fresh-audit-result.md`, not findings.md. Only the WIP checklist is a tracked edit; parent must integrate/archive the external report. No fixes or follow-up tickets created.

## Prioritized findings

### 1. P1 — Artifact documentation promises unimplemented durability and approval behavior

Evidence: ARCHITECTURE/artifact-service.md:10–13 lists version comparison, saved approval information and personal-skill edit persistence as responsibilities without future labels; :31 says edits must be reflected in storage. PRODUCT/vocabulary.md:39 likewise says the service tracks versions and approval decisions. In contrast ARCHITECTURE/environment-service.md:89–92 explicitly labels personal write-back future work. Current service/services/artifact/index.ts:7–28 only saves/reads artifacts and lifecycle bookkeeping; service/repositories/artifacts.ts:12–20 replaces a single content_json row, and :32–36 reads no approval/version state. service/services/environment/files.ts:67–77 and :90–104 regenerate skill trees from saved content rather than ingest edits.

Impact: readers may mistake editable generated files for durable authoring or assume reviewed-version approval protection exists. Follow-up: reconcile implemented versus future responsibilities across product/architecture; explicitly state current filesystem edits are not durable and incoming activation does not authorize execution. Keep implementing approval/write-back as separately approved artifact-service work, not an audit fix.

### 2. P2 — Product overview/vocabulary deny implemented WebMCP browser discovery and invocation

Evidence: PRODUCT/overview.md:30–32 and PRODUCT/vocabulary.md:23 call browser discovery/invocation future work. PRODUCT/environments.md:23 and its Live WebMCP tools section describe these as implemented; ARCHITECTURE/external-observers.md:52–60 describes live discovery/transport. observers/chrome/src/webmcp-owner.ts:73–84 probes before injecting transport; service/api/webmcp/index.ts:50 onward mounts real transport routes. Fresh observer tests passed the native page → observer → SSE → HTTP invocation case.

Follow-up: update the two stale capability descriptions to match implemented native discovery and invocation, preserving future status only for genuinely deferred integrations.

### 3. P2 — Mac observer is presented as existing despite an empty implementation directory

Evidence: PRODUCT/overview.md:6 and :22–24 describe a background Mac app observing native applications; ARCHITECTURE/external-observers.md:38–43 says it uses accessibility and preserves context. `find observers/mac -type f` yields only `.gitkeep`. PRODUCT/environments.md:3–6 correctly says only web has an implemented observer.

Follow-up: label Mac observer and application-context claims future behavior in overview/architecture. Do not infer an implementation requirement or copy old-rook code.

### 4. P2 — Discovery-gate task needs explicit post-integration QA state and registry reconciliation

Evidence: TASKS/KANBAN/webmcp-discovery-before-injection.md:81–85 retains dispatched worker/worktree/branch metadata; :89 records integration complete but branded Chrome QA awaiting manual reload. Acceptance boxes :64–71 remain unchecked, including automated checks already implemented. `git worktree list --porcelain` lists the discovery checkout at 6922779, main and this audit at 35e9fa7. Three branches correspond to these three checkouts; no unmatched checkout/branch was observed.

This is not proof of an orphan or stale running worker: completion is legitimately gated on branded Chrome QA. No repository-local registry was found by tracked-path and bounded filename scans; safe PID/PPID/comm process listing cannot associate generic Node/Pi processes with worker identities.

Follow-up: parent should record implementation-complete/manual-QA-pending state, check proven automated criteria, and reconcile the dispatch record with its live harness registry before eventually archiving/cleaning the retained checkout. Do not delete this checkout merely because integration is complete.

### 5. P3 — Completed artifact-rename task lacks the prescribed outcome artifact

Evidence: TASKS/README.md:19 prescribes outcome.md alongside completed cards/planning. Current TASKS/COMPLETE/2026-10-07-artifact-rename/ contains artifact-rename.md, brainstorm.md and todos.md, but no outcome.md. todos.md:85–94 records green checks, evidence/wrap-up and cleanup, so history is not absent, merely scattered.

Follow-up: parent can consolidate the existing completion evidence into the standard outcome artifact or explicitly document an exception. Spot-check finding, not a claim that every completed task was fully reviewed.

## Existing operational risk, already ticketed

scripts/README.md:5 explicitly allows default production home/port on run.sh; TASKS/KANBAN/worktree-isolation-1.md tracks the missing startup isolation guard and is not dispatch-ready. This is an acknowledged risk, not a new defect discovered by unsafe experimentation. Prioritize its planning before routine worktree demos; retain explicit isolated overrides meanwhile. No default-home launch was attempted.

## Actual validation

Node `v26.4.0` satisfies >=24. Commands executed from this worktree:

| Command | Actual result |
|---|---|
| `pwd; git branch --show-current; git status --short` | Correct worktree/branch; clean initially |
| `git worktree list --porcelain; git branch --list` | Three corresponding worktrees/branches, described above |
| `(cd service && npm ci && npm run typecheck && npm run build && npm test)` | Passed; 53 tests, 0 failed/skipped |
| `(cd client && npm ci && npm run typecheck && npm run build)` | Passed; Vite warns that React Router's module-level use-client directives were ignored |
| `(cd observers/chrome && npm ci && npm run typecheck && npm run build && npm test)` | Passed; 35 tests, 0 failed/skipped, including native browser transport integration |
| `PI_OFFLINE=1 node --test plugins/pi/tests/extension.test.mjs` | Passed; 1 installed-host loader/prompt test |
| `node --test dev/fixture-site/server.test.mjs` | Passed; 2 tests |
| `scripts/qa.sh` | Passed; 16 Playwright tests in ~1 minute; real isolated service, seed, polling/outage/restart, text/encoding, WebMCP inspection |
| `ps -axo pid,ppid,comm` filtered for relevant executable names | Safe process overview only; no full environments/arguments inspected |
| `git ls-files '*registry*' '.pi/*'` and bounded local registry filename scan | No matching local registry found |

npm ci reported 0 vulnerabilities in inspected packages; npm warned about esbuild/fsevents install scripts not yet covered by allowScripts. No install-policy modifications were made. No tests added or updated: audit-only.

## Resource safety and cleanup

QA created `/tmp/rook-client-qa-vKLPE1`, selected nonproduction port 64761. Its EXIT trap reported `Stopped selected managed service.` Verified its run/instance.json was absent, restored owner-read only on that disposable home's materialized roots, and removed that owned home. Validation output was temporarily captured under this worktree's `.audit-validation/` and removed after summarizing. Standard ignored dependencies/builds remain available for independent reruns. No production ~/.rook, production port 7665, unrelated processes or other worktrees were modified, stopped or deleted. Parent owns checkout integration/archive/cleanup.

## Coverage gaps / acceptance boundaries

- No fresh branded Chrome permission-prompt/PizzaMaker seven-tool verification; requires dedicated profile/site permissions and manual installed-extension reload. Existing task's pending QA must not be treated as proven by Chromium tests.
- No live model-driven Pi workflow or compaction endurance check; offline host test proves loader/prompt mechanics only. Plugin TypeScript check against a separately linked global host package was not run.
- No exhaustive review of every completed task's evidence, every API/security branch, package vulnerability provenance, or all configuration permutations beyond automated suites.
- No full process environment inspection or external harness registry inspection; cannot certify all live worker identities or classify generic Node processes as leaks.
- No default-home isolation experiment, public-site invocation, production observer rebuild, or migration/reset against real user data.
- No release blockers observed in executed automated checks. Documentation correctness and pending manual browser QA remain actionable review findings; parent/reviewer decides release acceptance.
