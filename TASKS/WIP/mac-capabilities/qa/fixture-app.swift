import AppKit
// Windowless regular GUI app used as a disposable publisher bundle for QA.
let app = NSApplication.shared
app.setActivationPolicy(.regular)
final class Delegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) { NSApp.activate(ignoringOtherApps: true) }
}
let delegate = Delegate()
app.delegate = delegate
app.run()
