# Brainstorm: Codex / ChatGPT Rook plugin

Official task: TASKS/KANBAN/codex-plugin-1.md
Execution: [todos.md](todos.md)
Status: ready; operator explicitly waived Q&A and authorized the orchestrator to plan.

## User mandate

Create a Codex/ChatGPT CLI integration and ChatGPT desktop integration if possible, with exactly the current Pi plugin capability set. Determine which application/runtime supports what. Work serially: Codex, Claude Code, then OMP/OpenCode. Prove actual agent behavior on a WebMCP or llms.txt website (the development stub is allowed), merge locally without waiting for human QA, then clean up. Text only: do not invoke say until the operator lifts this restriction.

## Current capability contract

Read plugins/pi/index.ts, README.md, plugins/skills/rook/SKILL.md, plugins/rook-instructions.md, ARCHITECTURE/agent-plugins.md, service/config.ts and dev/fixture-site/README.md.

Pi contributes an on-demand harness-neutral skill plus service URL and verbatim shared lifecycle instructions in a compaction-persistent system section. The skill uses existing shell HTTP/file reads to discover active environments, judge relevance, load skills/llms.txt/reminders, distinguish active versus saved state, recover detail by known ID, and invoke generated WebMCP skills. Configuration is actual env > checkout .env > ROOK_HOME settings.yml > defaults, with shared strict validation. No custom tool, network probe at startup, heartbeat, reactivation, or environment push delivery. Preserve authorization and no-directory-enumeration boundaries.

## Host research / implementation shape

Installed Codex CLI 0.162.1 has plugin marketplace/add/list and hooks; ChatGPT.app is installed. Official sources inspected 2026-10-14:
- https://developers.openai.com/codex/plugins — shared public directory across ChatGPT/Codex; local versus cloud capabilities differ.
- https://developers.openai.com/plugins/build/plugins — portable root plugin.json and compatibility .codex-plugin/plugin.json; packaged skills and lifecycle hooks; hook scripts require supported local runtime.
- https://developers.openai.com/codex/hooks — SessionStart additionalContext is developer context and reruns for source compact before continuation; plugin hooks receive PLUGIN_ROOT and CLAUDE_PLUGIN_ROOT; hook trust is separate from installation. SessionStart startup/resume/clear/compact/fork and UserPromptSubmit are available. PreCompact does not supply arbitrary summary context; do not fabricate retention guarantees.

Use a native local plugin package containing the shared skill and hook adapter. Select portable or compatibility packaging by testing the installed loader, not by guessing schema. If host containment disallows out-of-root shared files, generate a self-contained package deterministically from canonical sources, test equality/drift, and preserve a single authoritative source. Reuse service configuration through a supported Node >=24 loader/build or a minimal shared runtime seam; do not fork configuration parsers. Hook commands must handle paths with spaces/unrelated agent cwd; hooks emit only service location/shared guidance, not private environment contents. Use supported hooks to restore lifecycle guidance after compaction; test reentry/no duplication. Document any limitation in retaining task-specific summaries rather than claiming a guarantee the host does not provide.

Codex-in-desktop shares local runtime/plugin support; evaluate actual supported local installation without changing normal app/user config. Cloud ChatGPT cannot directly read localhost/local files; no public tunnel, cloud data forwarding, or new MCP server is authorized solely to force parity. Mark support precisely: tested CLI, supported-but-unverified desktop, or unsupported surface with evidence. Do not interrupt the user's meeting with app focus/browser windows.

## Acceptance / QA

Unit tests: shared-source equality, host manifest/hooks loading, config precedence/error privacy, paths with spaces and unrelated cwd, startup/resume/compact semantics, no networking at load and no duplicate guidance. Real fresh Codex run loads the actual plugin and receives only a task such as 'Check my environments and use the relevant fixture to tell me its API version and documented endpoint' — expected answer cannot be supplied in user prompt. Use isolated service and fixture website observed through Chrome (llms.txt suffices; WebMCP query/set_status is stronger when feasible). Capture agent tool use and actual fixture assertions; report permission/model/auth blockers, not fake QA with seeded context or wrapper-injected answers. Do not change production, normal credential/config stores, or create unbounded retry loops.

## Scope / decisions

Single-seam task: Codex host adapter/package and its QA. Existing service/observer behavior remains unchanged except a strictly necessary backward-compatible shared loading seam with tests. Shared instructions and Pi semantics remain authoritative; no opportunistic audit fixes. Worker owns implementation/tests/QA commits; parent owns final validation, merge, archive and cleanup. No push/publish. Desktop automation requiring visible user interaction is deferred with exact instructions and limitation rather than disrupting the meeting.
