# Brainstorm: Hierarchical single-file well-known agent skills

Official task: [well-known-agent-skills-single-file](./well-known-agent-skills-single-file.md)
Planning directory: `TASKS/WIP/2026-10-14-well-known-agent-skills-single-file/`
Execution plan: [todos.md](./todos.md)
Status: ready for implementation; user explicitly authorized planning completion and dispatch on 2026-10-14.

## Initial user details and conversation

John asked for two sources of research: search the internet (particularly Cloudflare and Evil Martians) for well-known agent skills, and inspect Old Rook's website extraction without importing its unnecessary machinery. His desired flow is hierarchical website discovery like llms.txt, activating the environment at the hierarchy portion where skills were found.

We explained the distinction between the Agent Skills directory format and its well-known discovery mechanism, the existing service's ability to accept ordinary skill file maps, and the feasibility of extension-local archive extraction. ZIP could use a bundled library such as fflate; gzip could use DecompressionStream plus a tar parser. Those are possibilities, not selected dependencies. Current service skill files are UTF-8 text and JSON bodies are limited to 1 MiB, so binary assets require a future explicit decision.

John asked whether probes are modular. Existing llms.txt is in discovery.ts under shared hierarchical traversal; native WebMCP is separate because it reads a live owner document and supports execution. We proposed separate llms-txt.ts and agent-skills.ts modules under common discovery coordination, preserving WebMCP rather than forcing it through URL downloads.

John then directed: create one task for single files, create its WIP directory, record all notes/learnings in brainstorm.md, create its execution todo list, and launch it. Create a distinct archive fast follow. For that second task the first todo must investigate the preceding task's documents, WIP directory, task and outcomes, followed by any further research, then authorship of its own brainstorm and todo list. Only the first implementation is being launched now. This is explicit approval to finish the current plan without another inline Q&A round.

John recalled a 'parity check' involving hashing skill/archive contents against a known hash and requested it if the convention includes it. It does: v0.2.0 requires raw artifact SHA-256 verification. We will implement it, not substitute a checksum of decoded text or extracted files. Missing/invalid required digest means the entry is unusable, not accepted unverified. No separate checksum is invented for legacy unsupported formats.

## Internet findings and sources

- Agent Skills: https://agentskills.io/specification — a required SKILL.md with YAML name/description and Markdown instructions, optionally scripts/, references/, assets/.
- Discovery RFC: https://github.com/cloudflare/agent-skills-discovery-rfc (README fetched and read during research). Status draft, version 0.2.0, updated 2026-03-12. Do not call this a finalized universal standard.
- Current endpoint: `/.well-known/agent-skills/index.json`. v0.1 used `/.well-known/skills/`, a version field/files list, and no equivalent digest; this task does not implement that legacy shape or Mintlify's older default/skill.md fallback.
- Exact recognized schema: `https://schemas.agentskills.io/discovery/0.2.0/schema.json`. `$schema` is an opaque identifier: match exactly, not Old Rook's broad prefix check. Skip unknown schemas; ignore unknown fields.
- Entries: `{name, description, type, url, digest}`. Names are 1–64 lowercase alphanumeric/hyphen characters, no leading/trailing/consecutive hyphens; description is a string of at most 1024 characters. Distribution is `skill-md` or `archive`. Digest is `sha256:` plus 64 lowercase hex digits. Relative and path-absolute URLs resolve against the index URL per ordinary URL resolution.
- Fetch artifact as bytes, verify SHA-256, then decode. Hash before BOM removal or other normalization. SHA-256 protects byte integrity against the index; it does not make publisher instructions trusted or approved.
- RFC covers redirects, caching and progressive disclosure; existing Rook instead has no discovery cache and rejects redirects for llms.txt. Preserve those project semantics rather than claim full RFC-client compliance. For this first increment, direct non-redirected index/artifact responses only. Future redirect/cache behavior is not part of this task.
- RFC root endpoint is standardized by the proposal; nested `<level>/.well-known/agent-skills/index.json` is a deliberate Rook extension requested by John, not a claim that publishers must expose path-scoped indexes.
- Evil Martians guide: https://evilmartians.com/chronicles/publishing-agent-skills-discovery-index ; repository: https://github.com/evilmartians/agent-skills . Live https://evilmartians.com/.well-known/agent-skills/index.json returned v0.2.0 and 32 entries of both types. A downloaded llms-visibility SKILL.md (9310 bytes) matched its SHA-256.
- Cloudflare skills repository: https://github.com/cloudflare/skills . Live https://developers.cloudflare.com/.well-known/agent-skills/index.json returned v0.2.0 and 18 entries: 10 skill-md and 8 archive. Relative artifact URLs are real. Downloaded cf-cli (6642 bytes) matched its SHA-256. Python urllib without a browser user-agent got 403; curl/browser-like user-agent fetched it successfully. Public-site checks are useful evidence, not deterministic test dependencies or permission to bypass access controls.
- Search also found Mintlify's older `/.well-known/skills/default/skill.md` convention and emerging MCP skill resources. Neither belongs to this increment.

## Old Rook findings: example, not code to transplant

Read-only source root: `/Users/johnberryman/projects/github/arcturus-labs/old-rook`.

- `server/src/environments/services/agentSkillsDiscoveryIndex.ts`: pure parser, entry/name/description/URL/digest checks, relative URL resolution, first-wins duplicate names, archive skipping, max-entry limit. Its schema prefix acceptance should NOT be copied; exact matching is safer and follows the current draft.
- `server/src/environments/services/WebEnvironmentScout.ts`: root-only llms.txt, AGENTS.md and index probes; four concurrent artifact downloads; default first-20 index-entry limit; SHA-256 over raw bytes, BOM stripped only afterward. Stores `<name>/SKILL.md` in its old bundle shape. This repo instead requires root `SKILL.md` inside each ordinary capability's file map.
- `WebEnvironmentScout.live.test.ts`: gated live Evil Martians and Cloudflare checks, including relative URLs and unsupported archives.
- Old scouting was server-side, host-root-only, with in-flight sharing, a 24h TTL (15m error TTL), conditional GET validators, persistent scout state, old bundle/repository writes and approval offers. None of that belongs in the new observer implementation.
- Do not copy arbitrary old code, log content, server-only guarded-fetch infrastructure or its old storage/file-map convention. Reimplement the small protocol concerns against current architecture.

## Existing Rook contracts and inspected code

- `observers/chrome/src/core.ts`: levels() normalizes into origin plus each URL path prefix; webId() yields scheme-less web:<host>/<path>. Current Capability only types llms_txt and must become a suitable discriminated union for ordinary skills.
- `observers/chrome/src/discovery.ts`: current `probes` list is path + synchronous text converter; textDocument accepts direct non-redirected text/* except HTML; probeLevel/probe run concurrently with 5s per-fetch deadlines. Agent discovery needs a richer async probe interface that can yield multiple capabilities and use JSON, not the llms text validator.
- `observers/chrome/src/worker.ts`: shared observe -> probe_and_report per level; ancestors only on hits, leaf even with no artifacts; one report per level after its probes finish; failures dropped, no replay/cache/reconciliation. Existing metadata is the level's URL plus tab title/favicon. Preserve these behaviors, focused reactivation, eligibility, exclusions and existing site grants.
- `observers/chrome/src/webmcp-*.ts`: live native top-level tool discovery/owner/execution lifecycle; leave intact.
- `observers/chrome/manifest.json`: MV3 module worker, existing host permissions/site access; no new broad permission or page-origin loopback transport should be needed for skill discovery.
- `service/services/artifact/validation.ts`: skillData() requires a root SKILL.md with parseable YAML, safe frontmatter name (personal reserved), valid UTF-8 string files and safe noncolliding relative paths. Invalid incoming artifacts reject the whole activation, so discard invalid individual skills in the observer before reporting; a broken entry must not suppress valid llms.txt, other skills or leaf activation. Use robust YAML parsing rather than a name regex against arbitrary frontmatter; choose a small build-compatible dependency if needed.
- `ARCHITECTURE/external-observers.md`: authoritative hierarchy/reporting, no-cache, direct-response, credentials-included same-site fetching semantics.
- `ARCHITECTURE/environment-service.md`: activation supports ordinary skill file maps already; 1 MiB JSON body; supplied skills upsert by name while omitted skills remain saved. No deletion/tombstones for vanished website skills is introduced.
- `ARCHITECTURE/artifact-service.md`: public observer artifacts are distinct from personal content; integrity is not approval.

## Agreed implementation shape and conservative boundaries

1. Single seam: Chrome downloadable capability discovery; one worker owns probe modules, related tests/fixtures and documentation. No server schema/API changes, WebMCP redesign, skill installation into harness-global directories, separate cache or background scout.
2. Shared traversal invokes independent asynchronous probes returning Capability[]. Extract llms.txt into its own module, preserving behavior. Agent-skills module fetches one index per hierarchy level, parses entries, skips archives without fetching, verifies and validates single-file artifacts, and returns existing ordinary skill capabilities.
3. Root/intermediate/leaf indexes attach their skills to exactly that level. A sibling/parent result does not get copied onto the leaf. Continue reporting a leaf with no discovered artifacts. Failed probes do not drop successful sibling probes.
4. Keep index/download responses direct 2xx, JSON for the index and non-HTML text for SKILL.md. Invalid JSON, HTML fallbacks, unsupported schema/type, duplicate names, invalid YAML/name, UTF-8 errors and digest failures are misses for that entry/probe; catch independently. Ensure frontmatter name agrees with index name to avoid unexpected identity collisions.
5. Keep same-origin authenticated downloads consistent with llms.txt. Absolute cross-origin artifact URLs are permitted by the draft, but require a fresh Chrome host-grant check and omit credentials; do not treat a granted observed origin as blanket access to arbitrary origins. Reject embedded credentials/non-http(s) URLs, HTTPS downgrade, and fetches to Rook's configured service origin even if a publisher points there. Support local HTTP fixtures consistently with existing observer behavior. Exact policy mechanics may be refined by worker against Chrome APIs without expanding permissions.
6. Bound index bytes, skill bytes, total selected entries, aggregate resulting payload, concurrency and total level/probe lifetime. Pick and document conservative numeric bounds compatible with 1 MiB serialized activation including metadata and llms.txt. Do not truncate file contents or let an oversized skills catalog prevent baseline leaf/llms reporting; if baseline llms alone is oversized, preserve existing behavior or explicitly record the pre-existing limitation rather than silently changing its semantics.
7. Keep logs content-free: operation/outcome/error categories only, no fetched content, metadata, sensitive URLs, raw parser errors, cookies or headers.
8. Do not execute instructions or scripts while discovering; no approval mechanism is implied. Archive support is a separate subsequent task.

## Validation and independent product QA plan

- Deterministic parser/probe tests: exact schema, malformed index, unknown fields, duplicate entries, relative URLs, UTF-8/raw-byte hashes including BOM/non-ASCII, missing/bad/mismatching digest, invalid frontmatter and name mismatch, skipped archives, HTML/redirect/status/timeouts and permission/credential boundaries.
- Orchestration regressions: root+intermediate+leaf placement, leaf always reports, only hit ancestors report, mixed llms/skill success and partial failures, one stalled level cannot hold another, request/byte/concurrency limits and deterministic results.
- Run observer npm ci/test/typecheck/build; service npm ci/test/typecheck/build if needed for fixture/API QA and to establish no regressions. Client validation only if actually touched. Keep logs/artifacts in task-local paths and note all commands/results.
- Independent product behavior: an isolated temporary-home service on a nonproduction port and a browser extension fixture exposing parent and nested indexes with real digests. Observe the leaf, inspect activation results and materialized SKILL.md text/header/path through list/detail and client/API as practical. Include a bad digest and verify it never appears while llms and valid skills still do. Existing WebMCP tests cover separation; no live WebMCP permission prompt should be introduced.
- Optional public-site smoke test may supplement, never replace, deterministic fixtures; record public-site access failures as such.
- No human demo/walkthrough requested. Record reproducible commands in outcome.md for later archive planning; do not claim tests alone are browser product QA.

## Additional user instruction — worker ownership

John added: 'As always, task-driven development and make sure the architecture and product directories are up to date at the end of each task. This will be the job of the worker, not of you, the orchestrator.' Both task cards and this execution plan explicitly assign final PRODUCT/ and ARCHITECTURE/ updates to the worker. Use task-driven implementation with test-first slices; orchestrator prepares and dispatches tasks rather than taking over implementation or final durable documentation.

## Agreement/readiness — 2026-10-14

The user explicitly requested creation of these two tasks, completion of the first brainstorm/todos and immediate dispatch of the single-file task. No unresolved user-level issue blocks that bounded increment. The conservative URL, schema, integrity and failure policies above are implementation guardrails, not additional user requirements inferred from Old Rook. Escalate if a substantial product decision is genuinely needed.

The archive task stays undispatched, starts by reading all first-task documentation/outcomes, then performs research and authors its own planning documents before implementation. On completion archive this task under TASKS/COMPLETE/2026-10-14-well-known-agent-skills-single-file/ and update the follow-up links to the completed artifacts.
