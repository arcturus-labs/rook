import Foundation

// Parses only directly declared suite attributes and unresolved XInclude hrefs.
// XML text, commands/classes and dependency bodies never enter the payload.
final class SDEFParser: NSObject, XMLParserDelegate {
    private var depth = 0
    private var elements = 0
    private var valid = true
    private var sawRoot = false
    private var suites: [SDEFSuite] = []
    private var includes: [String] = []
    private let active: () -> Bool
    init(active: @escaping () -> Bool) { self.active = active }

    func parse(_ text: String) -> (suites: [SDEFSuite], includes: [String])? {
        guard text.range(of: #"<!\s*ENTITY\b"#, options: [.regularExpression, .caseInsensitive]) == nil else { return nil }
        let parser = XMLParser(data: Data(text.utf8))
        parser.shouldProcessNamespaces = true
        parser.shouldResolveExternalEntities = false
        parser.externalEntityResolvingPolicy = .never
        parser.delegate = self
        guard parser.parse(), valid, sawRoot, depth == 0 else { return nil }
        return (suites, includes)
    }
    func parser(_ parser: XMLParser, didStartElement elementName: String, namespaceURI: String?, qualifiedName: String?, attributes: [String: String]) {
        depth += 1; elements += 1
        guard active(), depth <= 128, elements <= 200_000 else { valid = false; parser.abortParsing(); return }
        if depth == 1 {
            sawRoot = elementName == "dictionary" && (namespaceURI ?? "").isEmpty
            if !sawRoot { valid = false; parser.abortParsing() }
        }
        if depth == 2, elementName == "suite", (namespaceURI ?? "").isEmpty {
            guard suites.count < 256, let name = attributes["name"], DiscoveryValidation.text(name, maximum: 1024, nonblank: true),
                  attributes["description"].map({ DiscoveryValidation.text($0, maximum: 16384) }) ?? true else {
                valid = false; parser.abortParsing(); return
            }
            suites.append(SDEFSuite(name: name, description: attributes["description"]))
        }
        if elementName == "include", namespaceURI == "http://www.w3.org/2001/XInclude" {
            guard includes.count < 64, let href = attributes["href"], DiscoveryValidation.text(href, maximum: 4096, nonblank: true) else {
                valid = false; parser.abortParsing(); return
            }
            includes.append(href)
        }
    }
    func parser(_ parser: XMLParser, didEndElement elementName: String, namespaceURI: String?, qualifiedName: String?) { depth -= 1 }
    func parser(_ parser: XMLParser, resolveExternalEntityName name: String, systemID: String?) -> Data? { nil }
    func parser(_ parser: XMLParser, foundInternalEntityDeclarationWithName name: String, value: String?) { valid = false; parser.abortParsing() }
    func parser(_ parser: XMLParser, foundExternalEntityDeclarationWithName name: String, publicID: String?, systemID: String?) { valid = false; parser.abortParsing() }
}
