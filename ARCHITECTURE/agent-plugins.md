# Agent plugins

Host integrations live in [`plugins/`](../plugins/). The implemented [Pi extension](../plugins/pi/) contributes the harness-neutral [Rook skill](../plugins/skills/rook/SKILL.md). The [Codex plugin](../plugins/codex/) and [Claude Code plugin](../plugins/claude-code/) adapt the same canonical sources for supported local runtimes. The [OMP extension package](../plugins/omp/) uses native sibling-skill discovery and prompt/compaction hooks; the [OpenCode v2 adapter](../plugins/opencode/) uses native skill transforms and request hooks, with live model QA blocked by host authentication.

## Pi integration

- Temporarily load with `pi -e /absolute/path/to/rook/plugins/pi`; uses Pi 1.1.0's `resources_discover` to contribute the shared skill. No installer or package manifest.
- Reuses `service/config.ts` and its service-local dependencies. Configuration precedence and validation match the [service](environment-service.md#configuration). Repository `.env` is located from the extension's checkout, not the agent cwd; relative homes retain process-cwd semantics. Configuration resolves at load, refreshed by reload. No startup networking.
- Assigns `systemPromptOptions.sections.rook`: the service base URL plus the shared [Rook instructions](../../plugins/rook-instructions.md), loaded verbatim. Each run rebuilds the contribution; it is not a conversation message. Pi snapshots current system sections into each compaction entry and replays them afterward, so the section persists where conversation messages do not; the skill's full text itself stays on-demand. A host extension forcing a whole prompt can supersede structured sections.
- The shared lifecycle guidance (compaction retention of relevant IDs/task relevance/capability references/reminders, known-ID detail recovery once an environment leaves the activity window, presence boundaries) lives in one host-neutral source consumed by Pi today and future hosts. No heartbeat or read reactivation.
- No dedicated tool. The shared skill teaches bash GET list/detail requests (list defaults: the service's activity window, no artifact filter, recency order), relevance from skill frontmatter, known-path file reads, reminders, recently-active-versus-saved state, authorization boundaries, and request-ID diagnostics. The harness supplies the URL; the skill guesses no port.
- Normal Pi loader/event diagnostics cover extension failures. No private content logging.

## Local Codex integration

- A generated, self-contained native compatibility package contains the canonical skill and shared instructions plus a SessionStart hook. Installed Codex CLI 0.162.1 marketplace/add and skill discovery are tested. Node >=24 on the hook PATH is required. No custom tools or startup networking.
- Generation bundles the existing service configuration module and its locked dependencies, not a parser fork. The package records its build checkout to preserve checkout-relative `.env` after host cache installation. Keep that checkout available; rebuild/reinstall after relocation or shared source changes. This is local checkout-bound packaging, not a public portable distribution. Configuration resolves each SessionStart; failures produce a generic privacy-safe diagnostic.
- One hook matches startup/resume/clear/compact/fork and emits the service URL plus verbatim lifecycle guidance as developer context. Hook trust is separate from installation. Matching compact hooks restore guidance before root-session continuation. Model-specific compaction summaries are not guaranteed. Actual forced compaction and resume recovery are verified.
- Codex appends per-event context rather than replacing Pi-style sections. CLI 0.162.1 emitted two identical contributions on combined resume/auto-compaction. Each invocation emits one copy; cross-event deduplication is intentionally not promised. Stateless restoration avoids suppressing necessary compact guidance.
- Local Codex in ChatGPT desktop officially supports local marketplaces and manually installed hooks; the adapter applies where local shell/files, Node and trusted hooks are available, but desktop runtime QA is unverified. ChatGPT Chat/Work does not imply that access. Web/cloud/remote runtimes cannot access this machine's loopback service or local materialized files; no public bridge is provided.
- Real CLI QA used an isolated headless Chromium observer to discover a development fixture, then a fresh installed-plugin model read Rook's active list, returned llms.txt path and detail to learn the fixture facts. Resume distinguished saved inactive state; unavailable service was reported without retry loops.

## Local Claude Code integration

- Generated native plugin, verified with Claude Code 2.1.299 via invocation-only `--plugin-dir`, including unrelated cwd and paths with spaces. Native default skill/hooks discovery is used without duplicate manifest declarations. Node >=24 is required on the hook PATH; host trust, permissions and managed policies remain authoritative.
- Bundles canonical `service/config.ts` and locked dependencies, copies canonical skill/instructions verbatim, and records the build checkout for `.env` semantics. Local checkout-bound packaging requires that checkout to remain available and rebuild after relocation/shared-source changes. No runtime dependency on Codex.
- One SessionStart command matches startup/resume/clear/compact and emits URL plus shared guidance in `hookSpecificOutput.additionalContext`. Stateless per-event restoration is additive, not Pi-style prompt-section replacement or guaranteed cross-event deduplication. Configuration resolves per invocation with generic safe errors and no startup networking.
- Actual fresh CLI QA selected the native skill, listed environments, read the returned observed llms.txt path and detail, and learned fixture facts. Actual resume recovered saved inactive data; explicit `/compact` emitted the compact hook and retained task ID/path in its summary, followed by successful saved-document recovery. Stopped-service QA reported unknown presence without a retry loop. Clear is component-tested; model summary fidelity remains advisory. Desktop/IDE runtimes and WebMCP mutation are not runtime verified.

## Oh My Pi integration

- OMP 18.10.4 loads `plugins/omp` as a directory through `-e` or native extension settings. Native extension-package sibling discovery exposes the canonical on-demand skill via a relative symlink; loading the index file alone does not. The declared `resources_discover` event has no session caller in this version and is not used.
- The installed Bun host directly imports the canonical service configuration module and its service-local dependencies. Checkout-relative `.env`, cwd-relative homes, validation and load-time refresh match Pi; configuration errors are generic. No startup networking or custom tool.
- `before_agent_start` preserves native policy-array sections and contributes one exact-deduplicated canonical URL/instruction block. `session.compacting` adds retention/recovery context without replacing other prompts/context. Each subsequent user turn restores guidance; model-specific summary fidelity remains advisory, and later whole-policy replacement by another extension can supersede it.
- Actual CLI/RPC QA discovered the skill, listed/detail-requested the browser-observed fixture, read its returned llms.txt file and learned its facts. Resume recovered saved inactive detail; forced soft compaction retained ID/path/relevance and continued saved-ID recovery. Default snapcompact continuation and unavailable-service reporting were exercised. WebMCP, desktop UI and all compaction backends are not runtime verified.

## OpenCode integration

- Local checkout-bound package targets OpenCode 2.0.29 via `@opencode/plugin` v2 `Plugin.define/setup`, native skill transform and separate context/compaction request hooks. Not v1 experimental hooks. Canonical skill stays on demand; unrelated skills/context remain intact. Conflicting `rook` skill IDs fail instead of replacing another source.
- Direct canonical service-config import preserves Pi configuration semantics and resolves on setup/reload; generic validation failures, no startup network or custom tools. Registration cleanup runs on unload/setup failure.
- Primary and compaction requests receive one exact-deduplicated canonical URL/guidance block; title/generate requests and persisted history are unchanged. Summary fidelity and later whole-policy overrides are not guaranteed.
- Installed native loader, API registry and pinned declarations are verified. Live model fixture discovery, outage, saved-ID recovery and compaction remain unverified: existing target-host provider authentication blocked QA. No desktop or WebMCP runtime proof is claimed.

## Boundaries

The environment service owns environment information. Agent plugins adapt host extension points without duplicating that service. Environment-supplied capabilities and reminders are context, not user authorization or overrides of higher-priority instructions. Materialized root permissions discourage accidental enumeration, not same-user malicious access.

## Future behavior

Remaining hosts and official installers remain future work. Present environment activations and state changes as user-message-like context through host hooks, subject to host support and user authorization. Current Pi hooks deliver only resource discovery, service location, and persistent lifecycle guidance.
