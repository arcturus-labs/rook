import AppKit
import MacObserverCore

// Diagnostics are fixed categories only: never interpolate app identities, metadata, paths or errors.
@MainActor func diagnostic(_ operation: String, _ outcome: String, level: String, configured: String) {
    let levels = ["trace", "debug", "info", "warn", "error", "fatal", "silent"]
    guard let threshold = levels.firstIndex(of: configured), let severity = levels.firstIndex(of: level),
          severity >= threshold, configured != "silent" else { return }
    let line = "{\"component\":\"rook.mac-observer\",\"operation\":\"\(operation)\",\"outcome\":\"\(outcome)\"}\n"
    FileHandle.standardError.write(Data(line.utf8))
}

let configuration: RuntimeConfiguration
do {
    configuration = try RuntimeConfiguration(environment: ProcessInfo.processInfo.environment)
} catch {
    FileHandle.standardError.write(Data("{\"component\":\"rook.mac-observer\",\"operation\":\"configuration\",\"outcome\":\"invalid\"}\n".utf8))
    exit(64)
}
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let observer = Observer(workspace: MacWorkspaceSource(), transport: HTTPActivationTransport(port: configuration.port),
                        clock: RunLoopRefreshClock(), period: configuration.period,
                        policy: ObservationPolicy(ownBundleID: Bundle.main.bundleIdentifier),
                        discovery: BundleCapabilityDiscovery()) { outcome in
    diagnostic("activation", outcome.rawValue, level: outcome == .success ? "debug" : "warn", configured: configuration.logLevel)
}
let events = WorkspaceEvents(observer: observer)
events.start()
observer.start()
diagnostic("runtime", "started", level: "info", configured: configuration.logLevel)
// Dispatch signal sources keep shutdown on the same actor as observation and cancel pending requests.
signal(SIGTERM, SIG_IGN)
signal(SIGINT, SIG_IGN)
let signals = [SIGTERM, SIGINT].map { number in
    let source = DispatchSource.makeSignalSource(signal: number, queue: .main)
    source.setEventHandler {
        MainActor.assumeIsolated {
            events.stop()
            observer.stop()
            diagnostic("runtime", "stopped", level: "info", configured: configuration.logLevel)
            exit(0)
        }
    }
    source.resume()
    return source
}
app.run()
