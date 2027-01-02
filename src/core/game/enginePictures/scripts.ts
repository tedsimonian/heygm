/**
 * The scripts that take a game's picture from inside its engine, put only
 * into HeyGM's own copy of the game (docs/game-path.md, "Pictures of an
 * engine's game"). Each saves `first.png`, presses start the way a player
 * tries first, saves `last.png` and closes the game.
 */

// i18n-exempt: a program Godot runs
export const GODOT_SCRIPT = `extends Node

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var first := await _look("first")
	await _key(KEY_ENTER)
	await _key(KEY_SPACE)
	await _click()
	var last := await _look("last")
	if _same(first, last):
		await _key(KEY_TAB)
		await _key(KEY_SPACE)
		await _look("last")
	get_tree().quit()

func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds, true, false, true).timeout

func _look(called: String) -> Image:
	await _wait(2.0)
	await RenderingServer.frame_post_draw
	var image := get_viewport().get_texture().get_image()
	if image.is_compressed():
		image.decompress()
	image.convert(Image.FORMAT_RGB8)
	if image.get_width() > 1280:
		image.resize(1280, maxi(1, image.get_height() * 1280 / image.get_width()))
	image.save_png(ProjectSettings.globalize_path("res://").path_join("heygm-" + called + ".png"))
	return image

func _key(code: Key) -> void:
	for down in [true, false]:
		var event := InputEventKey.new()
		event.keycode = code
		event.physical_keycode = code
		event.pressed = down
		Input.parse_input_event(event)
		await _wait(0.08)

func _click() -> void:
	for down in [true, false]:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = Vector2(get_window().size) / 2.0
		event.global_position = event.position
		event.pressed = down
		Input.parse_input_event(event)
		await _wait(0.08)

func _same(one: Image, two: Image) -> bool:
	var a := one.duplicate() as Image
	var b := two.duplicate() as Image
	a.resize(64, 36)
	b.resize(64, 36)
	var changed := 0
	for x in 64:
		for y in 36:
			var p := a.get_pixel(x, y)
			var q := b.get_pixel(x, y)
			if absf(p.r - q.r) + absf(p.g - q.g) + absf(p.b - q.b) > 0.1:
				changed += 1
	return changed < 115
`;

/** Read by Godot after project.godot: the script joins the game, and its window stays out of the way. */
// i18n-exempt: Godot's own settings
export const GODOT_OVERRIDE = `
[autoload]

HeyGMPicture="*res://heygm_picture.gd"

[debug]

file_logging/enable_file_logging=true
file_logging/enable_file_logging.pc=true
file_logging/log_path="res://heygm.log"

[display]

window/size/mode=0
window/size/no_focus=true
window/size/borderless=true
window/size/initial_position_type=0
window/size/initial_position=Vector2i(-16000, -16000)
`;

// i18n-exempt: a program Unity runs
export const UNITY_SCRIPT = `using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

[InitializeOnLoad]
public static class HeyGMPicture
{
    const string Taking = "HeyGMPicture";
    static double began = -1;
    static bool started;

    static HeyGMPicture()
    {
        // Entering play mode loads every script again, so the work goes on from here.
        if (Application.isBatchMode && SessionState.GetBool(Taking, false)) Listen();
    }

    public static void Take()
    {
        var scene = EditorBuildSettings.scenes.Where(one => one.enabled && File.Exists(one.path))
            .Select(one => one.path).FirstOrDefault()
            ?? AssetDatabase.FindAssets("t:Scene", new[] { "Assets" }).Select(AssetDatabase.GUIDToAssetPath)
                .OrderByDescending(path => File.GetLastWriteTimeUtc(path)).FirstOrDefault();
        if (scene == null) { EditorApplication.Exit(4); return; }
        // The game's own saves and settings on this computer go by these names.
        PlayerSettings.companyName = "HeyGM";
        PlayerSettings.productName = "HeyGM pictures";
        EditorSceneManager.OpenScene(scene);
        SessionState.SetBool(Taking, true);
        Listen();
        EditorApplication.EnterPlaymode();
    }

    static void Listen()
    {
        EditorApplication.update -= Step;
        EditorApplication.update += Step;
        Application.logMessageReceived -= Hear;
        Application.logMessageReceived += Hear;
    }

    static void Hear(string text, string trace, LogType type)
    {
        if (EditorApplication.isPlaying && type == LogType.Exception) EditorApplication.Exit(3);
    }

    static void Step()
    {
        if (!EditorApplication.isPlaying) return;
        var now = EditorApplication.timeSinceStartup;
        if (began < 0) began = now;
        if (!started && now - began > 3)
        {
            started = true;
            if (!Shoot("first")) { EditorApplication.Exit(5); return; }
            PressStart();
        }
        else if (started && now - began > 6)
        {
            Shoot("last");
            EditorApplication.Exit(0);
        }
    }

    // Presses the highest button on the screen, which on a title is the one that starts the game.
    static void PressStart()
    {
        var button = Resources.FindObjectsOfTypeAll<MonoBehaviour>()
            .Where(one => one.gameObject.scene.IsValid() && one.isActiveAndEnabled && one.GetType().FullName == "UnityEngine.UI.Button")
            .OrderByDescending(one => one.transform.position.y).FirstOrDefault();
        if (button == null) return;
        var click = button.GetType().GetProperty("onClick").GetValue(button, null);
        click.GetType().GetMethod("Invoke", Type.EmptyTypes).Invoke(click, null);
    }

    static bool Shoot(string called)
    {
        const int width = 960, height = 540;
        var cameras = Camera.allCameras.Where(one => one.targetTexture == null).OrderBy(one => one.depth).ToArray();
        if (cameras.Length == 0) return false;
        // No window shows a menu that lies over the screen, so the last camera draws it.
        var top = cameras[cameras.Length - 1];
        var menus = Resources.FindObjectsOfTypeAll<Canvas>()
            .Where(one => one.gameObject.scene.IsValid() && one.isActiveAndEnabled && one.isRootCanvas && one.renderMode == RenderMode.ScreenSpaceOverlay).ToArray();
        var target = new RenderTexture(width, height, 24);
        foreach (var camera in cameras) camera.targetTexture = target;
        foreach (var menu in menus)
        {
            menu.renderMode = RenderMode.ScreenSpaceCamera;
            menu.worldCamera = top;
            menu.planeDistance = top.nearClipPlane + 0.1f;
        }
        Canvas.ForceUpdateCanvases();
        foreach (var camera in cameras) camera.Render();
        var active = RenderTexture.active;
        RenderTexture.active = target;
        var picture = new Texture2D(width, height, TextureFormat.RGB24, false);
        picture.ReadPixels(new Rect(0, 0, width, height), 0, 0);
        picture.Apply();
        RenderTexture.active = active;
        foreach (var camera in cameras) camera.targetTexture = null;
        foreach (var menu in menus) menu.renderMode = RenderMode.ScreenSpaceOverlay;
        File.WriteAllBytes(Path.Combine(Path.GetDirectoryName(Application.dataPath), "heygm-" + called + ".png"),
            picture.EncodeToPNG());
        return true;
    }
}
`;
