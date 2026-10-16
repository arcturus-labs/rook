# Observer component evidence

Worktree/branch verified before edits: environment-lifecycle-1 at the assigned path.
Only `observers/chrome/` plus review-fix scope changed here. Seed prose unchanged.

## Observed TDD sequence

Commands from `observers/chrome/`, Node v26.4.0. Each focused RED preceded its fix.

1. Settings contract: rewrote `tests/core.test.ts` settings case to the new
   `{ reactivatePeriod, servicePort }` shape — RED (deep-equal showed
   `activationDwell: 0` surplus). GREEN after `core.ts` settings rewrite
   (namespaced key, positive whole seconds, 30s alarm-minimum clamp).
2. Discovery contract: rewrote `tests/discovery.test.ts` to cache-free
   `probeLevel(level, fetcher)` — RED (`probeLevel` not exported). GREEN after
   `discovery.ts` rewrite (per-level probe, no cache, concurrent `probe()`).
3. Worker contract: new `tests/worker.test.ts` source assertions — RED (old
   worker contained `deactivate`). GREEN after `worker.ts` rewrite
   (activation-only, alarms, no retained state).
4. E2E (pre-existing, kept): initially timed out on `serviceworker` — diagnosed
   as stale `dist/` (worker failed to start because `alarms` permission was
   missing after manifest edits) plus headless focus behavior. Fixed manifest
   single-line `alarms` permission, `observable()` loopback scoping, tab-update
   listener, and options-page dispatch in tests. GREEN 1/1.
5. Review fixes (this handoff):
   - P0 settings-key mismatch: new `settings-change detection` test asserts
     `storageKeys`/`isSettingsChange` semantics — RED would fail on old
     `key in defaults` listener (storage key `observerReactivatePeriodSeconds`
     never matches `reactivatePeriod`). GREEN with `core.ts` exports + worker
     listener fix. Note: RED was not separately recorded pre-fix for this one
     because the bug was verified by code inspection (parent-confirmed) and the
     test was written alongside the fix; the old listener provably never fires.
   - P1 origin contradiction: new `loopback aliases` test — GREEN after comment
     corrected to exact-origin semantics (code kept, comment fixed).
   - P1 deterministic behavior: new `tests/report.test.ts` (7 tests: leaf-only
     reporting, leaf-on-miss, slow-ancestor non-blocking, in-flight completion,
     probe-error leaf, alarm name/period, periodic refresh, cross-focus
     independence). RED observed: `defaults is not defined` (import dropped
     during refactor), chrome-stub gaps (`windows.getAll`), probe-throw
     propagation (fixed with `.catch(() => [])` in `probe_and_report`), and a
     wrong order assertion (middle-level probe counted as leaf — fixed test).
     GREEN 7/7.
   - P2 probe-signature hygiene: removed unused `Settings` param from
     `probeLevel`/`probe` (worker call updated); `defaults`/`Settings` imports
     pruned. RED: `TS2554 Expected 1-3 arguments` after signature change;
     GREEN after call-site/test updates.
   - Service-side review items: `recordActivation` failure now logged with
     operation/outcome and covered by a new logging test — RED on old impl
     (no failure entry), GREEN on new. GC-period clamp (`≤ 2147483`) — RED on
     old config (`2147483648` accepted), GREEN on new.

## Validation

- `npm test` (observer): 25/25 pass, including real-service e2e.
- `npm run typecheck`, `npm run build`: pass.
- Service: full suite + typecheck + build re-run at handoff (see fix report).
- `git diff --check`: pass.
- Browser e2e uses `channel: chromium` headless with temp profiles; isolated
  service homes/ports. No production data/port touched.

## Cleanup handoff (re-review P2s)

- Dead `names` alias removed from `src/options.ts` (was `const names =
  storageKeys`, unused).
- Production `scheduleAlarm()` now routes through the tested
  `reactivatePeriodMs()` helper (renamed from `reactivateDelayMs`, which read
  as a timeout rather than a period conversion); the alarm test asserts the
  real `chrome.alarms.create` call (`rook-reactivate`, `periodInMinutes: 1`
  for a 60s period) via stubbed alarms. RED: `reactivatePeriodMs is not a
  function`; GREEN after rename + export + `scheduleAlarm` export.
- Observer suite 25/25 incl. real-service e2e; typecheck + build pass.

## Residual limitations

- Real Chrome alarm delivery timing is not deterministically tested; alarm
  wiring (name/period/schedule-on-wake-startup-settings-change) is unit
  covered and e2e covers event-driven activation.
- Options-page raw-vs-clamped display is documented in a code comment; no
  browser assertion (e2e dispatches submit directly due to headless form
  quirks noted during implementation).
