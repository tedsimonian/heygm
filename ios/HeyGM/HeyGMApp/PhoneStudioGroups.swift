import HeyGMKit

/// Grouping the studio animation (docs/studio-orbits.md, "Grouping the studio"), by project or not at all as this device's
/// Appearance chooses (`PhoneStudioGrouping`): a port of the desktop's src/renderer/src/character/studio/studioGroups.ts
/// (`groupPlanOf`, `groupOf`), replayed against that rule's own readings in PhoneStudioGroupsTests.
///
/// - A helper whose computer is away (out of reach, or not known to be in reach) stays in that computer's frozen group,
///   whatever the grouping.
/// - With no grouping, every other helper sits with the GM.
/// - By project, the built-in projects, Scratch and the app's own workspace, always sit with the GM.
/// - So does the middle project: the only project of the person's own with studio, else the phone's project focus
///   (`PhoneProjectFocus`), else none.
/// - Every other helper sits in its project's group.
/// - A helper whose project the board does not name yet keeps its computer's group.
enum PhoneStudioGroups {
    static let home = "home"
    /// A project group's id is this, then the project's id: never a computer's id.
    static let prefix = "project:"

    struct Project: Equatable { let id: String; let name: String; let builtIn: Bool }
    struct Studio: Equatable { let id: String; let computer: String; let away: Bool }
    struct Group: Equatable { let id: String; let name: String }
    struct Plan: Equatable {
        /// Every helper in reach sits with the GM (`none`), or each by its project.
        var none = false
        /// The project that orbits the GM at full size, or none.
        let middle: String?
        /// The project groups that hold studio, in the board's order.
        let groups: [Group]
    }

    /// Scratch (no repository) or the app's own workspace (a `personal` repository), as the desktop's `builtInProject`.
    static func builtIn(_ project: PhoneBoard.Project) -> Bool { project.repo == nil || project.repo?.kind == "personal" }

    /// The plan for this roster, or nil for grouping by computer: the choice is by computer, or by project while the
    /// board names no projects. No grouping needs no board.
    static func plan(grouping: String, projects: [Project], projectOf: (String) -> String?, focus: String?, studio: [Studio]) -> Plan? {
        if grouping == "none" { return Plan(none: true, middle: nil, groups: []) }
        guard grouping == "project", !projects.isEmpty else { return nil }
        let byID = Dictionary(projects.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        var own = Set<String>()
        for member in studio where !member.away {
            if let project = byID[projectOf(member.id) ?? ""], !project.builtIn { own.insert(project.id) }
        }
        let focused = focus.flatMap { byID[$0] }
        let middle = own.count == 1 ? own.first : focused.flatMap { $0.builtIn ? nil : $0.id }
        return Plan(middle: middle, groups: projects.filter { own.contains($0.id) && $0.id != middle }
            .map { Group(id: prefix + $0.id, name: $0.name) })
    }

    /// The group a helper sits in under `plan`; by project, a project the board does not name keeps its computer.
    static func group(_ plan: Plan, projects: [Project], projectOf: (String) -> String?, _ member: Studio) -> String {
        if member.away { return member.computer }
        if plan.none { return home }
        guard let project = projects.first(where: { $0.id == projectOf(member.id) }) else { return member.computer }
        return project.builtIn || project.id == plan.middle ? home : prefix + project.id
    }

    /// Each active helper's group on this board, by task id, and the plan; nil groups everyone by computer.
    static func read(board: PhoneBoard?, tasks: [PhoneTask], presence: [PhoneComputerPresence], grouping: String,
                     focus: String? = nil)
        -> (plan: Plan, groups: [String: String])? {
        guard let board else { return nil }
        let projects = board.projects.map { Project(id: $0.id, name: $0.name, builtIn: builtIn($0)) }
        let projectOf = Dictionary(tasks.map { ($0.id, $0.projectId) }, uniquingKeysWith: { first, _ in first })
        let studio = tasks.map { task -> Studio in
            let computer = PhoneSceneRoster.computerID(task)
            return Studio(id: task.id, computer: computer,
                        away: computer != home && presence.first { $0.id == computer }?.inReach != true)
        }
        guard let plan = plan(grouping: grouping, projects: projects, projectOf: { projectOf[$0] }, focus: focus, studio: studio)
        else { return nil }
        return (plan, Dictionary(studio.map { ($0.id, group(plan, projects: projects, projectOf: { projectOf[$0] }, $0)) },
                                 uniquingKeysWith: { first, _ in first }))
    }
}
