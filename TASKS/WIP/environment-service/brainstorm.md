# Brainstorm: Environment service

Official task: [environment-service](../../KANBAN/environment-service.md)
Planning directory: `TASKS/WIP/environment-service/`
Execution plan: [todos.md](./todos.md)
Status: planning; no implementation authorized.

## Runtime storage update

Use `ROOK_HOME`, configured in `.env` and documented in `.env.example`, defaulting to `~/.rook`. Store `rook.sqlite` and `skills/` there, not in a repository-local `var/` directory. This supersedes earlier `var/` references below. Resolve the home-directory shorthand when loading configuration.

## Latest direction — direct environment API

This supersedes the earlier MCP-server plans below; they remain historical notes only.

- Remove the separate MCP agent connection component, architecture file, and task.
- Environment service exposes `list_environments(active=true, inactive=false)` directly. Both arguments are Booleans; without arguments it lists all active environments.
- Response is a dictionary keyed by environment ID whose values describe capabilities. For agent skills, return the skill-file headers. Detailed schema discussion waits until implementation planning.
- Plugins immediately include instructions for using Rook, starting with this endpoint. Hooks and expanded instructions are future work.
- The Rook client uses the same endpoint. More sophisticated environment lookup, including search, comes later.
- MCP server details remain a possible type of environment capability; removing Rook's separate MCP connection does not remove that capability type.

## Initial user details

- Flesh out each component's MVP and at least sketch its ultimate implementation. The agreed MVP becomes a separate implementation task; the longer-term description becomes a file in `ARCHITECTURE/`.
- Start with the Environment Service: discuss what it needs to do, its API, and storage.
- Use a tracer-bullet mentality: something working end-to-end through the API, business logic/service layer, repository layer, and actual data store. Do not build disconnected layers or stop at mocked persistence.
- The user supplied the old inversion brainstorm and todos as potentially outdated references, not binding requirements.

## References reviewed

- `/Users/johnberryman/projects/github/arcturus-labs/old-rook/TASKS/WIP/2026-09-29-invert-rook/brainstorm.md`
- `/Users/johnberryman/projects/github/arcturus-labs/old-rook/TASKS/WIP/2026-09-29-invert-rook/todos.md`

Useful historical direction to validate: a common environment model; distinct environment identity, observations/presence, agent relevance, and authorization; environment-associated capabilities; no replacement assistant runtime. Database metadata plus disk-backed capability artifacts was an exploration preference, not an agreed storage design. Rich subscriptions and proactive delivery were deferred. No old implementation code has been inspected.

Current component-MVP planning supersedes the old requirement to select a demo first. Neither the old data model nor its technology choices are adopted automatically.

## Proposed first tracer bullet — not agreed

An authorized caller reports one environment through an API. Business logic validates and applies the report, a repository persists it in a real data store, and an API query returns it after a service restart. Exercise this with a small external client or CLI; a real observer and MCP adapter need not block service validation.

Decide whether this first slice represents a registered environment or actual current presence before defining endpoints/schema. Saved capabilities and reminders must not imply that their environment remains active after restart. Capability discovery, review, and delivery can be subsequent vertical slices; their MVP inclusion is still open.

## Round 1 — Service boundary and first useful behavior

Please answer inline; mark unknowns explicitly. Proposals below are starting points, not decisions.

1. **Question:** Is the initial service local to one user/device, shared across that user's devices, or hosted for multiple users? Any language/framework or storage preferences? A single-user local service with SQLite is a candidate, not a selected stack.
   **Answer:**

2. **Question:** What concrete environment should the first round trip represent, and what should a caller learn from querying it? For example, a browser page reported as currently active, versus a registered website with capabilities available even when not active. Should nested context (site/page, app/workspace) be included immediately?
   **Answer:**

3. **Question:** Is report → persist → query a sufficient first tracer bullet, followed by capability slices, or must the MVP also associate and retrieve a capability? Which service behaviors are essential to call the component MVP useful?
   **Answer:**

After these answers, refine identity, observer ownership, entry/exit and stale observations, API contracts, authorization, repository/storage boundaries, and independent QA. Do not infer approval or permission to execute capabilities from their discovery.

## User follow-up — 2026-10-04

Recorded from chat; repeated dictated passages consolidated without changing their meaning. This updates the earlier proposals; it does not authorize implementation.

- Activation takes **five** arguments: required environment ID string and observer-source string; optional capabilities (originally called capabilities endpoint/input), reminders, and metadata. The initial argument-count wording was corrected by the subsequent enumeration. `observer source` explicitly replaces `originator`.
- Environment IDs follow the old Rook convention: a prefix such as `mac:` plus a unique identifier. Web examples use `web:` plus a URL; domain versus sub-URL identity remains unresolved.
- Earlier capabilities wording was ambiguous; superseded by the user's clarification: the argument is `capabilities`, a structured representation of agent skills, llms.txt, MCP server details, and other agent capabilities. Discuss its schema closer to implementation, not in the high-level architecture docs. Reminders are initially a long string functioning like AGENTS.md. Metadata is arbitrary information with schema to be determined.
- External observers provide activation inputs, e.g. Chrome or Mac accessibility observers.
- Deactivation takes environment ID and source only. Consistent use of observer-source terminology is intended; final wire names are not selected.
- Activation/deactivation update an in-memory collection of accessible/active environments with capabilities, reminders, and metadata. Timestamp tracking and determining which reports are still current are future improvements.
- The repository service stores capabilities, reminders, and metadata by environment and compares received capabilities with previously approved versions. On activation, use saved capabilities, reminders, and metadata alongside incoming values. User clarification removes environment-history tracking from scope; version comparisons and approval records remain.
- Rename the personal capabilities and memories task to **Repository service**, rather than create a duplicate placeholder. This is a business component, distinct from the persistence repository layer.
- Chrome extension observes visited websites, activates their environments, and looks for published capability information: interpreted dictated “lengths.txt” as `llms.txt`, plus well-known agent files and A2A agent cards. Exact formats/paths and discovery schema are not selected.
- Mac accessibility observer identifies applications running/in use. Additional app-specific observers may follow. Chrome and Mac are good initial targets; observers likely belong under `observers/`.
- Initial MCP behavior: list active environments with capabilities and memories/reminders. More MCP design is needed.
- On activation, expose skills under a `var/` directory for agent filesystem reads. Writable skills can be edited by the agent, and those edits must update internal/durable storage. File authority, write detection, synchronization, and approval boundaries are not specified yet.
- Environment service, repository service, and MCP server belong in one backend `service/` directory, with navigable modular code and API → business service → repository → data-store layering.
- **One shared data store, initially SQLite.** Language/framework and local versus hosted/multi-device scope remain unanswered.
- The Rook client lists active environments with capabilities and reminders. It is not the old chat app. Ordering, recently active environments, and richer behavior can come later.
- User requested starter architecture documents now. Drafts exist under `ARCHITECTURE/`, linked from its README. No separate MVP implementation tasks created yet because exact MVP scopes remain unresolved.

## Round 2 — Deferred; raised prematurely by the assistant

User correction: this discussion is about high-level component sketches, not detailed implementation contracts. The questions below are preserved as historical notes only; no answers are requested now. URL-versus-inline capabilities alternatives were assistant speculation, not user requirements.

1. **Deferred:** The user clarified that `capabilities` is structured capability information, not a capabilities endpoint. Schema design is deferred until closer to implementation. Earlier URL-versus-inline alternatives were speculative and withdrawn.
   **Answer:**

2. **Question:** If two observer sources activate the same environment, should one source's deactivation remove only its contribution, leaving the environment active while the other remains? On repeat activation, do omitted optional fields retain old values or clear them?
   **Answer:**

3. **Question:** For writable personal skills, should files be the authoritative content with SQLite tracking metadata/version, or should files be working copies synchronized back into SQLite? The durable-write-back requirement is agreed; its mechanism and conflict policy are not.
   **Answer:**

4. **Question:** Are backend, agent, observers, and client initially on one user's Mac with a shared filesystem? What backend language/framework do you prefer? This determines meaningful skill paths, authentication, and packaging.
   **Answer:**

5. **Question:** Which pieces are required in the first implementation task versus subsequent tracer bullets? Proposal: activation plus one saved personal item through real SQLite and an active query first; then skill materialization/write-back, MCP, observers, and UI in separately verifiable vertical slices. External capability delivery must include basic approval rather than defer it behind richer review UI.
   **Answer:**
