import Foundation

public struct SDEFSuite: Encodable, Equatable, Sendable {
    public let name: String
    public let description: String?
    public init(name: String, description: String? = nil) { self.name = name; self.description = description }
}
public struct SDEFSource: Encodable, Equatable, Sendable {
    public let path: String
    public let relativePath: String
    public let component: String
    public let suites: [SDEFSuite]
    public let includes: [String]
    enum CodingKeys: String, CodingKey { case path, relativePath = "relative_path", component, suites, includes }
}
public enum Capability: Encodable, Equatable, Sendable {
    case agentsMD(String)
    case skill([String: String])
    case applescript(applicationName: String, sources: [SDEFSource])
    enum CodingKeys: String, CodingKey { case type, text, files, applicationName = "application_name", sources }
    public func encode(to encoder: any Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case .agentsMD(let text): try c.encode("agents_md", forKey: .type); try c.encode(text, forKey: .text)
        case .skill(let files): try c.encode("skill", forKey: .type); try c.encode(files, forKey: .files)
        case .applescript(let name, let sources):
            try c.encode("applescript", forKey: .type); try c.encode(name, forKey: .applicationName); try c.encode(sources, forKey: .sources)
        }
    }
    // Isolate the only generated-path conflict from all independent artifacts, including retained conflicts.
    var isCollisionProne: Bool {
        switch self {
        case .applescript: return true
        case .skill(let files): return DiscoveryValidation.skillName(files["SKILL.md"] ?? "") == "applescript"
        case .agentsMD: return false
        }
    }
}

public enum ActivationEncoding {
    public static let maximumBytes = 1_048_576
    public static func body(_ activation: Activation) -> Data? {
        guard let body = try? JSONEncoder().encode(activation), body.count <= maximumBytes else { return nil }
        return body
    }
    // Deterministic per-observation packing; never truncate or rewrite any publisher artifact.
    static func fitting(_ capabilities: [Capability], base: Activation) -> [Capability] {
        var accepted: [Capability] = []
        for capability in capabilities {
            if body(Activation(environmentID: base.environmentID, metadata: base.metadata, capabilities: accepted + [capability])) != nil {
                accepted.append(capability)
            }
        }
        return accepted
    }
}
