/**
 * What plays a Godot game from a helper's script (`playGodot.ts`): Godot runs
 * it in place of its own main loop, and it opens the game's first scene. It is
 * text, since Godot and not the app runs it.
 */
// i18n-exempt: GDScript, run by Godot and read by a helper
export const GODOT_DRIVER = `extends SceneTree
# HeyGM plays a Godot game with a helper's script.
var scene: Node:
	get: return current_scene
var out := ""
var heard: FileAccess
var photos := 0
func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	out = args[1]
	heard = FileAccess.open(out.path_join("told.jsonl"), FileAccess.WRITE)
	# The window never takes the keyboard from the person.
	root.set_flag(Window.FLAG_NO_FOCUS, true)
	_go.call_deferred(args[0])
func tell(what: Dictionary) -> void:
	heard.store_line(JSON.stringify(what))
	heard.flush()
func _go(path: String) -> void:
	# A script of its own replaces the game's start, so the main scene is opened here.
	if current_scene == null:
		change_scene_to_file(str(ProjectSettings.get_setting("application/run/main_scene", "")))
	for frame in 600:
		await process_frame
		if current_scene != null and frame > 1: break
	var script: GDScript = load(path)
	if script == null or not script.can_instantiate():
		tell({"op": "end", "failed": "The script does not load."})
		quit(1)
		return
	var player = script.new()
	if not player.has_method("play"):
		tell({"op": "end", "failed": "The script has no func play(p)."})
		quit(1)
		return
	await player.play(self)
	tell({"op": "end"})
	quit()
func wait(seconds: float) -> void:
	await create_timer(seconds).timeout
func key(name: String, seconds := 0.08) -> void:
	var code := OS.find_keycode_from_string(name)
	if code == KEY_NONE:
		tell({"op": "check", "name": "key " + name, "passed": false, "saw": "Godot knows no such key"})
		return
	for down in [true, false]:
		var event := InputEventKey.new()
		event.keycode = code
		event.physical_keycode = code
		event.pressed = down
		if name.length() == 1: event.unicode = name.to_lower().unicode_at(0)
		Input.parse_input_event(event)
		await wait(seconds if down else 0.05)
func click(what, y := 0.5) -> void:
	var at := Vector2.ZERO
	if what is String or what is StringName:
		var found := _find(root, String(what))
		if found == null:
			tell({"op": "check", "name": "click " + String(what), "passed": false, "saw": "nothing shown matches"})
			return
		at = found.get_global_transform_with_canvas() * (found.size / 2)
	else:
		at = Vector2(what, y) * root.get_visible_rect().size
	at = root.get_final_transform() * at
	var move := InputEventMouseMotion.new()
	move.position = at
	move.global_position = at
	Input.parse_input_event(move)
	await process_frame
	for down in [true, false]:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = at
		event.global_position = at
		event.pressed = down
		event.button_mask = MOUSE_BUTTON_MASK_LEFT if down else 0
		Input.parse_input_event(event)
		await wait(0.08)
func _find(from: Node, what: String) -> Control:
	if from is Control and from.is_visible_in_tree():
		if from.name == what or (("text" in from) and str(from.text).strip_edges() == what): return from
	for child in from.get_children():
		var found := _find(child, what)
		if found: return found
	return null
func until(happened: Callable, seconds := 10.0) -> bool:
	var left := seconds
	while not happened.call():
		if left <= 0.0:
			tell({"op": "check", "name": "until", "passed": false, "saw": "not within %s seconds" % seconds})
			return false
		await process_frame
		left -= root.get_process_delta_time()
	return true
func check(name: String, passed: bool, saw = null) -> void:
	tell({"op": "check", "name": name, "passed": passed, "saw": "" if saw == null else str(saw)})
func photo(name: String) -> void:
	await RenderingServer.frame_post_draw
	var image := root.get_texture().get_image()
	photos += 1
	if image: image.save_png(out.path_join("%d.png" % photos))
	tell({"op": "photo", "name": name, "file": "%d.png" % photos})
`;
