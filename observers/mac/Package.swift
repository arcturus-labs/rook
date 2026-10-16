// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "RookMacObserver",
    platforms: [.macOS(.v13)],
    products: [.executable(name: "rook-mac-observer", targets: ["RookMacObserver"])],
    targets: [
        .target(name: "MacObserverCore"),
        .executableTarget(name: "RookMacObserver", dependencies: ["MacObserverCore"]),
        .testTarget(name: "MacObserverCoreTests", dependencies: ["MacObserverCore"]),
    ]
)
