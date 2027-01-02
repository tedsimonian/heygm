package com.heygm.kit

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * A plan, the person's "make this setting per-device, so different devices can render different grouping":
 * this phone keeps its own Group studio animation, and one that has not chosen draws the computer's choice, as the
 * iPhone's `PhoneStudioGroupingTests` checks.
 */
class PhoneStudioGroupingTest {
    @Test fun eachChoiceIsKeptOnThisPhoneOnly() {
        val kept = mutableMapOf<String, String>()
        val saved = object : PhoneSaved {
            override fun read(key: String) = kept[key]
            override fun write(key: String, value: String?) { if (value == null) kept.remove(key) else kept[key] = value }
        }
        assertNull(PhoneStudioGrouping.saved(saved))
        for (grouping in listOf("none", "project", "computer")) {
            PhoneStudioGrouping.save(grouping, saved)
            assertEquals(grouping, PhoneStudioGrouping.saved(saved))
        }
        // A value a later version saved and this one does not know reads as no choice yet.
        kept["phone-studio-grouping"] = "by-team"
        assertNull(PhoneStudioGrouping.saved(saved))
    }

    /** The plan: a phone with no saved choice takes the computer's choice once, and a later change never overrides its own. */
    @Test fun theComputersChoiceIsTakenOnceAndThisPhonesOwnKeptAfter() {
        val kept = mutableMapOf<String, String>()
        val saved = object : PhoneSaved {
            override fun read(key: String) = kept[key]
            override fun write(key: String, value: String?) { if (value == null) kept.remove(key) else kept[key] = value }
        }
        assertNull(PhoneStudioGrouping.seed(null, saved))
        assertNull(PhoneStudioGrouping.seed("by-team", saved))
        assertNull(PhoneStudioGrouping.saved(saved))
        assertEquals("project", PhoneStudioGrouping.seed("project", saved))
        assertEquals("project", PhoneStudioGrouping.saved(saved))
        assertEquals("project", PhoneStudioGrouping.seed("none", saved))
        PhoneStudioGrouping.save("computer", saved)
        assertEquals("computer", PhoneStudioGrouping.seed("project", saved))
        assertEquals("computer", PhoneStudioGrouping.saved(saved))
    }

    @Test fun thisPhonesChoiceIsDrawnOverTheComputersAndByComputerWhereTheComputerCannotGroup() {
        assertEquals("none", PhoneStudioGrouping.drawn(saved = "none", heard = "project", homeGroupsStudio = true))
        assertEquals("project", PhoneStudioGrouping.drawn(saved = null, heard = "project", homeGroupsStudio = true))
        assertEquals("computer", PhoneStudioGrouping.drawn(saved = null, heard = null, homeGroupsStudio = true))
        assertEquals("computer", PhoneStudioGrouping.drawn(saved = "none", heard = null, homeGroupsStudio = false))
    }
}
