import Foundation
import Testing
@testable import MacObserverCore

private let finder = ApplicationSnapshot(bundleID: "com.apple.finder", displayName: "Finder", isRegular: true)
private let notes = ApplicationSnapshot(bundleID: "com.apple.Notes", displayName: "Notes", isRegular: true)

@MainActor private final class FakeWorkspace: WorkspaceSource {
    var application: ApplicationSnapshot? = finder
    var sessionIsActive = true
    func currentApplication() -> ApplicationSnapshot? { application }
}
@MainActor private final class FakeTransport: ActivationTransport {
    var reports: [Activation] = []
    var completions: [@MainActor (ReportOutcome) -> Void] = []
    var cancelled: [Int] = []
    func send(_ activation: Activation, completion: @escaping @MainActor (ReportOutcome) -> Void) -> Cancellation {
        let index = reports.count
        reports.append(activation)
        completions.append(completion)
        return Cancellation { self.cancelled.append(index) }
    }
}
@MainActor private final class FakeClock: RefreshClock {
    var action: (@MainActor () -> Void)?
    var interval: TimeInterval?
    var stopped = false
    func start(every interval: TimeInterval, action: @escaping @MainActor () -> Void) -> Cancellation {
        self.interval = interval
        self.action = action
        return Cancellation { self.stopped = true; self.action = nil }
    }
    func tick() { action?() }
}

@Test func identityAndEligibility() throws {
    let policy = ObservationPolicy(ownBundleID: "dev.fixture.helper")
    #expect(policy.activation(for: finder)?.environmentID == "mac:com.apple.finder")
    #expect(policy.activation(for: finder)?.metadata == ["title": "Finder"])
    #expect(policy.activation(for: .init(bundleID: "com.google.Chrome", displayName: "Chrome", isRegular: true))?.environmentID == "mac:com.google.Chrome")
    for id in [nil, "", "bad id", "com.apple.loginwindow", "com.apple.ScreenSaver.Engine", "com.apple.controlcenter", "com.rook.client", "ai.rook.helper", "dev.fixture.helper"] as [String?] {
        #expect(policy.activation(for: .init(bundleID: id, displayName: "private-marker", isRegular: true)) == nil)
    }
    #expect(policy.activation(for: .init(bundleID: "org.example.app", displayName: "App", isRegular: false)) == nil)
    #expect(policy.activation(for: .init(bundleID: "org.example.app", displayName: nil, isRegular: true))?.metadata == [:])
    let data = try JSONEncoder().encode(policy.activation(for: finder)!)
    let body = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
    #expect(Set(body.keys) == ["environment_id", "metadata"])
}

@MainActor @Test func startupFocusRefreshAndExcludedForeground() {
    let workspace = FakeWorkspace(), transport = FakeTransport(), clock = FakeClock()
    let observer = Observer(workspace: workspace, transport: transport, clock: clock, period: 7)
    observer.start()
    #expect(clock.interval == 7)
    #expect(transport.reports.map(\.environmentID) == ["mac:com.apple.finder"])
    observer.observe() // repeated focus is an independent observation, not a dwell/debounce
    workspace.application = notes
    observer.observe()
    clock.tick()
    #expect(transport.reports.map(\.environmentID) == ["mac:com.apple.finder", "mac:com.apple.finder", "mac:com.apple.Notes", "mac:com.apple.Notes"])
    workspace.application = .init(bundleID: "com.apple.loginwindow", displayName: "login", isRegular: true)
    clock.tick()
    workspace.application = nil // quit/no frontmost app
    observer.observe()
    #expect(transport.reports.count == 4)
    observer.stop()
    #expect(clock.stopped)
    workspace.application = finder
    observer.observe()
    #expect(transport.reports.count == 4)
}

@MainActor @Test func lifecycleAndStaleCompletions() {
    let workspace = FakeWorkspace(), transport = FakeTransport(), clock = FakeClock()
    var outcomes: [ReportOutcome] = []
    let observer = Observer(workspace: workspace, transport: transport, clock: clock, period: 60, diagnostic: { outcomes.append($0) })
    observer.start()
    workspace.application = notes
    observer.observe()
    #expect(transport.cancelled == [0])
    transport.completions[0](.success) // old async work cannot produce even a success diagnostic
    #expect(outcomes.isEmpty)
    transport.completions[1](.failed)
    #expect(outcomes == [.failed])
    #expect(transport.reports.count == 2) // failure is dropped, never replayed
    observer.setLocked(true)
    clock.tick()
    observer.setSleeping(true)
    observer.setLocked(false) // still asleep
    clock.tick()
    #expect(transport.reports.count == 2)
    workspace.application = finder
    observer.setSleeping(false) // immediate fresh wake observation
    #expect(transport.reports.last?.environmentID == "mac:com.apple.finder")
    observer.setLocked(true)
    workspace.application = notes
    observer.setLocked(false) // unlock immediately re-queries
    #expect(transport.reports.last?.environmentID == "mac:com.apple.Notes")
    workspace.sessionIsActive = false // startup/probe catches lock even without notification
    clock.tick()
    #expect(transport.reports.count == 4)
    transport.completions[3](.success)
    #expect(outcomes == [.failed])
    observer.stop()
}

@Test func resolvedConfigurationValidation() throws {
    let defaults = try RuntimeConfiguration(environment: [:])
    #expect(defaults.port == 7665)
    #expect(defaults.period == 60)
    #expect(defaults.logLevel == "info")
    let explicit = try RuntimeConfiguration(environment: ["ROOK_PORT": "17665", "LOG_LEVEL": "silent", "OBSERVER_REACTIVATE_PERIOD_SECONDS": "1"])
    #expect(explicit.port == 17665 && explicit.period == 1)
    for value in ["", "0", "-1", "1.5", " 12", "65536", "http://evil"] {
        #expect(throws: ConfigurationError.self) { try RuntimeConfiguration(environment: ["ROOK_PORT": value]) }
    }
    for value in ["", "0", "-1", "1.5", "2147484", "999999999999999999999"] {
        #expect(throws: ConfigurationError.self) { try RuntimeConfiguration(environment: ["OBSERVER_REACTIVATE_PERIOD_SECONDS": value]) }
    }
    #expect(throws: ConfigurationError.self) { try RuntimeConfiguration(environment: ["LOG_LEVEL": "private-marker"]) }
}

@Test func internalRookNamespacesDoNotExcludeUnrelatedApps() {
    let policy = ObservationPolicy()
    for id in ["com.rookkeeper.Rook", "com.rookkeeper.Rook.Dev.observer", "com.arcturus-labs.rook.helper"] {
        #expect(policy.activation(for: .init(bundleID: id, displayName: "Rook", isRegular: true)) == nil)
    }
    for id in ["org.example.Rook", "com.rookkeeper.RookOther", "com.arcturus-labs.rookOther"] {
        #expect(policy.activation(for: .init(bundleID: id, displayName: "Other", isRegular: true)) != nil)
    }
}

@MainActor @Test func outageRecoveryResamplesAndStopDiscardsWork() {
    let workspace = FakeWorkspace(), transport = FakeTransport(), clock = FakeClock()
    var outcomes: [ReportOutcome] = []
    let observer = Observer(workspace: workspace, transport: transport, clock: clock, period: 1, diagnostic: { outcomes.append($0) })
    workspace.sessionIsActive = false
    observer.start()
    observer.start() // idempotent, even when startup is locked
    #expect(transport.reports.isEmpty)
    workspace.sessionIsActive = true
    observer.setLocked(false)
    transport.completions[0](.failed)
    workspace.application = notes
    clock.tick()
    #expect(transport.reports.map(\.environmentID) == ["mac:com.apple.finder", "mac:com.apple.Notes"])
    observer.stop()
    transport.completions[1](.success)
    #expect(outcomes == [.failed])
    #expect(transport.cancelled == [0, 1])
}

@Test func encodedIdentityAndMetadataBounds() {
    let policy = ObservationPolicy()
    #expect(policy.activation(for: .init(bundleID: String(repeating: "a.", count: 65) + "a", displayName: "App", isRegular: true)) == nil)
    #expect(policy.activation(for: .init(bundleID: "org.example.app", displayName: String(repeating: "a", count: 1025), isRegular: true))?.metadata == [:])
    #expect(policy.activation(for: .init(bundleID: "org.example.app", displayName: "private\nmarker", isRegular: true))?.metadata == [:])
}
