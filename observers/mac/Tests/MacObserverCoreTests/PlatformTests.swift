import AppKit
import Testing
@testable import MacObserverCore

@MainActor private final class EventWorkspace: WorkspaceSource {
    var sessionIsActive = true
    var application: ApplicationSnapshot? = .init(bundleID: "com.apple.finder", displayName: "Finder", isRegular: true)
    func currentApplication() -> ApplicationSnapshot? { application }
}
@MainActor private final class EventTransport: ActivationTransport {
    var ids: [String] = []
    func send(_ activation: Activation, completion: @escaping @MainActor (ReportOutcome) -> Void) -> Cancellation {
        ids.append(activation.environmentID)
        return Cancellation {}
    }
}
@MainActor private final class EventClock: RefreshClock {
    func start(every interval: TimeInterval, action: @escaping @MainActor () -> Void) -> Cancellation { Cancellation {} }
}

@MainActor @Test func nativeNotificationRoutingAndTeardown() {
    let source = EventWorkspace(), transport = EventTransport()
    let observer = Observer(workspace: source, transport: transport, clock: EventClock(), period: 60)
    let center = NotificationCenter(), distributed = DistributedNotificationCenter()
    let events = WorkspaceEvents(observer: observer, workspaceCenter: center, distributedCenter: distributed)
    events.start()
    observer.start()
    center.post(name: NSWorkspace.willSleepNotification, object: nil)
    center.post(name: NSWorkspace.didActivateApplicationNotification, object: nil)
    #expect(transport.ids.count == 1)
    source.application = .init(bundleID: "com.apple.Notes", displayName: "Notes", isRegular: true)
    center.post(name: NSWorkspace.didWakeNotification, object: nil)
    #expect(transport.ids.last == "mac:com.apple.Notes")
    center.post(name: NSWorkspace.sessionDidResignActiveNotification, object: nil)
    center.post(name: NSWorkspace.didActivateApplicationNotification, object: nil)
    #expect(transport.ids.count == 2)
    center.post(name: NSWorkspace.sessionDidBecomeActiveNotification, object: nil)
    #expect(transport.ids.count == 3)
    events.stop()
    center.post(name: NSWorkspace.didActivateApplicationNotification, object: nil)
    #expect(transport.ids.count == 3)
    observer.stop()
}

@Test func sessionProbeFailsClosedAndRecognizesInitialLock() {
    #expect(!isActiveSession(nil))
    #expect(!isActiveSession([:]))
    #expect(!isActiveSession(["kCGSSessionOnConsoleKey": true, "kCGSessionLoginDoneKey": false]))
    #expect(isActiveSession(["kCGSSessionOnConsoleKey": true, "kCGSessionLoginDoneKey": true]))
    #expect(!isActiveSession(["kCGSSessionOnConsoleKey": true, "kCGSessionLoginDoneKey": true, "CGSSessionScreenIsLocked": true]))
    #expect(!isActiveSession(["kCGSSessionOnConsoleKey": false, "kCGSessionLoginDoneKey": true]))
}
