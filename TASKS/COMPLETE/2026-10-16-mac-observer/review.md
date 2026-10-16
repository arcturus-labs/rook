## Review

Reviewed supplied exact diff `567652c..a1194b1`, current sources, approved planning, component handoffs, tests and retained QA evidence. Working tree is clean. No files changed or commands/tests executed by this reviewer.

### Correct
- Current-only sampling, lifecycle gating, cancellation and stale-completion guards match requirements (`observers/mac/Sources/MacObserverCore/Observation.swift:119–146`).
- Requests and retained logs are bounded; redirects are refused and arbitrary diagnostic fields are discarded.
- Shutdown verifies both recorded identities before signaling and waits without re-signaling potentially reused PIDs (`scripts/lib/mac-observer-state.ts:45–72`).
- Shared configuration preserves service validation while isolating observer-period validation (`service/config.ts:52–65`).
- Retained logs substantiate native 10 tests, service 59/59/typecheck/build and client typecheck/build. Product log and `qa-summary.json` corroborate real Finder/Notes/Calculator, API/client, TTL, outage/restart, isolation and cleanup checks. No capability discovery or execution bridge entered scope.

### Finding
- **P2 — Managed logging silently discards every failed activation.**  
  `scripts/lib/mac-observer-runner.ts:15` accepts outcome `"failure"`, but native `ReportOutcome` declares `"failed"` (`observers/mac/Sources/MacObserverCore/Observation.swift:65`), emitted verbatim at `observers/mac/Sources/RookMacObserver/main.swift:25`. Consequently service outages and transport failures disappear from managed logs, including at default verbosity. The successful product run’s retained observer log contains no failure entries despite its outage checkpoint. Existing launcher fixtures emit only `"success"`, so passing tests miss this integration mismatch.  
  **Smallest fix:** change the supervisor allowlist to `"failed"` and add a launcher assertion that a native-shaped failed diagnostic survives retention while extra/private fields remain discarded.

### Evidence limitations / discrepancies
- Real OS lock/sleep and actual application quitting remain unverified; injected coverage and documentation acknowledge this accurately.
- Cross-version/CPU support and Automation permissions are not established.
- Initial esbuild SIGKILL remains unexplained; subsequent passing runs do not establish its cause.
- Checklist diagnostics claims overlook the failure-retention mismatch above. Parent-owned integration/archive/successor items correctly remain open.
- Test results were verified from retained artifacts, not independently rerun.

**Merge verdict: OK with notes.** No blocking correctness or safety issue found; retain the P2 for disposition.