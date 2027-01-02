import Testing
@testable import HeyGMKit

/// An approved plan, part 1, from the person: "I want to be able to very easily tell this is someone else's PR,
/// not mine", and on its card, that Review carefully on a pull request the author already reviewed carefully "should
/// display a confirmation". The Android kit's `PhoneTheirsTest` states the same facts.
struct PhoneTheirsTests {
    private func json(_ value: Any) -> PhoneJSON { try! PhoneJSON.read(value) }

    private func card(_ theirs: [String: Any]?) -> PhoneJSON {
        var card: [String: Any] = ["id": "merge-footer-fix", "title": "Merge the footer fix"]
        if let theirs { card["theirs"] = theirs }
        return json(card)
    }

    private let reviewCarefully = ["id": "review-carefully", "label": "Review carefully", "care": "reviewed"]

    @Test func namesWhosePullOrMergeRequestAndWhereTheyOpenedIt() {
        let pull = PhoneTheirs.of(card(["handle": "octo-studio", "host": "github.com", "request": "pull"]))
        #expect(pull?.label == "@octo-studio's pull request")
        #expect(pull?.rest == "@octo-studio opened it on github.com; none of your sign-ins there did.")
        let merge = PhoneTheirs.of(card(["handle": "octo-studio", "host": "gitlab.com", "request": "merge"]))
        #expect(merge?.label == "@octo-studio's merge request")
    }

    @Test func drawsNothingOnThePersonsOwnCard() {
        #expect(PhoneTheirs.of(card(nil)) == nil)
        #expect(PhoneTheirs.carefulQuestion(card(nil), action: json(reviewCarefully)) == nil)
    }

    @Test func asksFirstOnlyWhenTheAuthorsRecordCoversTheVersion() {
        let covered = card(["handle": "octo-studio", "host": "github.com", "request": "pull", "careful": true])
        #expect(PhoneTheirs.carefulQuestion(covered, action: json(reviewCarefully)) ==
            "@octo-studio's own HeyGM record says this version already passed a careful review. Review it carefully again anyway?")
        let merge = json(["id": "merge", "label": "Merge"])
        #expect(PhoneTheirs.carefulQuestion(covered, action: merge) == nil)
        let uncovered = card(["handle": "octo-studio", "host": "github.com", "request": "pull"])
        #expect(PhoneTheirs.carefulQuestion(uncovered, action: json(reviewCarefully)) == nil)
    }
}
