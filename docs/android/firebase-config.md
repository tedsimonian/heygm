# The Android app's Firebase config

Card alerts (`docs/android.md`, "Card alerts") need a Firebase project, and HeyGM has none yet.
The original project's config, with its Google API key, is not in this repository.
The alerts' relay has no address either (`PHONE_PUSH_RELAY` ends in `.invalid`), so no alert could arrive with that config.

Without one, `CardAlerts` finds no Firebase app and calls alerts not available: the app runs, never asks about them and starts no FCM.
Settings then says that alerts need Google Play services, which is the only reason it knows.

Turning alerts on takes HeyGM's own relay and its own Firebase project.
The release build then writes that project's `google_app_id`,
`gcm_defaultSenderId`,
`project_id` and `google_api_key` into `res/values/firebase.xml` from GitHub's secrets,
as the google-services plugin would,
and the file stays out of git (`docs/testing/made-up-keys.md`).
The project's API key is restricted to the Firebase Installations and FCM registration APIs,
and to the app's package with the committed debug keystore's certificate (`android/app/debug.keystore`) and each certificate Play App Signing lists (`docs/android.md`,
"The one-time Play setup",
step 7).
A build signed under any other certificate gets no FCM token.
