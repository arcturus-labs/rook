# Brainstorm: OMP and OpenCode Rook plugins

Official task: TASKS/KANBAN/omp-opencode-plugins-1.md Execution: [todos.md](todos.md) Status: ready; operator waived brainstorming and authorized autonomous execution.

## Mandate / capability set

Third serial task, after Codex and Claude Code land and are cleaned up. User requested one additional task for OMP and OpenCode; implement two distinct adapters as sequential slices with one writer, no parallel cross-host writes. Match existing Pi adapter rather than adding features: canonical shared skill and lifecycle guidance, resolved base URL using service configuration, existing shell/file tools for list/detail/known-path capabilities/reminders and generated WebMCP usage, presence versus saved-ID recovery, compaction retention guidance. No custom Rook tools, startup network probe, heartbeat, read reactivation, unsolicited environment events or automatic authorization. No private logging/materialized-root enumeration. Text updates only, never say until user reauthorizes.

## OMP research

Installed omp 18.10.4 supports -e/--extension, --plugin-dir, --print, --mode json/rpc, isolated profile/config/session options. Official sources inspected 2026-10-14:
- https://github.com/can1357/oh-my-pi and docs/extensions.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/extension-loading.md
- https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/extensions.md

OMP is a fork with different package/type APIs and .omp discovery roots. before_agent_start can return systemPrompt override (string or array), handlers chain and retries may reenter; preserve unrelated base context and avoid duplicate contributions. session.compacting accepts context/prompt for retention. Important: resources_discover is declared/runner-implemented but currently has no AgentSession callsites. Do NOT rely on that Pi hook for skill discovery. Use documented supported package sibling skill discovery or explicit native skill configuration and verify actual loader; preserve on-demand skill semantics if available. Native roots are cwd .omp/extensions and user .omp/agent/extensions, not Pi's .pi roots. Installed-plugin manifests accept omp.extensions/pi.extensions but compatibility does not prove event behavior. Pin/verify actual installed API and compaction integration before claiming parity.

## OpenCode research

Installed opencode v2.0.29 (not v1). Official sources inspected 2026-10-14:
- https://opencode.ai/v2/docs/build/plugins
- https://opencode.ai/v2/docs/plugins

V2 uses import { Plugin } from @opencode/plugin; Plugin.define({id, setup(ctx)}). Local .opencode/plugins and opencode.json(c) plugins config accept directories/packages/absolute/file URLs. ctx.skill.transform registers Skill.Info {id,name,description,path,content}; ctx.session.hook('context', event) modifies system text blocks before primary model dispatch and ctx.session.hook('compaction', event) modifies summarization request. Register context and compaction separately; do not apply to title requests. Hooks affect outgoing request, not persisted config/history. Do not use v1 experimental.chat.system.transform or @opencode-ai/plugin without explicitly scoped compatibility requirement; current task targets installed v2. Preserve surrounding instructions/other skills; unregister/cleanup scoped hooks if contract requires. Validate installed API declarations and native runtime, not only stubs.

## Shared code / packaging

Reuse already landed canonical-source/config/bootstrap/fixture helpers from Codex and Claude tasks where applicable, with no host coupling. Service config must retain checkout-relative .env and cwd-relative ROOK_HOME semantics, strict validation and load-time refresh. If Node/Bun loaders require a small shared module/build artifact, keep it backward-compatible and tested; no parser forks. Preserve canonical skill and instructions verbatim, generated packages deterministic with drift tests. Runtime adapters remain thin; do not introduce transport/service behavior.

## QA / acceptance

Each host needs separate real fresh-agent proof: isolated Rook home + nonproduction port and real fixture observation through isolated background Chrome; ask agent to check environments and use relevant fixture without providing expected version/endpoint/returned paths. Assert llms.txt knowledge or WebMCP catalog query/banner mutation and capture actual tool use. llms.txt proof meets user's 'WebMCP or llms.txt' criterion. Use targeted permission grants only for owned disposable QA. No global auth/normal settings rewrites, credential export, model substitutions disguising another host, visible desktop interruptions, public tunnels, or production use.

Unit/runtime coverage: actual skill discovery, no reliance on dead hook; repeated prompt contributions/base preservation; compaction hooks/known-ID recovery; strict config precedence/errors; unrelated cwd/spaced paths; canonical sources; no startup networking; cross-host/Pi regressions. Optional live forced compaction is valuable but do not fabricate retained IDs if not exercised. Auth/provider/host API blockers should be surfaced with concrete evidence and safe partial progress.

Partition: OMP adapter owns plugins/omp and tests; OpenCode adapter owns plugins/opencode and tests; shared helper edits only when actually required. One writer executes OMP through validation before OpenCode. Parent handles integration/archive and worktree/branch cleanup after both reports; user explicitly authorized autonomous local merge without interactive QA gate. No push/publish.
