import Foundation
import Testing
@testable import HeyGMKit

/// A plan, the person's "make this setting per-device, so different devices can render different grouping":
/// this device keeps its own Group studio animation, and one that has not chosen draws the computer's choice.
@Suite struct PhoneStudioGroupingTests {
    @Test func savesEachChoiceOnThisDeviceOnly() {
        let suite = "PhoneStudioGroupingTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suite)!
        defer { defaults.removePersistentDomain(forName: suite) }

        #expect(PhoneStudioGrouping.saved(in: defaults) == nil)
        for grouping in ["none", "project", "computer"] {
            PhoneStudioGrouping.save(grouping, in: defaults)
            #expect(PhoneStudioGrouping.saved(in: defaults) == grouping)
        }
        // A value a later version saved and this one does not know reads as no choice yet.
        defaults.set("by-team", forKey: "phone-studio-grouping")
        #expect(PhoneStudioGrouping.saved(in: defaults) == nil)
    }

    /// The plan: a device with no saved choice takes the computer's choice once, and a later computer change never
    /// overrides the device's own.
    @Test func takesTheComputersChoiceOnceAndKeepsItsOwnAfter() {
        let suite = "PhoneStudioGroupingTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suite)!
        defer { defaults.removePersistentDomain(forName: suite) }

        #expect(PhoneStudioGrouping.seed(heard: nil, in: defaults) == nil)
        #expect(PhoneStudioGrouping.seed(heard: "by-team", in: defaults) == nil)
        #expect(PhoneStudioGrouping.saved(in: defaults) == nil)
        #expect(PhoneStudioGrouping.seed(heard: "project", in: defaults) == "project")
        #expect(PhoneStudioGrouping.saved(in: defaults) == "project")
        #expect(PhoneStudioGrouping.seed(heard: "none", in: defaults) == "project")
        PhoneStudioGrouping.save("computer", in: defaults)
        #expect(PhoneStudioGrouping.seed(heard: "project", in: defaults) == "computer")
        #expect(PhoneStudioGrouping.saved(in: defaults) == "computer")
    }

    @Test func drawsThisDevicesChoiceOverTheComputersAndByComputerWhereTheComputerCannotGroup() {
        #expect(PhoneStudioGrouping.drawn(saved: "none", heard: "project", homeGroupsStudio: true) == "none")
        #expect(PhoneStudioGrouping.drawn(saved: nil, heard: "project", homeGroupsStudio: true) == "project")
        #expect(PhoneStudioGrouping.drawn(saved: nil, heard: nil, homeGroupsStudio: true) == "computer")
        #expect(PhoneStudioGrouping.drawn(saved: "none", heard: nil, homeGroupsStudio: false) == "computer")
    }
}
