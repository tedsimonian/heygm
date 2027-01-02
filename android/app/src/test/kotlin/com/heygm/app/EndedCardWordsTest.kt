package com.heygm.app

import android.app.Application
import androidx.test.core.app.ApplicationProvider
import com.heygm.kit.PhoneCard
import com.heygm.kit.PhoneJson
import com.heygm.kit.PhoneWords
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

/**
 * An ended card's line and Close, and a past note's Got it, read in the phone's language on a French phone,
 * whatever English the Mac saved beside the facts; an earlier task: so does a signed-off answer's Done. The cards are as the
 * Mac sends them: the line and its fact as `endedLineOf` saves them, Close as `endedCloseOf` words it, and the endings
 * `CardService.readNote` and `CardThreads.signOff` save.
 */
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class EndedCardWordsTest {
    @Before fun french() {
        RuntimeEnvironment.setQualifiers("fr")
        val context: Application = ApplicationProvider.getApplicationContext()
        PhoneWords.source = ResourceWords(context.resources, context.packageName)
    }

    private fun card(extra: String) = PhoneCard.read(PhoneJson.parse(
        """{"id":"card-meter-plan","title":"The meter reads kWh","author":"helper","body":"<p>The meter page reads kWh.</p>","actions":[],$extra}""",
    ))

    @Test fun anEndedCardsLineAndCloseReadFromTheirFacts() {
        val ended = card(
            """"ended":{"by":"gm","at":1793000003000,"reason":"The helper answered it under its own card",""" +
                """"line":"Your GM ended this card: The helper answered it under its own card. Nothing on it waits on you.",""" +
                """"said":{"m":"cardEndedLineGmReason","a":{"reason":"The helper answered it under its own card"}}},""" +
                """"noteDone":{"label":"Close","restWords":"Close · nothing on it waits on you","closesTask":false,""" +
                """"said":{"label":{"m":"cardEndedClose"},"restWords":{"m":"cardEndedCloseRest"}}}""",
        )
        assertEquals("Votre second a terminé cette carte : The helper answered it under its own card. Rien n’y attend plus de vous.", ended.endedLine)
        assertEquals("Fermer", ended.noteDoneLabel)
    }

    @Test fun aCardEndedBeforeItsLinesFactReadsItsSavedLine() {
        val line = "Its helper ended this card. Nothing on it waits on you."
        assertEquals(line, card(""""ended":{"by":"helper","at":1793000003000,"line":"$line"}""").endedLine)
    }

    @Test fun aPastNotesGotItReadsInThePhonesLanguageAndAChosenLabelAsSaved() {
        val note = card(""""ending":{"how":"chose","by":"person","at":1793000005000,"actionId":"note-done","label":"Got it","labelSaid":{"m":"cardGotIt"}}""")
        assertEquals("Vous avez choisi Compris", note.endingWords)
        val older = card(""""ending":{"how":"chose","by":"person","at":1793000005000,"actionId":"note-done","label":"Got it"}""")
        assertEquals("Vous avez choisi Got it", older.endingWords)
        val decision = card(""""ending":{"how":"chose","by":"person","at":1793000005000,"actionId":"ship","label":"Got it"}""")
        assertEquals("Vous avez choisi Got it", decision.endingWords)
    }

    /** The Done a helper's answer ends on when it signs the answer off, as `CardThreads.signOff` saves it. */
    @Test fun aSignedOffAnswersDoneReadsInThePhonesLanguage() {
        val signedOff = card(""""ending":{"how":"chose","by":"helper","at":1793000005000,"actionId":"signed-off","label":"Done","labelSaid":{"m":"cardAnswerDone"}}""")
        assertEquals("Son équipier a choisi Terminé", signedOff.endingWords)
    }
}
