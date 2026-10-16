import AppKit
// QA-only app-level focus probe/control. Never reads windows or documents.
// probe            -> {"id","regular"} of the foreground app
// probe activate ID / probe quit ID -> app-level activate / terminate request
let workspace = NSWorkspace.shared
let args = CommandLine.arguments
if args.count == 3 {
    guard let app = workspace.runningApplications.first(where: { $0.bundleIdentifier == args[2] }) else { exit(2) }
    switch args[1] {
    case "activate": exit(app.activate(options: []) ? 0 : 3)
    case "quit": exit(app.terminate() ? 0 : 3)
    default: exit(64)
    }
} else {
    guard let app = workspace.frontmostApplication, let id = app.bundleIdentifier else { exit(2) }
    let data = try JSONSerialization.data(withJSONObject: ["id": id, "regular": app.activationPolicy == .regular])
    print(String(decoding: data, as: UTF8.self))
}
