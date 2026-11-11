import Foundation

@MainActor public final class HTTPActivationTransport: ActivationTransport {
    private let endpoint: URL
    private let configuration: URLSessionConfiguration

    public init(port: Int, configuration: URLSessionConfiguration = .ephemeral) {
        precondition((1...65535).contains(port))
        endpoint = URL(string: "http://127.0.0.1:\(port)/rook/environments/activate")!
        self.configuration = configuration
        configuration.timeoutIntervalForRequest = 5
        configuration.timeoutIntervalForResource = 5
        configuration.httpShouldSetCookies = false
        configuration.httpCookieStorage = nil
        configuration.urlCredentialStorage = nil
        configuration.urlCache = nil
        configuration.connectionProxyDictionary = [:]
    }

    public func send(_ activation: Activation, completion: @escaping @MainActor (ReportOutcome) -> Void) -> Cancellation {
        guard let body = ActivationEncoding.body(activation) else {
            completion(.failed)
            return Cancellation {}
        }
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)
        request.httpMethod = "POST"
        request.httpShouldHandleCookies = false
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = body
        let delegate = ReportDelegate { outcome in
            Task { @MainActor in completion(outcome) }
        }
        let session = URLSession(configuration: configuration, delegate: delegate, delegateQueue: nil)
        let task = session.dataTask(with: request)
        task.resume()
        return Cancellation { task.cancel(); session.invalidateAndCancel() }
    }
}

// URLSession serializes delegate calls. The 200 response carries the injections
// for this identity, which the Mac observer never uses: the body is counted
// against a bound, never retained or logged.
private let maxResponseBytes = 4 * 1024 * 1024

private final class ReportDelegate: NSObject, URLSessionDataDelegate, @unchecked Sendable {
    private let completion: @Sendable (ReportOutcome) -> Void
    private var accepted = false
    private var bytes = 0
    private var rejected = false

    init(completion: @escaping @Sendable (ReportOutcome) -> Void) { self.completion = completion }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse,
                    completionHandler: @escaping @Sendable (URLSession.ResponseDisposition) -> Void) {
        accepted = (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
        if response.expectedContentLength > maxResponseBytes { rejected = true }
        completionHandler(rejected ? .cancel : .allow)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
        bytes += data.count
        if bytes > maxResponseBytes { rejected = true; dataTask.cancel() }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        rejected = true
        completionHandler(nil) // Never forward app identity/metadata to a redirect target.
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: (any Error)?) {
        completion(error == nil && accepted && !rejected ? .success : .failed)
        session.finishTasksAndInvalidate()
    }
}
