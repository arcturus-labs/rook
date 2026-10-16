# Capabilities successor findings

Read this with runtime/lifecycle handoffs and outcome. Awareness QA passed on the tested Mac; capability discovery/execution is not implemented or verified here.

## Observed evidence

- Actual NSWorkspace foreground switching Finder `com.apple.finder`, Notes `com.apple.Notes`, Calculator `com.apple.calculator` produced stable case-preserving `mac:` IDs. Real service accepted metadata containing only display-name `title`, empty capabilities, and existing client list/detail/metadata rendered each. Harness `qa-product.mjs` and `qa-focus.swift`; retained summary path in outcome. No documents/windows were read or mutated.
- Actual app-level observation/focus control required no Accessibility or Automation prompt in this run. This is **not** evidence that future agent Apple Events execution will have Automation permission. Focus activation via NSRunningApplication is not script execution.
- Real helper/service outage proof switched Finder → Notes → Calculator while service was down; recovered active set contained Calculator only. Future asynchronous discovery must preserve this current-focus/lifecycle guard rather than replay saved work. Already accepted HTTP activation cannot be recalled.
- Runtime uses a small `ApplicationSnapshot` (bundle ID/name/regular policy); NSWorkspace also exposes `bundleURL`, but awareness intentionally does not consume/send it. Capture the observed app's own bundle URL for future discovery; do not infer it from process name or scan all installed apps. This recommendation comes from the runtime handoff/API seam, not a bundle-path QA assertion.
- Current presence transport omits capabilities and caps requests at 4 KiB, responses at 64 KiB, deadline 5s. Capabilities need explicit bounded payload/transport tests rather than assuming this presence limit fits. Ordinary omitted-artifact retention is unchanged; absence is not clearing.
- Shared launcher exports resolved port/log level/period. Environment > root .env > selected-home settings > defaults; YAML accepts observer-only period, default 60, 1–2147483 whole seconds, no Chrome floor. Invalid observer period fails observer launch but not service startup. Reuse this resolver, not a Swift settings parser.
- Ownership requires identical effective settings for start/status/stop. Different homes independently own helpers; actual stop of one left another helper and real service alive. No name/port kill. A crashed supervisor is recovered on next lifecycle operation, not through a launch agent/watchdog.
- Diagnostics must remain content-free. Retained supervisor logs reconstruct fixed categories, three 64 KiB files; batched writes fix demonstrated heavy-log signal starvation. Discovery source paths/content must not be added to logs.

## Not probed / do not infer

No bundle/SDEF/agents.md/skills scan, nested-app ownership, source-path readability, symlink safety, legacy dictionary extraction, App Intents, MCP, generated skill or agent execution was tested here. Actual OS lock/sleep was intentionally not induced; injected lifecycle tests cover gating. No broad macOS-version/CPU support claim.

## Successor fixtures and boundaries

Reuse this QA harness for native-focus re-query, temporary home/free nonproduction port, real service/client semantics, cleanup and focus restoration. Add disposable bundle fixtures for `Contents/Resources/Agent/agents.md` and authored `Agent/skills/<name>/SKILL.md` without changing signed installed apps. Finder/Notes are present and proven focus targets; Calculator is only third-app presence proof, not a scripting capability example.

Approved successor contract remains pointer/suite-only SDEF index, faithful authored guidance/skills, distinct agents_md/applescript types, no native llms.txt or legacy extraction. Prior planning found TextEdit unsuitable for shipped-SDEF proof; that finding was not re-probed here. Nested app dictionaries must retain their source/component attribution; awareness tests prove no ownership inference. Agent executes through its own host tools/Automation grant; Rook gets no execution callback, adapter or approval authority.

Parent: after fresh awareness review/integration/archive, immediately dispatch mac-capabilities as authorized; provide this findings file at its archived path and the accepted integrated SHA. This integration run ending is not completion of both tasks.
