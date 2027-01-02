package com.heygm.app.scene

import com.heygm.kit.bool
import com.heygm.kit.get
import com.heygm.kit.isNull
import com.heygm.kit.list
import com.heygm.kit.text
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Port the studio scene's painters and replay the desktop traces from generate-phone-scene.ts. The iPhone's own intent
 * (PhoneStudioGroupsTests): grouping the studio animation (docs/studio-orbits.md, "Grouping the studio") seats each helper in
 * the group the desktop's own rule picks (src/renderer/src/character/studio/studioGroups.ts), read for rosters across the
 * person's answers on the middle ring, no grouping and an away computer.
 */
class PhoneStudioGroupsTest {
    init { SceneFixtures.install() }

    @Test
    fun thePhonesGroupsMatchTheDesktopsForEachRoster() {
        val readings = SceneFixtures.readings("PhoneStudioGroups")
        val projects = readings["projects"].list.map { PhoneStudioGroups.Project(it["id"].text!!, it["name"].text!!, it["builtIn"].bool!!) }
        val rosters = readings["rosters"].list
        assertTrue(rosters.isNotEmpty())
        for (roster in rosters) {
            val name = roster["name"].text!!
            val projectOf = roster["studio"].list.mapNotNull { m -> m["project"].text?.let { m["id"].text!! to it } }.toMap()
            val studio = roster["studio"].list.map { PhoneStudioGroups.Studio(it["id"].text!!, it["computer"].text!!, it["away"].bool!!) }
            val plan = PhoneStudioGroups.plan(roster["grouping"].text!!, projects, { projectOf[it] }, roster["focus"].text, studio)
            val desktop = roster["plan"].takeUnless { it.isNull }
            assertEquals(name, desktop?.get("none")?.bool, plan?.none)
            assertEquals(name, desktop?.get("middle")?.text, plan?.middle)
            assertEquals(name, desktop?.get("groups")?.list?.map { it["id"].text }, plan?.groups?.map { it.id })
            assertEquals(name, desktop?.get("groups")?.list?.map { it["name"].text }, plan?.groups?.map { it.name })
            val groups = roster["groups"].takeUnless { it.isNull }
            if (plan == null || groups == null) {
                assertNull(name, plan); assertNull(name, groups); continue
            }
            for (member in studio) {
                assertEquals("$name, ${member.id}", groups[member.id].text, PhoneStudioGroups.group(plan, projects, { projectOf[it] }, member))
            }
        }
    }

    private fun task(id: String, project: String, parent: String? = null, program: Boolean = false) =
        SceneBoards.task(id, project).apply {
            parent?.let { put("parentId", it) }
            if (program) put("program", true)
        }

    private val piers = listOf(
        mapOf("id" to "north", "name" to "north-pier", "repo" to mapOf("name" to "north-pier", "kind" to "git")),
        mapOf("id" to "south", "name" to "south-pier", "repo" to mapOf("name" to "south-pier", "kind" to "git")),
    )

    /**
     * docs/studio-orbits.md, "Grouping the studio": a program draws once, where its live parts run, as the desktop's
     * routePrograms. The phone's focus moves north-pier's live part from its project's group to the GM's ring, and
     * its program moves with it instead of keeping a copy in the group it left.
     */
    @Test
    fun aProgramDrawsOnceWhereItsLivePartsRunWhenTheFocusMovesThem() {
        val board = SceneBoards.board(
            1, listOf(task("survey", "north", program = true), task("north-part", "north", parent = "survey"), task("south-studio", "south")), piers,
        )
        val cache = PhoneSceneRoster.Cache()
        fun drawnAt(focus: String?) = cache.read(board, emptyList(), "Mac", true, 1, 1, "project", focus)
            .computers.filter { c -> c.programs.any { it.id == "survey" } }.map { it.id }
        assertEquals("Two projects' studio and no focus: north-pier keeps its own group", listOf("project:north"), drawnAt(null))
        assertEquals("Focused on north-pier, its program sits with the GM alone", listOf("home"), drawnAt("north"))
        assertEquals("At All projects it goes back to north-pier's group alone", listOf("project:north"), drawnAt(null))
    }

    /**
     * docs/studio-orbits.md, "Grouping the studio", as the desktop lists only the plan's groups: a program between stages
     * keeps the group its parts last ran in, draws nothing while the focus makes that project the middle, and comes back to
     * the group at All projects, never drawn alone in a group the plan does not have.
     */
    @Test
    fun aProgramBetweenStagesDrawsNothingWhileItsGroupLeavesThePlan() {
        val cache = PhoneSceneRoster.Cache()
        val running = SceneBoards.board(
            1,
            listOf(task("survey", "north", program = true), task("north-part", "north", parent = "survey"), task("north-studio", "north"), task("south-studio", "south")),
            piers,
        )
        val between = SceneBoards.board(2, listOf(task("survey", "north", program = true), task("north-studio", "north"), task("south-studio", "south")), piers)
        fun read(board: SceneBoard, revision: Int, focus: String?): Pair<List<String>, List<String>> {
            val roster = cache.read(board, emptyList(), "Mac", true, 1, revision, "project", focus)
            return roster.computers.map { it.id } to roster.computers.filter { c -> c.programs.any { it.id == "survey" } }.map { it.id }
        }
        assertEquals(listOf("project:north"), read(running, 1, null).second)
        assertEquals("Between stages it keeps north-pier's group", listOf("project:north"), read(between, 2, null).second)
        val focused = read(between, 2, "north")
        assertEquals("Focused on north-pier, no group is left for north-pier alone", listOf("home", "project:south"), focused.first)
        assertEquals("Its group left the plan, so the program draws nothing, as on the desktop", emptyList<String>(), focused.second)
        assertEquals("At All projects it is back in north-pier's group", listOf("project:north"), read(between, 2, null).second)
    }
}
