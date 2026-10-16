import Foundation
import Testing
@testable import MacObserverCore

// Opt-in read-only proof against installed apps: ROOK_REAL_BUNDLE_PROBE=1 swift test --filter RealBundleProbe
@Test(.enabled(if: ProcessInfo.processInfo.environment["ROOK_REAL_BUNDLE_PROBE"] == "1"))
func realBundleProbe() {
    for (name, path) in [("Finder", "/System/Library/CoreServices/Finder.app"), ("Notes", "/System/Applications/Notes.app")] {
        let caps = BundleDiscovery().discover(bundleURL: URL(fileURLWithPath: path), applicationName: name)
        for case .applescript(_, let sources) in caps {
            for source in sources { print("PROBE \(name) \(source.relativePath) component=\(source.component) suites=\(source.suites.map(\.name)) includes=\(source.includes.count)") }
        }
        print("PROBE \(name) capabilities=\(caps.count) bytes=\(ActivationEncoding.body(Activation(environmentID: "mac:x.y", metadata: [:], capabilities: caps))?.count ?? -1)")
        #expect(caps.contains { if case .applescript = $0 { return true }; return false })
    }
}
