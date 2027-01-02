import XCTest

/// The scene-drift part (scripts/phone-test-plan.ts): its test and the steps only it takes.
extension PhoneJourney {
    /// The person: "i keep dragging the GM animation character to the center, but it seems every time
    /// i close cards, i would discover it moved a bit to the right". An earlier task found two causes: the studio scene is drawn
    /// fresh each time the last card leaves and forgot the drag, and the message area showing its older round one pass
    /// later made the stage shorter than the studio drawing, whose resize replaced the opening placement with the
    /// scroller's left edge.
    /// Data: twenty-four helpers on this computer and the GM's cards with one Got it choice each; each press adds a
    /// round to the message area, so from the second card on the stage gets shorter than the studio drawing as the card leaves.
    /// Completion: after the person drags the scene, each of two cards closed by its press leaves the GM where
    /// the drag put it on the stage, once the stage has taken its shorter height.
    func testGmStaysWhereDraggedAfterCards() async throws {
        try await launchJoined()
        let scene = app.scrollViews["studio-scene"]
        let character = app.otherElements["phone-character"]
        let first = try await home("scene-drift-card")
        try pressDriftCard(first)
        for id in try XCTUnwrap(first["studio"] as? [String]) {
            XCTAssertTrue(app.buttons["studio-task-" + id].waitForPresence(timeout: 10), "Helper \(id) never reached the scene")
        }
        XCTAssertNotNil(settledPlace(character, in: scene), "The GM never held still after the first card")

        // The person's drag: a finger moves the scene 30 points left, from the stage's top where no helper sits.
        let start = scene.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.08))
        start.press(forDuration: 0.1, thenDragTo: start.withOffset(CGVector(dx: -30, dy: 0)), withVelocity: .slow, thenHoldForDuration: 0.5)
        let dragged = try XCTUnwrap(settledPlace(character, in: scene), "The GM never held still after the drag")
        let tall = scene.frame.height
        XCTAssertLessThan(dragged, -10, "The drag moved the GM left of the stage's middle")
        picture("scene-drift dragged")

        var problems: [String] = []
        for round in 1...2 {
            try pressDriftCard(try await home("scene-drift-card"))
            // The older round shows one pass after the card leaves; the stage's shorter height is the move that drifted it.
            let shorter = NSPredicate { _, _ in scene.exists && scene.frame.height < tall - 1 }
            XCTAssertEqual(waitForPhonePredicate(shorter, object: nil, timeout: 10), .completed,
                           "Close \(round): the message area never showed its older round under the scene\n\(app.debugDescription)")
            let place = try XCTUnwrap(settledPlace(character, in: scene), "Close \(round): the GM never held still")
            print(String(format: "SCENE DRIFT close %d: dragged %.2f, now %.2f, stage %.0f -> %.0f", round, dragged, place, tall, scene.frame.height))
            if abs(place - dragged) > 1 {
                problems.append(String(format: "close %d: the GM sits %.2f pt from the stage's middle, dragged to %.2f", round, place, dragged))
            }
            picture("scene-drift after close \(round)")
        }
        XCTAssertTrue(problems.isEmpty, problems.joined(separator: "\n"))
    }

    /// The GM's distance from the stage's middle, positive to the right, once its frame reads the same three times
    /// in a row; nil if it never does. Its frame, not its picture: the GM keeps moving inside its square.
    private func settledPlace(_ character: XCUIElement, in scene: XCUIElement) -> CGFloat? {
        var last: CGRect?
        var same = 0
        let still = NSPredicate { _, _ in
            let frame = character.frame
            same = frame == last ? same + 1 : 0
            last = frame
            return same >= 2
        }
        guard waitForPhonePredicate(still, object: nil, timeout: 10) == .completed else { return nil }
        return character.frame.midX - scene.frame.midX
    }

    /// Presses the raised card's one choice once the card shows, then waits for the scene to take the stage again.
    private func pressDriftCard(_ fixture: [String: Any]) throws {
        let title = try XCTUnwrap(fixture["title"] as? String)
        let action = try XCTUnwrap(fixture["action"] as? String)
        XCTAssertTrue(cardHeading(title).waitForPresence(timeout: 20), "The card \(title) never showed\n\(app.debugDescription)")
        waitForShownBodyRevealed()
        let button = app.buttons["card-action-" + action]
        XCTAssertTrue(waitForPhonePress(button), "The card's Got it never could be pressed\n\(app.debugDescription)")
        tapOnPhone(button)
        XCTAssertTrue(cardHeading(title).waitForAbsence(timeout: 20), "The card \(title) never left\n\(app.debugDescription)")
        XCTAssertTrue(app.scrollViews["studio-scene"].waitForPresence(timeout: 10), "The scene never came back\n\(app.debugDescription)")
    }
}
