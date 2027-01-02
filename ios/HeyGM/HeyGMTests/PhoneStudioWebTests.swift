import SwiftUI
import XCTest
@testable import HeyGM
@testable import HeyGMKit

/// An approved plan, the massive fleet's studio web: past 96 studio each formation becomes a turning halo of lights
/// placed by project and linked to its nearest same-project neighbours, on the iPhone and iPad as on the desktop. The
/// desktop's own readings, recorded by scripts/generate-phone-scene.ts, are read back through the phone's twin.
@MainActor final class PhoneStudioWebTests: XCTestCase {
    private func readings() throws -> [String: Any] {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "PhoneStudioWeb.generated", withExtension: "json"))
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
    }
    private func numbers(_ value: Any?) throws -> [Double] {
        try XCTUnwrap(value as? [Any]).map { try XCTUnwrap(($0 as? NSNumber)?.doubleValue) }
    }

    /// An approved plan: the seeds and draws are JavaScript's 32-bit integer math, bit for bit.
    func testSeedsAndDrawsAreTheDesktops() throws {
        let seeds = try XCTUnwrap(try readings()["seeds"] as? [[Any]])
        XCTAssertFalse(seeds.isEmpty)
        for row in seeds {
            let key = try XCTUnwrap(row[0] as? String), desk = try numbers(Array(row.dropFirst()))
            let seed = PhoneStudioWeb.seedOf(key)
            XCTAssertEqual(Double(seed), desk[0], key)
            let phone = [PhoneStudioWeb.unit(seed, 11), PhoneStudioWeb.unit(seed, 15), PhoneStudioWeb.gauss(seed, 13), PhoneStudioWeb.gauss(seed, 17)]
            for (a, b) in zip(phone, desk.dropFirst()) { XCTAssertEqual(a, b, accuracy: 1e-6, key) }
        }
    }

    /// An approved plan: every place on the halo, and every link in the desktop's order, for 97, 180 and 320 studio.
    func testPlacesAndLinksAreTheDesktops() throws {
        let layouts = try XCTUnwrap(try readings()["layouts"] as? [[String: Any]])
        XCTAssertEqual(layouts.count, 3)
        for layout in layouts {
            let members = try XCTUnwrap(layout["members"] as? [[Any]]).map { row in
                PhoneStudioWeb.Member(key: try XCTUnwrap(row[0] as? String), project: try XCTUnwrap(row[1] as? String),
                                    linked: try XCTUnwrap(row[2] as? NSNumber).intValue == 1, working: false)
            }
            let places = PhoneStudioWeb.places(members)
            let desk = try XCTUnwrap(layout["places"] as? [String: Any])
            XCTAssertEqual(places.count, desk.count, "\(members.count) studio")
            for (key, value) in desk {
                let want = try numbers(value), got = try XCTUnwrap(places[key], key)
                XCTAssertEqual(got.x, want[0], accuracy: 1e-4, key)
                XCTAssertEqual(got.y, want[1], accuracy: 1e-4, key)
                XCTAssertEqual(got.h, want[2], accuracy: 1e-4, key)
            }
            let links = PhoneStudioWeb.links(members, places: places).map { [$0.a, $0.b, $0.kind.rawValue] }
            let deskLinks = try XCTUnwrap(layout["links"] as? [[String]])
            XCTAssertFalse(deskLinks.isEmpty)
            XCTAssertEqual(links, deskLinks, "\(members.count) studio")
        }
    }

    /// An approved plan: the halo seen on the galaxy's tilt, turned and opened toward face-on by a warp.
    func testProjectionIsTheDesktops() throws {
        let rows = try XCTUnwrap(try readings()["projection"] as? [Any])
        XCTAssertFalse(rows.isEmpty)
        for row in rows {
            let r = try numbers(row)
            let p = PhoneStudioWeb.project(.init(x: r[0], y: r[1], h: r[2]), turn: r[3], flatten: r[4])
            XCTAssertEqual(p.x, r[5], accuracy: 1e-4); XCTAssertEqual(p.y, r[6], accuracy: 1e-4); XCTAssertEqual(p.z, r[7], accuracy: 1e-4)
        }
    }

    /// An approved plan: the wire-up waits for the helper over 96 to land and folds the solids by 55% of its
    /// 1.8 s; the way back glides in 0.6 s.
    func testSwitchIsTheDesktops() throws {
        let rows = try XCTUnwrap(try readings()["switching"] as? [Any])
        XCTAssertFalse(rows.isEmpty)
        var change = PhoneStudioWeb.Switch()
        change.step(count: 96, landed: 96, newest: nil, now: 0, settled: true)
        for row in rows {
            let r = try numbers(row)
            change.step(count: Int(r[0]), landed: Int(r[1]), newest: nil, now: r[2] / 1000, settled: false)
            XCTAssertEqual(change.blend, r[3], accuracy: 1e-4, "blend at \(r[2]) ms")
        }
    }

    /// `count` working studio on the home computer, of no project the board names.
    private func roster(_ count: Int) throws -> PhoneSceneRoster {
        let tasks: [[String: Any]] = (0..<count).map { i in
            ["id": "studio-\(i)", "key": "studio-\(i)", "projectId": "", "kind": "work", "title": "studio-\(i)",
             "status": "active", "createdAt": Double(i), "blockedBy": [String](), "activity": "running"]
        }
        let json: [String: Any] = ["seq": 1, "tasks": tasks, "projects": [[String: Any]](), "links": [[String: Any]]()]
        let board = try JSONDecoder().decode(PhoneBoard.self, from: JSONSerialization.data(withJSONObject: json))
        return PhoneSceneRoster(board: board, presence: [], homeName: "Mac", inReach: true, generation: 1)
    }

    /// An approved plan: the phone's own scene at 96 studio has no web; at 97 it is wholly in, with the desktop's
    /// links, every helper a light drawn at the orbits' glyph.
    func testHomeTakesTheWebPast96() throws {
        let home = try XCTUnwrap(try readings()["home"] as? [String: [String: Any]])
        for count in [96, 97] {
            let desk = try XCTUnwrap(home[String(count)])
            let blend = try XCTUnwrap(desk["web"] as? NSNumber).doubleValue, links = try XCTUnwrap(desk["links"] as? NSNumber).intValue
            let frame = PhoneSceneMotion().frame(roster: try roster(count), now: 0, settled: true)
            XCTAssertEqual(frame.glyphs.count, count)
            XCTAssertEqual(frame.web?.blend ?? 0, blend, accuracy: 1e-6, "\(count) studio")
            XCTAssertEqual(frame.web?.links.count ?? 0, links, "\(count) studio")
            for glyph in frame.glyphs {
                XCTAssertEqual(glyph.web, blend, accuracy: 1e-6)
                if blend >= 1 { XCTAssertEqual(glyph.px, CharacterCatalog.shared.ring["glyphPx"]!, accuracy: 1e-9) }
            }
        }
    }

    /// The pixels `paint` draws on a clear 160-point square at two pixels a point, top down, in premultiplied BGRA.
    private func pixels(_ paint: (inout ScenePen) -> Void) throws -> [UInt8] {
        let side = 320
        var bytes = [UInt8](repeating: 0, count: side * side * 4)
        try bytes.withUnsafeMutableBytes { raw in
            let cg = try XCTUnwrap(ScenePen.bitmap(width: side, height: side, data: raw.baseAddress, bytesPerRow: side * 4))
            cg.translateBy(x: 0, y: CGFloat(side)); cg.scaleBy(x: 2, y: -2)
            var pen = ScenePen(cg)
            paint(&pen)
        }
        return bytes
    }

    /// An approved plan keeps fixed stars as they are: past 96 a pinned helper is drawn by the web painter
    /// exactly as the ordinary solid painter draws it in the galaxy, solid and glint, not as a point of light.
    func testAFixedStarKeepsItsSolidInTheWeb() throws {
        let tasks: [[String: Any]] = (0..<97).map { i in
            var task: [String: Any] = ["id": "studio-\(i)", "key": "studio-\(i)", "projectId": "", "kind": "work", "title": "studio-\(i)",
                                       "status": "active", "createdAt": Double(i), "blockedBy": [String](), "activity": "running"]
            if i == 5 { task["pinnedAt"] = 100.0 }
            return task
        }
        let json: [String: Any] = ["seq": 1, "tasks": tasks, "projects": [[String: Any]](), "links": [[String: Any]]()]
        let board = try JSONDecoder().decode(PhoneBoard.self, from: JSONSerialization.data(withJSONObject: json))
        let roster = PhoneSceneRoster(board: board, presence: [], homeName: "Mac", inReach: true, generation: 1)
        let frame = PhoneSceneMotion().frame(roster: roster, now: 0, settled: true)
        var star = try XCTUnwrap(frame.glyphs.first { $0.task.id == "studio-5" })
        XCTAssertEqual(star.web, 1, accuracy: 1e-9)
        XCTAssertGreaterThan(star.star, 0.5)
        star.point = CGPoint(x: 80, y: 80)
        var plain = star
        plain.web = 0
        let palette = CharacterPainter.Palette(.dark), held = star, solid = plain
        let web = try pixels { pen in PhoneStudioPainter.webGlyph(held, now: 0, still: true, inspected: false, in: &pen, palette: palette) }
        let galaxy = try pixels { pen in PhoneStudioPainter.draw(solid, now: 0, still: true, in: &pen, palette: palette) }
        XCTAssertGreaterThan(galaxy.filter { $0 > 0 }.count, 0)
        XCTAssertEqual(web, galaxy, "a fixed star past 96 draws as its galaxy solid and glint")
    }
}
