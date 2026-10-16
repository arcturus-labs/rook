# Task execution: Rename repository service to artifact service

Official task: [artifact-rename](artifact-rename.md)
Planning directory: `TASKS/WIP/2026-10-07-artifact-rename/`
Worker/session: orchestrator, acting as worker. `pi-subagents` could not launch a child: `subagents_enable` reports success but the `subagent` tool never surfaces in the session. Recorded as a harness blocker below.
Worktree: `<repo>/.worktrees/artifact-rename` (provisioned by orchestrator)
Branch: `artifact-rename`
Base commit: `9e92bca`

Worker: track progress directly in the checklist. Check off completed items and append a short update after ` ~ `. Rationale lives in [brainstorm.md](brainstorm.md); do not reopen settled decisions. Escalate only when a requirement has obviously been omitted.

## Agreed shape

A rename plus a new vocabulary document. No behavior change, no schema change, no API change.

**This is not a find-and-replace.** Rewrite sentences so they read naturally in the new parlance. Artifact does not need redefining at every mention.

**Three meanings of "repository" live in this repo. Only the first changes:**

1. The **business service** → *artifact service*. Rename.
2. The **persistence layer** (`service/repositories/`, class `ArtifactRepository`) → unchanged. It is the ordinary data-access repository pattern, and renaming the business component removes the collision.
3. **Git sense** ("repository root", "this repository" in `scripts/README.md`, `AGENTS.md`) → unchanged.

Settled vocabulary decisions: **artifact** is the umbrella; its kinds are **capability**, **reminder**, and **metadata**. *Capability* covers agent skills, `llms.txt`, MCP servers, A2A agent cards, and other agents. Unify "reminders/memories" behind **reminder**. Use **personal** vs **public** for artifact ownership, replacing "publisher" and "nonpersonal" in prose.

No user show-me QA gate on this task; a quick local merge once checks are green.

## Checklist

- [x] Create planning documents and perform brainstorming and todo generation (orchestrator). ~ One round, ten questions, all answered.
- [x] Review all `TASKS/WIP/2026-10-07-artifact-rename/` documents (worker).
- [x] Before worker launch: verify clean, committed main; create the matching branch/worktree; verify planning documents in it; launch worker there (orchestrator). ~ Worktree created from clean main at `9e92bca`; child launch failed, see blocker.
- [x] Verify assigned worktree and branch before task edits; stop if launched elsewhere, never create a worktree or work from main (worker). ~ All edits made in `.worktrees/artifact-rename` on branch `artifact-rename`.
- [x] Review task plan, project instructions, `PRODUCT/`, and `ARCHITECTURE/`.

### 1. Code

- [x] `git mv service/services/repository/ service/services/artifact/` (singular, matching the existing `service/services/environment/`).
- [x] Update the three importers of the business service: `service/app.ts`, `service/services/environment/index.ts`, `service/services/environment/validation.ts`.
- [x] Leave the persistence imports alone: `service/app.ts` (`./repositories/artifacts.js`), `service/services/environment/files.ts`, `service/services/environment/validation.ts` (the `Artifact` type import).
- [x] Leave `service/repositories/artifacts.ts` and class `ArtifactRepository` unchanged, including the `private repository: ArtifactRepository` constructor parameter, which correctly names a persistence object.
- [x] Confirm nothing else in `service/` carries the old term; no route path, table, or column does today, so there are no API renames to perform.

### 2. Vocabulary document

- [x] Write `PRODUCT/vocabulary.md` and link it from `PRODUCT/README.md`.
- [x] Keep it a quick read: short entries, plain definitions, no legalistic framing and no notes about rejected synonyms.
- [x] Terms to define:
  - [x] **Environment** — a surface the user is working in; plus **environment identity** (named by what it is, not by what observed it) and **environment hierarchy** (artifacts can hang off any level independently).
  - [x] **Artifact** — umbrella for everything attached to an environment.
  - [x] **Capability** — agent skills, `llms.txt`, MCP servers, A2A agent cards, other agents.
  - [x] **Reminder** — notes carried with an environment: a to-do list, things worth remembering, and the like.
  - [x] **Metadata** — descriptive facts about the environment reported by an observer.
  - [x] **Personal** vs **public** artifacts — user-authored and editable, versus published by whoever owns the environment.
  - [x] **Observer** — discovers environments and their artifacts and reports them; discovers but does not decide.
  - [x] **Activation / deactivation** — how an environment becomes present or absent.
  - [x] **`ROOK_HOME`** and **`ROOK_PORT`**.
  - [x] Component names: **environment service**, **artifact service**, **Rook client**.
- [x] Deliberately out of scope for now: dwell, reference counting, approval, agent plugin. The first two are too low level; the last two get added when the project reaches them.
- [x] Ensure the document agrees with `ARCHITECTURE/`; fix whichever side is wrong rather than letting them drift.

### 3. Architecture documents

- [x] `git mv ARCHITECTURE/repository-service.md ARCHITECTURE/artifact-service.md`; retitle, and delete the now-satisfied "Planned rename to artifact service" sentence.
- [x] Rewrite its opening paragraph: it currently exists mostly to distinguish the component from the persistence layer. After the rename that contrast is much less necessary — keep at most a brief pointer to the persistence layer.
- [x] `ARCHITECTURE/README.md`: structure list entry, the layers line, "repository storage", and the components list.
- [x] `ARCHITECTURE/environment-service.md`: replace the `repository (artifact) service` hedge with the settled name; update the boundary paragraph and the two future-work notes. Keep the Git-sense `repository-root .env` in the configuration precedence line exactly as it is.
- [x] `ARCHITECTURE/external-observers.md`: "durable repository content".
- [x] Fix in passing: `ARCHITECTURE/environment-service.md` links into `TASKS/`, which `AGENTS.md` forbids. Restate the retention point in its own words instead of pointing at a task card.
- [x] Sweep the remaining architecture docs for the old parlance, including `platform.md`, `agent-plugins.md`, `rook-client.md`, and `logging.md`.

### 4. Product and task documents

- [x] `PRODUCT/README.md`: the component bullet, and any "reminders/memories" phrasing now unified behind reminder.
- [x] `TASKS/README.md`: the component list.
- [x] `git mv` the two cards: `repository-service-1.md` → `artifact-service-1.md`, `repository-service-future.md` → `artifact-service-future.md`.
- [x] Rewrite both card bodies into the new parlance so they make sense when their work is actually picked up, not just renamed filenames. `artifact-service-1.md` is brainstormed next, so it needs to read correctly.
- [x] Drop the "possible future rename to artifact service; decide during planning" bullet from `artifact-service-1.md`; this task settles it.
- [x] Update inbound links and prose in `environment-service-1`, `environment-service-future`, `rook-client-1`, `rook-client-future`, `demo-1`, `agent-plugins-future`, and `external-observers-1`.
- [x] Leave `TASKS/COMPLETE/**` untouched; it is a historical record.
- [x] Leave the recorded wording in `TASKS/WIP/2026-10-01-external-observers-1/brainstorm.md` untouched. A terminology note already sits at the top of that document pointing at this task.

### 5. Checks

- [x] `cd service && npm test && npm run typecheck && npm run build` green. ~ 12/12 tests pass; typecheck and build clean.
- [x] Audit the remaining hits and confirm each is legitimate. ~ Only the persistence layer, Git-sense "repository root"/"this repository", and the recorded wording in the external-observers brainstorm remain.: `grep -rni 'epositor' --include='*.md' --include='*.ts' . | grep -v node_modules | grep -v /dist/ | grep -v TASKS/COMPLETE`. Expect only the persistence layer and Git-sense usage.
- [x] Read the changed prose once through as a reader, not as a diff. The acceptance bar is that it reads naturally, not that a word was substituted.

### Wrap-up

- [x] Sync current main, resolve conflicts, and repeat relevant validation.
- [x] Record outcome and evidence in main; update shared task state/artifacts.
- [x] Merge locally when ready. No remote push.
- [x] Clean up worktree.

## Blockers (only when truly blocked)

- **Harness: pi-subagents cannot launch a worker.** `subagents_enable` returns "Enabled: subagent" but the `subagent` tool is never exposed; calling it errors with `No such tool available: subagent`. Only `subagent_supervisor` (reply/pending/status) and `bg_wait` are present. Retried the same protocol once with the same result. Did not fall back to a different execution mode or to the main checkout. With the user's go-ahead to start, the orchestrator executed this task directly inside the provisioned worktree, preserving branch isolation. This needs resolving before dispatching `external-observers-1`, which is a much larger task to run without a worker.
