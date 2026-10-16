import Foundation

public struct ApplicationSnapshot: Sendable {
    public let bundleID: String?
    public let displayName: String?
    public let isRegular: Bool
    public let bundleURL: URL?

    public init(bundleID: String?, displayName: String?, isRegular: Bool, bundleURL: URL? = nil) {
        self.bundleID = bundleID
        self.displayName = displayName
        self.isRegular = isRegular
        self.bundleURL = bundleURL
    }
}

public struct Activation: Encodable, Equatable, Sendable {
    public let environmentID: String
    public let metadata: [String: String]
    public let capabilities: [Capability]?

    public init(environmentID: String, metadata: [String: String], capabilities: [Capability]? = nil) {
        self.environmentID = environmentID; self.metadata = metadata; self.capabilities = capabilities
    }

    enum CodingKeys: String, CodingKey {
        case environmentID = "environment_id"
        case metadata, capabilities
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

/// Read-only discovery of the observed app's own bundle. Completion arrives on the main actor.
public protocol CapabilityDiscovering: Sendable {
    func discover(bundleURL: URL, applicationName: String, cancelled: @escaping @Sendable () -> Bool,
                  completion: @escaping @MainActor ([Capability]) -> Void)
}

private final class CancellationFlag: @unchecked Sendable {
    private let lock = NSLock()
    private var value = false
    var isSet: Bool { lock.withLock { value } }
    func set() { lock.withLock { value = true } }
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
    private var capabilityReport: Cancellation?
    private var discoveryFlag: CancellationFlag?
    private let discovery: (any CapabilityDiscovering)?
    private var generation: UInt64 = 0
    private var running = false
    private var locked = false
    private var sleeping = false

    public init(workspace: any WorkspaceSource, transport: any ActivationTransport, clock: any RefreshClock,
                period: TimeInterval, policy: ObservationPolicy = ObservationPolicy(),
                discovery: (any CapabilityDiscovering)? = nil,
                diagnostic: @escaping (ReportOutcome) -> Void = { _ in }) {
        self.workspace = workspace
        self.transport = transport
        self.clock = clock
        self.period = period
        self.policy = policy
        self.discovery = discovery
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
        capabilityReport?.cancel()
        capabilityReport = nil
        discoveryFlag?.set()
        discoveryFlag = nil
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
        discoverCapabilities(for: app, base: activation, revision: revision)
    }

    // Presence above is already in flight; discovery can only add a follow-up for the same current focus.
    private func discoverCapabilities(for app: ApplicationSnapshot, base: Activation, revision: UInt64) {
        guard let discovery, let url = app.bundleURL, url.isFileURL else { return }
        let flag = CancellationFlag()
        discoveryFlag = flag
        let name = base.metadata["title"] ?? url.deletingPathExtension().lastPathComponent
        discovery.discover(bundleURL: url, applicationName: name, cancelled: { flag.isSet }) { [weak self] capabilities in
            guard let self, self.running, self.generation == revision, !flag.isSet, !self.locked, !self.sleeping,
                  self.workspace.sessionIsActive, let current = self.workspace.currentApplication(),
                  self.policy.activation(for: current)?.environmentID == base.environmentID,
                  current.bundleURL?.standardizedFileURL == url.standardizedFileURL else { return }
            let accepted = ActivationEncoding.fitting(capabilities, base: base)
            guard !accepted.isEmpty else { return }
            self.capabilityReport = self.transport.send(
                Activation(environmentID: base.environmentID, metadata: base.metadata, capabilities: accepted)) { [weak self] outcome in
                guard let self, self.running, self.generation == revision, !self.locked, !self.sleeping,
                      self.workspace.sessionIsActive else { return }
                self.diagnostic(outcome)
            }
        }
    }
}
