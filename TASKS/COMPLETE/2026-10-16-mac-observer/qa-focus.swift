import AppKit
// QA-only app-level focus probe/control. Never reads windows or documents.
let workspace = NSWorkspace.shared
if CommandLine.arguments.count == 2 {
    let id = CommandLine.arguments[1]
    guard let app = workspace.runningApplications.first(where: { $0.bundleIdentifier == id }) else { exit(2) }
    if !app.activate(options: []) { exit(3) }
} else {
    guard let app = workspace.frontmostApplication, let id = app.bundleIdentifier else { exit(2) }
    let data = try JSONSerialization.data(withJSONObject: ["id": id, "regular": app.activationPolicy == .regular])
    print(String(decoding: data, as: UTF8.self))
}
