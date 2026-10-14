# Rook for Oh My Pi

Verified with installed OMP 18.10.4 (standalone Bun executable).

## Install (temporary loading)

From the Rook checkout, install service dependencies: `(cd service && npm ci)`. Nothing needs building. Load this **directory**, not its index file:

```sh
ROOK_HOME=/absolute/path/to/disposable-rook ROOK_PORT=17961 \
  omp --no-extensions -e /absolute/path/to/rook/plugins/omp
```

Use the same isolated home/port for `scripts/run.sh` and `scripts/run.sh stop`. Never demo against normal `~/.rook` or port 7665. No normal settings or plugin registry edits are required. Native host trust/permissions remain authoritative.

## Update

After updating the Rook checkout:

```sh
cd /absolute/path/to/rook
(cd service && npm ci)
ROOK_HOME=/absolute/path/to/disposable-rook ROOK_PORT=17961 \
  omp --no-extensions -e "$PWD/plugins/omp"
```

Close the old OMP instance and start the new one with your service's actual configuration. The adapter and canonical skill are loaded directly from the checkout, so there is no generated package or installed cache to rebuild. Restart after source/settings changes; preserve the checkout layout and skill symlink. Update any launch alias if the checkout moved.

## Uninstall

Close OMP instances using Rook, then launch without the `-e /absolute/path/to/rook/plugins/omp` argument. Remove that argument from any alias or launch script you created. No persistent plugin registration was made by the documented loading method; no uninstall command or cache deletion is needed.

Do not delete the shared skill or service data. Unloading this adapter does not stop the service or remove environments/settings, and previously loaded context can remain in saved conversations. Use a new session to work without Rook.

## Native contract

OMP discovers the package's sibling `skills/rook/SKILL.md` through native extension-package discovery. The tracked relative symlink references the canonical skill; keep the checkout layout intact. Full skill text stays on-demand (`read` of `skill://rook`); other skills remain available. `resources_discover` is deliberately not registered: the API declares it, but this version has no session caller. Loading just `index.js` does not expose sibling skills.

`before_agent_start` appends one canonical instruction/URL block to the native string-array policy, preserving other sections and avoiding exact duplicate contributions on reentry. `session.compacting` supplies additive context, without replacing the host or another extension's summary prompt. OMP combines context contributions. Guidance is restored on each subsequent user turn; retained IDs, relevance, capability/reminder references and paths are advisory model-summary requirements, not guaranteed memory. Another extension replacing all policy after this handler can supersede it.

This thin JavaScript adapter imports **actual `service/config.ts`**, using installed Bun's TypeScript loading, not a bundled parser or fabricated host type package. Precedence/validation and checkout `.env` location match Pi; relative ROOK_HOME remains relative to process cwd. Configuration resolves on factory binding; reload/restart rebinds and refreshes it. Invalid configuration yields a generic diagnostic, without parser input. Settings creation has the same semantics as Pi. No startup request, custom tool, heartbeat, read reactivation, unsolicited event, or authorization escalation.

## Validation and diagnostics

```sh
node --test plugins/omp/tests/*.test.mjs
node --test plugins/pi/tests/*.test.* plugins/codex/tests/*.test.mjs plugins/claude-code/tests/*.test.mjs
```

Node >=24 and installed `omp` are required for tests. The actual RPC loader test uses disposable config/home/cwd, preserves another skill, checks on-demand discovery and a listening HTTP trap for startup traffic. Component tests verify canonical sources, native handler results, reentry, load refresh and safe config errors. Ordinary OMP extension diagnostics apply; the adapter logs no environment contents.

Actual model QA used an observed headless Chromium fixture, existing read/bash tools, and an unplanted task prompt. It discovered `skill://rook`, listed/detail-requested Rook, read the API-returned llms.txt path, and learned its fictional facts. Resume recovered saved inactive detail after service restart. Forced **soft** compaction retained ID/path/task and subsequent recovery worked; a native probe confirmed compaction-hook dispatch and one restored instruction block. Default snapcompact also continued successfully, but its archive semantics differ from soft summaries. An initial too-small compaction was refused. Outage reported connection refusal without a retry loop. WebMCP, desktop UI and every compaction backend are not claimed verified.

Official contracts (tag `v18.10.4`): `packages/coding-agent/src/extensibility/extensions/{types,runner}.ts`, `src/extensibility/shared-events.ts`, `src/discovery/omp-extension-roots.ts`, and `docs/extension-loading.md` in https://github.com/can1357/oh-my-pi.
