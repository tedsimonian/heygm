import Testing
@testable import HeyGMKit

/// The person's "Yes, “Update HeyGM on this phone” or “on your computer”": the line names the older side.
/// An approved plan: once joined, the computer's side goes by the computer's own name.
struct PhoneUpdateTests {
    @Test func namesTheOlderSide() {
        #expect(PhoneUpdate.side(phone: "12.0.0", computer: "14.0.0") == .phone)
        #expect(PhoneUpdate.side(phone: "12.0.0", computer: "10.1.0") == .computer)
        #expect(PhoneUpdate.side(phone: "12.0.0", computer: nil) == .phone)
        #expect(PhoneUpdate.computer.words(computer: "Studio Mac mini") == "Update HeyGM on Studio Mac mini to make changes.")
        #expect(PhoneUpdate.phone.words(computer: "Studio Mac mini") == "Update HeyGM on this phone to make changes.")
    }

    /// Reading only, the line says the GM still hears the phone, naming the side to update.
    @Test func saysTheGmStillHears() {
        #expect(PhoneUpdate.computer.hearsWords(computer: "Studio Mac mini")
            == "Your GM still hears your messages. Buttons come back once HeyGM on Studio Mac mini is updated.")
        #expect(PhoneUpdate.phone.hearsWords(computer: "Studio Mac mini")
            == "Your GM still hears your messages. Buttons come back once HeyGM on this phone is updated.")
    }

    /// The one change a reading-only phone sends is the shape the computer's `READ_ONLY_ASKS` lets through.
    @MainActor @Test func sendsPlainWordsAlone() {
        #expect(ReadOnlySession.plainWords("gm:converse", ["Merge the harbour fix"]))
        #expect(!ReadOnlySession.plainWords("gm:converse", ["   "]))
        #expect(!ReadOnlySession.plainWords("gm:converse", [["text": "Merge the harbour fix"]]))
        #expect(!ReadOnlySession.plainWords("gm:converse", ["Merge", "twice"]))
        #expect(!ReadOnlySession.plainWords("gm:cards:close", ["card-1"]))
    }
}
