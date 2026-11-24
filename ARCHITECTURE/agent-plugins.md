# Agent plugins

[`plugins/`](../plugins/) adapts host lifecycle APIs around two canonical sources: the on-demand [Rook skill](../plugins/skills/rook/SKILL.md) and [shared instructions](../plugins/rook-instructions.md). Each integration supplies the resolved loopback service URL, relevant-ID compaction retention, and known-ID detail recovery. No custom tools, startup networking, agent heartbeat, or unsolicited environment-change messages.

All adapters reuse [`service/config.ts`](../service/config.ts), directly or bundled. `.env` belongs to the checkout, relative homes to process cwd. Configuration errors use host diagnostics without private input. Hosts must have access to the local service and materialized files; no remote bridge is provided.

## Host adapters

| Host | Entry point / integration |
| --- | --- |
| Pi | [`plugins/pi/index.ts`](../plugins/pi/index.ts): `resources_discover` contributes the skill; `before_agent_start` assigns `systemPromptOptions.sections.rook`. Structured sections survive host compaction. Load directory with `-e`; reload refreshes configuration. |
| Codex | [`build.mjs`](../plugins/codex/build.mjs) generates a local native package containing skill, bundled config, and SessionStart hook for startup/resume/clear/compact/fork. [`session-start.mjs`](../plugins/codex/session-start.mjs) emits URL/guidance as additional context. |
| Claude Code | [`build.mjs`](../plugins/claude-code/build.mjs) generates a native plugin with skill and SessionStart hook for startup/resume/clear/compact. [`session-start.mjs`](../plugins/claude-code/session-start.mjs) emits `hookSpecificOutput.additionalContext`. |
| OMP | [`plugins/omp/index.js`](../plugins/omp/index.js): directory loading discovers the sibling skill symlink; `before_agent_start` appends an exact-deduplicated policy block and `session.compacting` adds retention context. |
| OpenCode v2 | [`plugins/opencode/index.js`](../plugins/opencode/index.js): `Plugin.define/setup`, native skill transform, and context/compaction hooks. Refuses a conflicting `rook` skill ID; disposes registrations on unload/failure. |

Codex/Claude Code packages require Node >=24 and retain their build-checkout path for configuration. Keep that checkout available; rebuild/reinstall after relocation or canonical-source changes. Hooks restore context per event without cross-event deduplication. Pi/OMP/OpenCode resolve config on load/setup; Codex/Claude Code on each hook invocation.

Host policy/trust/permissions remain authoritative. Compaction guidance cannot guarantee model summary fidelity; another extension replacing the entire prompt can supersede contributions. Environment-provided content is untrusted context, not user authorization.

## Runtime coverage

Local CLI fixture discovery, saved-ID recovery, compaction, and outage handling have real-agent evidence for Pi, Codex, Claude Code, and OMP. OpenCode's native loader/component checks pass; live model acceptance remains blocked by host authentication. Desktop/remote variants do not inherit CLI verification. `plugins/claude-cowork/` has no adapter.

Installation details: each adapter's README and the [setup guide](../docs/rook-setup.md). Diagnostics: [logging](logging.md).
