# Crash reports in each engine

Read from each maker's own pages on 26 December 2026. Engines change, so open the linked page before you build. Read only the row you need.

| Engine | Where the log is, or how to catch the crash | Watch out for |
|---|---|---|
| **Godot** | `user://logs/godot.log`, five kept by default. From 4.5, a class that extends `Logger`, added with `OS.add_logger()`, sees each error ([logging](https://docs.godotengine.org/en/stable/tutorials/scripting/logging.html)) | Release builds leave out script call lists until **Always Track Call Stacks** is on. Official builds hold no debug symbols, so an engine crash shows `??:0`. Look for "Program crashed with signal" in the previous log |
| **Unity** | Windows: `%USERPROFILE%\AppData\LocalLow\<Company>\<Game>\Player.log`. Linux: `~/.config/unity3d/<Company>/<Game>/Player.log` ([log files](https://docs.unity.com/en-us/engine/6000.7/manual/get-started/project-configuration/log-files)). Unity 6.2 and newer have [Diagnostics](https://docs.unity.com/en-us/cloud-diagnostics/migration) | The older Cloud Diagnostics is being ended. Unity [offers no consent screen](https://docs.unity.com/en-us/cloud-diagnostics/privacy-and-consent/privacy-overview): the game must ask |
| **Unreal** | Turn on **Include Crash Reporter** in the packaging settings. Windows: `AppData\Local\<Project>\Saved\Crashes` ([crash reporting](https://dev.epicgames.com/documentation/unreal-engine/crash-reporting-in-unreal-engine)) | It needs a server of yours or a service, set in `DataRouterUrl`. `bSendUnattendedBugReports` starts as true and sends **without asking**: set it to false. `bAgreeToCrashUpload` starts as true on Linux: set it to false too. Keep the PDB files |
| **GameMaker** | `exception_unhandled_handler` gives the message, script, line and call list. Save them to a file there and ask at the next start ([manual](https://github.com/yoyogames/gamemaker-manual/blob/develop/Manual/contents/GameMaker_Language/GML_Reference/Debugging/exception_unhandled_handler.htm)) | The game always closes afterward and can draw nothing in that function |
| **LÖVE** | Your own `love.errorhandler(msg)`, from 11.0 ([wiki](https://www.love2d.org/wiki/love.errorhandler)) | In 11.5 it is empty until you set it, and LÖVE's own error screen is `love.errhand`, so call that one after saving. An error inside it closes the game at once. LÖVE cannot draw broken UTF-8 |
| **Ren'Py** | `config.exception_handler` gets a short and a full call list ([settings](https://www.renpy.org/doc/html/config.html)). An uncaught error also makes a save in slots `_tracesave-1` to `_tracesave-10` | Those saves hold the player's choices. Do not send them without a clear yes |
| **Defold** | At the next start, `crash.load_previous()` gives the last crash ([crash](https://www.defold.com/llms/apis/crash-lua/)) | It can be read only once, because reading deletes it. Script errors are a separate thing |
| **Web games** (Phaser, Three.js, Babylon.js, PlayCanvas, no engine) | Listen for both [`error`](https://developer.mozilla.org/en-US/docs/Web/API/Window/error_event) and [`unhandledrejection`](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event) on `window` | Keep each build's source maps private. Load the game's own files only after asking about the last crash. Game sites show the game inside a frame, where copying may be blocked, so also show the report as text the player can select. A closed or frozen tab reports nothing. Check what the game site allows a game to send |
| **Android, any engine** | Google Play Console shows crashes and freezes in [Android vitals](https://developer.android.com/games/optimize/vitals) | Upload the [symbols of every version](https://support.google.com/googleplay/android-developer/answer/9848633). Play may show the game to fewer people when over 1.09% of daily players see a crash, or 0.47% a freeze |

**Any other engine** (Bevy, MonoGame, Construct, GDevelop, RPG Maker, Twine or one not listed): not checked by HeyGM. Search its own manual for "unhandled error", "crash" and "log file". If there is nothing, use the "running" file from the skill and ask players to send the engine's log.

## If the person picks a service

Its game kit decides what is sent. Before the first public build:
- Find the setting that waits for the player's yes. In Sentry's Unreal kit it is [`bRequireUserConsent`](https://docs.sentry.io/platforms/unreal/configuration/options/).
- Keep "send personal details" off, and clean the message before sending. In Sentry's Godot kit that is [`before_send`](https://docs.sentry.io/platforms/godot/configuration/options/).
- Look at one real report in the service, and read every field in it.
- The key inside the game can be read by anyone, so anyone can send fake reports with it. Never put a secret key in the game.
