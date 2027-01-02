import Foundation
import Testing
@testable import HeyGMKit

/// The person's "the computer marks which events refresh Activity, so phones keep no list of their
/// own": a computer that lists `feed-push-stamp` decides alone when Activity reads again, and one from before it is read
/// by the event types it changed Activity on. Android's `PhoneFeedStampTest` checks the same frames.
struct PhoneFeedStampTests {
    private func push(_ json: String) throws -> [String: Any] {
        try #require(try JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])
    }

    /// A settled run's step and its withdrawal, as the computer stamps them (`connection.test.ts`).
    private let step = #"{"t":"push","seq":7,"channel":"gm:event","payload":{"type":"personalized","actor":"person","text":"window wash 48% → 76%","run":{"id":"run-1"}},"changesFeed":true}"#
    private let withdrawn = #"{"t":"push","seq":8,"channel":"gm:event","payload":{"type":"personalized","actor":"person","text":"window wash 48% → 76%","run":{"id":"run-1","withdrawn":true}},"changesFeed":true}"#
    private let shown = #"{"t":"push","seq":9,"channel":"gm:event","payload":{"type":"past_card_shown","cardId":"card-1"}}"#
    /// A helper's failed turn lands on its timeline, so the computer writes no Activity line for it.
    private let helperFailed = #"{"t":"push","seq":10,"channel":"gm:event","payload":{"type":"turn_failed","taskId":"0527ac30","error":"The model stopped answering."}}"#
    private let timelineLine = #"{"t":"push","seq":11,"channel":"gm:event","payload":{"type":"task_event","taskId":"0527ac30","feed":true}}"#

    @Test func aStampingComputerDecidesAlone() throws {
        #expect(ReadOnlySession.changesFeed(try push(step), stamped: true))
        #expect(ReadOnlySession.changesFeed(try push(withdrawn), stamped: true))
        #expect(!ReadOnlySession.changesFeed(try push(shown), stamped: true))
        #expect(!ReadOnlySession.changesFeed(try push(helperFailed), stamped: true))
    }

    @Test func aComputerFromBeforeTheStampIsReadByItsEventTypes() throws {
        #expect(ReadOnlySession.changesFeed(try push(step), stamped: false))
        #expect(!ReadOnlySession.changesFeed(try push(shown), stamped: false))
        #expect(ReadOnlySession.changesFeed(try push(helperFailed), stamped: false))
        #expect(ReadOnlySession.changesFeed(try push(timelineLine), stamped: false))
        let quiet = #"{"t":"push","seq":12,"channel":"gm:event","payload":{"type":"task_event","taskId":"0527ac30","feed":false}}"#
        #expect(!ReadOnlySession.changesFeed(try push(quiet), stamped: false))
    }
}
