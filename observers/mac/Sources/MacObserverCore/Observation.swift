import Foundation

public struct ApplicationSnapshot: Sendable {
    public let bundleID: String?
    public let displayName: String?
    public let isRegular: Bool

    public init(bundleID: String?, displayName: String?, isRegular: Bool) {
        self.bundleID = bundleID
        self.displayName = displayName
        self.isRegular = isRegular
    }
}

public struct Activation: Encodable, Equatable, Sendable {
    public let environmentID: String
    public let metadata: [String: String]

    enum CodingKeys: String, CodingKey {
        case environmentID = "environment_id"
        case metadata
    }
}

public struct ObservationPolicy: Sendable {
    private let ownBundleID: String?
    // Regular activation policy alone does not exclude all transient system UI.
    private let systemIDs: Set<String> = [
        "com.apple.loginwindow", "com.apple.securityagent", "com.apple.screensaver.engine",
        "com.apple.screensaver", "com.apple.screenlock", "com.apple.lockoutagent",
        "com.apple.systemuiserver", "com.apple.controlcenter", "com.apple.notificationcenterui",
        "com.apple.dock", "com.apple.windowmanager", "com.apple.spotlight",
    ]

    public init(ownBundleID: String? = nil) { self.ownBundleID = ownBundleID?.lowercased() }

    public func activation(for app: ApplicationSnapshot) -> Activation? {
        guard app.isRegular, let id = app.bundleID,
              id.utf8.count <= 200, !id.isEmpty,
              id.range(of: #"^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$"#, options: .regularExpression) != nil else { return nil }
        let normalized = id.lowercased()
        let rookNamespaces = ["com.rookkeeper.rook", "com.arcturus-labs.rook", "com.arcturuslabs.rook", "com.rook", "ai.rook"]
        guard normalized != ownBundleID, !systemIDs.contains(normalized),
              !rookNamespaces.contains(where: { normalized == $0 || normalized.hasPrefix($0 + ".") }) else { return nil }
        // API identity encoding escapes uppercase; stay within its 255-byte materialization bound.
        let encodedLength = ("mac:" + id).utf8.reduce(0) { total, byte in
            total + ((byte >= 65 && byte <= 90) || byte == 58 || byte == 46 ? 3 : 1)
        }
        guard encodedLength <= 255 else { return nil }
        var metadata: [String: String] = [:]
        if let name = app.displayName, !name.isEmpty, name.utf8.count <= 1024,
           !name.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }) {
            metadata["title"] = name
        }
        return Activation(environmentID: "mac:" + id, metadata: metadata)
    }
}

@MainActor public final class Cancellation {
    private var action: (() -> Void)?
    public init(_ action: @escaping () -> Void) { self.action = action }
    public func cancel() { let action = action; self.action = nil; action?() }
}

public enum ReportOutcome: String, Sendable { case success, failed }

@MainActor public protocol WorkspaceSource: AnyObject {
    var sessionIsActive: Bool { get }
    func currentApplication() -> ApplicationSnapshot?
}

@MainActor public protocol ActivationTransport: AnyObject {
    func send(_ activation: Activation, completion: @escaping @MainActor (ReportOutcome) -> Void) -> Cancellation
}

@MainActor public protocol RefreshClock: AnyObject {
    func start(every interval: TimeInterval, action: @escaping @MainActor () -> Void) -> Cancellation
}

@MainActor public final class Observer {
    private let workspace: any WorkspaceSource
    private let transport: any ActivationTransport
    private let clock: any RefreshClock
    private let period: TimeInterval
    private let policy: ObservationPolicy
    private let diagnostic: (ReportOutcome) -> Void
    private var timer: Cancellation?
    private var report: Cancellation?
    private var generation: UInt64 = 0
    private var running = false
    private var locked = false
    private var sleeping = false

    public init(workspace: any WorkspaceSource, transport: any ActivationTransport, clock: any RefreshClock,
                period: TimeInterval, policy: ObservationPolicy = ObservationPolicy(),
                diagnostic: @escaping (ReportOutcome) -> Void = { _ in }) {
        self.workspace = workspace
        self.transport = transport
        self.clock = clock
        self.period = period
        self.policy = policy
        self.diagnostic = diagnostic
    }

    public func start() {
        guard !running else { return }
        running = true
        timer = clock.start(every: period) { [weak self] in self?.observe() }
        observe()
    }

    public func stop() {
        running = false
        timer?.cancel()
        timer = nil
        invalidateReport()
    }

    private func invalidateReport() {
        generation &+= 1
        report?.cancel()
        report = nil
    }

    public func setLocked(_ value: Bool) {
        locked = value
        if value { invalidateReport() } else { observe() }
    }

    public func setSleeping(_ value: Bool) {
        sleeping = value
        if value { invalidateReport() } else { observe() }
    }

    public func observe() {
        // No asynchronous identity lookup or queue: sample and begin the request in this main-actor turn.
        invalidateReport()
        guard running, !locked, !sleeping, workspace.sessionIsActive,
              let app = workspace.currentApplication(), let activation = policy.activation(for: app) else { return }
        let revision = generation
        report = transport.send(activation) { [weak self] outcome in
            guard let self, self.running, self.generation == revision,
                  !self.locked, !self.sleeping, self.workspace.sessionIsActive else { return }
            self.diagnostic(outcome)
        }
    }
}
