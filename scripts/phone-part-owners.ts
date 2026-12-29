import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PHONE_WORDS_FIXTURE } from "./generate-messages.ts";
import { PHONE_PARTS } from "./phone-test-plan.ts";

// The approved phone-check cuts: explicit ownership for production files; new files
// must acquire owners rather than silently dropping out of branch coverage.
const ALL = PHONE_PARTS.map(({ name }) => name);
const family = (name: string) => ALL.filter((part) => part.split("-")[0] === name);
// The parts whose journeys open Settings and read what it draws (scripts/phone-owner-witnesses.ts finds the rest of a
// page's readers); Settings opens on a press, so its sheet is no part's launch path.
const SETTINGS = [
  "join-read", "join-activity", "join-away", "talk-drafts", "cards-swipe", "google", "settings-pages", "languages",
  "sample", "panels", "fold", "take-over", "move-reach", "push", "homes", "tailscale", "talk-compose", "rest",
];
const GROUPS: { parts: readonly string[]; files: readonly string[] }[] = [
  // The launch path: what every part builds, signs, starts and draws from launch through joining to Home's first card,
  // and the session it reads through. A file whose code runs only after a press, or only in one feature, names the
  // parts that drive it instead, and a break a part at distance 2 misses surfaces at the phone release's whole run.
  { parts: ALL, files: [
    "ios/HeyGM/HeyGM.xcodeproj/project.pbxproj",
    "ios/HeyGM/HeyGM.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved",
    "ios/HeyGM/HeyGM.xcodeproj/xcshareddata/xcschemes/HeyGM.xcscheme",
    "ios/HeyGM/HeyGMApp/Assets.xcassets/Contents.json",
    "ios/HeyGM/HeyGMApp/Assets.xcassets/LaunchBackground.colorset/Contents.json",
    "ios/HeyGM/HeyGMApp/Fonts/JetBrainsMono.ttf",
    "ios/HeyGM/HeyGMApp/Fonts/SpaceGrotesk.ttf",
    "ios/HeyGM/HeyGMApp/HeyGMApp.swift",
    "ios/HeyGM/HeyGMApp/MessageComposer.swift",
    // What every part's message box, card field and steer box takes from the photo picker, and the photos waiting in it.
    "ios/HeyGM/HeyGMApp/PhonePhotoPicking.swift",
    "ios/HeyGM/HeyGMApp/PhoneWaitingPhotos.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhonePictureBudget.swift",
    "ios/HeyGM/HeyGMApp/PhoneConversationSheet.swift",
    // The rows under the captain's words in the conversation every part's strip opens, and on its cards.
    "ios/HeyGM/HeyGMApp/PhoneSentRows.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSent.swift",
    // The conversation's rounds every part's strip reads (ReadOnlySession.swift).
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneConversation.swift",
    // Which newest message the revert icon and Edit may name on every part's strip (MessageComposer.swift).
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTakeBack.swift",
    "ios/HeyGM/HeyGMKit/Sources/CLibtailscale/include/tailscale.h",
    "ios/HeyGM/HeyGMKit/Sources/CLibtailscale/shim.c",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTailscale.swift",
    // What the phone tells its computer of its Tailscale, which every part's welcome starts.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTailscaleReport.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/ReadOnlySession+Dial.swift",
    "ios/HeyGM/HeyGMApp/LibtailscaleBackend.swift",
    "ios/HeyGM/HeyGMApp/PhoneAppearance.swift",
    // INF-6888's part 3: the chosen color theme every part's window carries.
    "ios/HeyGM/HeyGMApp/PhoneColorTheme.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneColorThemes.generated.swift",
    // The person's own themes the computer sends, kept for Yours, and the rule cards and panels draw them with.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneOwnThemes.swift",
    "ios/HeyGM/CardRuntime/themeRule.ts",
    "ios/HeyGM/HeyGMApp/PhoneCardBodies.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardRow.swift",
    // INF-5408: how far and after what rest a finger went on the card row and the deck (PhoneCardRow.swift).
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTouchTrail.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardDeck.swift",
    // The Maximize card control in every card head beside a side panel (PhoneCardHead.swift).
    "ios/HeyGM/HeyGMApp/PhoneCardSize.swift",
    // Report in every card head and on every part's strip reply, its sheet, and what it asks the computer through the
    // session (PhoneCardHead.swift, MessageComposer.swift).
    "ios/HeyGM/HeyGMApp/PhoneReportSheet.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneReport.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardWords.generated.swift",
    "ios/HeyGM/HeyGMApp/PhoneCards.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardPane.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardHead.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardDesk.swift",
    // The timed run's readings, which only its own switch starts (HeyGMApp.swift).
    "ios/HeyGM/HeyGMApp/PhoneHoldProbe.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardSignals.swift",
    // The stage pager's count menu and page chords on Home's first card (PhoneCards.swift).
    "ios/HeyGM/HeyGMApp/PhonePagerControls.swift",
    // Whose pull request a card is about, on the head's first line under the bar, and the question before Review
    // carefully on it (PhoneCardParts.swift, PhoneCardFoot.swift).
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTheirs.swift",
    "ios/HeyGM/HeyGMApp/PhoneStageGreeting.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardFoot.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardSections.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardActions.swift",
    // A bring card's tick rows sit on every card's face beside its buttons (PhoneCardFoot.swift).
    "ios/HeyGM/HeyGMApp/PhoneCardBring.swift",
    "ios/HeyGM/HeyGMApp/PhoneFont.swift",
    // The computer's own update under every part's message box and in Settings (MessageComposer.swift).
    "ios/HeyGM/HeyGMApp/PhoneHomeUpdateViews.swift",
    "ios/HeyGM/HeyGMApp/PhoneModel.swift",
    // INF-5265: the kept computers every part's model restores.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneKeptMacs.swift",
    // Home's pages and the one-row bar every tab and sheet asks for (PhoneWorkspace.swift, PhoneStyle.swift).
    "ios/HeyGM/HeyGMApp/PhonePages.swift",
    // The rule that steps Home's bar and bottom row aside while a card is read, which every part's Home and Panels follow.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneChrome.swift",
    // What the workspace tells that rule (PhoneWorkspace.swift).
    "ios/HeyGM/HeyGMApp/PhoneChromeSignals.swift",
    // The Apple Pencil watch and placement under every part's Home and message box (PhoneWorkspace.swift).
    "ios/HeyGM/HeyGMApp/PhonePencilWatch.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhonePencil.swift",
    // INF-2820 piece 2: Filter in every part's top bar, and the focus every tab and the crew read.
    "ios/HeyGM/HeyGMApp/PhoneProjectFilter.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneProjectFocus.swift",
    // INF-8811: what the bar, Home and the Filter read of the board, which every part's Home draws.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneHomeReadings.swift",
    "ios/HeyGM/HeyGMApp/PhoneQuestionBubble.swift",
    "ios/HeyGM/HeyGMApp/PhoneStyle.swift",
    "ios/HeyGM/HeyGMApp/PhoneSymbol.swift",
    "ios/HeyGM/HeyGMApp/PhoneTheme.generated.swift",
    "ios/HeyGM/HeyGMApp/PhoneWorkspace.swift",
    "ios/HeyGM/HeyGMKit/Package.resolved",
    "ios/HeyGM/HeyGMKit/Package.swift",
    // The version its hello tells its computer, which every part's connection says.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneAppVersion.swift",
    // The change names its computer's welcome lists, which the session reads at each welcome.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneChangeNames.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneContract.generated.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneDiagnostics.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneFirstRun.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneFormats.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneFrame.swift",
    // What the session every part connects through hears, shows and sends (ReadOnlySession.swift): Activity's lines,
    // a card's in-app notice, the connection's socket and the changes a reading-only phone still sends.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/ActivityLine.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneNotice.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneReadOnlyAsks.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSocket.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneHomeMove.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneHomeUpdate.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneIntents.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneLook.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSwipeToDecide.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCrewGrouping.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCardDeckOrder.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCardDraw.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCardWorded.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneMessages.generated.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneRecordRules.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneUpdate.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneWords.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/FollowReads.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/ReadOrder.generated.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/ReadOnlySession.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/ReadOnlySession+CardPresentation.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/ReadOnlySession+Changes.swift",
    // INF-5445 piece 2: every card's draft, which the session reads at each welcome and every card on Home writes.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCardDrafts.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneDraftSync.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/Resources/",
    // The last turn's whole-word cut, which every part's message box draws (MessageComposer.swift).
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/WholeWords.swift",
    "ios/HeyGM/Info.plist",
    "ios/HeyGM/PhoneLoadClock/PhoneOrbitPace.swift",
    "ios/HeyGM/PhoneLoadClock/PhoneWaitDeadline.swift",
    "ios/HeyGM/Simulator.entitlements",
    "ios/HeyGM/SimulatorTests.xcconfig",
    // INF-4794: the app's delegate owns the model every part drives, and its entitlements sign every build.
    "ios/HeyGM/HeyGMApp/PhonePushApp.swift",
    "ios/HeyGM/HeyGM.entitlements",
    // INF-7417: the Home Screen widget's record, which every connected window writes.
    "ios/HeyGM/HeyGMApp/PhoneGlanceWriter.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMGlance/",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneGlanceFacts.swift",
  ] },
  // What the build bundles and no part reads or draws: the license notices, the app icon, the archive's export
  // options and the Home Screen widget, which iOS draws outside the app. The smoke part's build catches a broken one.
  { parts: ["join-read"], files: [
    "ios/ExportOptions.plist",
    "ios/HeyGM/HeyGMApp/Assets.xcassets/AppIcon.appiconset/AppIcon.png",
    "ios/HeyGM/HeyGMApp/Assets.xcassets/AppIcon.appiconset/Contents.json",
    "ios/HeyGM/HeyGMApp/Fonts/Font-licenses.txt",
    "ios/HeyGM/HeyGMApp/Notices/",
    "ios/HeyGM/HeyGMWidget/",
    "ios/HeyGM/HeyGMWidget.entitlements",
    "ios/HeyGM/SimulatorWidget.entitlements",
    "ios/HeyGM/WidgetInfo.plist",
  ] },
  // Each language's InfoPlist.strings, the words of the permission prompts, and the Shortcuts actions'
  // Localizable.strings and AppShortcuts.strings, which iOS reads beside them. A journey presses a prompt's own
  // system button, never reads its words; the rest part runs the Shortcuts' app-hosted test and pictures the Face ID
  // prompt, and the smoke part's build compiles each file.
  { parts: ["join-read", "rest"], files: [
    "ios/HeyGM/HeyGMApp/ar.lproj/",
    "ios/HeyGM/HeyGMApp/cs.lproj/",
    "ios/HeyGM/HeyGMApp/de.lproj/",
    "ios/HeyGM/HeyGMApp/en.lproj/",
    "ios/HeyGM/HeyGMApp/es.lproj/",
    "ios/HeyGM/HeyGMApp/fr.lproj/",
    "ios/HeyGM/HeyGMApp/ja.lproj/",
    "ios/HeyGM/HeyGMApp/ko.lproj/",
    "ios/HeyGM/HeyGMApp/pl.lproj/",
    "ios/HeyGM/HeyGMApp/pt-BR.lproj/",
    "ios/HeyGM/HeyGMApp/ru.lproj/",
    "ios/HeyGM/HeyGMApp/vi.lproj/",
    "ios/HeyGM/HeyGMApp/zh-Hans.lproj/",
    "ios/HeyGM/HeyGMApp/zh-Hant.lproj/",
  ] },
  // Settings' sheet and its Theme tiles, drawn once a part presses Settings.
  { parts: SETTINGS, files: [
    "ios/HeyGM/HeyGMApp/PhoneSettingsSheet.swift",
    "ios/HeyGM/HeyGMApp/PhoneThemeTiles.swift",
  ] },
  // INF-4794: card pushes, their Settings row and the notification part that opens each one.
  { parts: family("push"), files: [
    "ios/HeyGM/HeyGMApp/PhonePushSection.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhonePush.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMPush/PhonePushSeal.swift",
    "ios/HeyGM/HeyGMNotifications.entitlements",
    "ios/HeyGM/HeyGMNotifications/NotificationService.swift",
    "ios/HeyGM/NotificationsInfo.plist",
    "ios/HeyGM/SimulatorNotifications.entitlements",
    "tests/helpers/phonePushRelay.ts",
  ] },
  // INF-5265: the kept computers, Settings' Your computer page that switches them and the second computer beside the test home.
  { parts: family("homes"), files: [
    "tests/helpers/phoneSecondHome.ts",
    "tests/helpers/phoneSecondHomeProcess.ts",
  ] },
  // INF-5608's plan, piece 2: the cards-carried part's card on the test home.
  { parts: ["cards-carried"], files: ["tests/helpers/phoneCarried.ts"] },
  // INF-1183: the Mac's own sshd beside the test home, which joining by address signs in to.
  { parts: ["address"], files: ["tests/helpers/phoneSsh.ts"] },
  // The made-up computer the first screen offers, which only the sample part opens.
  { parts: ["sample"], files: ["ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSample.swift"] },
  // INF-9620 part 2: embedded Tailscale UI section, build script, tests, and stand-in journey.
  { parts: ["tailscale"], files: [
    "ios/HeyGM/HeyGMApp/PhoneTailscaleSection.swift",
    "ios/HeyGM/HeyGMUITests/PhoneJourney+Tailscale.swift",
    "ios/HeyGM/HeyGMKit/Tests/HeyGMKitTests/PhoneTailscaleTests.swift",
    "scripts/build-phone-tailscale.sh",
  ] },
  // INF-7521's plan, parts 2 and 3: the sent-rows part's pictures and pastes on the test home.
  { parts: ["sent-rows"], files: ["tests/helpers/phoneSentRows.ts"] },
  // INF-2820 pieces 2 and 3: the project-filter parts' three projects on the test home, and south-pier's later cards.
  { parts: ["project-filter", "project-filter-cards"], files: ["tests/helpers/phoneProjectFilter.ts"] },
  // INF-7282's plan: the cards-secret-bring part's brings on the test home, and the rest part's Secrets approvals
  // journey's bring that gives a kept key to its program (part 2).
  { parts: ["cards-secret-bring", "rest"], files: ["tests/helpers/phoneSecretBrings.ts"] },
  // INF-7344: the tasks-rest part's resting tasks on the test home.
  { parts: ["tasks-rest"], files: ["tests/helpers/phoneTasksRest.ts"] },
  // INF-4541 and INF-7399: the new cards "N new" walks on the test home, in the pager ring and the new cards walk.
  { parts: ["cards-merge", "cards-new"], files: ["tests/helpers/phoneNewCards.ts"] },
  // INF-6865: the cards-revised-scroll part's long card on the test home.
  { parts: ["cards-revised-scroll"], files: ["tests/helpers/phoneRevisedCard.ts"] },
  // INF-7472: the scene-drift part's crew and cards on the test home.
  { parts: ["scene-drift"], files: ["tests/helpers/phoneSceneDrift.ts"] },
  // The cards-run part's automation run card on the test home.
  { parts: ["cards-run"], files: ["tests/helpers/phoneRunCard.ts"] },
  { parts: family("cards"), files: [
    "ios/HeyGM/CardRuntime/cardHost.ts",
    "ios/HeyGM/CardRuntime/sha256.ts",
    "ios/HeyGM/HeyGMApp/CardAssets/CardHost.generated.js",
    "ios/HeyGM/HeyGMApp/CardAssets/handjet-latin-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/handjet-latin.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/handjet-vietnamese.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/heygm-signs-dots.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/heygm-signs-shapes.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/heygm-signs.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-italic-cyrillic-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-italic-cyrillic.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-italic-greek.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-italic-latin-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-italic-latin.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-italic-signs.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-italic-vietnamese.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-normal-cyrillic-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-normal-cyrillic.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-normal-greek.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-normal-latin-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-normal-latin.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-normal-signs.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/jetbrainsmono-normal-vietnamese.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/onest-cyrillic-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/onest-cyrillic.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/onest-latin-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/onest-latin.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/onest-signs.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/onest-vietnamese.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/pixelifysans-cyrillic.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/pixelifysans-latin-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/pixelifysans-latin.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/spacegrotesk-latin-ext.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/spacegrotesk-latin.woff2",
    "ios/HeyGM/HeyGMApp/CardAssets/spacegrotesk-vietnamese.woff2",
    "ios/HeyGM/HeyGMApp/CardLogView.swift",
    "ios/HeyGM/HeyGMApp/CardMediaView.swift",
    "ios/HeyGM/HeyGMApp/CardWebView.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardCarry.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardNotes.swift",
    "ios/HeyGM/HeyGMApp/PhoneCardParts.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/CardValues.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCardDeparture.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneChoiceCarry.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneLinkedWords.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSecretAsk.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSecretBring.swift",
  ] },
  // INF-5531 piece 2: the reads a card's page and a panel's page run, and the test home's live card.
  { parts: [...family("cards"), ...family("panels")], files: ["ios/HeyGM/CardRuntime/phoneReads.ts"] },
  // INF-6926: the reveal that keeps a typing text box in view, in a card's body (the body-field part) and in a panel's
  // card on Home.
  { parts: [...family("cards"), ...family("panels"), "body-field"], files: ["ios/HeyGM/HeyGMApp/PhoneTypingWebView.swift"] },
  { parts: ["cards-reads"], files: ["tests/helpers/phoneCardReads.ts"] },
  // INF-14427's share-phones part: the test home's card to share and the person who votes on its link.
  { parts: ["cards-share"], files: [
    "tests/helpers/phoneShareCard.ts", "tests/helpers/shareViewer.ts",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCardLinks.swift",
    "ios/HeyGM/HeyGMApp/PhoneShareSheet.swift", "ios/HeyGM/HeyGMApp/PhoneLinkInputSheet.swift",
  ] },
  // The card menu and a shared card's count sit in every card's top bar.
  { parts: ["cards-share", "cards-top-bar"], files: ["ios/HeyGM/HeyGMApp/PhoneCardShare.swift"] },
  // A card's sound strip: the cards-media part plays, pauses and leaves a clip, and task-files plays one from a record.
  { parts: ["cards-media", "task-files"], files: ["ios/HeyGM/HeyGMApp/CardSoundStrip.swift"] },
  // INF-7850 part 2: a card's file rows and their Open, read, checks and copy, which the cards-files part opens and a
  // task record's Files tab (task-files) lists.
  { parts: ["cards-files", "task-files"], files: [
    "ios/HeyGM/HeyGMApp/PhoneCardFileRows.swift",
    "tests/helpers/phoneCardFiles.ts",
  ] },
  // The opening behind a card's file Open, which a task record's Files tab (task-files) also opens files through, and
  // which a panel's files.show reads and keeps its copy with.
  { parts: ["cards-files", "panels-files", "task-files"], files: [
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCardFiles.swift",
  ] },
  { parts: family("rest"), files: [
    "ios/HeyGM/HeyGMApp/CharacterCatalog.swift",
    "ios/HeyGM/HeyGMApp/CharacterCalm.swift",
    "ios/HeyGM/HeyGMApp/CharacterCinch.swift",
    "ios/HeyGM/HeyGMApp/CharacterDisplayClock.swift",
    "ios/HeyGM/HeyGMApp/CharacterFlicker.swift",
    "ios/HeyGM/HeyGMApp/CharacterFrameMetrics.swift",
    "ios/HeyGM/HeyGMApp/CharacterGarnish.swift",
    "ios/HeyGM/HeyGMApp/CharacterMachine.swift",
    "ios/HeyGM/HeyGMApp/CharacterMeteors.swift",
    "ios/HeyGM/HeyGMApp/CharacterReply.swift",
    "ios/HeyGM/HeyGMApp/CharacterSky.swift",
    "ios/HeyGM/HeyGMApp/CharacterSupernova.swift",
    "ios/HeyGM/HeyGMApp/CharacterWarp.swift",
    "ios/HeyGM/HeyGMApp/PenBatch.swift",
    "ios/HeyGM/HeyGMApp/PhoneCharacter.swift",
    "ios/HeyGM/HeyGMApp/PhoneCrewGroups.swift",
    "ios/HeyGM/HeyGMApp/PhoneCrewPainter.swift",
    "ios/HeyGM/HeyGMApp/PhoneCrewScene.swift",
    "ios/HeyGM/HeyGMApp/PhoneCrewSummary.swift",
    "ios/HeyGM/HeyGMApp/PhoneCrewWeb.swift",
    "ios/HeyGM/HeyGMApp/PhoneCrewWebPaint.swift",
    "ios/HeyGM/HeyGMApp/PhoneFixedStars.swift",
    "ios/HeyGM/HeyGMApp/PhoneFocusLight.swift",
    "ios/HeyGM/HeyGMApp/PhoneLargeFleet.swift",
    "ios/HeyGM/HeyGMApp/PhoneSceneCast.swift",
    "ios/HeyGM/HeyGMApp/PhoneSceneCompanions.swift",
    "ios/HeyGM/HeyGMApp/PhoneSceneData.generated.json",
    "ios/HeyGM/HeyGMApp/PhoneSceneRate.swift",
    "ios/HeyGM/HeyGMApp/PhoneSceneRenderer.swift",
    "ios/HeyGM/HeyGMApp/PhoneSceneRoster.swift",
    "ios/HeyGM/HeyGMApp/PhoneSceneSeats.swift",
    "ios/HeyGM/HeyGMApp/PhoneSceneTouches.swift",
    "ios/HeyGM/HeyGMApp/PhoneSceneViewport.swift",
    "ios/HeyGM/HeyGMApp/ScenePen.swift",
    "ios/HeyGM/HeyGMApp/ScenePenGPU.swift",
    "ios/HeyGM/HeyGMApp/ScenePenShaders.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSceneFacts.swift",
    // Secrets setup, exact approvals and damaged-key recovery, plus ApprovalKeyTests, run in rest.
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/ApprovalKey.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSecrets.swift",
    // INF-7418: the Shortcuts actions, which no journey drives; PhoneShortcutSendTests, app-hosted, runs in rest.
    "ios/HeyGM/HeyGMApp/PhoneShortcuts.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneShortcuts.swift",
  ] },
  { parts: family("join"), files: [
    "ios/HeyGM/HeyGMApp/CodeScanner.swift",
    "ios/HeyGM/HeyGMApp/NearbyComputers.swift",
    "ios/HeyGM/HeyGMApp/NearbyMacs.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/JoinLink.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/JoinText.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneIdentity.swift",
  ] },
  // INF-4207 piece 9: Take over on Settings' Your computer page, the link to a computer that keeps a copy and the test
  // home's computer that keeps a copy beside it; join-activity draws the page out of reach, without a copy kept.
  // INF-5265: the homes part lists the other kept computers on it and adds one; the sample part leaves the sample from it.
  { parts: [...family("take"), ...family("join"), ...family("homes"), ...family("move"), "sample"], files: [
    "ios/HeyGM/HeyGMApp/PhoneComputerPage.swift",
    "ios/HeyGM/HeyGMApp/PhoneTakeOverSection.swift",
  ] },
  // Outside request #386: a move's reach check answered from the phone, and Reach it at another address out of reach.
  { parts: family("move"), files: [
    "ios/HeyGM/HeyGMApp/PhoneReachAnother.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneMoveReach.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/ReadOnlySession+MoveReach.swift",
    "tests/helpers/phoneMoveReach.ts",
  ] },
  { parts: family("take"), files: [
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTakeOver.swift",
    "tests/helpers/phoneTakeOver.ts",
  ] },
  { parts: family("address"), files: [
    "ios/HeyGM/HeyGMApp/PhoneAddressSheet.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSSHKey.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/SSHJoin.swift",
  ] },
  { parts: [...family("keyboard"), "cards-top-bar"], files: [
    "ios/HeyGM/HeyGMApp/PhoneHideKeyboard.swift",
  ] },
  { parts: family("google"), files: [
    "ios/HeyGM/HeyGMApp/PhoneGoogleSection.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneGoogle.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSignInReturn.swift",
  ] },
  // INF-3830 pieces 2 and 3: the Panels tab, its frames and the panel order; a panel's title-row buttons and its cards on Home;
  // where a panel's point.openSettings opens Settings; the status mark by a panel's title. INF-2820 piece 2: the
  // project-filter part reads the phone's focus in a panel. The languages part opens the Batches panel and its card in
  // each language and reads their words, which the panel page takes from the language handed it at mount.
  { parts: [...family("panels"), "project-filter", "languages"], files: [
    "ios/HeyGM/CardRuntime/panelActions.ts",
    "ios/HeyGM/CardRuntime/panelHost.ts",
    "ios/HeyGM/HeyGMApp/CardAssets/PanelHost.generated.js",
    "ios/HeyGM/HeyGMApp/PanelWebView.swift",
    "ios/HeyGM/HeyGMApp/PhonePanelCardPane.swift",
    "ios/HeyGM/HeyGMApp/PhonePanelFileStrip.swift",
    "ios/HeyGM/HeyGMApp/PhonePanelStatusMark.swift",
    "ios/HeyGM/HeyGMApp/PhonePanels.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhonePanelCards.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhonePanelHold.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhonePanelStops.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhonePanels.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSettingsPlace.swift",
  ] },
  // INF-3563: the Settings list reads its five computer rows in the join-read part too, so what answers them is
  // both parts'; each page's own drawing is the settings part's.
  { parts: [...family("settings"), "join-read"], files: [
    "ios/HeyGM/HeyGMApp/SettingsWords.generated.js",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSettings.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneSettingsWords.swift",
  ] },
  { parts: family("settings"), files: [
    "ios/HeyGM/HeyGMApp/PhoneAutomationPage.swift",
    "ios/HeyGM/HeyGMApp/PhoneIntelligencePage.swift",
    "ios/HeyGM/HeyGMApp/PhoneProjectsPage.swift",
    "ios/HeyGM/HeyGMApp/PhoneRunbooksPage.swift",
    "ios/HeyGM/HeyGMApp/PhoneSettingsParts.swift",
    "ios/HeyGM/HeyGMApp/PhoneUsagePage.swift",
    "ios/HeyGM/SettingsRuntime/settingsWords.ts",
  ] },
  { parts: family("pick"), files: [
    "ios/HeyGM/HeyGMApp/PhoneMenuTapProbe.swift",
  ] },
  // The Files tab journey reads its own fixture, never the task list's.
  { parts: family("task").filter((part) => part !== "task-files"), files: ["tests/helpers/phoneTaskFixtures.ts"] },
  // INF-9315 part files-place-phone: a task record's Files tab and the list it draws. The same record's Timeline tab
  // is pictured and pressed there too.
  { parts: ["task-files"], files: [
    "ios/HeyGM/HeyGMApp/PhoneTaskFiles.swift",
    "ios/HeyGM/HeyGMApp/PhoneTaskTimeline.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTaskFilesList.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTaskTime.swift",
    "tests/helpers/phoneTaskFiles.ts",
  ] },
  { parts: [...family("talk"), "tasks-rest", ...family("task")], files: [
    "ios/HeyGM/HeyGMApp/PhoneTaskRecord.swift",
    "ios/HeyGM/HeyGMApp/PhoneTasks.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneRowMoves.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTaskFacts.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneTaskList.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneWork.swift",
  ] },
  { parts: ALL, files: [
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PinnedTransport.swift",
  ] },
  { parts: [...family("cards"), ...family("panels")], files: ["scripts/generate-phone-cards.ts"] },
  // The page behind a card's or a panel's frame in its color scheme.
  { parts: [...family("cards"), ...family("panels")], files: ["ios/HeyGM/CardRuntime/pageScheme.ts"] },
  // A held press: both the cards and panels parts draw pictures in frames that carry the rule, and both scroll their
  // frames natively under the watch that tells the frame a press moved.
  { parts: [...family("cards"), ...family("panels")], files: [
    "ios/HeyGM/CardRuntime/pressRule.ts",
    "ios/HeyGM/HeyGMApp/PressMoveWatch.swift",
  ] },
  // The device's Text Size on cards and panels: the cards and panels parts draw at it, and join-read checks a card
  // grows at iOS's largest standard size.
  { parts: [...family("cards"), ...family("panels"), "join-read"], files: [
    "ios/HeyGM/CardRuntime/textSize.ts",
    "ios/HeyGM/HeyGMApp/PhoneTextSize.swift",
  ] },
  // A call with the first mate: its sound, its controls, the stand-in voice the test home opens for it, and the
  // voice's moves through Home's cards and the record's tabs (PhoneCards.swift), which run only in a call.
  { parts: ["call"], files: [
    "ios/HeyGM/HeyGMApp/PhoneVoiceMoves.swift",
    "ios/HeyGM/HeyGMApp/PhoneCallSound.swift",
    "ios/HeyGM/HeyGMApp/PhoneCallViews.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCall.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCallSoundKeeper.swift",
    "ios/HeyGM/HeyGMKit/Sources/HeyGMKit/PhoneCallVoice.swift",
    "tests/helpers/phoneCall.ts",
    "tests/helpers/liveVoiceHome.ts",
    "src/core/call/voiceStandIn.ts",
  ] },
  { parts: family("settings"), files: ["scripts/generate-phone-settings.ts"] },
  // The test home's appearance commands sit with its settings seeds: the panels part turns the music on, and the
  // join-read part saves and removes an own theme (INF-7024).
  { parts: [...family("settings"), ...family("panels"), "join-read"], files: ["tests/helpers/phoneSettings.ts"] },
  // Every native gate runs the Swift package tests before its part. One smoke part owns their inputs; the weak-link
  // part's own package target (INF-4326) is its test code, read in affected-phone.
  { parts: ["join-read"], files: ["ios/HeyGM/HeyGMKit/Tests/HeyGMKitTests/"] },
  // The test phone's identity kept in memory is shared by the package tests and the weak-link part's target.
  { parts: ["join-read", "weak-link"], files: ["ios/HeyGM/HeyGMKit/Tests/PhoneTestIdentity/"] },
  // Parts whose journeys press or read another feature's views by their identifiers
  // (scripts/phone-owner-witnesses.ts): a finished recording and a message's removal, a computer's address, a note
  // over the keyboard, the crew scene and its first mate, Settings' computer, Google, push and Tailscale rows, a
  // task's record, and the Tasks list, its search and a minimized card.
  { parts: ["task-files", "talk-compose"], files: ["ios/HeyGM/HeyGMApp/CardMediaView.swift"] },
  { parts: ["move-reach"], files: ["ios/HeyGM/HeyGMApp/PhoneAddressSheet.swift"] },
  { parts: ["join-read", "talk-drafts", "cards-media", "talk-compose"], files: ["ios/HeyGM/HeyGMApp/PhoneCallViews.swift"] },
  { parts: ["keyboard-pinned", "keyboard-scrolling"], files: ["ios/HeyGM/HeyGMApp/PhoneCardNotes.swift"] },
  { parts: ["join-activity", "cards-merge", "scene-drift", "call", "talk-compose"], files: [
    "ios/HeyGM/HeyGMApp/PhoneCharacter.swift",
    "ios/HeyGM/HeyGMApp/PhoneCrewScene.swift",
  ] },
  { parts: ["talk-drafts", "panels"], files: ["ios/HeyGM/HeyGMApp/PhoneComputerPage.swift"] },
  { parts: ["join-read"], files: ["ios/HeyGM/HeyGMApp/PhoneGoogleSection.swift"] },
  { parts: ["homes"], files: ["ios/HeyGM/HeyGMApp/PhonePushSection.swift"] },
  { parts: ["join-read", "sample"], files: ["ios/HeyGM/HeyGMApp/PhoneTailscaleSection.swift"] },
  { parts: ["join-activity", "cards-merge", "panels", "rest"], files: ["ios/HeyGM/HeyGMApp/PhoneTaskRecord.swift"] },
  { parts: ["join-read", "join-activity", "cards-merge", "cards-media", "project-filter", "sample", "panels", "fold", "sent-rows", "rest"],
    files: ["ios/HeyGM/HeyGMApp/PhoneTasks.swift"] },
];
export const PART_OWNERS: Record<string, readonly string[]> = Object.fromEntries(
  ALL.map((part) => [part, GROUPS.filter((group) => group.parts.includes(part)).flatMap((group) => group.files)]),
);
// INF-16773's fix 2 (the captain's "a change to the words fixture runs the Swift word test alone, with no app build or
// simulator part"): a package test fixture no part reads, with the package tests (target/suite) that read it. A change to
// one reaches no part; with only generated files that reach no part beside it, a request runs only those tests, on a
// phone Mac (affected-phone's `packageTestsAlone`). Every other request's first job runs every package test.
export const PACKAGE_TEST_FIXTURES: Readonly<Record<string, readonly string[]>> = {
  [PHONE_WORDS_FIXTURE]: ["HeyGMKitTests/PhoneWordsTests"],
};
/** The fewest owners that make a file shared by nearly every part: an affected request runs PHONE_CORE_PARTS for it, not
 * each owner (DOP-535: on 400 requests, parts only such a file reached took 43% of the minutes and found no app bug). */
export const SHARED_FILE_OWNERS = 50;
export function phoneFileOwners(path: string): string[] {
  if (Object.hasOwn(PACKAGE_TEST_FIXTURES, path)) return [];
  return ALL.filter((part) => PART_OWNERS[part]!.some((owned) => owned.endsWith("/") ? path.startsWith(owned) : path === owned));
}
/** Test files are owned by their declaration consumers in affected-phone, never a broad app exemption. */
export function unownedPhoneFiles(paths: readonly string[]): string[] {
  return paths.filter((path) => path.startsWith("ios/") &&
    !/\/(?:HeyGMUITests|HeyGMTests|Tests)\//.test(path) && !phoneFileOwners(path).length);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const paths = execFileSync("git", ["ls-files", "-z", "--", "ios/"], { encoding: "utf8" }).split("\0").filter(Boolean);
  const missing = unownedPhoneFiles(paths);
  if (missing.length) { console.error(`Phone files need owning parts:\n${missing.join("\n")}`); process.exitCode = 1; }
}
