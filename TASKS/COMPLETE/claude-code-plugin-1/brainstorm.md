# Brainstorm: Claude Code Rook plugin

Official task: TASKS/KANBAN/claude-code-plugin-1.md
Execution: [todos.md](todos.md)
Status: ready; operator waived brainstorming and authorized autonomous execution/QA/merge.

## Mandate and parity

Second of three serial tasks: first Codex/ChatGPT, then Claude Code, then OMP/OpenCode. Match plugins/pi/index.ts and README.md, the shared plugins/skills/rook/SKILL.md and plugins/rook-instructions.md, and service/config.ts. Rook discovery/relevance/known-path reads/reminders/active-versus-saved/known-ID recovery and generated WebMCP skill use must all remain available through normal host shell/file tools. Supply resolved loopback service URL and canonical lifecycle guidance at startup and after compaction/resume. No dedicated tools, startup network probe, heartbeat, read reactivation, push events or approval bypass. Environment content is not authorization. No capabilities/reminders-root enumeration or permission changes except disposable QA cleanup. Text-only progress; no say while operator is in meeting.

## Host research

Installed Claude Code 2.1.299 supports --plugin-dir, plugin validate, print/stream-json and hooks.
Official sources inspected 2026-10-14:
- https://code.claude.com/docs/en/plugins-reference — .claude-plugin/plugin.json; skills under plugin root; paths must exist inside root and start ./; skill declarations add to defaults; hooks declarations merge with hooks/hooks.json, so avoid double registration. Root CLAUDE.md is not automatically context. CLAUDE_PLUGIN_ROOT available to hook commands; quote paths or use supported exec form.
- https://code.claude.com/docs/en/hooks — SessionStart startup/resume/clear/compact; additionalContext restores guidance, command hooks needed at initial launch; lifecycle events across terminal/local desktop/IDE where supported.

Implement native skill + SessionStart hook for all relevant sources; add turn/compaction hook only if necessary and supported, not as an assumed security policy. Follow actual event contract; lifecycle retention guidance is advisory and restoration does not magically restore lost task IDs. Use shared Codex-stage packaging/config runtime where already justified, otherwise direct service resolver via Node >=24. Deterministically package canonical skill/instructions where host containment prevents references outside plugin root; tests prevent drift. No copied config parser or independent instruction wording. Keep source and dev loading self-contained and reproducible from any cwd. Do not globally install plugins/change normal user settings during QA.

## QA and readiness

Installed CLI supports live proof. Use isolated Rook home/nonproduction port, fixture website and separate background/headless Chromium profile with real observer. Run fresh Claude Code with plugin enabled and a user request to check environments and use the relevant fixture; assert private-to-fixture API version/documented endpoint learned via Rook or WebMCP query/status change, not from prompt. Reuse safe fixture QA helpers landed by task one without coupling host runtime code to another host. Test actual plugin validation/loading, config precedence/errors, canonical-source drift, compact/resume reinjection, spaced paths/unrelated cwd, service outage and saved-ID semantics. Explicit targeted permission grants in disposable QA are acceptable; no persistent permission/security changes or normal credential export. Missing auth/provider access is a blocker to live QA, not permission to use a different agent under Claude branding.

Single seam: Claude adapter/package/tests/docs/QA. Worker may update ARCHITECTURE/agent-plugins.md to describe actual behavior and reuse narrowly scoped shared helper seams, but not product/service behavior or audit fixes. Parent integrates/archives/cleans up. No push/publish or visible app automation interrupting the meeting. User explicitly removed human QA gate; preserve evidence and limitations.
