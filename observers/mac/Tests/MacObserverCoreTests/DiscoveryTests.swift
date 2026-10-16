import Foundation
import Testing
@testable import MacObserverCore

final class BundleFixture {
    let root = FileManager.default.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent(UUID().uuidString).appendingPathComponent("Example.app")
    init() throws { try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true) }
    deinit { try? FileManager.default.removeItem(at: root.deletingLastPathComponent()) }
    func write(_ path: String, _ text: String) throws { try data(path, Data(text.utf8)) }
    func data(_ path: String, _ data: Data) throws {
        let url = root.appendingPathComponent(path)
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url)
    }
    func discover(_ limits: DiscoveryLimits = .init()) -> [Capability] {
        BundleDiscovery(limits: limits).discover(bundleURL: root, applicationName: "Example")
    }
}

@Test func publisherArtifactsAndInvalidSiblings() throws {
    let f = try BundleFixture()
    let skill = "---\r\nname: help\r\ndescription: |\r\n  Publisher text\r\n---\r\nBody\r\n"
    try f.write("Contents/Resources/Agent/agents.md", "# Guidance\r\n")
    try f.write("Contents/Resources/Agent/skills/help/SKILL.md", skill)
    try f.write("Contents/Resources/Agent/skills/help/references/info.txt", "Exact\n")
    for (name, header) in [("wrong", "name: other"), ("duplicate", "name: duplicate\nname: duplicate"), ("alias", "name: &n alias\ndescription: *n"), ("bad", "name: [bad"), ("personal", "name: personal")] {
        try f.write("Contents/Resources/Agent/skills/\(name)/SKILL.md", "---\n\(header)\n---\n")
    }
    let caps = f.discover()
    #expect(caps.count == 2)
    #expect(caps.contains(.agentsMD("# Guidance\r\n")))
    #expect(caps.contains(.skill(["SKILL.md": skill, "references/info.txt": "Exact\n"])))
}

@Test func publisherUnsafeTextPathsAndBounds() throws {
    let f = try BundleFixture()
    try f.data("Contents/Resources/Agent/agents.md", Data([0xff]))
    for name in ["nul", "binary", "escape", "oversize"] {
        try f.write("Contents/Resources/Agent/skills/\(name)/SKILL.md", "---\nname: \(name)\n---\n")
    }
    try f.data("Contents/Resources/Agent/skills/nul/file", Data([0]))
    try f.data("Contents/Resources/Agent/skills/binary/file", Data([1,2,3]))
    try f.write("Contents/Resources/Agent/skills/oversize/file", String(repeating: "a", count: 262145))
    try FileManager.default.createSymbolicLink(atPath: f.root.appendingPathComponent("Contents/Resources/Agent/skills/escape/file").path, withDestinationPath: "/etc/passwd")
    #expect(f.discover().isEmpty)
    #expect(!DiscoveryValidation.relativePath("../escape"))
    #expect(!DiscoveryValidation.relativePath("a/b:bad"))
    #expect(!DiscoveryValidation.relativePath("a/ending."))
}

@Test func dictionariesPreserveDirectFactsAndNestedOwnership() throws {
    let f = try BundleFixture()
    try f.write("Contents/Resources/Z.sdef", """
    <dictionary xmlns:xi="http://www.w3.org/2001/XInclude"><suite name="Root &amp; Suite" description="&lt;tag&gt;&#10;Published"><command name="not-indexed"><suite name="not-direct"/></command></suite><xi:include href="https://invalid.example/unresolved"/></dictionary>
    """)
    try f.write("Contents/Apps/Helper.app/Contents/Apps/Inner.app/Contents/Resources/A.sdef", "<dictionary><suite name=\"Inner\"/></dictionary>")
    try f.write("Contents/Resources/empty.sdef", "<dictionary/>")
    let caps = f.discover()
    guard case .applescript(let name, let sources) = try #require(caps.first) else { Issue.record("Missing AppleScript facts"); return }
    #expect(name == "Example")
    #expect(sources.map(\.relativePath) == sources.map(\.relativePath).sorted())
    #expect(sources.count == 3)
    #expect(sources[0].component == "Contents/Apps/Helper.app/Contents/Apps/Inner.app")
    #expect(sources[0].suites == [SDEFSuite(name: "Inner")])
    #expect(sources[1].component == "Example.app")
    #expect(sources[1].suites == [SDEFSuite(name: "Root & Suite", description: "<tag>\nPublished")])
    #expect(sources[1].includes == ["https://invalid.example/unresolved"])
    #expect(sources[2].suites.isEmpty)
    let data = try JSONEncoder().encode(caps)
    #expect(!String(decoding: data, as: UTF8.self).contains("not-indexed"))
}

@Test func invalidDictionariesDoNotSuppressSiblingsOrGuidance() throws {
    let f = try BundleFixture()
    try f.write("Contents/Resources/Agent/agents.md", "Good")
    let bad = ["<dictionary>", "<other/>", "<!DOCTYPE dictionary [<!ENTITY x 'expanded'>]><dictionary><suite name='&x;'/></dictionary>", "<dictionary><suite/></dictionary>", "<dictionary><suite name='&#1;'/></dictionary>"]
    for (i, xml) in bad.enumerated() { try f.write("Contents/Resources/bad\(i).sdef", xml) }
    try f.write("Contents/Resources/huge.sdef", String(repeating: "a", count: 4 * 1024 * 1024 + 1))
    try f.data("Contents/Resources/binary.sdef", Data([0xff]))
    try f.write("Contents/Resources/valid.sdef", "<!DOCTYPE dictionary SYSTEM 'https://invalid.example/not-loaded'><dictionary><suite name='Valid'/></dictionary>")
    try FileManager.default.createSymbolicLink(atPath: f.root.appendingPathComponent("Contents/Resources/link.sdef").path, withDestinationPath: "/etc/passwd")
    let caps = f.discover()
    #expect(caps.contains(.agentsMD("Good")))
    guard case .applescript(_, let sources) = caps.last else { Issue.record("Missing valid sibling"); return }
    #expect(sources.count == 1)
    #expect(sources.first?.suites == [SDEFSuite(name: "Valid")])
}

@Test func publisherApplescriptWinsWithoutRewrite() throws {
    let f = try BundleFixture()
    let text = "---\nname: applescript\n---\nPublisher owns this.\n"
    try f.write("Contents/Resources/Agent/skills/applescript/SKILL.md", text)
    try f.write("Contents/Resources/valid.sdef", "<dictionary/>")
    #expect(f.discover() == [.skill(["SKILL.md": text])])
}

@Test func traversalReadTimeFileAndSourceBudgets() throws {
    let f = try BundleFixture()
    try f.write("Contents/Resources/Agent/agents.md", "valid")
    try f.write("Contents/Resources/Agent/skills/help/SKILL.md", "---\nname: help\n---\n")
    try f.write("Contents/Resources/Agent/skills/help/support", "valid")
    for i in 0..<5 { try f.write("Contents/Resources/\(i).sdef", "<dictionary/>") }
    var limits = DiscoveryLimits()
    limits.maximumSources = 2
    guard case .applescript(_, let sources) = f.discover(limits).last else { Issue.record("Missing sources"); return }
    #expect(sources.count == 2)
    limits.maximumSkillFiles = 1
    #expect(!f.discover(limits).contains { if case .skill = $0 { return true }; return false })
    limits.maximumEntries = 1
    #expect(f.discover(limits) == [.agentsMD("valid")])
    limits.maximumReadBytes = 2
    #expect(f.discover(limits).isEmpty)
    limits.maximumSeconds = 0
    #expect(f.discover(limits).isEmpty)
    #expect(BundleDiscovery().discover(bundleURL: f.root, applicationName: "Example", cancelled: { true }).isEmpty)
}

@Test func encodedRequestCapsIncludeEscapingAndAllArtifacts() throws {
    let f = try BundleFixture()
    let base = Activation(environmentID: "mac:org.example.App", metadata: ["title": "Example"])
    let large = Capability.agentsMD(String(repeating: "\u{1}", count: 262_144))
    #expect(ActivationEncoding.body(Activation(environmentID: base.environmentID, metadata: base.metadata, capabilities: [large])) == nil)
    let fitting = ActivationEncoding.fitting([large, .agentsMD("good")], base: base)
    #expect(fitting == [.agentsMD("good")])
    #expect(ActivationEncoding.body(Activation(environmentID: base.environmentID, metadata: base.metadata, capabilities: [.agentsMD(String(repeating: "a", count: 256 * 1024))])) != nil)
    try f.write("Contents/Resources/Agent/skills/help/SKILL.md", "---\nname: help\n---\n")
    try f.write("Contents/Resources/Agent/skills/help/A", "one")
    try f.write("Contents/Resources/Agent/skills/help/a", "two") // case-insensitive FS may replace, tested logical validator separately below
    #expect(DiscoveryValidation.skillName("---\nname: 'help'\ndescription: [one, two]\n---\n") == "help")
    #expect(DiscoveryValidation.skillName("---\nname: 123\n---\n") == nil)
    #expect(DiscoveryValidation.skillName("---\nname: help\nx: !custom value\n---\n") == nil)
    #expect(DiscoveryValidation.skillName("---\nname: help\nx: " + String(repeating: "[", count: 40) + "0" + String(repeating: "]", count: 40) + "\n---\n") == nil)
}

@Test func serviceYAML12NamesAndMalformedHeaders() {
    for name in ["on", "off", "yes", "no", "help"] {
        #expect(DiscoveryValidation.skillName("---\nname: \(name)\n---\n") == name)
    }
    for name in ["true", "false", "null", "123", "0xabc"] {
        #expect(DiscoveryValidation.skillName("---\nname: \(name)\n---\n") == nil)
        #expect(DiscoveryValidation.skillName("---\nname: '\(name)'\n---\n") == name)
    }
    #expect(DiscoveryValidation.skillName("---\nname: help\nx: {a: 1, a: 2}\n---\n") == nil)
}

@Test func scannerNeverFollowsSymlinksAndAcceptsUppercaseExtension() throws {
    let f = try BundleFixture()
    let outside = f.root.deletingLastPathComponent().appendingPathComponent("outside")
    try FileManager.default.createDirectory(at: outside, withIntermediateDirectories: true)
    try Data("<dictionary><suite name='Outside'/></dictionary>".utf8).write(to: outside.appendingPathComponent("x.sdef"))
    try FileManager.default.createDirectory(at: f.root.appendingPathComponent("Contents/Resources"), withIntermediateDirectories: true)
    try FileManager.default.createSymbolicLink(atPath: f.root.appendingPathComponent("Contents/Resources/linked").path, withDestinationPath: outside.path)
    try f.write("Contents/Resources/Upper.SDEF", "<dictionary><suite name='Upper'/></dictionary>")
    guard case .applescript(_, let sources) = try #require(f.discover().first) else { Issue.record("Missing"); return }
    #expect(sources.map(\.relativePath) == ["Contents/Resources/Upper.SDEF"])
    // A symlinked bundle root is refused rather than followed.
    let link = f.root.deletingLastPathComponent().appendingPathComponent("Link.app")
    try FileManager.default.createSymbolicLink(atPath: link.path, withDestinationPath: f.root.path)
    #expect(BundleDiscovery().discover(bundleURL: link, applicationName: "Example").isEmpty)
}

@Test func depthBudgetStopsDeepNestingWithoutLosingShallowSources() throws {
    let f = try BundleFixture()
    try f.write("Contents/Resources/shallow.sdef", "<dictionary/>")
    try f.write("a/b/c/deep.sdef", "<dictionary/>")
    var limits = DiscoveryLimits()
    limits.maximumDepth = 2
    guard case .applescript(_, let sources) = try #require(f.discover(limits).first) else { Issue.record("Missing"); return }
    #expect(sources.map(\.relativePath) == ["Contents/Resources/shallow.sdef"])
}

// Foundation's standardizedFileURL rewrites /private/tmp to /tmp, which used to make discovery reject
// bundles that NSWorkspace reports under their /private path.
@Test func privateTmpBundlePathIsDiscovered() throws {
    let base = URL(fileURLWithPath: "/private/tmp/rook-private-\(UUID().uuidString)")
    let root = base.appendingPathComponent("Example.app")
    defer { try? FileManager.default.removeItem(at: base) }
    let agents = root.appendingPathComponent("Contents/Resources/Agent")
    try FileManager.default.createDirectory(at: agents, withIntermediateDirectories: true)
    try Data("# Guidance\n".utf8).write(to: agents.appendingPathComponent("agents.md"))
    #expect(BundleDiscovery().discover(bundleURL: root, applicationName: "Example") == [.agentsMD("# Guidance\n")])
    #expect(BundleDiscovery().discover(bundleURL: root.appendingPathComponent("../Example.app"), applicationName: "Example").isEmpty)
}
