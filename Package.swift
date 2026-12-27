// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "SQPalma",
    platforms: [
        .iOS(.v15),
        .macOS(.v13),
    ],
    products: [
        .library(
            name: "SQPalma",
            targets: ["SQPalma"]
        ),
    ],
    dependencies: [
        .package(url: "https://github.com/rive-app/rive-ios.git", from: "6.9.0"),
    ],
    targets: [
        .target(
            name: "SQPalma",
            dependencies: [
                .product(name: "RiveRuntime", package: "rive-ios"),
            ],
            path: "packages/swift/Sources/SQPalma",
            resources: [
                .process("Resources"),
            ]
        ),
    ]
)
