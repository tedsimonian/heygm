package com.heygm.app

import android.app.Application
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.LayoutDirection
import com.heygm.kit.PhoneMessages
import com.heygm.kit.PhoneReach
import com.heygm.kit.PhoneRequest
import com.heygm.kit.PhoneSession
import com.heygm.kit.PhoneTask
import com.heygm.kit.StandInComputer
import com.heygm.kit.get
import com.heygm.kit.list
import com.heygm.kit.text
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.ParameterizedRobolectricTestRunner.Parameters
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * The studio summary's side column held its labels to 66 dp, so a longer one lost its last letters with no mark,
 * FORTSCHRI for FORTSCHRITT. In every language the catalog has, each row's label reads whole beside its value, and one
 * the row has no room for at a large text size ends in an ellipsis.
 */
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(application = Application::class, sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class StudioSummaryLabelsTest(language: String) : PhoneScreenFixture() {
    // Set as the test is made, before the Compose rule opens its window: the language, on top of the class's size.
    init {
        RuntimeEnvironment.setQualifiers("+" + if ('-' in language) "b+${language.replace('-', '+')}" else language)
    }

    private val recorded by lazy { StandInComputer.recorded("PhoneTaskFacts.generated.json")["cases"].list }

    @Test fun aTasksLabelsAreWholeBesideTheirValues() {
        task()
        assertEquals(taskLabels(), taskLabels().map(::drawn))
        assertEquals(List(TASK_VALUES.size) { GAP }, taskLabels().zip(TASK_VALUES, ::gap))
    }

    @Test fun aProgramsLabelsAreWholeBesideTheirValues() {
        program()
        assertEquals(programLabels(), programLabels().map(::drawn))
        assertEquals(GAP, gap(programLabels().first(), "studio-program-counts"))
    }

    @Test @Config(fontScale = 2f) fun aLabelWithNoRoomEndsInAnEllipsis() {
        task()
        assertEquals(emptyList<String>(), taskLabels().map(::drawn).filter { it !in taskLabels() && !it.endsWith(ELLIPSIS) })
        assertEquals(List(TASK_VALUES.size) { GAP }, taskLabels().zip(TASK_VALUES, ::gap))
    }

    @Test @Config(fontScale = 2f) fun aProgramsLabelWithNoRoomEndsInAnEllipsis() {
        program()
        assertEquals(emptyList<String>(), programLabels().map(::drawn).filter { it !in programLabels() && !it.endsWith(ELLIPSIS) })
        assertEquals(GAP, gap(programLabels().first(), "studio-program-counts"))
    }

    // Read once the fixture has set the words' language, in the order the summary shows them.
    private fun taskLabels() = listOf(
        PhoneMessages.`uiTaskFactsTask`(), PhoneMessages.`uiTaskFactsProject`(), PhoneMessages.`uiTaskFactsNow`(), PhoneMessages.`uiTaskFactsProgress`(),
    ).map { it.uppercase() }

    private fun programLabels() = listOf(PhoneMessages.`studioSummaryParts`(), PhoneMessages.`studioSummaryRunning`()).map { it.uppercase() }

    /** A recorded working task, with its newest doing and its plan. */
    private fun task() = summary(row("waiting for its checks"), emptyList(), until = "studio-summary-now")

    /** A recorded program with two of its parts running. */
    private fun program() {
        val program = row("a program waiting on its parts")
        val part = row("working before its record answers")
        val parts = listOf("HGM-1901", "HGM-1902").map {
            JsonObject(part + mapOf("id" to JsonPrimitive(it), "key" to JsonPrimitive(it), "parentId" to program["id"]!!, "status" to JsonPrimitive("active")))
        }
        summary(program, parts, until = "studio-program-counts")
    }

    private fun row(name: String) =
        JsonObject(recorded.single { it["name"].text == name }["row"]!!.jsonObject + ("waitingCardId" to JsonNull))

    /** The summary of `task` over a recorded board, which names its project, once the record's own read of it has answered. */
    private fun summary(task: JsonObject, parts: List<JsonObject>, until: String) {
        val board = StandInComputer.recorded("PhoneTaskList.generated.json")["readings"].list.first()["board"]!!
        val computer = StandInComputer(mapOf(PhoneRequest.`detail`.raw to task, PhoneRequest.`board`.raw to board))
        val session = PhoneSession(mac, { computer }, scope, "1.0.0", decoding = Dispatchers.Main)
        val shown = PhoneTask.read(task)
        compose.setContent { PhoneLook(dark = false) { StudioSummary(session, shown, listOf(shown) + parts.map(PhoneTask::read), show = {}, open = {}) } }
        session.start()
        until { computer.sent.isNotEmpty() }
        computer.welcome(seq = 0, catchUp = "reload")
        until { computer.answer(); session.reach.value == PhoneReach.InReach }
        until { computer.answer(); showing(until) && showing("studio-summary-project") }
        repeat(5) { computer.answer(); compose.waitForIdle() }
    }

    /** The label's letters on screen, and an ellipsis after them where it ends in one. */
    private fun drawn(label: String): String {
        val laid = mutableListOf<TextLayoutResult>()
        node(label).config[SemanticsActions.GetTextLayoutResult].action!!(laid)
        val text = laid.single()
        return if (text.isLineEllipsized(0)) ELLIPSIS else label.take(text.getLineEnd(0, visibleEnd = true))
    }

    /** The room between a label's column and its value, in dp, in the direction the language reads. */
    private fun gap(label: String, value: String): Float {
        val column = node(label)
        val beside = compose.onNodeWithTag(value, useUnmergedTree = true).fetchSemanticsNode()
        val (first, second) = if (column.layoutInfo.layoutDirection == LayoutDirection.Rtl) beside to column else column to beside
        return (second.positionInRoot.x - first.positionInRoot.x - first.size.width) / column.layoutInfo.density.density
    }

    private fun node(label: String): SemanticsNode = compose.onNodeWithText(label, useUnmergedTree = true).fetchSemanticsNode()

    companion object {
        private const val ELLIPSIS = "…"
        private const val GAP = 10f
        private val TASK_VALUES = listOf("studio-summary-task", "studio-summary-project", "studio-summary-now")

        @JvmStatic
        @Parameters(name = "{0}")
        fun cases(): List<Array<Any>> = File(System.getProperty("heygm.catalog") ?: error("The build names the catalog folder"))
            .list()!!.sorted().map { arrayOf(it) }
    }
}
