import Foundation
import Testing
@testable import MacObserverCore

private let finderURL = URL(fileURLWithPath: "/System/Library/CoreServices/Finder.app")
private let notesURL = URL(fileURLWithPath: "/System/Applications/Notes.app")
private let finder = ApplicationSnapshot(bundleID: "com.apple.finder", displayName: "Finder", isRegular: true, bundleURL: finderURL)
private let notes = ApplicationSnapshot(bundleID: "com.apple.Notes", displayName: "Notes", isRegular: true, bundleURL: notesURL)

@MainActor private final class Workspace: WorkspaceSource {
    var application: ApplicationSnapshot? = finder
    var sessionIsActive = true
    func currentApplication() -> ApplicationSnapshot? { application }
}
@MainActor private final class Transport: ActivationTransport {
    var reports: [Activation] = []
    var completions: [@MainActor (ReportOutcome) -> Void] = []
    var cancelled: [Int] = []
    func send(_ activation: Activation, completion: @escaping @MainActor (ReportOutcome) -> Void) -> Cancellation {
        let index = reports.count
        reports.append(activation); completions.append(completion)
        return Cancellation { self.cancelled.append(index) }
    }
}
@MainActor private final class Clock: RefreshClock {
    var action: (@MainActor () -> Void)?
    func start(every interval: TimeInterval, action: @escaping @MainActor () -> Void) -> Cancellation {
        self.action = action
        return Cancellation { self.action = nil }
    }
}
private final class Discovery: CapabilityDiscovering, @unchecked Sendable {
    struct Call { let url: URL; let name: String; let cancelled: @Sendable () -> Bool; let completion: @MainActor ([Capability]) -> Void }
    let lock = NSLock()
    private var storage: [Call] = []
    var calls: [Call] { lock.withLock { storage } }
    func discover(bundleURL: URL, applicationName: String, cancelled: @escaping @Sendable () -> Bool,
                  completion: @escaping @MainActor ([Capability]) -> Void) {
        lock.withLock { storage.append(Call(url: bundleURL, name: applicationName, cancelled: cancelled, completion: completion)) }
    }
}

@MainActor private struct Rig {
    let workspace = Workspace(), transport = Transport(), clock = Clock(), discovery = Discovery()
    let observer: Observer
    var outcomes: [ReportOutcome] { box.values }
    private let box = OutcomeBox()
    init() {
        let box = self.box
        observer = Observer(workspace: workspace, transport: transport, clock: clock, period: 60,
                            discovery: discovery, diagnostic: { box.values.append($0) })
    }
}
@MainActor private final class OutcomeBox { var values: [ReportOutcome] = [] }

@MainActor @Test func presenceIsImmediateAndCapabilitiesFollowForCurrentFocus() throws {
    let rig = Rig()
    rig.observer.start()
    #expect(rig.transport.reports == [Activation(environmentID: "mac:com.apple.finder", metadata: ["title": "Finder"])])
    #expect(rig.discovery.calls.map(\.url) == [finderURL])
    #expect(rig.discovery.calls.map(\.name) == ["Finder"])
    rig.discovery.calls[0].completion([.agentsMD("Guidance")])
    #expect(rig.transport.reports.count == 2)
    #expect(rig.transport.reports[1] == Activation(environmentID: "mac:com.apple.finder", metadata: ["title": "Finder"], capabilities: [.agentsMD("Guidance")]))
    let body = try #require(JSONSerialization.jsonObject(with: JSONEncoder().encode(rig.transport.reports[1])) as? [String: Any])
    #expect(Set(body.keys) == ["environment_id", "metadata", "capabilities"])
    rig.transport.completions[1](.success)
    #expect(rig.outcomes == [.success])
}

@MainActor @Test func emptyDiscoveryAndUnusableBundlesSendOnlyPresence() {
    let rig = Rig()
    rig.observer.start()
    rig.discovery.calls[0].completion([])
    #expect(rig.transport.reports.count == 1)
    rig.workspace.application = .init(bundleID: "org.example.NoURL", displayName: "NoURL", isRegular: true)
    rig.observer.observe()
    rig.workspace.application = .init(bundleID: "com.apple.loginwindow", displayName: "login", isRegular: true, bundleURL: finderURL)
    rig.observer.observe()
    #expect(rig.transport.reports.count == 2)
    #expect(rig.discovery.calls.count == 1)
}

@MainActor @Test func focusChangeInvalidatesInFlightDiscoveryEvenWithoutNewObservation() {
    let rig = Rig()
    rig.observer.start()
    rig.workspace.application = notes // focus moved but no notification was processed yet
    rig.discovery.calls[0].completion([.agentsMD("stale")])
    #expect(rig.transport.reports.count == 1)
    rig.workspace.application = finder
    rig.observer.observe()
    #expect(rig.discovery.calls[0].cancelled())
    #expect(!rig.discovery.calls[1].cancelled())
    rig.workspace.application = notes
    rig.observer.observe()
    #expect(rig.discovery.calls[1].cancelled())
    rig.discovery.calls[1].completion([.agentsMD("stale")])
    #expect(rig.transport.reports.map(\.environmentID) == ["mac:com.apple.finder", "mac:com.apple.finder", "mac:com.apple.Notes"])
    #expect(rig.transport.reports.allSatisfy { $0.capabilities == nil })
}

@MainActor @Test func lockSleepStopAndDroppedPresenceNeverReplayDiscovery() {
    var rig = Rig()
    for action in [{ (r: Rig) in r.observer.setLocked(true) }, { $0.observer.setSleeping(true) }, { $0.observer.stop() },
                   { $0.workspace.sessionIsActive = false }] as [(Rig) -> Void] {
        rig = Rig()
        rig.observer.start()
        action(rig)
        #expect(rig.discovery.calls[0].cancelled() == (rig.workspace.sessionIsActive))
        rig.discovery.calls[0].completion([.agentsMD("late")])
        #expect(rig.transport.reports.count == 1)
    }
}

@MainActor @Test func staleCapabilityRequestIsCancelledAndSilent() {
    let rig = Rig()
    rig.observer.start()
    rig.discovery.calls[0].completion([.agentsMD("one")])
    rig.workspace.application = notes
    rig.observer.observe()
    #expect(rig.transport.cancelled == [0, 1])
    rig.transport.completions[1](.success)
    #expect(rig.outcomes.isEmpty)
}

@MainActor @Test func periodicReobservationRediscoversWithoutHistory() {
    let rig = Rig()
    rig.observer.start()
    rig.discovery.calls[0].completion([.agentsMD("one")])
    rig.clock.action?()
    #expect(rig.discovery.calls.count == 2)
    #expect(rig.discovery.calls[0].cancelled())
    rig.discovery.calls[1].completion([.agentsMD("two")])
    #expect(rig.transport.reports.last?.capabilities == [.agentsMD("two")])
}

@MainActor @Test func oversizedResultsFitDeterministicallyWithoutTruncation() {
    let rig = Rig()
    rig.observer.start()
    let large = Capability.agentsMD(String(repeating: "\u{1}", count: 262_144)) // escapes beyond 1 MiB
    rig.discovery.calls[0].completion([large, .agentsMD("kept")])
    #expect(rig.transport.reports.last?.capabilities == [.agentsMD("kept")])
}

@Test func realDiscoveryRunsOffMainAndReportsOnMainActor() async throws {
    let f = try BundleFixture()
    try f.write("Contents/Resources/Agent/agents.md", "Hello")
    let result = await withCheckedContinuation { (continuation: CheckedContinuation<[Capability], Never>) in
        BundleCapabilityDiscovery().discover(bundleURL: f.root, applicationName: "Example", cancelled: { false }) { capabilities in
            #expect(Thread.isMainThread)
            continuation.resume(returning: capabilities)
        }
    }
    #expect(result == [.agentsMD("Hello")])
}
