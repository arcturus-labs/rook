# OpenCode QA — blocked live model acceptance

## Identity and scope

Before edits: assigned pwd `.worktrees/omp-opencode-plugins-1`, branch `omp-opencode-plugins-1`, clean `git status --short`; OMP slice already committed at d9a2843. Installed `/opt/homebrew/bin/opencode`: v2.0.29. Official https://opencode.ai/v2/docs/build/plugins and https://opencode.ai/v2/docs/plugins inspected alongside npm-pinned @opencode/plugin 2.0.29 declarations/runtime. Native setup, transform, request system text blocks and dispose contracts used; no v1 shim.

Only OpenCode adapter/tests/docs, architecture and task artifacts changed. No shared parser, OMP or service implementation changed. Synced current local main 3fa8699 (task-card handoff only), no source conflicts. Parent still owns integration/archive/cleanup.

## Commands and results

- `node --test plugins/opencode/tests/adapter.test.mjs` before implementation: red, missing index.js.
- `cd plugins/opencode && npm ci && npm test && npm run typecheck`: 3 passed; real installed loader plus pinned native declarations, canonical content, additive/deduplicated primary/compaction hooks, no title hook, other skills preserved, resolved URL refresh, generic invalid config. Test fixed own root-relative path and API option spelling before final pass.
- `node --test plugins/omp/tests/*.test.mjs plugins/pi/tests/*.test.* plugins/codex/tests/*.test.mjs plugins/claude-code/tests/*.test.mjs`: 9 passed, including actual installed cross-host loaders.
- `git diff --check`: passed. No shared config change, so no service-suite rerun required.

Native loader test creates a disposable spaced cwd/config, starts an owned loopback OpenCode API server, initializes the location, polls native skill/plugin APIs until `rook` is active and unrelated `other` skill remains, and asserts zero requests to its owned Rook HTTP trap. No model request or credentials inspection is part of this test. Native registry initialization is asynchronous; immediate lists can be empty, not proof of adapter failure. Canonical on-demand skill and context/compaction contributions are component-tested; actual compaction dispatch/model fidelity is not proven.

## Actual host auth barrier

Supervisor authorized ordinary internal host auth use, invocation-only disposable project plugin config, normal host session/cache records and precise session deletion. No settings/registry edits, credential inspection/copy/export or auth repair. Disposable QA root `/tmp/rook-opencode-qa-*`, spaced workspace, ROOK_HOME under that root and nonproduction ROOK_PORT=17971. No production service touched.

From disposable cwd, actual commands:

```
opencode run --standalone --format json 'Check my environments.'
opencode run --standalone --model openai/gpt-5.4 --format json 'Check my environments.'
opencode run --standalone --model google/gemini-2.5-flash --format json 'Check my environments.'
```

Default Anthropic failed provider.auth 401; existing OpenAI failed 401; existing Google failed 400. Supported `auth list` (status only) and model IDs guided the two supervisor-authorized invocation-only alternatives, within OpenCode, not a substitute host. No provider credentials were inspected. Raw provider errors can contain key fragments and were discarded, not committed. Sanitized exact session IDs/statuses are in evidence/opencode/auth-status.json. Each exact owned session was deleted successfully using `opencode session delete --standalone ID`. No shared DB/cache directories were removed.

Supervisor then explicitly stopped further model attempts. Real fixture browser observation/service startup was not performed for OpenCode after auth failure; **no live fixture, Rook list/detail/returned-file reads, learned facts, outage, saved-ID recovery or compaction success is claimed**. OMP evidence is separate and must not stand in for OpenCode. Default model auth calls occurred before proof of adapter model dispatch; subsequent actual loader proof is model-free.

## Cleanup and limits

Owned manual native API servers stopped by exact tracked PIDs; test-owned servers stopped in test cleanup. Disposable QA root/config/raw errors/probe outputs and test roots removed. No Rook service/browser/fixture was started for this slice. Normal host-managed auth/cache initialization was allowed; no credential reads, normal settings edits or unrelated sessions inspected. Host may retain normal project/cache metadata; only exact owned sessions were deleted, never broad cache deletion. No visible UI, tunnels, push, audio or subagents.

Live acceptance remains blocked on existing OpenCode authentication. Requires operator auth repair and a subsequent fresh actual OpenCode observed-fixture QA, including recovery/compaction as feasible. Local CLI only; desktop/WebMCP/model summary retention unverified.

## Review correction: component-test home isolation

Parent review identified that the original component tests did not override ROOK_HOME, so previous runs could resolve/create normal default-home settings. No claim of prior default-home isolation should be inferred; normal ~/.rook was not inspected or changed during this correction. Adapter behavior is unchanged.

Both component tests now allocate unique temporary ROOK_HOME and explicit nonproduction ROOK_PORT before setup. Test cleanup restores both previous environment values and removes the owned home even after assertion/setup failure. Assertions verify setup creates settings only in its owned initially empty home and the canonical resolver returns that exact home/port. Invalid owned settings, invalid port and invalid home each reject with the exact generic diagnostic; invalid home cannot silently fall back to default configuration.

Validation without externally supplied Rook configuration:

- `env -u ROOK_HOME -u ROOK_PORT sh -c 'cd plugins/opencode && npm test && npm run typecheck'`: 3 tests passed and typecheck passed.
- `env -u ROOK_HOME -u ROOK_PORT node --test plugins/omp/tests/*.test.mjs plugins/pi/tests/*.test.* plugins/codex/tests/*.test.mjs plugins/claude-code/tests/*.test.mjs`: 9 passed.
- Test-owned native API server stopped by existing test cleanup; component homes removed. No further live/provider attempts, credential operations or normal-home inspection. Existing live-auth blocker remains unchanged.
