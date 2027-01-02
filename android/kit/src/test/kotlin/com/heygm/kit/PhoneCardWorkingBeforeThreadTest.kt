package com.heygm.kit

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The person: "the card shows nothing, uh, that tells me the helper is working. Um, because I haven't
 * replied to the card, so there's no thread where we show that spinner." A helper's card with no message under it shows
 * its working row while its helper's turn starts or runs, and never once a line is written, on a GM card or an
 * app card the GM answers, or on a past card, as on the iPhone and the Mac.
 */
class PhoneCardWorkingBeforeThreadTest {
    private fun card(extra: Map<String, Any?> = emptyMap()) = PhoneCard.read(json(mapOf(
        "id" to "card-62ff5265-plan", "title" to "Plan: a bigger preview", "author" to "helper", "taskId" to "62ff5265",
        "body" to "<p>Draw the preview at 1280 px.</p>", "actions" to emptyList<Any>(),
    ) + extra))

    @Test fun aHelpersCardWithNoThreadShowsItsRunningTurn() {
        val plan = card()
        assertTrue(plan.workingBeforeThread("running", 0))
        assertTrue(plan.workingBeforeThread("starting", 0))
        assertFalse(plan.workingBeforeThread("idle", 0))
        assertFalse(plan.workingBeforeThread(null, 0))
        assertFalse(plan.workingBeforeThread("running", 1))
        assertTrue(card(mapOf("author" to "host", "answeredBy" to "helper")).workingBeforeThread("running", 0))
    }

    @Test fun gmCardsRepliesOffAndPastCardsShowNone() {
        assertFalse(card(mapOf("author" to "gm")).workingBeforeThread("running", 0))
        assertFalse(card(mapOf("author" to "host", "answeredBy" to "gm")).workingBeforeThread("running", 0))
        assertFalse(card(mapOf("replies" to false)).workingBeforeThread("running", 0))
        assertFalse(card(mapOf("ending" to mapOf("how" to "closed"))).workingBeforeThread("running", 0))
    }
}
