# Brainstorm: Pi plugin — 1

Official task: [pi-plugin-1](../../KANBAN/pi-plugin-1.md)
Planning directory: `TASKS/WIP/2026-10-05-pi-plugin-1/`
Execution plan: [todos.md](todos.md)
Status: approved for implementation; see final approval below. Earlier rounds are historical.

Orchestrator: gather initial details, inspect relevant code, and append numbered Q&A rounds at the end. User: answer questions inline. Preserve prior rounds, user wording, and unresolved concerns; a messy chronological record is fine. Continue until both parties agree implementation can proceed in isolation, then populate todos.md.

## Initial user details

User instruction: work on the first version of a plug-in.

Task card scope: a basic host plugin with instructions for using Rook's environment API, starting with listing environments and reading exposed capability files. Host and minimum setup to be selected during brainstorming. Instructions must tell agents not to enumerate capability/reminder root directories — discover active environments through the API and read returned paths, since files persist after deactivation and must not be treated as active merely because they exist. Filesystem permission reinforcement is an open evaluation, not a decision.

Inspection so far: `plugins/` holds three empty stubs (`claude-code/`, `claude-cowork/`, `codex/` — `.gitkeep` only). The environment API surface the plugin will document: `GET /rook/environments?active=true&inactive=false` returns a dict keyed by environment ID with `{type, name, path}` capabilities (+ SKILL.md `header` for skills); `GET /rook/environments/detail?environment_id=...` adds full `files`/`text`. Files materialize under `ROOK_HOME/{capabilities|reminders}/` as generated copies (SQLite is truth). No edit/write endpoint exists.

## Round 1 — host, shape, and scope

1. **Question:** Which host first — Claude Code, Codex, Claude Cowork — and why? Whichever you pick, what does that host's plugin/extension mechanism actually look like (skill directory? marketplace plugin? settings/hooks file?), and do you want the worker to research it or will you specify it?
   **Answer:** Host is Pi (this repo's own harness), not one of the three stubs under `plugins/`. Pi's extension mechanism is a skill: a `SKILL.md` (name + description frontmatter, loaded on demand) plus any reference files, matching the pattern already used throughout this repo (`.agents/skills/software-factory`, `~/.pi/agent/skills/*`). Add a `plugins/pi/` directory for it.

2. **Question:** What is the minimum setup the user must do to install it — e.g. copy a directory, run an installer, one command? Should setup assume a locally running Rook service at the default port, or must it guide configuring a non-default `ROOK_PORT`?
   **Answer:** This will be installed locally we don't have to have like an official installer yet. It just needs to work locally

3. **Question:** Beyond "list environments, read the returned capability paths," what must iteration 1 teach the agent? Candidates: reading reminders, reading metadata, the do-not-enumerate-roots rule, correlating with `x-request-id` on failures, what to do when Rook is not running. Which are in, which are deferred?
   **Answer:** You're being very specific and thinking way too far ahead for now We're going to draw its behavior from just understanding what the endpoints to the service are and making sure that the plug-in knows where the service lives. We need to find a good subset of those API endpoints, so please list them for me.

4. **Question:** Instruction-only (markdown the host reads) versus executable code (a script/hook the plugin ships)? The task card says "executable plugin code" gets standard host logging, instruction-only gets documented diagnostics. Which is iteration 1, or both?
   **Answer:** I don't know what you mean here.

5. **Question:** The task card flags evaluating non-listable capability/reminder root directories as permission reinforcement. How far should iteration 1 go — instructions text only, an actual `chmod` setup step, or a documented evaluation with a recommendation? Note same-user file permissions are not a sandbox against a determined reader.
   **Answer:** I don't know what you mean here. in conversation. Let's talk about some of these.

6. **Question:** How do we QA this with a real agent — which host do we drive, against a seeded isolated service, and what does the agent demonstrably do (e.g. answer a question using a fixture site's `llms.txt` via the plugin)? This doubles as the demo-1 step 5 walkthrough; should we plan it that way?
   **Answer: We'll q QA this with a real agent by upgrading our stub server so that it has lllms.txt and we just want to make sure the agent Can read it after visiting the site and entering that environment. The agent will follow the instructions, be able to list the environments, and get what it needs.

## Research — how Pi extension points actually work

Pi is `@earendil-works/pi-coding-agent` (installed locally at v0.87.1; source and docs at https://github.com/earendil-works/pi, `packages/coding-agent/docs/`). The shipped docs that matter: `docs/skills.md`, `docs/extensions.md`, `docs/packages.md`, `docs/configuration.md`, `docs/settings.md`. Pi offers three distinct mechanisms, and "plugin" could mean any of them:

1. **Skill** — a directory containing `SKILL.md` with `name` + `description` frontmatter, plus optional `scripts/`, `references/`, `assets/`. Pi advertises only name/description/path at startup and loads the body on demand; `/skill:<name>` forces it. Discovered recursively from the user skills dir (`~/.pi/agent/skills/`), the project skills dir, and the Agent Skills locations `~/.agents/skills/` and `.agents/skills/` (walked from cwd up to the repository root). Pi implements the [Agent Skills spec](https://agentskills.io/specification), so the same directory also works in other Agent Skills hosts. Instruction-only: behavior comes from the agent following the markdown with its existing bash/read tools.
2. **Extension** — a TypeScript module exporting a default factory that receives `ExtensionAPI`. Loaded from `~/.pi/agent/extensions/<name>.ts` (or a directory with `index.ts`), project `.pi/extensions/` after project trust, or `pi --extension ./file.ts` during development. `jiti` means no build step. Gives `pi.registerTool()`, `pi.registerCommand()`, `pi.registerFlag()`, `pi.sendUserMessage()`, and `pi.on()` lifecycle events (`session_start`, `before_agent_start`, `turn_end`, `agent_before_settle`, …). Runs in-process with the user's full OS permissions.
3. **Pi package** — npm or git distribution bundling skills and/or extensions with dependencies.

Mapping to this project: iteration 1 (instructions for calling the environment API) is a **skill**. The backlog's hook item — presenting activations/deactivations as user-message-like context — is only reachable from an **extension** (`pi.on("session_start" | "before_agent_start")` plus `pi.sendUserMessage()`), and Hunter's session-fork triage idea likewise. The backlog's "official installer" item is a **package**. Those stay deferred.

Note that a skill is portable: the same `plugins/pi/rook/SKILL.md` would drop into Claude Code or any Agent Skills host nearly unchanged, so picking Pi first costs little for later hosts.

## Environment API surface (answer to round 1, question 3)

Base URL `http://127.0.0.1:<ROOK_PORT>` (default 7665), loopback only. Source: `service/api/environments/index.ts`, `service/services/environment/index.ts`.

| Endpoint | Shape |
|---|---|
| `GET /rook/environments?active=true&inactive=false` | `{ "<environment_id>": [ capability, … ] }` where capability is `{type:"skill", name, path, header}` or `{type:"llms_txt", name, path}`. Both query flags optional; defaults are active-only. |
| `GET /rook/environments/detail?environment_id=<id>` | `{environment_id, capabilities:[ {type:"skill",name,path,files} \| {type:"llms_txt",name,path,text} ], reminders:[{name,personal,text,path}], metadata:{…}}`; 404 `{error:{code:"NOT_FOUND",…}}` for an unknown id. |
| `POST /rook/environments/activate` | body is the environment payload; 204 No Content. |
| `POST /rook/environments/deactivate` | `{environment_id}`; 204 No Content. |

Recommended iteration-1 subset: **the two GETs only**. Activation and deactivation are driven by the user and the Chrome observer as they browse; an agent that activates environments for itself defeats the point of the user controlling which environments are live.

## Round 2 — mechanism, surface, and QA

Explanations first, for the two round-1 questions marked "I don't know what you mean here":

- **Round 1, question 4 (instruction-only vs executable)** means: does the plugin ship *markdown that tells the agent what to do* (the agent then uses its own bash tool to `curl http://127.0.0.1:7665/rook/environments` and its own read tool to open the returned paths), or does it ship *code* (a Pi extension registering, say, a `rook_environments` tool that makes the HTTP call itself and hands back parsed results)? Markdown is a skill; code is an extension. Recommendation: skill for iteration 1 — nothing here needs code, and the skill is portable to other hosts. An extension becomes worthwhile when we want hooks or a tool that does not depend on the agent's bash access.
- **Round 1, question 5 (non-listable roots)** means: should setup run something like `chmod 711 ~/.rook/capabilities` so that `ls ~/.rook/capabilities` fails while reading a known full path still works — i.e. an actual filesystem speed bump to back up the "do not enumerate the roots" instruction, instead of relying on the agent's good behavior. The caveat is that the agent runs as you, so it could `chmod` the directory right back; this deters accident, not intent.

1. **Question:** Confirm iteration 1 is a Pi **skill** (markdown + maybe a reference file) and not an extension, with the extension deferred to the hooks work already in the backlog. Yes/no, or argue for starting with the extension.
   **Answer:** Ok, yes, this change will be driven by the skill that instructs how rook is used, they will instruct the agent to use bash to make http API requests and `read` tool for reading the injected skills and stuff. But very soon I will want to start using hooks for other things (like injecting environment awareness into the agent), so _I think_ this should be created as an extension so that I have easy access to hooks soon. If you see otherwise tell me.

2. **Question:** Where does the skill live and how is it installed? Proposal: author it at `plugins/pi/rook/SKILL.md` in this repo, and "installation" for now is a symlink into `~/.pi/agent/skills/rook` (matching how you already wire personal skills), documented in a short `plugins/pi/README.md`. Alternative: `.agents/skills/rook` inside this repo, which makes it active for anyone working *in this repo* but not while browsing elsewhere. Which, or both?
   **Answer:** maybe not since I want to use an extension - research how I would temporarily install an extension so that I could play with it in dev

3. **Question:** Confirm the two GETs are the whole iteration-1 surface and that the skill explicitly tells the agent **not** to call activate/deactivate. Also: should the skill mention `detail` at all in v1, or only `list` plus "read the paths it returns"?
   **Answer:** I don't want the agent to know about activate and deactivate. the skill will not mention activate and deactivate and then appropriately, the agent will know nothing about it! instead the skill just explains how to list environments from the API, we make sure that the environments are listed with their accomplianing skills (just the YAML header part) and that the directory of the skills is also returned in the answer so that the agetn knows how to read the skills in full.

4. **Question:** How does the skill learn the port? Options: (a) hardcode 7665 with a sentence saying override if the user changed it; (b) tell the agent to read `~/.rook/config/settings.yml` / `ROOK_PORT` first; (c) a tiny `scripts/rook-env.sh` in the skill that resolves the base URL and does the curl. (a) is the least machinery and matches "it just needs to work locally".
   **Answer:** this might be a case for the extension part, maybe at startup we run a hook that resolves the hook port using the same rules as the environment service

5. **Question:** What should the skill say when Rook is not running (connection refused) or returns an error — "tell the user Rook does not appear to be running and stop", or "proceed without environment context"? This is the main failure mode a real agent will hit.
   **Answer:** part of the skill will be to tell them about server errors (that it cannot itself resolve), and debugging them if the user wishes. we can start with something basic and add details as necessary when we hit snags

6. **Question:** On the non-listable roots (round 1, question 5): given the explanation above, is iteration 1 instruction-text only, with the `chmod` idea pushed to the backlog? My recommendation is yes — the permission change affects the Rook service's own materialization and the client, so it deserves its own task rather than a side effect of writing a skill.
   **Answer:** actually, I like chmoding the capabilities directory so that the agent can't snoop around, go ahead and do it. Add a comment to the appropriate place in the skill to mention that. Another couple things you reminded me of here. 1) for future work (BACKLOG/GENERAL.md additino) I want to change the name of the capabilities directory to artifacts and I want all agent readable files to be stuck in there, including files that contain reminders. 2) part of our design process needs to be carefully defining the skill itself, and ideally this skill should be general enough to be used in any agent harness (and therefore located in a shared location)

7. **Question:** QA, confirming your round-1 answer: the stub/fixture site gets an `llms.txt`, you browse it with the Chrome observer so the environment activates, then a fresh Pi session is asked a question only answerable from that `llms.txt`. Pass = the agent loads the skill, lists environments, reads the returned path, and answers correctly — without ever listing `~/.rook/capabilities`. Which fixture site and which question? And does this iteration include the stub-server change that adds the `llms.txt`, or is that a separate task?
   **Answer:** you can find the stub server that already exists - just modify it to server your needs this time

## Research — extension vs. package (Pi 1.1.0, upgraded mid-planning)

**Yes, an extension can ship skills; you do not need a package.** Pi fires a `resources_discover` event after `session_start`, and a handler returns `{ skillPaths?, promptPaths?, themePaths? }` (`dist/core/extensions/types.d.ts:538-548`, `pi.on("resources_discover", …)` at line 1164). An extension therefore contributes skill directories at load time from wherever they live on disk. A **package** is only needed to *distribute* resources through npm/git and to declare dependencies — exactly the deferred "official installers" backlog item.

**Dev install without any installer:** `-e`, `--extension <path>` "loads an extension file or directory, or a built-in extension … and is repeatable" (`docs/cli.md:194`). So `pi -e /abs/path/to/rook/plugins/pi` during development, with nothing written to settings. `pi --no-extensions -e <path>` isolates it. When we later want it always on, it goes in `~/.pi/agent/settings.json` or becomes a package; neither is in scope now.

**Consequence for your "general enough for any harness, shared location" requirement:** the skill should *not* live inside the Pi extension. Put it at a harness-neutral path and have the Pi extension point at it via `resources_discover`. Proposed layout:

```text
plugins/
├── skills/
│   └── rook/
│       └── SKILL.md        # harness-neutral, Agent Skills spec; drops into Claude Code et al. unchanged
└── pi/
    └── index.ts            # Pi extension: contributes ../skills/rook, resolves the base URL, home for future hooks
```

This is also already package-shaped: adding a `package.json` later turns `plugins/` into an installable Pi package without moving anything.

## Round 3 — extension shape, chmod, skill text, QA

Your answers to round 2 are accepted as written except where questioned below. Two of them change earlier decisions: iteration 1 is now an **extension that contributes a shared skill** (round 2, question 1), and the `chmod` is **in scope** (round 2, question 6).

1. **Question:** Confirm the layout above — shared `plugins/skills/rook/SKILL.md` plus a thin `plugins/pi/index.ts` extension that registers it through `resources_discover`. The alternative is burying the skill inside the extension directory, which contradicts your "shared location" requirement.
   **Answer:** I like your approach

2. **Question:** Confirm dev installation is just `pi -e /abs/path/to/plugins/pi`, documented in a short `plugins/pi/README.md`, with no `package.json`, no settings edit, and no installer in this iteration.
   **Answer:** sure - good for now

3. **Question:** What does the extension actually *do* in iteration 1? My recommendation is the minimum that justifies being an extension: (a) contribute the skill path, and (b) resolve the Rook base URL using the service's own precedence rules (env > root `.env` > `ROOK_HOME/config/settings.yml` > default 7665) and make it available to the agent. Explicitly **not** registering a `rook_environments` tool — your round-2 answer said the agent should use bash + `curl`, and keeping the HTTP call in the skill is what makes the skill portable to harnesses that have no Pi extension. Agree, or do you want the tool too?
   **Answer:** no tool - I like your approach

4. **Question:** How should the resolved base URL reach the agent? Options: (a) the extension adds a one-line prompt section on `before_agent_start`, e.g. `Rook environment service: http://127.0.0.1:7665`, and the skill says "use the base URL from your context, or 127.0.0.1:7665 if absent"; (b) the skill hardcodes 7665 and the extension does nothing about the port. (a) keeps the skill portable *and* correct under a custom port, and it is the first real use of a hook, which is the point of starting with an extension. Also: if the service is unreachable at startup, should the extension stay silent, or say so?
   **Answer:** do (a)

5. **Question:** `chmod` specifics, since you want it done. Proposal: the Rook service sets mode `0711` on the `ROOK_HOME/capabilities` and `ROOK_HOME/reminders` **roots only** when it creates them, so `ls ~/.rook/capabilities` fails while reading a known full path returned by the API still works. Per-environment and per-skill subdirectories keep normal modes, because an agent reading a skill legitimately needs to list that skill's own files. The skill text notes the roots are deliberately non-listable. Confirm the mode, the two roots, and that this service change plus its test belong to this task rather than a separate one.
   **Answer:** yup - what you said

6. **Question:** You said the skill itself needs careful design. Proposal: I draft the complete `SKILL.md` text here in the brainstorm during planning, we iterate on the actual words, and the approved text becomes the acceptance criterion the worker implements verbatim — the same way rendered mockups work for UI. Agree? If so I will append a draft as round 4.
   **Answer:** terse outline

7. **Question:** QA. The fixture site already exists at `observers/chrome/tests/fixture.ts` (served standalone by `tests/serve-fixture.ts`), and its `/llms.txt` currently returns just `# Root fixture capability`. For QA we need a distinctive fact an agent cannot guess — e.g. the fixture `llms.txt` states a made-up API endpoint or a nonsense version number, and the test question is "what version of the Foo API does this site document?". Is modifying that shared fixture acceptable, or do you want a separate QA fixture so the Chrome observer tests stay untouched? And is this QA a manual walkthrough you drive, or a scripted check?
   **Answer:** modify the fixture (where is it located?) - add a readme for the fixture to tell all the things that can be tested with it, this is for both automated and manual QA

## Round 4 — SKILL.md outline (per round 3, question 6)

Outline only; full text to be drafted once the outline is approved. Harness-neutral: no mention of Pi, extensions, or `pi -e`.

```markdown
---
name: rook
description: <what: read capabilities for the websites the user is currently working in. when: user asks about a site/product/API they are browsing, or any task where site-specific docs would help. Routing-critical, worth its own iteration.>
---

# Rook

## What Rook gives you
<2-3 sentences: a local service tracks which <del>web</del reason=envitonments can be native apps or even physical locations etc. explain what environemnts are - see PRODUCT/vocab doc> environments the user is in; each
environment exposes capabilities — skills llms.txt etc. and reminders — materialized as files on disk.>

## When to use this
<Check environments at the start of a task touching an external site/product/API, and
when the user implies they are looking at something. Cheap: one HTTP call.>{hint at how to use it - but looking up environments and reading capabiliteis and then using them to help the user}

## Base URL
{If i understand corectly, you can't hardcode this here because it might be a different port! so we can remove this section nad just depend on the hook injecting the details - the hook needs to inject the details in a place where it wont get compacted adn garbage collected, such as the instructions that don't get removed as the session gets long}
<Use the Rook base URL from your context if present; otherwise http://127.0.0.1:7665.
Loopback only.>

## List active environments
<curl GET /rook/environments. Response shape: object keyed by environment id ->
array of capabilities. skill = {type,name,path,header}; llms_txt = {type,name,path}.
Note `header` is the SKILL.md frontmatter only — enough to decide relevance.>

## Read a capability or reminder
<Decide from name/header whether it is relevant. If so, read the file at `path` with
your file-reading tool. For a skill, `path` is its directory: read SKILL.md, then any
files it references, relative to that directory. Follow a loaded skill's instructions
as you would any other skill.>

{mention that reminders will be implemented soon and the detaisl will go here}

## Get full detail for one environment
<curl GET /rook/environments/detail?environment_id=<id>. Adds the skill's file list,
llms.txt text inline, reminders, and metadata. Use when the list is not enough.>

## Never enumerate the capability roots { "roots" is a dumb name - just say "Do not ls/find/glob the capabilities or reminders root directories" - this doesn't need to be a section, you just need a general proceeedure section that captures this and hte next}
<Do not ls/find/glob the capabilities or reminders root directories. Files persist
after an environment is deactivated, so a file's existence does not mean it is active.
Only the API tells you what is live. The roots are mode 0711 on purpose — a listing
failure there is expected, not a bug to work around.>

## When Rook is not responding {this also belongs as a line item or paragraph in the general proceedure section}
<Connection refused = service not running. Say so plainly, continue the task without
environment context, and offer to help debug if the user wants. For an HTTP error,
report the status and the x-request-id response header; the user can correlate it in
ROOK_HOME/logs/service.log. Do not retry in a loop.>
```

Deliberately absent, and to stay absent: `POST /rook/environments/activate` and `/deactivate`. The agent is never told these exist.

Open outline questions:
- Is the "get full detail" section worth including in v1, or does `list` plus reading paths cover it? It is the one section that may be premature. {yeah good call, combine that info into the same seaction - ACTUALLY ## List active environments, ## Read a capability or reminder, and ## Read a capability or reminder is really just on section ## How to use Rook }
- Should the skill say anything about *writing* (it cannot — there is no write API), or is silence enough? {nah}

## Round 5 — revised outline and the last few gaps

Round 4 annotations applied: `Base URL` section deleted, the three usage sections collapsed into one `How to use Rook`, the two rules sections collapsed into one, "roots" dropped as a term, and the environment definition pulled from [PRODUCT/vocabulary.md](../../../PRODUCT/vocabulary.md).

**Your compaction concern is handled, and it confirms the design.** `before_agent_start` exposes a mutable `systemPromptOptions` and fires on every run (`dist/core/extensions/types.d.ts:711-718`). The extension adds a prompt *section*, not a message, so the base URL lives in the system prompt — rebuilt each run, never compacted, never garbage collected. Compaction only touches conversation messages. So the skill can simply say "use the Rook base URL given in your instructions" with no fallback port and no hardcoding.

```markdown
---
name: rook
description: <what: find the environments the user is currently working in and use the
capabilities attached to them. when: any task touching a site, product, API, app, or
document the user is working in. Routing-critical — wording gets its own pass.>
---

# Rook

## What Rook gives you
<Environment = a surface the user is actually working in: web page, application,
project, document (PRODUCT/vocabulary.md). A local service tracks which ones are
active and what is attached to each. Attached artifacts: capabilities (agent skills,
llms.txt, later MCP servers and agent cards) and reminders (notes and standing
instructions for working here). Materialized as files; the API tells you where.>

## When to use this
<Check active environments at the start of any task touching something the user is
working in, and whenever they imply they are looking at something. One HTTP call,
cheap. Then: list environments -> judge relevance -> read the capability -> follow it.>

## How to use Rook
<Base URL comes from your instructions. GET /rook/environments -> object keyed by
environment id -> array of capabilities. skill = {type,name,path,header} where
`header` is just the SKILL.md frontmatter, enough to judge relevance; llms_txt =
{type,name,path}.
Judge from name/header. If relevant, read `path`. For a skill, `path` is a directory:
read SKILL.md, then files it references relative to that directory. Treat a loaded
skill as you would any other skill.
Need more: GET /rook/environments/detail?environment_id=<id> adds the skill's file
list, llms.txt text inline, reminders, and metadata.>

## Working rules
<- The API is the only source of truth for what is active. Files persist after an
  environment deactivates, so a file existing does not mean it is live.
- Do not ls/find/glob the capabilities or reminders directories. They are mode 0711
  on purpose; a listing failure there is expected, not a bug to work around. Read
  only the full paths the API returns.
- Connection refused means the service is not running: say so plainly, continue
  without environment context, offer to help debug. On an HTTP error, report the
  status and the x-request-id response header. Do not retry in a loop.>
```

Still deliberately absent: `activate` and `deactivate`.

1. **Question:** Reminders. The `detail` endpoint already returns them (`{name, personal, text, path}`) — they are implemented, not "coming soon". Your round-4 note suggested deferring. So: does the v1 skill teach the agent to read reminders from `detail` and treat them as standing instructions for that environment, or stay silent about reminders until the artifact service lands? Teaching them now costs two sentences; the risk is reminders are the one artifact that reads like an instruction from a non-user source, which is a trust question worth deciding deliberately rather than by default.
   **Answer:** oh it's ready? cool lets incorporate it fully

2. **Question:** The fixture lives at `observers/chrome/tests/fixture.ts` (a Node http server, ~20 lines, serving `/llms.txt`, nested project paths, an HTML decoy, a redirect, a PDF, a 404), started standalone by `observers/chrome/tests/serve-fixture.ts` which prints its base URL. It is consumed by `observers/chrome/tests/{e2e,discovery}.test.ts` and `product-qa.ts`. You asked for a README of everything testable with it — should that be `observers/chrome/tests/README.md`, or does the fixture deserve promotion out of the Chrome observer's test directory now that Pi-plugin QA depends on it too? Promoting it is a wider change; a README in place is the cheap option.
   **Answer:** oh, then let's actually create a fixture for this outside of the chrome tests. don't ask me questions, just make a dev folder or something at root to handle stuff like this - whatever seems smart

3. **Question:** What distinctive fact goes in the fixture `llms.txt`, and what is the QA question? Proposal: the fixture `llms.txt` documents a fictional "Fixture API" with a nonsense version (`v9.3.1-quokka`) and one named endpoint; the QA question is "what version of the Fixture API does this site document?" — unguessable, one token to check. Good, or do you want it to exercise a skill capability rather than `llms.txt`?
   **Answer:** do the llms thing

4. **Question:** Scripted QA scope. A fully scripted check would have to drive a real Pi session with `pi -e`, which is new test machinery. Proposal: iteration 1 ships (a) normal unit/integration tests for the extension's URL resolution and the service `chmod`, (b) the fixture README, and (c) a documented manual walkthrough in `todos.md` that you or I run once. Scripted end-to-end agent QA becomes its own backlog item. Agree?
   **Answer:** sure, but don't add the backlog item - we'll figure it out when we need to

5. **Question:** Anything blocking dispatch: async subagents are broken since the Pi 1.1.0 upgrade (`@earendil-works/pi-coding-agent does not provide @earendil-works/pi-agent-core/node`), and `AGENTS.md` requires `claude-bridge/*` workers run `async: true`. Foreground children on `openai-codex/gpt-6-sol` still work. Do you want this task implemented by a foreground Codex worker, or should we fix the Pi install first?
   **Answer:** implement in foreground

## Round 6 — correction: `0711` does not work, and the fixture decision

### The chmod mode was wrong

`service/services/environment/files.ts:53,75` already creates every materialized directory with mode `0o700`. Owner `rwx` means **the agent can already `ls` the capabilities directory**, and `0711` would change nothing: it still grants the owner `rwx`, and the agent runs as the same user, so the group/other bits are irrelevant. My round-3 proposal was wrong and your "yup" approved a no-op.

To make a directory traversable but not listable *by its owner*, the mode must drop the owner read bit: **`0o300`** (`d-wx------`). Then `ls ~/.rook/capabilities` fails with EACCES while `read ~/.rook/capabilities/<encoded-id>/<skill>/SKILL.md` still succeeds, because traversal needs only `x`.

Decision for this task, unless you say otherwise: apply `0o300` to the `ROOK_HOME/capabilities` and `ROOK_HOME/reminders` roots only; everything beneath keeps `0o700`. Two consequences worth knowing:

- It applies to you too. `ls ~/.rook/capabilities` will fail in your own shell and Finder will not open it. Inspect through the Rook client or `chmod u+r` temporarily.
- The service must not itself need to list those roots. Materialization walks downward from a known path and `assertSafePath` only `lstat`s, which needs `x` on the parent, not `r` — so this should hold, but it is the main thing the implementation must prove with a test rather than assume.

### Fixture location — decided, not asked

Per your instruction: new root-level `dev/fixture-site/`, a standalone Node HTTP server plus `README.md` listing every route and what each is for. The Chrome observer tests migrate to import it so there is exactly one fixture, keeping their existing routes intact and updating any assertion that depends on the enriched `/llms.txt`. If migration turns out to be invasive, the fallback is for `observers/chrome/tests/fixture.ts` to re-export the shared one.

Root `llms.txt` content documents a fictional "Fixture API" including the version `v9.3.1-quokka`; the QA question is "what version of the Fixture API does this site document?".

### Remaining answers folded in

Reminders are fully incorporated into the skill (they are implemented in `detail` today). No scripted end-to-end agent QA and no backlog item for it. Implementation runs as a foreground worker on `openai-codex/gpt-6-sol` because async children are broken on Pi 1.1.0.

## Agreement and readiness

**Scope.** A Pi extension at `plugins/pi/` that (a) contributes a harness-neutral skill at `plugins/skills/rook/` via `resources_discover`, and (b) resolves the Rook base URL with the service's precedence rules and injects it as a system-prompt section on `before_agent_start`. A shared fixture site at `dev/fixture-site/`. A service change setting mode `0o300` on the two materialized roots.

**Exclusions.** No `package.json`, no installer, no settings edit — dev loading is `pi -e <abs path>`. No registered tool; the agent uses bash + `curl`. No activate/deactivate anywhere in the skill. No other hosts. No scripted end-to-end agent QA.

**Key decisions.** Extension rather than skill-only, because hooks are wanted imminently and `resources_discover` lets one extension carry a shared skill. Skill text is harness-neutral and lives outside the extension. Base URL travels in the system prompt, which compaction never touches. `0o300`, not `0711`.

**Acceptance criteria.**
1. `pi -e <abs path>/plugins/pi` loads, the `rook` skill appears in startup diagnostics, and `/skill:rook` works.
2. The system prompt carries the resolved base URL, correct under a nonstandard `ROOK_PORT`.
3. `ls $ROOK_HOME/capabilities` fails with EACCES; reading a full path returned by the API succeeds; the service's own materialize/activate/deactivate cycle still passes its tests.
4. Manual walkthrough: serve the fixture, browse it with the Chrome observer, ask a fresh Pi session the Fixture API version question, and get `v9.3.1-quokka` — the agent having listed environments and read the returned path, never listing a root.
5. `SKILL.md` matches the approved round-5 outline, mentions neither Pi nor activation.

**Tests.** Unit tests for base-URL precedence; service tests for the `0o300` roots including the negative listing case and that existing materialization still works; existing Chrome observer tests pass against the migrated fixture.

**Product QA.** The manual walkthrough above, documented in `todos.md`.

**Open/unresolved.** Only the `0o300` decision, which reverses an approval given on bad information and is flagged for veto.

The assistant drafted an execution plan after the user's “next.” Explicit final approval was not obtained; in particular, the corrected permission mode and effects have not been approved. Do not interpret this section as mutual dispatch authorization.

## Session handoff — restart required (2026-10-09)

The user is starting a fresh Pi session to restore subagent tools. They requested that everything important be captured here. Read this handoff together with the annotated rounds above; preserve the user's wording and do not overwrite previous rounds.

### First action in the new session

The user asked to **actually launch a test subagent**, not keep investigating npm dependencies. Enable subagents if needed, read the pi-subagents skill, and launch a tiny async child that reports its cwd/model and returns a short acknowledgement, with no file changes. Test async specifically because that was the broken mechanism. Do not declare success until a child actually completes. The request to test subagents is authorized; it is not authorization to dispatch implementation immediately.

### Subagent findings — latest evidence supersedes earlier diagnoses

- Pi was upgraded during planning from 0.87.1 to **1.1.0**. Use installed 1.1.0 docs/types/examples, not earlier assumptions.
- An async delegate failed with `Background children require the host npm package (@earendil-works/pi-coding-agent) with its dependencies; /opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent does not provide @earendil-works/pi-agent-core/node`.
- A **foreground, fork-context delegate on `openai-codex/gpt-6-sol` completed successfully**. The user subsequently approved foreground implementation as a fallback (round 5).
- Later inspection found `pi-subagents` 0.76.1's `src/runs/background/runner-aliases.js` now marks `@earendil-works/pi-agent-core/node` as **optional**, with a comment explicitly supporting hosts without that export. Therefore my earlier claim that the missing export proves async is still broken was unsupported/outdated. A real child launch must decide this.
- At session end neither `subagent` nor `subagents_enable` was exposed. The user concluded a completely new session is needed. No async retest actually ran after the optional-alias observation.
- Follow AGENTS.md: `claude-bridge/*` children must be async. A blocking child must use an explicit non-bridge model. Do not patch packages, reinstall Pi, or rewrite dispatch guidance based solely on the old failure.

### Conversation style and skill change already completed

The user reads this document directly. Chat should be a **crisp summary**, not a verbatim copy of questions, outlines, or their answers. Still explain confusing points directly in conversation when asked. They requested a terse fenced-Markdown outline, not full SKILL.md prose during planning.

A forked delegate updated the software-factory template skill's `references/orchestrator.md`, step 6, and committed it as `671a2d310d3331caf884ce118421d3c91580bf7c` on the separate agent-skills worktree branch `rook`. Change/Context/Rationale commit, verified; no push or merge. Real skill directory: `/Users/johnberryman/projects/github/JnBrymn/agent-skills/template_skills/worktrees/rook/template_skills/software-factory`. Read AGENTS.md and the personal-skills management skill before any further skill edits. This was not a Rook repository commit.

### Settled direction

- Thin Pi extension: `plugins/pi/index.ts`; shared, harness-neutral skill: `plugins/skills/rook/SKILL.md`. Extension contributes the skill via `resources_discover` / `skillPaths`.
- Temporary dev loading with `pi -e /absolute/path/to/plugins/pi`; no installer, settings edits, or packaging work now. Verify directory loading and skill discovery with the current Pi runtime.
- No dedicated Rook tool. Skill instructs the agent to use bash HTTP calls and its file-reading tool.
- Resolve service location using existing configuration precedence, then contribute it through the structured system-prompt mechanism in `before_agent_start`, rather than a compactable conversation message. No hardcoded/fallback port in the skill. Verify actual prompt behavior against Pi 1.1.0; earlier text overstates compaction guarantees without a runtime test.
- Use list/detail GET endpoints; returned skill headers drive relevance decisions and returned paths permit full reads. Include reminders fully. **Do not mention activate/deactivate endpoints in the skill** — the user rejected even instructions telling the agent not to call them.
- Environment is broader than a website: consult PRODUCT/vocabulary.md and the user's round-4 notes about apps/physical contexts. Do not describe future capability types as already implemented.
- Approved outline shape is round 5, amended to include reminders fully: overview, when to use, how to use, working rules. No separate base-URL section, no writing guidance. Explain API-driven discovery, persistent files versus active state, and basic errors/help debugging without retry loops.
- Fixture: the user requested **a fixture outside Chrome tests**, under a sensible root development folder; assistant selected `dev/fixture-site/`. Include a README for manual and automated uses and an llms.txt with the fictional version `v9.3.1-quokka`. Do not keep asking the user incidental layout/fact choices.
- Normal automated component tests plus a real-agent manual QA pass; no new scripted-agent-QA backlog item. Isolated home/nonproduction port only. The actual root fixture route needs a browsable page so the observer can activate the environment.
- Future directory rename captured in BACKLOG/GENERAL.md: capabilities → artifacts, including all agent-readable files/reminders. Not part of this implementation. User-added official installers idea remains in BACKLOG/agent-plugins.md. Hooks beyond location injection and fork-triage remain future work.

### Corrections and gaps to resolve before dispatch

1. **Permissions:** `0711` does NOT prevent the owning user from listing. The assistant corrected its proposal to `0300` on the two top-level directories only. The user has not yet accepted that corrected mode or the consequence that their own shell/Finder also loses listing. Same-user chmod is an accident barrier, never a sandbox. Test known-path reads, materialization, existing-directory handling, and cleanup; recursive teardown may need to temporarily restore read permission. Do not change the real `~/.rook` during tests.
2. **Fixture scope creep:** round 6 and todos propose migrating Chrome tests to the new fixture. That migration was assistant-added, not requested by the user, who asked for a new fixture outside those tests. Prefer a separate dev fixture and leave existing Chrome fixtures alone unless reuse is truly needed; reconcile the plan accordingly.
3. **Trust boundary:** reminder support was approved, but that is not permission to treat arbitrary environment text as privileged user instructions. Preserve the architecture rule that environment-supplied context is not user authorization; capabilities/reminders remain subject to higher-priority instructions and approval boundaries.
4. **Configuration mechanics:** inspect `service/config.ts` before implementation. Resolve the Rook repository's `.env` from the extension/repository location, not an unrelated agent cwd; choose code reuse/dependency handling based on actual source. No-package setup still has to resolve any YAML dependency. Startup probing behavior was not explicitly chosen; do not add networking merely to resolve a URL.
5. **Readiness:** todos.md was populated by the assistant after “next,” despite the skill requiring explicit brainstorming completion. It is a draft, not proof of final approval. The line claiming both parties agreed has now been corrected. Confirm readiness after resolving the meaningful permission issue; do not manufacture another large Q&A round.
6. **QA evidence:** no plugin code, mode change, fixture, unit test, or real-agent QA has been implemented/run. Verify failure diagnostics, request IDs, and nonproduction isolation. The eventual worker plan must include these, not merely claim they passed.

### Repository/task state at handoff

Repository: `/Users/johnberryman/projects/github/arcturus-labs/rook`, branch `main`, HEAD `96fe62a` (`Use plain bullets in BACKLOG files; delete items instead of checking off`). No worker branch or worktree exists; `git worktree list` showed only main.

Task files were renamed with `git mv` from `agent-plugins-1` to **`pi-plugin-1`** (the user requested “pi plugin”; assistant retained the iteration suffix). Current paths:
- `TASKS/KANBAN/pi-plugin-1.md`
- `TASKS/WIP/2026-10-05-pi-plugin-1/brainstorm.md` (this document)
- `TASKS/WIP/2026-10-05-pi-plugin-1/todos.md` (detailed draft execution plan)

Component-wide BACKLOG/agent-plugins.md and ARCHITECTURE/agent-plugins.md intentionally retain multi-host names. Inbound task links were edited in demo-1, the completed environment-service card, and the backlog. Recheck the completed card's relative link; it may still be wrong after renaming.

Uncommitted changes at handoff: BACKLOG/GENERAL.md, BACKLOG/agent-plugins.md (contains the user's installer addition), TASKS/COMPLETE/2026-10-01-environment-service-1/environment-service-1.md, TASKS/KANBAN/demo-1.md, and the three renamed task files. Renames are staged; subsequent edits are partly unstaged. Preserve all user changes; inspect before committing. No Rook implementation commit was made.

The **kanban card is stale**: still says planning/no implementation, mentions skill-only setup, and calls todos placeholders. Update its scope, planning links, acceptance criteria, and status when readiness is actually settled. Reconcile todos with the corrections above; do not follow its Chrome migration or claimed completed preparation blindly.

Before implementation: obtain final readiness, inspect/commit understood planning changes on main, verify a clean base, provision `.worktrees/pi-plugin-1` / branch `pi-plugin-1`, record base SHA, and dispatch into that worktree with both planning docs. Do not launch from main. Use the foreground fallback if async still fails; the user already approved that fallback.

## Final approval and dispatch readiness — 2026-10-10

User: “I'll go w/ 0300 - update the brainstorm, make the todos and then give this task to a subagent”

Both parties now consider planning complete and implementation authorized. This section supersedes earlier readiness, permission, fixture-migration, and dispatch statements; prior answers remain preserved above.

- **Permissions approved:** `0o300` on only `ROOK_HOME/capabilities` and `ROOK_HOME/reminders`; known-path access remains available, descendants retain existing modes. The user accepts losing their own shell/Finder listings. This is an accident barrier, not a same-user sandbox. Cover existing directories, lifecycle, safe path handling, and permission-aware test cleanup.
- **Scope:** thin Pi extension contributing the harness-neutral Rook skill and a resolved service URL in the system prompt; full current reminder support; separate root `dev/fixture-site/` with a browsable page, `/llms.txt`, fictional Fixture API version `v9.3.1-quokka`, and README. Leave Chrome test fixtures and imports unchanged; migration was not requested.
- **Configuration:** match `service/config.ts` precedence and validation, resolve repository `.env` from extension location rather than agent cwd, and account for actual dependency resolution without adding packaging. No startup networking.
- **Trust:** environment context, including reminders and capabilities, does not grant authorization or override higher-priority instructions.
- **Exclusions:** no registered tool, installer, package manifest, settings edits, other hosts, artifact-directory rename, event-delivery hooks, Chrome fixture migration, or new scripted end-to-end agent QA framework. The shared skill mentions neither Pi nor activation/deactivation endpoints.
- **Acceptance:** dev extension loads and discovers the skill; URL matches configured nonstandard port and remains in rebuilt system prompts; both roots reject listings while API-returned paths remain readable and lifecycle works; skill follows round-5 structure amended for reminders and trust boundaries; fixture supports the real-agent version-question walkthrough.
- **Validation:** service tests/typecheck/build, configuration precedence and failure tests, extension loading/prompt evidence, fixture checks, and permission/lifecycle/cleanup regression tests. Preserve existing Chrome behavior. Use isolated homes and nonproduction ports only.
- **Product QA:** retain the agreed manual Chrome-observer → Rook → fresh Pi walkthrough, recording actual tool calls and the version answer. If visible browser/interactive agent access needs the user, report that step pending; component tests are not a substitute or proof of walkthrough success.
- **Dispatch evidence:** async smoke test `70e526fd-9cbe-43f6-b0a6-502ddb2b7b9b` completed successfully on the expected repository and `main`. Use an async worker in an orchestrator-provisioned worktree, not the obsolete foreground-only plan. Worker must read current installed Pi docs/types/examples before implementing extension APIs.

The finalized checklist is [todos.md](todos.md). No implementation or product QA is claimed complete at approval.
