# Brainstorm: Environment service — 1

Official task: [environment-service-1](../../KANBAN/environment-service-1.md)
Planning directory: `TASKS/WIP/environment-service-1/`
Execution plan: [todos.md](todos.md)
Status: planning

## Fresh start

The user requested deletion of the previous WIP directory without reading it and a fresh planning pass. The previous files were deleted without inspection. This record starts from the current authoritative architecture and the user's new answers, not the discarded planning record.

## Starting point

[Environment service architecture](../../../ARCHITECTURE/environment-service.md) defines activation, deactivation, environment listing, in-memory active state, and coordination with saved capabilities and reminders. Future state changes, freshness tracking, search, and hooks are separate from initial implementation planning.

This is the first numbered increment. Deferred additions go into [environment-service-future](../../KANBAN/environment-service-future.md); later bounded slices become `-2`, `-3`, etc.

## Round 1 — Initial implementation scope

1. **Question:** Starting from the architecture, what do you want the first working version to include, and what should we leave for later? Please give your initial thoughts before we work through detailed contracts.
   **Answer:** All the endpoints mentioned in ARCHITECTURE for this component. For each endpoint for each endpoint, we will implement the bare minimum just to show that it is working. We don't have to have persistent storage yet or the repository. Service yet, but it would be good to have placeholders for them. And we probably need to describe what those placeholders should look like right now. The schemas and stuff should be settled enough by the end of this that we can have a concrete implementation. I don't want you to just guess at the The schemas for things.

Further questions and decisions will be appended as we discuss the task. No implementation plan or dispatch is approved yet.

State-change publishing, hooks, search, and timestamp-based freshness remain future work as documented in the architecture.

## Round 2 — Implementation shape

1. **Stack:** Preferred backend language/framework? Local-only service for now? HTTP + JSON?
   **Answer:** Use TypeScript for the actual implementation of the server. HTTP plus JSON seems perfect. Local only service is probably going to be what this is forever. It's going to be the local agent connecting to the local service.

2. **Activation:** Store supplied capabilities, reminders, and metadata in memory only? Skill-file creation under `ROOK_HOME/skills/` now, or later?
   **Answer:** Yes, for now, just in memory only. stored capabilities will probably a fast follow. so make a note in the repository service task that once we get the repository service set up, we're going to hook it into the environment service. That's part of that task. Let's stick this under ROOK_HOME/capabilities and ROOK_HOME/reminders. And we need to work on the path structure there. Yeah, so actually actually it's gonna be more like this. ROOK_HOME/sessions/<identifier>/{capabilities|reminders}

3. **Lifecycle:** Deactivation deletes the environment or marks it inactive for listing? Repeated activation replaces its data? Multiple observer sources need handling now, or later?
   **Answer:**  Deactivation removes the environment from the internal in-memory storage. Once we start storing things, then we will still want to keep a history. but that's for a future issue. Reactivation replaces its data. We'll also want to have a timeout of Of say ten minutes or so, or an environment that is not Been seen in a while will be deactivated. We're not gonna worry about multiple observers quite yet.

4. **Capabilities:** Which types work now—skills, llms.txt, MCP server details? One representative activation payload would help establish the schema without guessing.
   **Answer:** We need to handle agent skills, which is itself going to be basically a directory structure of skills and references and scripts and And whatever else is in the agent skill standard. LLMs.text is also an early thing I want to include. We're going to hold off on MCP servers right now. You don't ask about it, but the reminders also need to be included in a first version. And they are going to act like agents.md. Notice that capabilities can be multiple sets. So mini skills or mini skills plus LLMs that text. So we need to accommodate that.

5. **Listing:** Capability summaries only, or also reminders and metadata? For skills, which header fields? Example desired response?
   **Answer:** The listings will start with capability summaries only. Oh, but we also need to include a mention of which directory the skill resides in. And that opens up a bit of a can of worms here because when there is a skill or LLMs.txt reference by an activated environment, we need to create a session Directory as described above for that so that the agent can access them using its normal skill reading capabilities. There are some good patterns for this that we can crib from Old Rook.For skills we just need to list the entire YAML header.I'm not going to craft the example desired response, but actually that's something that you could probably craft soon and we can go back and forth based on that.

6. **Placeholders:** Empty repository-service/persistence interfaces, or callable stubs returning no saved capabilities? What should the environment service call now?
   **Answer:** We probably need to talk about that structure for a particular session. The agent needs to have a directory that it can refer to and see all the skills. And so there's a bit of organization required there. Tell me if I misunderstand what you're talking about here.

7. **Verification:** Direct API calls against the running service sufficient? One activate → list → deactivate → list walkthrough, plus automated tests?
   **Answer:** Sure, that sounds fine.

## Incremental delivery — user direction

- Small working increments across components: service, example observer, client, plugin.
- Each ticket: explicit “this time” scope; deferred additions carried into follow-up tickets.
- Subsequent tickets take another small slice, not the entire remaining component.
- Add `get_environment(environment_id)`: full capabilities, reminders, metadata; primarily for the Rook client. Agents primarily read exposed files.
- First service increment: TypeScript, local HTTP/JSON, in-memory state; activate, deactivate, list, get.
- Capabilities: multiple skills and/or llms.txt; reminders included; MCP details later.
- Files: `ROOK_HOME/sessions/<identifier>/{capabilities|reminders}`. Session meaning/layout still to settle.
- Deactivation removes in-memory entry; reactivation replaces data. Multiple observers deferred. Timeout suggested around ten minutes; scope to confirm.
- Persistence/repository integration follows. User now also identifies retained inactive environments/history as future work, superseding the earlier exclusion; exact meaning deferred.
- Verification: running API walkthrough plus automated tests.

## Round 3 — Sessions and concrete data

1. **Session identity:** What does `<identifier>` represent—agent session, service run, environment, something else? Who creates it? Do API calls need a session argument?
   **Answer:** The observer will not know what agent sees the Environments or skills, and the observer will not know what session that agent is in. So we can't add Our agent or session to those endpoints. Rather, for now, I guess we just need one place that serves as a capability And a reminder directory. Let's use ROOK_HOME/{capabilities|reminders} For now, in the future I might change this decision.

2. **File layout:** Within a session, group capabilities/reminders by environment? Example: `capabilities/<environment>/<skill>/SKILL.md` and `reminders/<environment>/AGENTS.md`. Or a shared skill directory? Naming must accommodate URL-like environment IDs.
   **Answer:** As stated above, sessions are now deemed to be ir irrelevant for this, for the time being. Sorry for the confusion. The environment must accommodate the URL like URL-like environment IDs, but we can just cast them into something that fits into the file system naming format. This is a place where you should definitely look at at old rook in the other directory to see how they do that because we solve that there.

3. **Activation payload:** Proposal below: typed capability array; skills carry relative-path file contents; llms.txt carries text. Suitable starting point? Need non-text files now?
   **Answer:** Aside from the note mentioned below, this is a good schema.

   ```json
   {
     "environment_id": "web:example.com",
     # "observer_source": "chrome", -- We don't need this field because the environment and its capabilities are independent of who saw them. For example, we could have a Safari or a Firefox plug-in, but the environment ID and the capabilities associated with the site would remain the same.
     "capabilities": [
       {
         "type": "skill",
         "files": {
           "SKILL.md": "---\nname: example\ndescription: Example skill\n---\nInstructions",
           "references/guide.md": "Reference text"
         }
       },
       { "type": "llms_txt", "text": "# Example site\nSite information" }
     ],
     "reminders": "Use the user's preferred terminology.",
     "metadata": { "title": "Example site" } # This is a good start, but we'll figure out something better later.
   }
   ```

4. **Responses:** List proposal: environment ID → capability summaries, each with type and absolute path; skill summaries include the complete parsed YAML header. Get proposal: full activation data plus materialized paths. What should change? Is llms.txt's summary just type/path, or include descriptive text?
   **Answer:** I don't know how much parsing you have to do for the YAML header. You just have to extract it. I think that's everything above the `---` Right? We definitely want to include the materialized path to where these skills are. And the LMs that text is just the type and path, but we don't need descriptive text.

5. **Files and lifecycle:** Remove exposed files on deactivation? Start empty after restart? Implement the roughly ten-minute inactivity timeout now, or carry it forward? With no saved inactive entries yet, okay for inactive-only listing to return `{}`?
   **Answer:** For now, let's not remove the files upon deactivation. It's just something we won't mention to the agent. As an aside, for the plug-in V1 task, part of the instructions that go to all of the plugins are going to be to not list that directory. And maybe even we chmod that directory So that it is not listable as well. Let's not start empty after restart. And actually, let's not worry about the 10-minute inactivity timeout for now. We'll still keep the d deactivate endpoint and calling the deactivate endpoint will remove that environment from the list of active environments, but we won't currently modify the capabilities or reminders directories to remove that content. I don't know what you mean with the inactive entries, okay f for l listing to return `{}`.

6. **Repository placeholder:** Separate from session files. Proposal: an interface for loading saved capabilities/reminders/metadata; initial stub returns none. Environment activation calls it, and the repository-service follow-up replaces it. Useful now, or only mark the future connection point?
   **Answer:** That sounds good. Also, you gave me an idea for repository service future. One of the things that we want to do is Make it possible for users to add. reminders and capabilities to a given environment. Probably we'll stick that in a path like capabilities/<environment>/personal/<skill>/SKILL.md. In the future of the plug-in so the dash future task We'll want to make sure to add instructions about how to author Personal capabilities and reminders for a given environment basically will instruct the agent to write them to this personal directory.

7. **Runtime choice:** Node.js + a small HTTP framework such as Fastify? Any preference before we specify routes and tests?
   **Answer:** Node.js and Fastify seem appropriate

## Round 3 synthesis

- Node.js, TypeScript, Fastify; local HTTP/JSON.
- No sessions or observer-source argument. Shared `ROOK_HOME/capabilities/` and `ROOK_HOME/reminders/`.
- Activation payload accepted apart from removing `observer_source`: multiple skill file maps and/or llms.txt text, reminder string, metadata object.
- List: skill YAML header + materialized path; llms.txt type + path only. Get: full environment information and paths.
- Deactivation removes active entry, keeps files. No inactivity timeout this iteration. Restart meaning needs clarification.
- Saved-content interface + empty stub accepted; real repository integration follows.
- No edit/write endpoint. Possible file watchers later.
- Plugin iteration 1: no root-directory enumeration; discover active content via API paths. Non-listable filesystem permissions are only a suggestion, not an agreed enforcement mechanism.
- Future cards updated: environment offers; temporary/permanent accept/reject decisions; database-backed approvals; per-capability content hashes and selective reapproval; client approval visibility; personal directories and plugin authoring instructions.

## Old Rook reference findings

- `server/src/runtime/workspace/workspaceSources.ts`: `safeName` lowercases, replaces non-`a-z0-9_-` runs with `-`, trims edge hyphens; `environmentNicknames` handles collisions with numbered suffixes. Normalization alone is not collision-safe. Use as reference, not automatic adoption.
- `ARCHITECTURE/server.md`, “Environment offer and approval”: bundle hashes and user decisions govern workspace exposure. New requirement: reapprove individual changed capabilities.
- Reference checkout: `/Users/johnberryman/projects/github/arcturus-labs/old-rook/`.

## Round 4 — Remaining contracts

1. **Restart:** Keep files only, with active environments repopulated by observers? Or restore the active list too? The latter needs persisted state beyond an in-memory map. Which did “not start empty” mean?
   **Answer:** Yes, for now keep the files and when observers push new capabilities in just overwrite the existing files for now. I don't know if I understand what you mean by restore the active list to. Yeah, I don't know what the rest of this means.

2. **Inactive listing:** Deactivation deletes the only environment record; retained files alone do not form an inactive catalog. For now, return `{}` when `active=false`, regardless of `inactive`? Include saved inactive entries after repository integration?
   **Answer:**Spell this out for me in the conversation. I don't know what you're getting at here either.

3. **Paths:** Proposal: `capabilities/<safe-environment>/<skill-name>/SKILL.md`, `capabilities/<safe-environment>/llms.txt`, `reminders/<safe-environment>/AGENTS.md`. Derive the environment folder from Old Rook's slug plus an ID-hash suffix to avoid collisions. Suitable? This identity hash is separate from future capability-content approval hashes.
   **Answer:**I don't know why you need the ID hash suffix to avoid collision. The environment IDs are all unique. Make sure not to have an ID suffix and tell me if there's some reason that you know we need something and I'm not seeing it.

4. **YAML and responses:** Frontmatter is *between* the opening and closing `---` lines. Return that block as raw text (no delimiters), rather than a parsed object? Proposed list value: array of `{type, path, header?}`; skill path is its directory, llms.txt path is its file. Get: `{environment_id, capabilities, reminders, metadata}` with full capability data plus paths and a separate `reminders_path`. Agree or adjust?
   **Answer:**Yeah, I think this is good for now.

5. **Input rules:** UTF-8 text files only this iteration? Require `SKILL.md` with a valid header/name; reject duplicate skill names and multiple llms.txt entries per environment? Reject absolute/traversal paths; treat scripts as files, never execute them. Omitted capabilities/reminders/metadata on reactivation clear the previous active values?
   **Answer:**UTF-8 text files only require the skill.md to have a valid header and name.Reject duplicate s skill names. And multiple LLMs.text per entries per environment, I agree. Yeah, I agree with everything here. The agents can execute the scripts just like they execute scripts within agent skills. But there's no reason for the service to ever execute any of the scripts. I don't know what you mean by omitted capabilities, reminders, metadata, owner activation, clear the previous active values.

6. **HTTP contract:** Proposal: POST `/environments/activate`, POST `/environments/deactivate` (ID only); GET `/environments` for listing; GET `/environments/detail?environment_id=...` for details. Activate/deactivate return 204; unknown detail 404; unknown deactivate succeeds; invalid input 400 with `{error: {code, message}}`. Loopback binding; any changes?
   **Answer:** Yeah, this is good.

7. **Replacement files:** If reactivation drops a skill or omits reminders, keep its old files but omit them from API responses, like deactivation? On changed content, replace that capability's files so removed files do not remain inside the active skill?
   **Answer:** Actually, I see where some confusion could arise here with there being no real system of record for the capabilities or reminders. So what you say here seems good. But maybe for this version one issue we actually should persist the capabilities and metadata and reminders. For each environment I think we can use the same basic schema or schema inspired from above for the database schema. And whenever the observer pushes capabilities to us, we just write that to the database. And if observer pushes capabilities that are different from what's already in the database, but with the same name for the same environment, then we overwrite them. So I guess everything for now is an upsert. We'll probably want to discuss the schema though.

## Round 4 synthesis

- SQLite persistence now included for capabilities, reminders, metadata. Supersedes empty-stub-only persistence scope; coordinate with repository-service-1.
- Upsert incoming capabilities by environment/name; overwrite supplied items. Meaning of omitted items/fields still to confirm.
- Keep files across deactivation/restart; no inactivity timeout.
- No hash suffix for environment directories. Need reversible filename encoding, not lossy slugification.
- Response shapes, raw YAML header text, HTTP routes/statuses accepted.
- UTF-8 files; valid skill header/name; no duplicate skills or multiple llms.txt entries per environment; reject unsafe file paths. Service never executes scripts; agents may use skill scripts.
- Standard logging from the start across all `-1` tasks. Backend: Fastify's built-in Pino, structured logs, request IDs, lifecycle/operation/error context; no raw private payloads. Document log access and verify failure diagnostics.

## Round 5 — Persistence and logging

1. **Active versus saved:** “Active” means observed since this server started and not deactivated. “Saved” means content exists in SQLite, whether active or not. Proposal: restart keeps database/files but starts with no active IDs; observers activate them again. Correct?
   **Answer:** This is all correct, yes.

2. **Listing with persistence:** Proposal: `active=true` includes active IDs; `inactive=true` includes saved IDs not currently active. Both true = union; both false = `{}`. Default = active only. Get can retrieve any saved environment, including inactive. Agree?
   **Answer:** All agree, yes.

3. **Upsert example:** First activation supplies skills A+B and reminders. Next supplies only updated A. Keep B and reminders in the database and returned capabilities? Recommendation: yes—omission means unchanged. Empty reminder string explicitly clears reminders; removal of capabilities waits for later work. What should an empty capabilities array mean?
   **Answer:** I do not want an empty reminder string to explicitly clear the reminders. Pretty much any time an observer sends capabilities our way or reminders our way that get upserted into the database.

4. **SQLite shape:** Proposal: `environments(environment_id PRIMARY KEY, reminders TEXT, metadata_json TEXT)` plus `capabilities(environment_id, type, name, content_json)` keyed by environment/type/name. Skills use header name; llms.txt uses a fixed name. Skill content stores the accepted file map; llms.txt stores text. Active IDs stay in memory. Metadata: replace whole object when supplied, retain when omitted. Suitable?
   **Answer:** A problem here is that in the future environments could have multiple reminders. For example, the reminders supplied by the official source, but also the personal reminders that I've saved for myself. This won't actually be common, but it will occur sometimes. Therefore, I think a reminders table that looks like the capabilities table. more or less should be what we have. The reminders table won't have a type because it's always going to act kind of like agents.md. --- Actually what if we just combine the capabilities, the reminders and the metadata into one table that looks kinda like the capabilities table, but where the type could also be reminder or metadata. We also need a boolean capable capabilities. That would be something like personal which would indicate that this is r writable by the user. But what's a good name for a table that combines capabilities, reminders, and metadata. Maybe artifacts?

5. **Environment folders:** Unique IDs can collide after lossy normalization: `web:a/b` and `web:a-b` both become `web-a-b`. No suffix needed if we reversibly percent-encode the complete ID instead: `web%3Aa%2Fb` versus `web%3Aa-b`. Use that? Reject IDs exceeding a safe filename length rather than truncate?
   **Answer:** Reversible encoding seems like a good idea.

6. **Logging:** Pino JSON to stdout; request IDs, status/duration, lifecycle, database/materialization outcomes, error stacks; debug level for extra detail. No bodies, skill/reminder text, arbitrary metadata, or sensitive query strings. Is stdout enough initially, or also rotating files under `ROOK_HOME/logs/`?
   **Answer:** Let's go ahead and start with the rotating files under Rookhome logs. I just want to make sure that it's easy to filter through the logs and get what we want. Add this decision to the architecture directory in probably a new file that applies to everything. Maybe stack.md. I don't know, What's good?

7. **Database/files consistency:** Database is source of truth; files are generated copies. Validate before saving; return activation success only after database and file writes succeed. If materialization fails, return an error and retain saved data for retry; don't newly advertise an incomplete environment. Accept this first-version failure boundary?
   **Answer:** Sure, I accept all of this.

## Round 5 synthesis

- Restart: retain database/files; active IDs start empty until observers reactivate them.
- List: active/inactive flags select current/saved-not-active sets; both true = union, both false = `{}`. Get supports any saved environment.
- Chat confirmation: upserting A after A+B retains B. No implicit deletion of omitted capabilities.
- Empty reminders must not clear saved reminders.
- Reversible environment-ID encoding; no hash suffix.
- Unified `artifacts` table proposed by user: skills, llms.txt, reminders, metadata; personal/editable flag. Final identity and API mapping below.
- Pino structured JSON with rotating files under `ROOK_HOME/logs/`; shared guidance in `ARCHITECTURE/logging.md`.
- Database is source of truth; validate first; activation succeeds only after database/files succeed. Failed materialization retains saved data for retry and does not newly advertise an incomplete environment.

## Round 6 — Artifact model

1. **Table:** `artifacts(environment_id, type, name, personal, content_json)`, primary key `(environment_id, type, name, personal)`; `type` = `skill | llms_txt | reminder | metadata`. Keep a small `environments(environment_id)` table so an environment can exist with no artifacts. `personal` distinguishes user-owned/editable content; observer upserts cannot overwrite personal rows. Agree?
   **Answer:** Yep.

2. **Keep the API small:** Retain the accepted activation JSON for iteration 1. Skills use their header names; llms.txt, reminder string, and metadata object each map to one fixed-name artifact of their type. All observer inputs are `personal=false`. Multiple/personal reminders fit the table now; authoring and richer input forms stay future work. Agree?
   **Answer:** Yep, this sounds good. Authoring will be done by the agent on behalf of the user, so there's no such thing as an input form. But yes, that's future work anyways.

3. **Empty values:** Omitted fields, `capabilities: []`, and `reminders: ""` mean no update. A nonempty reminder replaces the existing observer reminder; it does not append another row each activation. Supplied metadata replaces its object, including `{}`. Correct?
   **Answer:**Correct

4. **Get shape:** Keep `reminders` as a string and `reminders_path` for iteration 1, or return a reminder array now to accommodate the eventual multiple artifacts? Recommendation: array of `{name, personal, text, path}`; list remains capability summaries only.
   **Answer:**Correct.Sounds good

At the end of this round, remaining library choices, rotation limits, and implementation mechanics can use documented conventional defaults.

## Agreement — brainstorming complete

The user accepted all Round 6 proposals and asked to proceed if the specification was sufficient. The orchestrator considers requirements sufficient for the execution plan; `todos.md` is now populated. No implementation worker has been launched.

- `environments(environment_id)` plus `artifacts(environment_id, type, name, personal, content_json)`, artifact primary key `(environment_id, type, name, personal)`.
- Artifact types: skill, llms_txt, reminder, metadata. Observer activation writes nonpersonal rows only; personal rows are protected.
- Keep activation JSON unchanged. Skill identity from YAML name; other artifact types use fixed internal names.
- Omitted values, empty capability array, empty reminder string: no update. Nonempty reminder replaces its observer artifact; supplied metadata replaces the object, including `{}`.
- Get returns reminders as `{name, personal, text, path}[]`; no top-level single reminder path. Capability summaries/listing remain as agreed.
- Personal authoring will be agent-led filesystem work, not UI input forms. It is outside this iteration.
- Acceptance: four working HTTP endpoints; real SQLite upserts; safe exposed files; active/inactive filtering and restart behavior; useful rotating structured logs; validated through tests and a running-service HTTP/files/database walkthrough.
- Plan may select conventional implementation defaults without reopening product scope. Any genuinely omitted requirement goes back to the user.

Latest agreement and later user answers supersede earlier round proposals. Detailed acceptance checks and independent QA are in [todos.md](todos.md).
