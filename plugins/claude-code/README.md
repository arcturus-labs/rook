# Rook for Claude Code

Native local plugin, verified with Claude Code **2.1.299**. Supplies the canonical Rook skill and SessionStart service URL/lifecycle guidance. Uses normal host shell/file tools: no custom tools, startup network request, heartbeat, read reactivation or state pushes.

## Install (temporary loading)

Node >=24 must be on the hook PATH. From the Rook checkout:

```sh
(cd service && npm ci)
node plugins/claude-code/build.mjs /absolute/new/output/rook-plugin
claude plugin validate --strict /absolute/new/output/rook-plugin
# Works from any cwd, including paths with spaces:
claude --plugin-dir '/absolute/new/output/rook-plugin'
```

The destination must not exist; default is ignored `plugins/claude-code/dist`. Load the **generated directory**, not this source directory. Native default `skills/` and `hooks/hooks.json` discovery is used; declaring those again in the manifest would merge hooks and risk duplicate registration. `/rook:rook` explicitly loads the skill; otherwise Claude selects it by description.

Invocation-only `--plugin-dir` neither installs a marketplace nor changes a registry. Review hook code before trusting/loading it. Managed policies, host hook permissions, filesystem access and shell/network permission still apply; the plugin does not bypass them. Launch with the same `ROOK_HOME`/`ROOK_PORT` configuration as your running service.

## Update

After updating the Rook checkout, close Claude sessions using the old generated plugin, install current service dependencies and build into a **new, nonexistent** destination:

```sh
(cd service && npm ci)
node plugins/claude-code/build.mjs /absolute/new/output/rook-plugin-updated
claude plugin validate --strict /absolute/new/output/rook-plugin-updated
claude --plugin-dir '/absolute/new/output/rook-plugin-updated'
```

Review changed hooks before loading. Update any shell alias or launch command to use the new generated directory; delete only the old generated output when no session uses it. Rebuild after moving the checkout or changing shared skills/instructions/configuration source. No marketplace or global settings update is needed for this loading method.

## Uninstall

Close Claude sessions using Rook and launch Claude **without** its `--plugin-dir` argument. Remove that argument from any alias or launch script you added. Optionally delete only the generated output directory; keep the source checkout if other Rook plugins use it.

This loading method has no persistent plugin registration to remove. It does not stop Rook or delete service settings, environments or data. Start a new conversation without the plugin; old conversations may retain already injected context.

## Configuration and lifecycle

Same parser/validation as [the service](../../ARCHITECTURE/environment-service.md#configuration): environment > build checkout `.env` > resolved `ROOK_HOME/config/settings.yml` > defaults. Use an absolute isolated home and nonproduction port for testing. Relative homes retain process-cwd semantics. Config resolution creates missing commented settings, just as the service does.

Generation bundles `service/config.ts` and its locked dependencies, copies the shared skill and instructions verbatim, and records the build checkout for `.env` semantics. This is self-contained **local checkout-bound** packaging, not a portable public distribution. Keep the checkout available; rebuild after relocating it or changing canonical sources. No independently maintained config parser or instruction fork.

One stateless SessionStart command matches `startup|resume|clear|compact`. Each invocation resolves settings and emits one `hookSpecificOutput.additionalContext` containing the URL and verbatim shared guidance. It adds context, not a replacement system section. Actual CLI startup, resume and explicit `/compact` restoration are verified; clear is component-tested. Guidance asks Claude to retain task IDs/references/reminders in its summary; it cannot guarantee model summary fidelity or restore IDs already lost. Separate lifecycle events may each contribute context; cross-event deduplication is not promised. No automatic authorization follows from environment content.

Invalid configuration/Node/checkout failures emit only a generic stderr diagnostic and nonzero exit, without parser messages/private values. Inspect normal host hook diagnostics, verify Node PATH and settings, then restart. HTTP availability is checked only when Claude uses Rook. Preserve HTTP status and `x-request-id`, not private content, when diagnosing requests.

## Checks and real fixture QA

```sh
node --test plugins/claude-code/tests/*.test.mjs
node --test plugins/codex/tests/*.test.mjs
PI_OFFLINE=1 node --test plugins/pi/tests/*.test.mjs
```

Tests cover canonical-source drift, deterministic packaging, canonical config parity/validation, generic errors, blocked startup networking, lifecycle outputs, spaced paths/unrelated cwd and installed strict manifest validation. They do not call a model.

For live QA, build service/observer/fixture dependencies, use the real headless observer helper `plugins/codex/fixture-qa.mjs` (QA-only; no runtime dependency), and load the generated plugin with `--plugin-dir`. Use a disposable cwd and Rook home, nonproduction ports, normal host auth without reading/copying credentials, invocation-only settings and narrow tool grants. Ask only to check environments and use the fixture; never supply facts or returned paths. Require actual Skill/list/detail/returned-file-read evidence and correct facts. See the fixture [walkthrough](../../dev/fixture-site/README.md). Keep only safe fixture transcripts. Stop owned service/browser/fixture processes and remove temporary homes on every exit. Actual CLI QA proved observed llms.txt learning, saved-inactive recovery, explicit compaction and unavailable-service behavior. No WebMCP mutation or desktop/IDE runtime proof is claimed.
