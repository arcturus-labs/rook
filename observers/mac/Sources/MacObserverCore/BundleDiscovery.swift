import Foundation
import Darwin
import Yams
import CYaml

public struct DiscoveryLimits: Sendable {
    public var maximumEntries = 20_000
    public var maximumDepth = 32
    public var maximumReadBytes = 16 * 1024 * 1024
    public var maximumSeconds: TimeInterval = 3
    public var maximumSources = 100
    public var maximumSkills = 32
    public var maximumSkillFiles = 128
    public init() {}
}

enum DiscoveryValidation {
    static func text(_ value: String, maximum: Int, nonblank: Bool = false) -> Bool {
        value.utf8.count <= maximum && (!nonblank || !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) &&
        !value.unicodeScalars.contains { ($0.value < 32 && ![9,10,13].contains($0.value)) || $0.value == 127 }
    }
    static func relativePath(_ path: String) -> Bool {
        !path.isEmpty && !path.unicodeScalars.contains { $0.value < 32 || $0.value == 127 || $0 == "\\" || $0 == ":" } &&
        path.split(separator: "/", omittingEmptySubsequences: false).allSatisfy {
            !$0.isEmpty && $0 != "." && $0 != ".." && !$0.hasSuffix(".") && !$0.hasSuffix(" ") && $0.utf8.count <= 255
        }
    }
    private static let yamlResolver = Resolver.basic
        .appending(try! Resolver.Rule(.bool, "^(?:true|True|TRUE|false|False|FALSE)$"))
        .appending(Resolver.Rule.null).appending(Resolver.Rule.int).appending(Resolver.Rule.float)
    static func skillName(_ document: String) -> String? {
        let expression = try! NSRegularExpression(pattern: #"\A---\r?\n([\s\S]*?\r?\n)---(?:\r?\n|$)"#)
        guard let match = expression.firstMatch(in: document, range: NSRange(document.startIndex..., in: document)),
              let range = Range(match.range(at: 1), in: document) else { return nil }
        let header = String(document[range])
        guard yamlPreflight(header), let node = try? Yams.compose(yaml: header, yamlResolver, .default, .utf8),
              validYAML(node, depth: 0), let mapping = node.mapping else { return nil }
        guard let nameNode = mapping.first(where: { $0.key.string == "name" })?.value,
              nameNode.tag == Tag(.str), let name = nameNode.scalar?.string,
              name.count <= 64, name != "personal",
              name.range(of: #"^[a-z0-9]+(?:-[a-z0-9]+)*$"#, options: .regularExpression) != nil else { return nil }
        return name
    }
    // Inspect libyaml events before Yams composes (and otherwise dereferences) aliases.
    private static func yamlPreflight(_ header: String) -> Bool {
        var parser = yaml_parser_t()
        guard yaml_parser_initialize(&parser) != 0 else { return false }
        defer { yaml_parser_delete(&parser) }
        return Array(header.utf8).withUnsafeBufferPointer { buffer in
            yaml_parser_set_input_string(&parser, buffer.baseAddress, buffer.count)
            var depth = 0
            for _ in 0..<8192 {
                var event = yaml_event_t()
                guard yaml_parser_parse(&parser, &event) != 0 else { return false }
                let type = event.type
                yaml_event_delete(&event)
                if type == YAML_ALIAS_EVENT { return false }
                if type == YAML_MAPPING_START_EVENT || type == YAML_SEQUENCE_START_EVENT { depth += 1 }
                if type == YAML_MAPPING_END_EVENT || type == YAML_SEQUENCE_END_EVENT { depth -= 1 }
                if depth > 32 { return false }
                if type == YAML_STREAM_END_EVENT { return true }
            }
            return false
        }
    }
    private static func validYAML(_ node: Node, depth: Int) -> Bool {
        guard depth <= 32 else { return false }
        switch node {
        case .alias: return false
        case .scalar: return [Tag(.str), Tag(.null), Tag(.bool), Tag(.int), Tag(.float), Tag(.timestamp)].contains(node.tag)
        case .sequence(let sequence): return node.tag == Tag(.seq) && sequence.allSatisfy { validYAML($0, depth: depth + 1) }
        case .mapping(let mapping):
            var keys = Set<String>()
            return node.tag == Tag(.map) && mapping.allSatisfy {
                guard let key = $0.key.scalar?.string, key != "<<", keys.insert(key).inserted else { return false }
                return validYAML($0.key, depth: depth + 1) && validYAML($0.value, depth: depth + 1)
            }
        }
    }
}

// Descriptor-relative O_NOFOLLOW opens protect every component, not just the final filename.
// This is read-only best-effort discovery, not a sandbox against a same-user bundle mutator.
private final class BundleReader {
    let fd: Int32
    let limits: DiscoveryLimits
    let cancelled: @Sendable () -> Bool
    let deadline: Date
    var entries = 0
    var bytes = 0
    init?(root: URL, limits: DiscoveryLimits, cancelled: @escaping @Sendable () -> Bool) {
        // Lexical check only: standardizedFileURL would rewrite /private/tmp and reject valid bundle paths.
        guard root.isFileURL, root.path.hasPrefix("/"),
              root.path.dropFirst().split(separator: "/", omittingEmptySubsequences: false).allSatisfy({ !$0.isEmpty && $0 != "." && $0 != ".." }),
              let parent = realpath(root.deletingLastPathComponent().path, nil) else { return nil }
        defer { free(parent) }
        let parts = (String(cString: parent) + "/" + root.lastPathComponent).split(separator: "/").map(String.init)
        var current = open("/", O_RDONLY | O_DIRECTORY | O_CLOEXEC)
        guard current >= 0 else { return nil }
        for part in parts {
            let next = openat(current, part, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC)
            close(current); current = next
            if current < 0 { return nil }
        }
        fd = current; self.limits = limits; self.cancelled = cancelled
        deadline = Date().addingTimeInterval(limits.maximumSeconds)
    }
    deinit { close(fd) }
    var active: Bool { !cancelled() && Date() < deadline && entries < limits.maximumEntries && bytes < limits.maximumReadBytes }
    func openPath(_ path: String, directory: Bool) -> Int32? {
        guard active, DiscoveryValidation.relativePath(path) else { return nil }
        let parts = path.split(separator: "/").map(String.init)
        var current = dup(fd)
        for (index, part) in parts.enumerated() {
            let isDirectory = index < parts.count - 1 || directory
            let next = openat(current, part, O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK | (isDirectory ? O_DIRECTORY : 0))
            close(current); current = next
            if current < 0 { return nil }
        }
        return current
    }
    func children(_ path: String) -> [String]? {
        guard active else { return nil }
        let opened = path.isEmpty ? dup(fd) : openPath(path, directory: true)
        guard let opened, let directory = fdopendir(opened) else { if let opened { close(opened) }; return nil }
        defer { closedir(directory) }
        var result: [String] = []
        while let entry = readdir(directory) {
            let name = withUnsafePointer(to: &entry.pointee.d_name) {
                $0.withMemoryRebound(to: CChar.self, capacity: Int(MAXNAMLEN) + 1) { String(validatingCString: $0) }
            }
            guard let name else { return nil }
            if name == "." || name == ".." { continue }
            guard active else { return nil }
            entries += 1
            result.append(name)
        }
        return result.sorted()
    }
    func kind(_ path: String) -> mode_t? {
        guard let opened = openPath(path, directory: false) else { return nil }
        defer { close(opened) }
        var status = stat()
        guard fstat(opened, &status) == 0 else { return nil }
        return status.st_mode & S_IFMT
    }
    func readText(_ path: String, maximum: Int) -> String? {
        guard let opened = openPath(path, directory: false) else { return nil }
        defer { close(opened) }
        var status = stat()
        guard fstat(opened, &status) == 0, status.st_mode & S_IFMT == S_IFREG,
              status.st_size >= 0, status.st_size <= maximum,
              status.st_size <= limits.maximumReadBytes - bytes else { return nil }
        var data = Data()
        var buffer = [UInt8](repeating: 0, count: 16_384)
        while active {
            let count = Darwin.read(opened, &buffer, min(buffer.count, maximum + 1 - data.count))
            guard count >= 0 else { return nil }
            if count == 0 { return String(data: data, encoding: .utf8) }
            bytes += count; data.append(contentsOf: buffer.prefix(count))
            if data.count > maximum { return nil }
        }
        return nil
    }
}

public struct BundleDiscovery: Sendable {
    public let limits: DiscoveryLimits
    public init(limits: DiscoveryLimits = .init()) { self.limits = limits }
    public func discover(bundleURL: URL, applicationName: String, cancelled: @escaping @Sendable () -> Bool = { false }) -> [Capability] {
        guard let reader = BundleReader(root: bundleURL, limits: limits, cancelled: cancelled) else { return [] }
        var result: [Capability] = []
        let agent = "Contents/Resources/Agent"
        if let text = reader.readText(agent + "/agents.md", maximum: 262_144), DiscoveryValidation.text(text, maximum: 262_144) {
            result.append(.agentsMD(text))
        }
        if let names = reader.children(agent + "/skills") {
            for name in names.prefix(limits.maximumSkills) {
                guard DiscoveryValidation.relativePath(name), let files = skill(reader, path: agent + "/skills/" + name),
                      DiscoveryValidation.skillName(files["SKILL.md"] ?? "") == name else { continue }
                result.append(.skill(files))
            }
        }
        if !result.contains(where: \.isCollisionProne), DiscoveryValidation.text(applicationName, maximum: 1024, nonblank: true) {
            var sources: [SDEFSource] = []
            func scan(_ relative: String, depth: Int, component: String) {
                guard depth <= limits.maximumDepth, sources.count < min(100, limits.maximumSources),
                      let names = reader.children(relative) else { return }
                for name in names {
                    let path = relative.isEmpty ? name : relative + "/" + name
                    guard reader.active, sources.count < min(100, limits.maximumSources), DiscoveryValidation.relativePath(path),
                          let kind = reader.kind(path) else { continue }
                    if kind == S_IFDIR {
                        scan(path, depth: depth + 1, component: name.lowercased().hasSuffix(".app") ? path : component)
                    } else if kind == S_IFREG, name.lowercased().hasSuffix(".sdef") {
                        let absolute = bundleURL.appendingPathComponent(path).path
                        guard absolute.utf8.count <= 4096, path.utf8.count <= 4096, component.utf8.count <= 4096,
                              !absolute.unicodeScalars.contains(where: { $0.value < 32 || $0.value == 127 || $0 == "\\" }),
                              let text = reader.readText(path, maximum: 4 * 1024 * 1024),
                              let facts = SDEFParser(active: { reader.active }).parse(text) else { continue }
                        let source = SDEFSource(path: absolute, relativePath: path, component: component, suites: facts.suites, includes: facts.includes)
                        let capability = Capability.applescript(applicationName: applicationName, sources: sources + [source])
                        if let data = try? JSONEncoder().encode(capability), data.count <= 524_288 { sources.append(source) }
                    }
                }
            }
            if DiscoveryValidation.relativePath(bundleURL.lastPathComponent) {
                scan("", depth: 0, component: bundleURL.lastPathComponent)
            }
            if !sources.isEmpty {
                result.append(.applescript(applicationName: applicationName, sources: sources.sorted { $0.path < $1.path }))
            }
        }
        return result
    }
    private func skill(_ reader: BundleReader, path: String) -> [String: String]? {
        var files: [String: String] = [:], canonical = Set<String>(), total = 0
        func walk(_ relative: String, depth: Int) -> Bool {
            guard depth <= limits.maximumDepth, let children = reader.children(path + (relative.isEmpty ? "" : "/" + relative)) else { return false }
            for name in children {
                let relative = relative.isEmpty ? name : relative + "/" + name
                guard DiscoveryValidation.relativePath(relative), canonical.insert(relative.precomposedStringWithCanonicalMapping.lowercased()).inserted,
                      let kind = reader.kind(path + "/" + relative) else { return false }
                if kind == S_IFDIR { if !walk(relative, depth: depth + 1) { return false } }
                else if kind == S_IFREG {
                    guard files.count < limits.maximumSkillFiles,
                          let text = reader.readText(path + "/" + relative, maximum: 262_144),
                          DiscoveryValidation.text(text, maximum: 262_144) else { return false }
                    total += text.utf8.count
                    guard total <= 524_288 else { return false }
                    files[relative] = text
                } else { return false }
            }
            return true
        }
        return walk("", depth: 0) && files["SKILL.md"] != nil ? files : nil
    }
}

/// Runs bounded discovery on a utility queue so the main actor is never blocked by file I/O or XML parsing.
public struct BundleCapabilityDiscovery: CapabilityDiscovering {
    private let discovery: BundleDiscovery
    public init(limits: DiscoveryLimits = .init()) { discovery = BundleDiscovery(limits: limits) }
    public func discover(bundleURL: URL, applicationName: String, cancelled: @escaping @Sendable () -> Bool,
                         completion: @escaping @MainActor ([Capability]) -> Void) {
        let discovery = discovery
        DispatchQueue.global(qos: .utility).async {
            let result = discovery.discover(bundleURL: bundleURL, applicationName: applicationName, cancelled: cancelled)
            Task { @MainActor in completion(result) }
        }
    }
}
