import AppKit
import CoreGraphics

func isActiveSession(_ session: [String: Any]?) -> Bool {
    guard let session,
          session[kCGSessionOnConsoleKey as String] as? Bool == true,
          session[kCGSessionLoginDoneKey as String] as? Bool == true else { return false }
    // macOS exposes screen lock in this session dictionary, but not as a named SDK constant.
    return session["CGSSessionScreenIsLocked"] as? Bool != true
}

@MainActor public final class MacWorkspaceSource: WorkspaceSource {
    public init() {}

    public var sessionIsActive: Bool {
        isActiveSession(CGSessionCopyCurrentDictionary() as? [String: Any])
    }

    public func currentApplication() -> ApplicationSnapshot? {
        guard let app = NSWorkspace.shared.frontmostApplication, !app.isTerminated else { return nil }
        return ApplicationSnapshot(bundleID: app.bundleIdentifier, displayName: app.localizedName,
                                   isRegular: app.activationPolicy == .regular, bundleURL: app.bundleURL)
    }
}

@MainActor public final class RunLoopRefreshClock: RefreshClock {
    public init() {}
    public func start(every interval: TimeInterval, action: @escaping @MainActor () -> Void) -> Cancellation {
        let timer = Timer(timeInterval: interval, repeats: true) { _ in
            MainActor.assumeIsolated { action() }
        }
        timer.tolerance = min(1, interval / 10)
        RunLoop.main.add(timer, forMode: .common)
        return Cancellation { timer.invalidate() }
    }
}

@MainActor public final class WorkspaceEvents {
    private let observer: Observer
    private let workspaceCenter: NotificationCenter
    private let distributedCenter: DistributedNotificationCenter
    private var workspaceTokens: [NSObjectProtocol] = []
    private var distributedTokens: [NSObjectProtocol] = []

    public init(observer: Observer, workspaceCenter: NotificationCenter = NSWorkspace.shared.notificationCenter,
                distributedCenter: DistributedNotificationCenter = .default()) {
        self.observer = observer
        self.workspaceCenter = workspaceCenter
        self.distributedCenter = distributedCenter
    }

    public func start() {
        guard workspaceTokens.isEmpty else { return }
        bind(NSWorkspace.didActivateApplicationNotification) { $0.observe() }
        bind(NSWorkspace.didTerminateApplicationNotification) { $0.observe() }
        bind(NSWorkspace.willSleepNotification) { $0.setSleeping(true) }
        bind(NSWorkspace.didWakeNotification) { $0.setSleeping(false) }
        bind(NSWorkspace.sessionDidResignActiveNotification) { $0.setLocked(true) }
        bind(NSWorkspace.sessionDidBecomeActiveNotification) { $0.setLocked(false) }
        // Session notifications also cover fast user switching; screen lock has separate distributed events.
        for (name, locked) in [("com.apple.screenIsLocked", true), ("com.apple.screenIsUnlocked", false)] {
            distributedTokens.append(distributedCenter.addObserver(forName: Notification.Name(name), object: nil,
                queue: .main) { [weak observer] _ in
                    MainActor.assumeIsolated { observer?.setLocked(locked) }
                })
        }
    }

    private func bind(_ name: Notification.Name, action: @escaping @MainActor (Observer) -> Void) {
        workspaceTokens.append(workspaceCenter.addObserver(forName: name, object: nil, queue: .main) { [weak observer] _ in
            MainActor.assumeIsolated { if let observer { action(observer) } }
        })
    }

    public func stop() {
        workspaceTokens.forEach(workspaceCenter.removeObserver)
        distributedTokens.forEach(distributedCenter.removeObserver)
        workspaceTokens.removeAll()
        distributedTokens.removeAll()
    }
}
