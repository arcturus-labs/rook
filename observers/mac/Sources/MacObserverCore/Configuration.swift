import Foundation

public enum ConfigurationError: Error { case invalidPort, invalidPeriod, invalidLogLevel }

public struct RuntimeConfiguration: Sendable {
    public let port: Int
    public let period: TimeInterval
    public let logLevel: String

    // Shared settings resolution belongs to the launcher. Direct launch reads only these resolved values.
    public init(environment: [String: String]) throws {
        func integer(_ name: String, default fallback: Int, maximum: Int, error: ConfigurationError) throws -> Int {
            guard let raw = environment[name] else { return fallback }
            guard !raw.isEmpty, raw.utf8.allSatisfy({ $0 >= 48 && $0 <= 57 }),
                  let value = Int(raw), (1...maximum).contains(value) else { throw error }
            return value
        }
        port = try integer("ROOK_PORT", default: 7665, maximum: 65535, error: .invalidPort)
        period = TimeInterval(try integer("OBSERVER_REACTIVATE_PERIOD_SECONDS", default: 60,
                                         maximum: 2_147_483, error: .invalidPeriod))
        logLevel = environment["LOG_LEVEL"] ?? "info"
        guard ["fatal", "error", "warn", "info", "debug", "trace", "silent"].contains(logLevel) else {
            throw ConfigurationError.invalidLogLevel
        }
    }
}
