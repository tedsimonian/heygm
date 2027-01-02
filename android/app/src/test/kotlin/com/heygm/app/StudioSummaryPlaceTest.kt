package com.heygm.app

import android.app.Application
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import com.heygm.kit.PhoneReach
import com.heygm.kit.PhoneRequest
import com.heygm.kit.PhoneSession
import com.heygm.kit.PhoneTask
import com.heygm.kit.StandInComputer
import com.heygm.kit.get
import com.heygm.kit.list
import com.heygm.kit.text
import kotlinx.coroutines.Dispatchers
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * On a phone in German, the studio summary said where a task runs in the computer's English. As on the iPhone and
 * the desktop, the Project row, a program's running part and the status naming a computer out of reach read German.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(application = Application::class, sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class StudioSummaryPlaceTest : PhoneScreenFixture() {
    // Set as the test is made, before the Compose rule opens its window.
    init {
        RuntimeEnvironment.setQualifiers("+de")
    }

    private val recorded by lazy { StandInComputer.recorded("PhoneTaskFacts.generated.json")["cases"].list }

    @Test fun aTaskOnAnotherComputer() {
        summary(row("backlog on a computer out of reach", "place" to ON_MAC_MINI), "studio-summary-project")
        assertEquals("auf Mac mini", words("studio-summary-project"))
    }

    @Test fun aTaskAsAnotherUserOutOfReach() {
        summary(row("backlog on a computer out of reach", "place" to AS_BUILDER), "studio-summary-project")
        assertEquals("als Builder", words("studio-summary-project"))
        assertEquals("Außer Reichweite: Läuft als Builder", words("studio-summary-status").substringAfter(" · "))
    }

    @Test fun aProgramsRunningPart() {
        val program = row("a program waiting on its parts")
        val part = row("waiting for its checks", "id" to JsonPrimitive("t-1888"), "key" to JsonPrimitive("HGM-1888"), "parentId" to program["id"]!!, "place" to ON_MAC_MINI)
        summary(program, "studio-program-counts", PhoneTask.read(part))
        val beside = compose.onAllNodes(hasText("Mac mini", substring = true) and hasAnyAncestor(hasTestTag("studio-preview")), useUnmergedTree = true)
        assertEquals(listOf("auf Mac mini"), beside.fetchSemanticsNodes().map { words(it.config.getOrNull(SemanticsProperties.Text)!!) })
    }

    private fun row(name: String, vararg changes: Pair<String, JsonElement>) =
        JsonObject(recorded.single { it["name"].text == name }["row"]!!.jsonObject + changes)

    /** The summary of `task`, once the record's own read of it has answered and `tag` shows. */
    private fun summary(task: JsonObject, tag: String, vararg parts: PhoneTask) {
        val computer = StandInComputer(mapOf(PhoneRequest.`detail`.raw to task))
        val session = PhoneSession(mac, { computer }, scope, "1.0.0", decoding = Dispatchers.Main)
        val shown = PhoneTask.read(task)
        compose.setContent { PhoneLook(dark = false) { StudioSummary(session, shown, listOf(shown, *parts), show = {}, open = {}) } }
        session.start()
        until { computer.sent.isNotEmpty() }
        computer.welcome(seq = 0, catchUp = "reload")
        until { computer.answer(); session.reach.value == PhoneReach.InReach }
        until { computer.answer(); showing(tag) }
        repeat(5) { computer.answer(); compose.waitForIdle() }
    }

    private fun words(tag: String) =
        words(compose.onNodeWithTag(tag, useUnmergedTree = true).fetchSemanticsNode().config.getOrNull(SemanticsProperties.Text)!!)

    private fun words(text: List<CharSequence>) = text.joinToString("").trim()

    private companion object {
        /** The places as the Mac sends them (`TaskPlacement.taskPlace`): its English, and the same words as facts. */
        val ON_MAC_MINI = buildJsonObject {
            put("name", "Mac mini"); put("where", "on Mac mini"); put("reach", "out-of-reach")
            putJsonObject("said") {
                put("name", "Mac mini")
                putJsonObject("where") { put("m", "placeOn"); putJsonObject("a") { put("computer", "Mac mini") } }
            }
        }
        val AS_BUILDER = buildJsonObject {
            put("name", "Running as Builder"); put("where", "as Builder"); put("reach", "out-of-reach")
            putJsonObject("said") {
                putJsonObject("name") { put("m", "placeRunningAs"); putJsonObject("a") { put("user", "Builder") } }
                putJsonObject("where") { put("m", "placeAs"); putJsonObject("a") { put("user", "Builder") } }
            }
        }
    }
}
