package com.heygm.app.scene

import com.heygm.app.PhoneTheme

/**
 * The studio scene's painting, as the iPhone's `PhoneSceneRenderer.paint`: the warp's backdrop, the supernova's blast and a
 * meteor fidget's far sky, the studio, the GM, the storm's nearest streaks, then the selection and brackets.
 * The main thread hands it a new [Input] when the board, the presence, the pan or the theme changes; the render thread
 * paints from the newest one each frame.
 */
class StudioScenePainter : SceneRenderer.ScenePainter {
    data class Input(
        val roster: PhoneSceneRoster,
        val state: CharacterState,
        val fold: CharacterFold = CharacterFold(),
        /** Where the scene's origin sits, in points from the surface's top left, and its zoom. */
        val offsetX: Double,
        val offsetY: Double,
        val scale: Double,
        val palette: CharacterPainter.Palette,
        /** The helper keyboard browsing selects, by its touch identity. */
        val selection: String? = null,
        /** The helper whose summary is open, by task id and the group it was opened in, which the brackets mark. */
        val bracketed: Pair<String, String>? = null,
        /** The project in light (`PhoneFocusLight`); null lights all. */
        val lit: String? = null,
        /** Whether `lit` names a computer rather than a project. */
        val litComputer: Boolean = false,
    )

    /**
     * The GM's character. Each sight of the scene is a new one, as on the iPhone, where the scene is made again
     * each time the stage empties: only a character's first frame takes the greeting or the last-card fidget waiting
     * for it (`CharacterReactions`).
     */
    @Volatile var character = CharacterMotion()
        private set

    /** Hands the next sight a new character; called as the scene leaves the screen. */
    fun nextSight() { character = CharacterMotion() }
    val studio = PhoneSceneMotion({ android.os.SystemClock.uptimeMillis() / 1000.0 })

    @Volatile var input: Input? = null

    // The render thread's own.
    private val cache = CharacterPainter.Cache()
    private val lights = HashMap<String, Double>()

    override fun paint(pen: ScenePen, now: Double, still: Boolean, lightElapsed: Double): Boolean {
        val input = input ?: return false
        val roster = input.roster
        val clock = if (still) 0.0 else now
        val pose = if (still) CharacterPose.still(input.state, input.fold.folding, 0.0)
            else character.advance(clock, input.state, input.fold, cache.stormHome.asList())
        // A warp takes the home studio along, as the GM's 280-point drawing plays it.
        val coreR = GM * 0.27
        val raw = studio.frame(
            roster, clock, still, CharacterWarp.frame(pose, coreR), CharacterSupernova.frame(pose, coreR),
            CharacterMeteors.frame(pose, coreR, cache.stormHome.asList()),
        )
        val (frame, lightMoving) = lit(raw, input.lit, input.litComputer, lightElapsed, if (still) 0.0 else PhoneTheme.surfaceMillis / 1000.0)
        val palette = input.palette
        pen.translateBy(input.offsetX, input.offsetY)
        pen.scaleBy(input.scale, input.scale)
        val home = Pt(roster.homeX, roster.height / 2)
        val ring = PhoneSceneRoster.ringScale
        studio.warp?.let { CharacterWarp.drawBackdrop(it, home, studio.riders, ring, palette, pen) }
        studio.supernova?.let { CharacterSupernova.drawBlast(it, home, ring, palette, pen) }
        val meteors = studio.meteors
        meteors?.let { CharacterMeteors.drawSky(it, home, ring, palette, false, pen) }
        PhoneStudioPainter.draw(frame, clock, still, pen, palette, input.bracketed)
        val gm = pen.copy()
        gm.translateBy(roster.homeX - GM / 2, roster.height / 2 - GM / 2)
        CharacterPainter.draw(pose, gm, PenSize(GM, GM), cache, palette, "scene")
        meteors?.let { CharacterMeteors.drawSky(it, home, ring, palette, true, pen) }
        PhoneStudioPainter.drawMarks(frame, input.selection, input.bracketed, pen, palette)
        return lightMoving
    }

    /** The frame with each helper's light eased toward the lit project and folded into its alpha; nothing moves. */
    private fun lit(frame: PhoneSceneMotion.Frame, project: String?, byComputer: Boolean, elapsed: Double, duration: Double): Pair<PhoneSceneMotion.Frame, Boolean> {
        val members = frame.glyphs.map { PhoneFocusLight.Member(it.task.id, if (byComputer) PhoneSceneRoster.computerID(it.task) else it.task.projectId) }
        val moving = PhoneFocusLight.step(members, project, lights, elapsed, duration)
        if (lights.values.all { it == 1.0 }) return frame to moving
        val glyphs = frame.glyphs.map { glyph -> glyph.copy().also { it.alpha *= lights[it.task.id] ?: 1.0 } }
        return PhoneSceneMotion.Frame(glyphs, frame.marks, frame.packets, frame.links, frame.starJoins, frame.dust, frame.webs) to moving
    }

    companion object {
        /** The GM's drawing, in points, as the iPhone's scene draws it. */
        const val GM = 280.0
    }
}
