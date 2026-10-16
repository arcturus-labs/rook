# Brainstorm: Rename repository service to artifact service

Official task: `TASKS/KANBAN/artifact-rename.md`
Planning directory: `TASKS/WIP/2026-10-07-artifact-rename/`
Execution plan: [todos.md](./todos.md)
Status: planning

Orchestrator: gather initial details, inspect relevant code, and append numbered Q&A rounds at the end. User: answer questions inline. Preserve prior rounds, user wording, and unresolved concerns; a messy chronological record is fine. Continue until both parties agree implementation can proceed in isolation, then populate todos.md.

## Initial user details

From the user, 2026-10-07:

- Everything started out calling this the Repository service — "the environment repository" or "the artifact repository". The user does not like the word repository.
- Its job: hold all the capabilities, reminders, and metadata associated with each environment.
- Capabilities span agent skills, `llms.txt`, MCP servers, potentially other agents, and possibly A2A agent cards.
- The change must go through all code and all documentation. **It is not a find-and-replace**; the prose has to make sense and talk about artifacts naturally. Artifact does not need to be precisely redefined at every mention — this is simply the new parlance.
- Riding along with this work: settle a good vocabulary for the whole project and put it in `PRODUCT/`.
- The card is a one-off, not a component iteration: drop the `-1` suffix, no `-future` companion. (Done: card is now `TASKS/KANBAN/artifact-rename.md`.)

## Orchestrator survey of current usage

"Repository" currently carries **three unrelated meanings** in this repo. Only the first is being renamed; conflating them is the main risk in this task.

1. **The business service** — the thing being renamed to *artifact service*.
2. **The persistence/data-access layer** (`service/repositories/`, `ArtifactRepository`) — the ordinary repository pattern for database access. Legitimately named.
3. **Git sense** — "repository root", "this repository" in `scripts/README.md` and `AGENTS.md`. Must not change.

### Code surface (small)

The implementation is nearly already in the new parlance; only the directory name carries the old term.

- `service/services/repository/index.ts` — the only business-service file. Its exported class is already `SavedArtifacts`, plus `FIXED_NAMES`. No internal identifier says "repository" except the constructor parameter `private repository: ArtifactRepository`, which refers to the persistence object.
- Import sites to update if the directory moves: `service/app.ts:8`, `service/services/environment/index.ts:2`, `service/services/environment/validation.ts:3`.
- Imports that reference the **persistence** layer and should not change: `service/app.ts:7`, `service/services/environment/files.ts:5`, `service/services/environment/validation.ts:2`.
- No route path, table, or column contains "repository". The card's "no API renames" exclusion is satisfied with nothing to list.

### Documentation surface (the actual work)

- `ARCHITECTURE/repository-service.md` (6) → `artifact-service.md`. Opening paragraph explicitly contrasts the component with the persistence layer and carries a "Planned rename to artifact service" sentence that should be dropped once the rename lands.
- `ARCHITECTURE/README.md` (8) — structure list, layers line, components list, "repository storage".
- `ARCHITECTURE/environment-service.md` (6) — includes a `repository (artifact) service` hedge to clean up; also one Git-sense hit (`repository-root .env`) that must survive, and a `repository-service-future` reference that links from `ARCHITECTURE/` into `TASKS/`, which `AGENTS.md` forbids.
- `ARCHITECTURE/external-observers.md` (1) — "durable repository content".
- `PRODUCT/README.md` (1) — component bullet.
- `TASKS/README.md` (1) — component list.
- `TASKS/KANBAN/`: `repository-service-1.md` (10) and `repository-service-future.md` (6) rename; inbound links from `environment-service-1`, `environment-service-future`, `rook-client-1`, `rook-client-future`, `demo-1`, `agent-plugins-future`.
- `TASKS/WIP/2026-10-01-external-observers-1/brainstorm.md` (1) — inside the user's own recorded answer ("the repository service or artifact service, whatever we're calling it now"). See Q6.
- `TASKS/COMPLETE/**` — untouched by decision.

## Round 1 — High-level unresolved issues

1. **Question:** Confirm the term hierarchy the vocabulary doc will codify: **artifact** is the umbrella; its kinds are **capability**, **reminder**, and **metadata**; and *capability* is itself the umbrella for agent skills, `llms.txt`, MCP servers, A2A agent cards, and other agents. Is that the intended shape, or are reminders/metadata siblings of artifact rather than kinds of it?
   **Answer:** Yep, we'll also have other vocabulary terms in there.

2. **Question:** Docs currently say "reminders/memories" in several places, and the product bullet says "reminders/memories". Should the vocabulary settle on one word (recommend **reminder**, with *memory* noted as a rejected synonym), or do the two terms mean genuinely different things?
   **Answer:** Yeah, sure, let's just unify behind reminders and then in the vocabulary definition say reminders could be like to-do list or memories that you want to keep track of or whatever. I don't want to say anywhere that we explicitly rejected a synonym, that's too legalistic. This needs to be a quick read.

3. **Question:** Where should the vocabulary live and what should it be called? Recommend a new `PRODUCT/vocabulary.md` linked from `PRODUCT/README.md`, rather than a section inside the README, so architecture docs can link to it. Agree?
   **Answer:** That sounds good

4. **Question:** Keep the persistence layer at `service/repositories/` with class `ArtifactRepository`? Recommend **yes** — it is the standard data-access repository pattern, and with the business component renamed the collision disappears. The alternative is renaming it to something like `service/datastore/` or `service/stores/`, which is a bigger change for little gain.
   **Answer:** Sure, that makes sense.

5. **Question:** New business-service directory name: `service/services/artifact/` (singular, matching the existing `service/services/environment/`)? Or `artifacts/` plural, since it holds many?
   **Answer:** I guess singular's fine.

6. **Question:** `TASKS/WIP/2026-10-01-external-observers-1/brainstorm.md` contains the old term inside your own verbatim answer. Recommend **leaving it alone** as a historical planning record — but that task is dispatch-ready and its worker will read it. Leave as-is, or add a one-line editor's note that the artifact service is the current name?
   **Answer:** maybe just make a note that there is another task to rename the repository service to be artifact service because it might come up during merge conflicts.

7. **Question:** For the two KANBAN cards being renamed: change filenames *and* rewrite their body prose into the new parlance (recommended, since `repository-service-1.md` is unplanned and will be brainstormed next), or filenames plus link fixes only?
   **Answer:**Yeah, we want to change any task that mentions the old terminology so that when it comes time to execute that task it mentions the new terminology and makes sense.

8. **Question:** Fix-in-passing: `ARCHITECTURE/environment-service.md` links into `TASKS/` (the `repository-service-future` retention note), which `AGENTS.md` prohibits. Include that cleanup here since the link target is being renamed anyway?
   **Answer:** Yeah, clean up that that's that's a good call

9. **Question:** Should this be dispatched to a worker in a worktree per the standard flow, or is it small enough that you want me to do it directly in the main checkout? It is mostly prose judgment, which argues for care rather than parallelism, but the project rule is that every task gets a worktree.
   **Answer:** No, we're still gonna do the work tree thing. but this one is not gonna require any like user quality checking at the end. it's just gonna be a quick merge

10. **Question:** Beyond the obvious nouns, which of these should the vocabulary pin down: *environment* and environment identity/hierarchy, *observer*, *activation/deactivation*, *dwell* and reference counting, *personal* vs *publisher* artifacts, *approval*, *agent plugin* and *host*, *ROOK_HOME*? Any you would rather leave out, or others to add?
    **Answer:** Dwell is too low levelReference counting is too low level as well personal versus public is better terminology, We'll add approval and agent plugin whenever we get to it. Go ahead and add ROOK_HOME and ROOK_PORT