# Native discovery handoff — Mac capabilities

Branch `mac-capabilities-discovery` (base `4e5c976`, service contract `112e68e`). Exclusive writes: `observers/mac/`. Details in `observers/mac/README.md` (Capability discovery).

## Behavior
- `Observer` sends the unchanged presence activation first, then asynchronously discovers from the sampled app's real `bundleURL` (`BundleCapabilityDiscovery`, utility queue). A second activation with `capabilities` is sent only if workspace is re-sampled to the same `mac:` ID and bundle URL, session active, not locked/sleeping, same generation, not cancelled. Any new observation/lock/sleep/stop cancels and discards. No cache/retry/clearing.
- Emits `agents_md`, `skill`, one `applescript` (sources sorted by absolute path, per-file component, direct suites and XInclude hrefs only) exactly per `service-handoff.md`. Publisher `applescript` skill suppresses generated capability. Per-artifact failures are isolated.
- Whole body ≤ 1 MiB (`ActivationEncoding`); oversized capabilities omitted deterministically.
- Pinned Yams 6.1.0 (MIT, `Package.resolved` revision d41ba4e); alias/nesting preflight via libyaml events.

## Evidence
- `swift test --package-path observers/mac`: 30/30. `swift build -c release`: passes. `python3 observers/mac/Tests/runtime-smoke.py`: both passes.
- Real read-only Finder/Notes probe via opt-in `realBundleProbe` (no app mutation).

## Limits / risks
- Agent end-to-end execution, real service/browser QA, and Automation permission untested here (integration owner).
- Same-user filesystem races are not sandboxed. Includes/paths are untrusted pointers. Tested only macOS 27.0.1 arm64, Swift 6.3.2. Periodic rediscovery re-scans each tick (bounded 3 s).
