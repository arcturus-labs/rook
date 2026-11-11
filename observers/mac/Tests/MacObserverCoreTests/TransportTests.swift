import Foundation
import Testing
@testable import MacObserverCore

private final class ProtocolState: @unchecked Sendable {
    let lock = NSLock()
    var request: URLRequest?
    var status = 200
    var responseBytes = 0
    func configure(status: Int, bytes: Int = 0) {
        lock.lock(); defer { lock.unlock() }
        self.status = status; responseBytes = bytes; request = nil
    }
}
private final class StubProtocol: URLProtocol, @unchecked Sendable {
    static let state = ProtocolState()
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        Self.state.lock.lock()
        Self.state.request = request
        let status = Self.state.status, bytes = Self.state.responseBytes
        Self.state.lock.unlock()
        let response = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        if bytes > 0 { client?.urlProtocol(self, didLoad: Data(repeating: 65, count: bytes)) }
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

@Suite(.serialized) struct TransportTests {
    @MainActor @Test func capabilityRequestsOverPresenceLimitAndWholeBodyRejection() async {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [StubProtocol.self]
        let transport = HTTPActivationTransport(port: 17665, configuration: config)
        for (text, expected) in [(String(repeating: "a", count: 262144), ReportOutcome.success), (String(repeating: "\\", count: 524288), .failed)] {
            StubProtocol.state.configure(status: 200)
            let activation = Activation(environmentID: "mac:org.example.App", metadata: [:], capabilities: [.agentsMD(text)])
            let outcome = await withCheckedContinuation { continuation in
                _ = transport.send(activation) { continuation.resume(returning: $0) }
            }
            #expect(outcome == expected)
            StubProtocol.state.lock.withLock {
                #expect((StubProtocol.state.request != nil) == (expected == .success))
            }
        }
    }
    @MainActor @Test func requestShapeAndBoundedOutcomes() async throws {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [StubProtocol.self]
        let transport = HTTPActivationTransport(port: 17665, configuration: config)
        let activation = try #require(ObservationPolicy().activation(for: .init(bundleID: "com.apple.finder", displayName: "Finder", isRegular: true)))
        for (status, bytes, expected) in [(200, 0, ReportOutcome.success), (200, 65537, .success), (503, 0, .failed), (302, 0, .failed), (200, 4 * 1024 * 1024 + 1, .failed)] {
            StubProtocol.state.configure(status: status, bytes: bytes)
            let outcome = await withCheckedContinuation { continuation in
                _ = transport.send(activation) { continuation.resume(returning: $0) }
            }
            #expect(outcome == expected)
        }
        StubProtocol.state.lock.withLock {
            let request = StubProtocol.state.request
            #expect(request?.url?.absoluteString == "http://127.0.0.1:17665/rook/environments/activate")
            #expect(request?.httpMethod == "POST")
            #expect(request?.value(forHTTPHeaderField: "Content-Type") == "application/json")
            #expect(request?.timeoutInterval == 5)
            #expect(request?.httpShouldHandleCookies == false)
        }
    }
}
