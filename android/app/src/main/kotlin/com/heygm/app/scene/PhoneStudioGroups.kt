package com.heygm.app.scene

import com.heygm.kit.PhoneComputerPresence

/**
 * Grouping the studio animation (docs/studio-orbits.md, "Grouping the studio"), by project or not at all as this phone's
 * Appearance chooses (`PhoneAppearance`): a port of the desktop's src/renderer/src/character/studio/studioGroups.ts
 * (`groupPlanOf`, `groupOf`), replayed against that rule's own readings in PhoneStudioGroupsTest.
 *
 * - A helper whose computer is away (out of reach, or not known to be in reach) stays in that computer's frozen group,
 *   whatever the grouping.
 * - With no grouping, every other helper sits with the GM.
 * - By project, the built-in projects, Scratch and the app's own workspace, always sit with the GM.
 * - So does the middle project: the only project of the person's own with studio, else the phone's project focus, else none.
 * - Every other helper sits in its project's group.
 * - A helper whose project the board does not name yet keeps its computer's group.
 */
object PhoneStudioGroups {
    const val HOME = "home"

    /** A project group's id is this, then the project's id: never a computer's id. */
    const val PREFIX = "project:"

    data class Project(val id: String, val name: String, val builtIn: Boolean)
    data class Studio(val id: String, val computer: String, val away: Boolean)
    data class Group(val id: String, val name: String)
    data class Plan(
        /** The project that orbits the GM at full size, or none. */
        val middle: String?,
        /** The project groups that hold studio, in the board's order. */
        val groups: List<Group>,
        /** Every helper in reach sits with the GM (`none`), or each by its project. */
        val none: Boolean = false,
    )

    /** Scratch (no repository) or the app's own workspace (a `personal` repository), as the desktop's `builtInProject`. */
    fun builtIn(project: SceneBoard.Project): Boolean = !project.repo || project.repoKind == "personal"

    /**
     * The plan for this roster, or null for grouping by computer: the choice is by computer, or by project while the
     * board names no projects. No grouping needs no board.
     */
    fun plan(grouping: String, projects: List<Project>, projectOf: (String) -> String?, focus: String?, studio: List<Studio>): Plan? {
        if (grouping == "none") return Plan(null, emptyList(), none = true)
        if (grouping != "project" || projects.isEmpty()) return null
        val byId = LinkedHashMap<String, Project>(); for (p in projects) byId.putIfAbsent(p.id, p)
        val own = HashSet<String>()
        for (member in studio) if (!member.away) {
            val project = byId[projectOf(member.id) ?: ""]
            if (project != null && !project.builtIn) own += project.id
        }
        val focused = focus?.let { byId[it] }
        val middle = if (own.size == 1) own.first() else focused?.let { if (it.builtIn) null else it.id }
        return Plan(middle, projects.filter { it.id in own && it.id != middle }.map { Group(PREFIX + it.id, it.name) })
    }

    /** The group a helper sits in under `plan`; by project, a project the board does not name keeps its computer. */
    fun group(plan: Plan, projects: List<Project>, projectOf: (String) -> String?, member: Studio): String {
        if (member.away) return member.computer
        if (plan.none) return HOME
        val project = projects.firstOrNull { it.id == projectOf(member.id) } ?: return member.computer
        return if (project.builtIn || project.id == plan.middle) HOME else PREFIX + project.id
    }

    /** Each active helper's group on this board, by task id, and the plan; null groups everyone by computer. */
    fun read(
        board: SceneBoard?, tasks: List<SceneTask>, presence: List<PhoneComputerPresence>, grouping: String, focus: String? = null,
    ): Pair<Plan, Map<String, String>>? {
        if (board == null) return null
        val projects = board.projects.map { Project(it.id, it.name, builtIn(it)) }
        val projectOf = HashMap<String, String>(); for (task in tasks) projectOf.putIfAbsent(task.id, task.projectId)
        val studio = tasks.map { task ->
            val computer = PhoneSceneRoster.computerID(task)
            Studio(task.id, computer, computer != HOME && presence.firstOrNull { it.id == computer }?.inReach != true)
        }
        val plan = plan(grouping, projects, { projectOf[it] }, focus, studio) ?: return null
        val groups = LinkedHashMap<String, String>()
        for (member in studio) groups.putIfAbsent(member.id, group(plan, projects, { projectOf[it] }, member))
        return plan to groups
    }
}
