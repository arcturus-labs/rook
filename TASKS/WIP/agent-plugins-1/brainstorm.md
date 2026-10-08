# Brainstorm: Agent plugins — 1

Official task: [agent-plugins-1](../../KANBAN/agent-plugins-1.md)
Planning directory: `TASKS/WIP/agent-plugins-1/`
Execution plan: [todos.md](todos.md)
Status: planning; no implementation authorized.

Orchestrator: gather initial details, inspect relevant code, and append numbered Q&A rounds at the end. User: answer questions inline. Preserve prior rounds, user wording, and unresolved concerns; a messy chronological record is fine. Continue until both parties agree implementation can proceed in isolation, then populate todos.md.

## Initial user details

User instruction: work on the first version of a plug-in.

Task card scope: a basic host plugin with instructions for using Rook's environment API, starting with listing environments and reading exposed capability files. Host and minimum setup to be selected during brainstorming. Instructions must tell agents not to enumerate capability/reminder root directories — discover active environments through the API and read returned paths, since files persist after deactivation and must not be treated as active merely because they exist. Filesystem permission reinforcement is an open evaluation, not a decision.

Inspection so far: `plugins/` holds three empty stubs (`claude-code/`, `claude-cowork/`, `codex/` — `.gitkeep` only). The environment API surface the plugin will document: `GET /rook/environments?active=true&inactive=false` returns a dict keyed by environment ID with `{type, name, path}` capabilities (+ SKILL.md `header` for skills); `GET /rook/environments/detail?environment_id=...` adds full `files`/`text`. Files materialize under `ROOK_HOME/{capabilities|reminders}/` as generated copies (SQLite is truth). No edit/write endpoint exists.

## Round 1 — host, shape, and scope

1. **Question:** Which host first — Claude Code, Codex, Claude Cowork — and why? Whichever you pick, what does that host's plugin/extension mechanism actually look like (skill directory? marketplace plugin? settings/hooks file?), and do you want the worker to research it or will you specify it?
   **Answer:**

2. **Question:** What is the minimum setup the user must do to install it — e.g. copy a directory, run an installer, one command? Should setup assume a locally running Rook service at the default port, or must it guide configuring a non-default `ROOK_PORT`?
   **Answer:**

3. **Question:** Beyond "list environments, read the returned capability paths," what must iteration 1 teach the agent? Candidates: reading reminders, reading metadata, the do-not-enumerate-roots rule, correlating with `x-request-id` on failures, what to do when Rook is not running. Which are in, which are deferred?
   **Answer:**

4. **Question:** Instruction-only (markdown the host reads) versus executable code (a script/hook the plugin ships)? The task card says "executable plugin code" gets standard host logging, instruction-only gets documented diagnostics. Which is iteration 1, or both?
   **Answer:**

5. **Question:** The task card flags evaluating non-listable capability/reminder root directories as permission reinforcement. How far should iteration 1 go — instructions text only, an actual `chmod` setup step, or a documented evaluation with a recommendation? Note same-user file permissions are not a sandbox against a determined reader.
   **Answer:**

6. **Question:** How do we QA this with a real agent — which host do we drive, against a seeded isolated service, and what does the agent demonstrably do (e.g. answer a question using a fixture site's `llms.txt` via the plugin)? This doubles as the demo-1 step 5 walkthrough; should we plan it that way?
   **Answer:

<At planning completion, append an agreement/readiness section covering scope, acceptance criteria, important decisions, tests and product QA, and both parties' agreement. Do not silently discard unresolved questions.>
