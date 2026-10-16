# Outcome (non-focus integration QA, interim)

Status: non-focus QA complete; focus-timing, live Finder/Notes observer pass and fresh-agent AppleScript execution remain open (user/fresh-agent owned). Final SHA recorded in the supervisor report (commit message "Complete non-focus Mac capabilities QA").

## Commands (repository root, Node 26.4.0, Swift 6.3.2)

```sh
(cd service && npm test && npm run typecheck && npm run build)      # 71/71, pass, pass (includes focus primer test)
swift test --package-path observers/mac                              # 31/31
swift build --package-path observers/mac -c release && python3 observers/mac/Tests/runtime-smoke.py
(cd client && npm run typecheck && npm run build)
scripts/qa.sh                                                        # 21/21 incl. direct agents.md/applescript routes
node TASKS/WIP/mac-capabilities/qa/qa-nonfocus.mjs                   # all PASS; evidence in printed temp home
```

## Defect disposition

`/private/tmp` bundle discovery defect: fixed in `observers/mac/Sources/MacObserverCore/BundleDiscovery.swift` (`BundleReader.init`). Cause: `root.path == root.standardizedFileURL.path` fails for existing `/private/tmp/...` because Foundation standardizes to `/tmp/...`. Test: `privateTmpBundlePathIsDiscovered` (red then green). The new check is lexical (absolute, no empty/`.`/`..` components); symlink safety still comes from realpath of the parent and `O_NOFOLLOW` descent. `Observation.swift:188` compares standardized URLs on both sides and is unaffected.

## Open (not asserted)

Live focus/timing, `qa-product.mjs` observer+Finder/Notes+fixture-app run, observer-restart with live focus, fresh-agent Finder scripting write, focus restoration; sync main, bookkeeping, archive.
