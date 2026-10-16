// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "RookMacObserver",
    platforms: [.macOS(.v13)],
    products: [.executable(name: "rook-mac-observer", targets: ["RookMacObserver"])],
    dependencies: [.package(url: "https://github.com/jpsim/Yams.git", exact: "6.1.0")],
    targets: [
        .target(name: "MacObserverCore", dependencies: ["Yams"]),
        .executableTarget(name: "RookMacObserver", dependencies: ["MacObserverCore"]),
        .testTarget(name: "MacObserverCoreTests", dependencies: ["MacObserverCore"]),
    ]
)
