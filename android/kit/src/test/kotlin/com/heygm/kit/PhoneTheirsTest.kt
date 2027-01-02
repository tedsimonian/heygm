package com.heygm.kit

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

/**
 * An approved plan, part 1, from the person: "I want to be able to very easily tell this is someone else's PR,
 * not mine", and on its card, that Review carefully on a pull request the author already reviewed carefully "should
 * display a confirmation". The iPhone kit's `PhoneTheirsTests` states the same facts.
 */
class PhoneTheirsTest {
    @Before fun words() = EnglishWords.use()

    private fun card(theirs: Map<String, Any>?) = json(
        mapOf("id" to "merge-footer-fix", "title" to "Merge the footer fix") + (theirs?.let { mapOf("theirs" to it) } ?: emptyMap()),
    )

    private val reviewCarefully = json(mapOf("id" to "review-carefully", "label" to "Review carefully", "care" to "reviewed"))

    @Test fun namesWhosePullOrMergeRequestAndWhereTheyOpenedIt() {
        val pull = PhoneTheirs.of(card(mapOf("handle" to "octo-studio", "host" to "github.com", "request" to "pull")))
        assertEquals("@octo-studio's pull request", pull?.label)
        assertEquals("@octo-studio opened it on github.com; none of your sign-ins there did.", pull?.rest)
        val merge = PhoneTheirs.of(card(mapOf("handle" to "octo-studio", "host" to "gitlab.com", "request" to "merge")))
        assertEquals("@octo-studio's merge request", merge?.label)
    }

    @Test fun drawsNothingOnThePersonsOwnCard() {
        assertNull(PhoneTheirs.of(card(null)))
        assertNull(PhoneTheirs.carefulQuestion(card(null), reviewCarefully))
    }

    @Test fun asksFirstOnlyWhenTheAuthorsRecordCoversTheVersion() {
        val covered = card(mapOf("handle" to "octo-studio", "host" to "github.com", "request" to "pull", "careful" to true))
        assertEquals(
            "@octo-studio's own HeyGM record says this version already passed a careful review. Review it carefully again anyway?",
            PhoneTheirs.carefulQuestion(covered, reviewCarefully),
        )
        assertNull(PhoneTheirs.carefulQuestion(covered, json(mapOf("id" to "merge", "label" to "Merge"))))
        val uncovered = card(mapOf("handle" to "octo-studio", "host" to "github.com", "request" to "pull"))
        assertNull(PhoneTheirs.carefulQuestion(uncovered, reviewCarefully))
    }
}
