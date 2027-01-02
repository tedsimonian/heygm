package com.heygm.app.scene

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * While a helper's summary is open, or studio browsing selects one, the scene lights that helper's project on every
 * computer and every other helper keeps a quarter of its light, as the desktop's project focus does. Nothing moves for
 * it. A port of the desktop's src/renderer/src/character/studio/focusLight.ts (`restedLight`, `lightTarget`,
 * `lightFrame`); the quarter is the desktop's own value, carried in the scene data.
 */
object PhoneFocusLight {
    val outOfFocus get() = CharacterCatalog.shared.focus["outOfFocusLight"]!!

    /** One helper the light reads: its task id and its project, if known. */
    data class Member(val id: String, val project: String?)

    /** The project in light: the project of the helper rested on when the board names one, else `held` (null lights everyone). */
    fun project(held: String?, rested: String?): String? = if (rested.isNullOrEmpty()) held else rested

    /** The light a helper is headed for: full in the lit project, with no project lit, or with no project known. */
    fun target(lit: String?, project: String?): Double {
        if (lit == null || project.isNullOrEmpty()) return 1.0
        return if (project == lit) 1.0 else outOfFocus
    }

    /**
     * Each helper's light by task id, moved toward its target by `elapsed` of a `duration` move (seconds; zero is a cut,
     * as under reduced motion). A helper gone from `studio` lets its light go. Returns whether any light still moves.
     */
    fun step(studio: List<Member>, lit: String?, state: MutableMap<String, Double>, elapsed: Double, duration: Double): Boolean {
        val span = 1 - outOfFocus
        val move = if (duration <= 0) 1.0 else min(1.0, max(0.0, elapsed) / duration)
        val present = HashSet<String>(); var moving = false
        for (member in studio) {
            if (!present.add(member.id)) continue
            val target = target(lit, member.project)
            val was = state[member.id] ?: target
            val light = if (abs(target - was) <= move * span) target else was + (if (target > was) 1 else -1) * move * span
            state[member.id] = light
            if (light != target) moving = true
        }
        state.keys.retainAll(present)
        return moving
    }
}
