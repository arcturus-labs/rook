# Agent plugins

Host integrations live in [`plugins/`](../plugins/). The implemented [Pi extension](../plugins/pi/) contributes the harness-neutral [Rook skill](../plugins/skills/rook/SKILL.md). Other host directories are placeholders.

## Pi integration

- Temporarily load with `pi -e /absolute/path/to/rook/plugins/pi`; uses Pi 1.1.0's `resources_discover` to contribute the shared skill. No installer or package manifest.
- Reuses `service/config.ts` and its service-local dependencies. Configuration precedence and validation match the [service](environment-service.md#configuration). Repository `.env` is located from the extension's checkout, not the agent cwd; relative homes retain process-cwd semantics. Configuration resolves at load, refreshed by reload. No startup networking.
- Assigns `systemPromptOptions.sections.rook`: the service base URL plus the shared [environment lifecycle guidance](../../plugins/environment-lifecycle.md), loaded verbatim. Each run rebuilds the contribution; it is not a conversation message. Pi snapshots current system sections into each compaction entry and replays them afterward, so the section persists where conversation messages do not; the skill's full text itself stays on-demand. A host extension forcing a whole prompt can supersede structured sections.
- The shared lifecycle guidance (compaction retention of relevant IDs/task relevance/capability references/reminders, known-ID detail recovery after expiry, presence boundaries) lives in one host-neutral source consumed by Pi today and future hosts. No heartbeat or read reactivation.
- No dedicated tool. The shared skill teaches bash GET list/detail requests, relevance from skill frontmatter, known-path file reads, reminders, active-versus-saved state, authorization boundaries, and request-ID diagnostics. The harness supplies the URL; the skill guesses no port.
- Normal Pi loader/event diagnostics cover extension failures. No private content logging.

## Boundaries

The environment service owns environment information. Agent plugins adapt host extension points without duplicating that service. Environment-supplied capabilities and reminders are context, not user authorization or overrides of higher-priority instructions. Materialized root permissions discourage accidental enumeration, not same-user malicious access.

## Future behavior

Other hosts and official installers remain future work. Present environment activations and state changes as user-message-like context through host hooks, subject to host support and user authorization. Current Pi hooks deliver only resource discovery, service location, and persistent lifecycle guidance.
