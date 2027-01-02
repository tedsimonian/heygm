extends Node2D
# A tiny game for the picture diary's tests: a title, then a moth between lanterns.

const LANTERNS := 3
var playing := false
var moth := Vector2(180, 300)

func _input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_accept") and not playing:
		playing = true
		queue_redraw()

func _draw() -> void:
	if not playing:
		draw_string(ThemeDB.fallback_font, Vector2(330, 280), "Moth Lantern", HORIZONTAL_ALIGNMENT_LEFT, -1, 48)
		return
	for hill in 5:
		draw_circle(Vector2(hill * 260, 640), 220, Color(0.13, 0.2, 0.28))
	draw_rect(Rect2(0, 470, 960, 70), Color(0.1, 0.3, 0.24))
	for lantern in LANTERNS:
		var at := Vector2(340 + lantern * 190, 250 - (lantern % 2) * 70)
		draw_circle(at, 70, Color(1, 0.75, 0.3, 0.15))
		draw_circle(at, 42, Color(1, 0.75, 0.3, 0.3))
		draw_rect(Rect2(at - Vector2(16, 22), Vector2(32, 44)), Color(1, 0.8, 0.4))
	for side in [-1, 1]:
		draw_circle(moth + Vector2(side * 20, -8), 20, Color(0.85, 0.8, 0.95))
		draw_circle(moth + Vector2(side * 14, 14), 13, Color(0.7, 0.62, 0.85))
	draw_rect(Rect2(moth - Vector2(5, 20), Vector2(10, 44)), Color(0.4, 0.32, 0.5))
	draw_string(ThemeDB.fallback_font, Vector2(24, 44), "Lanterns lit: %d" % LANTERNS, HORIZONTAL_ALIGNMENT_LEFT, -1, 26)
