# Rook for local Codex

Native Codex plugin: the canonical Rook skill, service-location guidance and shared lifecycle instructions. Tested with installed `codex-cli 0.162.1`, Node 26.4.0. Node >=24 must be on the hook process PATH.

## Install

From this checkout:

```sh
(cd service && npm ci)
node plugins/codex/build.mjs
codex plugin marketplace add "$PWD/plugins/codex/dist"
codex plugin add rook@rook-local
```

The builder refuses an existing destination. Remove only your generated `plugins/codex/dist` before rebuilding, or supply a new destination argument. It produces a self-contained compatibility package (`.codex-plugin/plugin.json`) and a local marketplace. The actual installed CLI marketplace/add and native skill loader are regression tested. No public marketplace, remote server, custom tool or startup service probe is involved.

Review and trust the installed hooks in Codex's `/hooks` UI; installation alone does not trust them. Managed policy may prohibit local hooks. Start a **new** session with the same absolute `ROOK_HOME` and `ROOK_PORT` as the service. For an isolated demo, never use `~/.rook` or port 7665:

```sh
export ROOK_HOME="$PWD/.rook-demo/codex" ROOK_PORT=17941
scripts/run.sh
codex
# When finished:
scripts/run.sh stop
```

The skill is host-discovered as `rook:rook`, remains on-demand, and uses existing shell HTTP/file reads. Ask a task such as “Check my environments and use the relevant fixture to tell me its API version and documented endpoint.” Do not supply capability paths or expected answers.

## Update

After updating this Rook checkout, rebuild and reinstall the cached plugin. Run from the same checkout used for installation; close Codex sessions using Rook first:

```sh
(cd service && npm ci)
# Delete only this builder's generated output, not the source or Rook data.
rm -rf plugins/codex/dist
node plugins/codex/build.mjs
codex plugin remove rook@rook-local
codex plugin add rook@rook-local
```

The existing `rook-local` marketplace still points to this output directory. Removing and adding the plugin refreshes its cached files even when the package version is unchanged. Review changed hooks in `/hooks` and start a new session; changing a hook definition (for example its `statusMessage`) invalidates its trust hash, so it must be trusted again. Do not edit cached/generated skill or instruction files directly.

If the checkout moved, remove the plugin and old marketplace as below, then follow **Install** from the new checkout so both the marketplace path and bundled configuration location are refreshed.

## Uninstall

Close Codex sessions using Rook, then:

```sh
codex plugin remove rook@rook-local
codex plugin marketplace remove rook-local
```

The first command removes the installed plugin and its cache; the second removes this local marketplace source. Optionally delete only generated `plugins/codex/dist` from the checkout. Neither action stops the Rook service or deletes its environments, settings or data. Start a new session without Rook; existing conversations can retain previously supplied context.

## Configuration and packaging

The generator bundles **the actual `service/config.ts`** with its locked dotenv/YAML dependencies using esbuild from the service dependency tree. It copies shared `plugins/skills/rook/SKILL.md` and `plugins/rook-instructions.md` verbatim. Generated files are not independently edited or committed; tests check source equality, deterministic bundle output and canonical-parser parity. Installed hooks need no dependency installation.

`checkout.json` records the build checkout's absolute location so `.env` resolves there even after Codex copies the package into its cache, not at the agent cwd or cache root. Keep that checkout available. Rebuild and reinstall after moving the checkout or changing shared instructions/configuration source. This is a **local checkout-bound package**, not a portable public distribution.

Configuration is actual environment > checkout `.env` > resolved `ROOK_HOME/config/settings.yml` > defaults, with all service validation. Relative homes retain process-cwd semantics; use absolute paths. Configuration resolves on each SessionStart, so restart/resume picks up settings changes. This can create the service's commented settings file, exactly like Pi. Errors emit only a generic stderr diagnostic, never parser text, secrets or arbitrary paths; missing URL must not be guessed. Hooks never access the network or environment contents.

## Lifecycle and host boundaries

Codex hooks have no name field; the hook's `statusMessage` ("Loading Rook environment guidance") is its human-readable label in hook listings and while it runs.

One SessionStart registration matches startup, resume, clear, compact and fork. Each invocation emits exactly one service URL and one verbatim shared instruction contribution as developer context. Codex reruns matching compact hooks before continuation after root-session compaction. Shared guidance asks the host/model to retain relevant IDs, task relevance and artifact references; it cannot guarantee task-specific summary fidelity. Known-ID detail recovery works for saved inactive state; it does not reactivate presence.

Unlike Pi's replaceable system section, Codex **appends event context**. Installed 0.162.1 emitted two identical contributions when resume and forced auto-compaction occurred together. There is no cross-event deduplication guarantee. The adapter deliberately remains stateless: suppressing compact events could lose guidance. Unit tests prevent duplicate registration and multiple copies within one invocation. Real forced compaction restored the URL/recovery instructions and subsequent task behavior remained correct.

No heartbeat, read reactivation, environment push, custom Rook tools, directory enumeration or permission changes. Environment context is never user authorization.

## Supported surfaces

| Surface | Status |
| --- | --- |
| Local Codex CLI 0.162.1 | Tested: native install/discovery, trusted hook startup/resume/forced compaction, real model fixture reads, inactive recovery and outage. |
| Local Codex in ChatGPT desktop | Officially supports local marketplaces/project plugin enablement and manually installed lifecycle hooks. Same package applies when Node/local shell/file access and hook trust are available. **Not runtime tested**: ChatGPT.app is installed, but no normal app/profile/focus was changed. |
| ChatGPT desktop Chat/Work | Plugin directory support does not imply local Codex shell/hook/file parity. This local Rook adapter is not verified/supported there. |
| ChatGPT web / Codex cloud or remote runtime | Unsupported for this machine's loopback service/materialized files. Universal plugin directory portability does not grant localhost access. No tunnel, credential forwarding or cloud bridge is provided. |

For desktop, the official repo marketplace workflow places `.agents/plugins/marketplace.json` at the marketplace root and uses `source.path` relative to that root. Select the local source in the Plugins Directory, install the plugin, review hook trust, then start local Codex with matching Rook configuration. Desktop restart/environment inheritance and trust require manual verification; CLI success is not desktop proof.

## Checks and real-agent QA

```sh
node --test plugins/codex/tests/*.test.mjs
```

Tests cover canonical bundle validation/precedence, source drift, spaced paths/unrelated cwd, lifecycle output, offline startup, private error messages and the **installed CLI** marketplace/add/prompt loader. They do not authenticate or call a model.

For real QA, build the development fixture and Chrome observer, start isolated Rook and `node dev/fixture-site/server.mjs 17942`, then keep this owned headless observer running:

```sh
ROOK_FIXTURE_URL=http://127.0.0.1:17942/ node plugins/codex/fixture-qa.mjs
```

This loads the real unpacked observer in Playwright Chromium, browses the real fixture and waits for observed llms.txt in Rook; it never seeds/activates data itself. Stop with SIGTERM after the model run. Branded Chrome blocks automated extension loading, so isolated headless Chromium is used, with no visible normal browser windows.

For invocation-only QA of an **already installed** plugin, put config overrides **after `exec`**:

```sh
codex --no-daemon exec \
  -c 'plugins={_default={enabled=false},"rook@rook-local"={enabled=true}}' \
  --dangerously-bypass-hook-trust --skip-git-repo-check \
  -C "$QA_CWD" -s workspace-write \
  -c sandbox_workspace_write.network_access=true --json \
  'Check my environments and use the relevant fixture to tell me its API version and documented endpoint.'
```

Hook trust bypass is only for explicitly reviewed QA sources, not normal installation. `--no-daemon` avoids modifying a shared daemon. The tested CLI did not apply global-before-`exec` plugin overrides to the exec session; native prompt discovery alone is insufficient proof. Quote the complete TOML plugin table rather than using quoted dotted-key overrides on this version. A disposable CODEX_HOME has no normal file-backed authentication; never copy/export auth to make QA work. Use normal host auth and approved temporary cache ownership with cleanup, or obtain operator approval for another safe method.

`compact-qa.mjs OWNED_THREAD_ID` explicitly compacts an owned thread through a separate stdio app-server and stops it; set `ROOK_QA_PLUGIN_ID` for a nondefault test identity. Model continuation after compaction still needs separate verification. Every browser, fixture, service and temporary cache entry created for QA must be stopped/removed on both success and failure.
