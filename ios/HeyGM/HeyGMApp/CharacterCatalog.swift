import Foundation

/// Geometry and timing generated from the desktop owners. Decoded once, never in a drawing callback.
struct CharacterCatalog: Decodable, Sendable {
    struct Solid: Decodable, Sendable { let v: [[Double]]; let e: [[Int]]; let ink: [Double]; let nodes: Int? }
    struct Plane: Decodable, Sendable { let radius: Double; let capacity: Int; let inclination: Double; let node: Double; let speedDegPerSec: Double; let phase: Double }
    struct Star: Decodable, Sendable { let x: Double; let y: Double; let mag: Double; let white: Bool?; let nebula: Bool? }
    struct Constellation: Decodable, Sendable { let scale: Double; let offset: [Double]; let stars: [Star]; let slots: [Int]; let order: [Int]; let lines: [[Int]]; let gaze: [Double] }
    let orbit: [String: Double]
    let remoteTrip: [String: Double]
    let program: [String: Double]
    let dependency: [String: Double]
    let gmID: String
    let targets: [String: CharacterTargets]
    let durations: [String: Double]
    let fidgets: [String: Double]
    let solids: [String: Solid]
    /// The high solid's edges in the order a program's gem gains them as its parts finish.
    let gemWires: [[Int]]
    let planes: [Plane]
    /// The growing ring's lone-helper radius and a remote computer's share of home's size.
    let ring: [String: Double]
    let constellations: [String: Constellation]
    let galaxy: [String: Double]
    let algol: [String: Double]
    let flicker: [String: Double]
    /// The calm listening (calm.ts): its fade rates, slow breath and the rings' rest angles.
    let calm: [String: Double]
    /// The cinch while the GM shortens its conversation: the person's settings and the look's constants.
    let cinch: [String: Double]
    /// The waiting-on-you beacon: ring share, breath light, swell, halo, wire strength and breath period.
    let person: [String: Double]
    /// The background-wait ring: banked strength, ring share, arc sweep and rate, and its dashes.
    let wait: [String: Double]
    /// The paired arcs approved for a pending batch status, from the desktop owner.
    let batch: [String: Double]
    /// The light a helper of another project keeps while one project is lit (focusLight.ts, OUT_OF_FOCUS_LIGHT).
    let focus: [String: Double]
    struct Saturn: Decodable, Sendable {
        let q: Double; let tilt: Double; let globe: Double; let ringA: Double; let ringB: Double
        let spinA: Double; let spinB: Double; let spinBelt: Double; let streamlines: [[Double]]
    }
    let saturn: Saturn
    /// The warp fidgets: settings, schedule, travel table and stars.
    let warp: CharacterWarp.Data
    /// The supernova fidget: the person's settings, its schedule, and every spark, ray, shard and flight.
    let supernova: CharacterSupernova.Data
    /// The meteor fidgets: the person's settings, their schedule, and every meteor, piece, star and grain of dust.
    let meteors: CharacterMeteors.Data
    /// The fixed stars: the person's staged look and the constellation's tables, from the desktop owner
    /// (fixedStars.ts); PhoneFixedStars places them.
    struct FixedStars: Decodable, Sendable {
        let clearOfOrbitPx, edgePx, rays, sideRay, rayWidth, glow, light: Double
        let twinkle, twinkleLight, twinkleLength, twinkleRate, lift: Double
        let joined: Bool
        let joinLight, joinGap, depth, placeRate, blendRate: Double
        let corners, rho, jitter: [Double]
        let stepDeg, narrowStepDeg, roomPx, reachDeg: Double
    }
    let fixedStars: FixedStars
    /// The large fleet's galaxy (an earlier task's pick C), from the desktop owner (orbitalPlanes.ts, LARGE_FLEET);
    /// PhoneLargeFleet draws it.
    struct LargeFleet: Decodable, Sendable {
        struct Dust: Decodable, Sendable { let motes, seed: Int; let spreadRad, spreadPx, spreadGrowPx, innerCutPx: Double }
        let threshold, armSteps: Int
        let innerRadiusPx, outerRadiusPx, sweepTurns, tiltDeg, node, speedDegPerSec: Double
        let armStarts: [Double]
        let minGlyphShare, roomGlyphs, glideInMs, shimmer, glideOutMs: Double
        let dust: Dust
    }
    let largeFleet: LargeFleet
    /// The massive fleet's studio web (an approved plan), from the desktop owner (orbitalPlanes.ts,
    /// MASSIVE_FLEET); PhoneStudioWeb places it and PhoneStudioPainter draws it.
    struct MassiveFleet: Decodable, Sendable {
        struct Web: Decodable, Sendable {
            let ringPx, spreadPx, depthPx, smallShare, fullStudio, clearPx, outerPx, tiltDeg, node, degPerSec: Double
            let startRad, gapRad, knotShare, knotStudio, knotSpread, knotDepth, settleMs: Double
        }
        struct Nodes: Decodable, Sendable {
            let workingCorePx, personCorePx, idleCorePx, workingGlowPx, personGlowPx, idleGlowPx, glow: Double
            let personRingPx, waitRingPx, solidUnderPointerPx, hitPx: Double
        }
        struct Links: Decodable, Sendable {
            let reachPx: Double; let perHelper: Int; let betweenProjects: Bool; let bridges: Int
            let bridgeReach, fadeFrom, fadeTo: Double
        }
        struct Motion: Decodable, Sendable { let driftPx: Double; let signals: Bool; let pulseMs, programRingPx, reviewCirclePx: Double }
        struct Moment: Decodable, Sendable { let style: String; let durationMs, foldShare, wireFrom, wireReachPx, backMs: Double }
        let threshold: Int
        let web: Web
        let nodes: Nodes
        let links: Links
        let motion: Motion
        let moment: Moment
    }
    let massiveFleet: MassiveFleet
    static let shared: CharacterCatalog = {
        // A generated app resource, checked alongside the theme and contract at the phone gate.
        let url = Bundle.main.url(forResource: "PhoneSceneData.generated", withExtension: "json")!
        return try! JSONDecoder().decode(CharacterCatalog.self, from: Data(contentsOf: url))
    }()
}
