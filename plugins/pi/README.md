# Rook for Pi

Thin extension for Pi **1.1.0**: contributes the shared [Rook skill](../skills/rook/SKILL.md) and a persistent system-prompt section (service location plus the shared [Rook instructions](../rook-instructions.md): what Rook is, compaction retention of relevant environment context, and recovery by known environment ID). No dedicated tool, startup network probe, installer, package manifest, settings change, heartbeat, read reactivation, or environment-event delivery.

## Install (temporary loading)

Node >=24 and a current Pi installation are required. Install the service's dependencies first: the extension directly reuses `service/config.ts`, including its `dotenv` and `yaml` parsers. Nothing needs building for Pi's TypeScript loader.

```sh
cd /absolute/path/to/rook
(cd service && npm ci)
export ROOK_HOME="$PWD/.rook-demo/pi-plugin-1" ROOK_PORT=17665
scripts/run.sh
pi -e "$PWD/plugins/pi"
# Stop the selected owned service afterward, with the same exported home/port:
scripts/run.sh stop
```

The absolute extension path works from any agent cwd. For extension isolation, use `pi --no-extensions -e /absolute/path/to/rook/plugins/pi`. No symlink into user skills or saved Pi configuration is needed. Inspect startup resources (`--verbose`) for `rook`, and invoke `/skill:rook` to explicitly load it. The agent otherwise chooses it by its description and uses bash HTTP requests and file reads.

## Update

After updating the Rook checkout, refresh service dependencies:

```sh
cd /absolute/path/to/rook
(cd service && npm ci)
```

Use `/reload` in Pi to reload the extension, or restart with `pi -e /absolute/path/to/rook/plugins/pi`. There is no generated bundle or installed plugin cache to rebuild. Use a new session when you want to verify only current guidance, and update any launch alias if the checkout moved. Keep `ROOK_HOME`/`ROOK_PORT` matched to the running service.

## Uninstall

Close Pi sessions using Rook and launch Pi without its `-e /absolute/path/to/rook/plugins/pi` argument. Remove that argument from any alias or launch script you added. The documented loading method creates no persistent registration, so there is no package uninstall command.

If you separately added a discovery symlink or saved extension entry, remove only that Rook entry and restart Pi. Do not delete the shared skill or service data. Unloading the extension does not stop Rook or remove its environments/settings; old conversations may retain previously supplied context. Start a new session to work without it.

## Service configuration and prompt

Same precedence and validation as the [service](../../ARCHITECTURE/environment-service.md#configuration): actual environment > this Rook checkout's root `.env` > resolved `ROOK_HOME/config/settings.yml` > defaults. The checkout's `.env` is located by the imported service module, **not** the agent cwd. Relative `ROOK_HOME` still resolves against process cwd, exactly as in the service; use an absolute home when launching from different directories. Leading `~` expands normally. All service validation applies, including `LOG_LEVEL` and unknown/malformed YAML.

Configuration resolves once when the extension loads; restart or `/reload` after changes. Invalid configuration appears through Pi's standard extension-load diagnostics, rather than silently guessing a port. There is no service availability probe at startup: HTTP failures are reported by the skill when used.

`resources_discover` supplies the absolute SKILL.md path. Each `before_agent_start` assigns `systemPromptOptions.sections.rook` to the service base URL plus the shared instructions loaded verbatim from `plugins/rook-instructions.md` (the single source; Pi never forks it):

```text
<rook>
Rook environment service base URL: http://127.0.0.1:17665

# Rook instructions
[... see plugins/rook-instructions.md and the review packet ...]
</rook>
```

This uses Pi's structured prompt mechanism, preserves other sections, and is rebuilt for each run rather than stored as a compactable conversation message. Pi snapshots current system sections into each compaction entry and replays them afterward, so the section persists where conversation messages do not; the skill's full text itself stays on-demand. Tests exercise the installed loader/runner/prompt builder, verbatim shared-source loading, section preservation, and repeated contributions without duplication; the live-agent and forced long-session compaction walkthrough is not implied by those tests (declined). A different extension that forces the entire system prompt can hide structured contributions.

## Checks and diagnostics

```sh
(cd service && npm test && npm run typecheck && npm run build)
PI_OFFLINE=1 node --test plugins/pi/tests/extension.test.mjs
node --test dev/fixture-site/server.test.mjs
```

The runtime test locates the installed npm Pi via `npm root -g`; set `PI_PACKAGE_DIR=/absolute/path/to/@earendil-works/pi-coding-agent` for another install. It does not contact a model or service. It checks dev-directory loading, skill diagnostics, unrelated cwd, nonstandard URL, repeated/preserved prompt sections, and invalid-config failure. Shared resolver tests cover defaults, all precedence levels, home handling, and validation.

For a TypeScript check against the installed host declarations (no copied API shims or package manifest):

```sh
mkdir -p plugins/pi/node_modules
# For a global npm installation; use its actual parent directory otherwise.
ln -s "$(npm root -g)/@earendil-works" plugins/pi/node_modules/@earendil-works
service/node_modules/.bin/tsc -p plugins/pi/tsconfig.json
```

The ignored local symlink is only for typechecking; runtime uses Pi's host type import and service-local dependencies. If it already exists, reuse it. Markdown is not typechecked; host skill parsing checks frontmatter and discovery.

Pi's normal startup/extension errors are the diagnostics; this extension adds no logger and logs no private context. For HTTP errors, preserve status and `x-request-id` and correlate that ID in the selected home's `logs/service.log`. If the skill is missing, check the extension-load error and service dependencies first; do not enumerate materialized directories.

See the [development fixture walkthrough](../../dev/fixture-site/README.md) for the required manual Chrome → Rook → fresh Pi check. Component tests and CLI command discovery do not prove a model follows the workflow.
