import type { LimitEntry } from "./limits.ts";

const physical = (way: string): LimitEntry => ({ rests: "physical limit", way });

/** The limits of the game screens and the game's files: a part of `LIMITS` (`limits-ledger.ts`). */
export const GAME_LIMITS: Record<string, Record<string, LimitEntry>> = {
  "src/core/gameAssets/assetFacts.ts": {
    PIXELS_READ_MAX: physical(
      "past 40 million pixels only the header is read, and the check says the pixels were not; the helper splits the sheet or looks at it",
    ),
  },
  "src/core/gameAssets/checks.ts": {
    ASSET_BYTES_MAX: physical(
      "the command reads each file whole in one process; past 256 MB it refuses, saying so, and the helper shrinks or splits the file",
    ),
  },
  "src/core/gameAssets/lineup.ts": {
    LINEUP_MAX: physical(
      "past 40 sprites one sheet no longer fits a card at play size; it refuses, saying so, and the helper draws one family at a time",
    ),
  },
  "src/core/gameAssets/packs.ts": {
    PACK_FILES_MAX: physical(
      "past 20,000 files one scan would run out of the command's time; it refuses, saying so, and the helper scans one folder inside at a time",
    ),
  },
  // The review trial's old save test (docs/review-trial.md), which only takes notes.
  "src/core/factory/oldSave.ts": {
    MAX_BYTES: physical(
      "each test writes two whole copies of the game to the disk; past 200 MB a version is not copied, and the note says the old save could not be told",
    ),
    MAX_MS: physical(
      "the test holds the one hidden page for at most 3 minutes; it stops then, and the note says the old save could not be told",
    ),
    MAX_PLAN_MS: physical(
      "three visits must fit in those 3 minutes; a play plan longer than 30 seconds is not played, and the game is only watched",
    ),
  },
  // The game's saved answers and pictures (docs/game-path.md); the answers cross
  // to the window whole on every read.
  "src/core/game/gameNotebook.ts": {
    PAGE_MAX_BYTES: physical(
      "a page over 256 KiB is not read or written over, and the answer says so; a full page the app writes is far smaller, so the person takes out what was added by hand",
    ),
  },
  "src/shared/game/notebook.ts": {
    GAME_NOTEBOOK_LIMITS: physical(
      "a write past a size is refused with what passes: merge facts that say one thing, or start another area",
    ),
  },
  "src/core/game/gamePaths.ts": {
    JOURNEY_MAX_BYTES: physical(
      "a journey.json over 1 MiB is not read; the answers the screen saves take a few kilobytes, so the person takes out what was added by hand",
    ),
    PLAYERS_MAX_BYTES: physical(
      "a players.json over 16 MiB is not read or written over, and the page says so; 300 full notes are smaller, so the person takes out what was added by hand",
    ),
    SHOWN_MAX_BYTES: physical(
      "a picture over 8 MiB is kept and named but not drawn small on the screen, since its bytes cross to the window whole",
    ),
  },
  "src/core/game/artFolder.ts": {
    NAMES_MAX: physical(
      "one message names 80 files spread over the folder and counts the rest; the person picks a folder inside for a closer look",
    ),
    PICTURES_MAX: physical(
      "one message carries 8 pictures spread over the folder and names the others; the person adds any other to a message",
    ),
    OPENED_MAX: physical(
      "past 24 pictures opened the message carries those that fit, perhaps none, and still names the files; the person adds a smaller one",
    ),
    PICTURE_MAX_BYTES: physical(
      "a picture over 2 MiB is named and not carried, so 8 fit the 25 MB of one message; the person adds it to a message",
    ),
    SIDE_MAX: physical(
      "a picture with a side over 4,096 pixels is named and not carried, since a provider refuses the whole message over a larger one; a helper splits it",
    ),
    SEEN_MAX: physical(
      "past 5,000 entries the count stops, so a whole disk picked by mistake is not walked; the person picks a folder inside",
    ),
  },
  "src/core/game/gameHistory.ts": {
    FILE_MAX_BYTES: physical(
      "a file over 100 MiB is left out of the history the app keeps for a brought game, since GitHub refuses a larger one; it stays in the folder, and git add --force saves it",
    ),
  },
  "src/core/game/gamePlay.ts": {
    MAP_MAX_BYTES: physical(
      "a game map over 256 KiB is not read for its start command; the helper keeps the map short, or the game's own page opens",
    ),
  },
  "src/shared/game/answers.ts": {
    GAME_LANGUAGES_MAX: physical(
      "the 61st language is refused; the person names the rest to the GM, who can write them in the game's own pages",
    ),
    GAME_PITCH_MAX: physical(
      "the field stops taking letters; the person writes the longer idea in the game's own pages or tells the GM",
    ),
  },
  "src/shared/game/players.ts": {
    PLAYER_NOTES_MAX: physical(
      "the 301st note is refused in words and none of that paste is added, since the notes cross to the window whole; the person adds fewer, or hands the rest to the GM",
    ),
    NOTE_ABOUT_MAX: physical(
      "a gathered note's few words end with an ellipsis; its links open the players' own words",
    ),
    NOTE_PLACES_MAX: physical(
      "a game reads 12 places at most, so a note seldom meets it; players from a 13th are counted with the last place",
    ),
  },
  "src/shared/game/playerPlaces.ts": {
    PLAYER_PLACES_MAX: physical(
      "Add stops at the 12th place, since one gathering reads them all in turn; the person removes one first",
    ),
  },
  "src/core/game/playerMail.ts": {
    COUNTED_MAX: physical(
      "past 500 remembered players on one note the oldest is let go, so one who writes again may count twice; the file on disk stays small",
    ),
    PASSED_MAX: physical(
      "past 5,000 handled items of one place the oldest is let go; its cursor has moved on by then, so nothing is read again",
    ),
    PROBLEM_MAX: physical(
      "the reason a place gave ends with an ellipsis on the page; the person presses Gather now to meet it again",
    ),
  },
  "src/core/game/playerSort.ts": {
    WORDS_MAX: physical(
      "the model reads the first 1,500 characters of one message, so one player cannot fill the turn; the note's link opens the whole message",
    ),
    LIST_MAX: physical(
      "the model reads the first 24,000 characters of a crash tool's list, so it fits one turn; crashes further down stay in the crash tool itself, where the person opens them",
    ),
    TITLE_MAX: physical("a note's title ends with an ellipsis; its links open the players' own words"),
    FRAME_MAX: physical(
      "a crash's code line is kept to 100 characters, enough to tell two crashes apart; the crash tool holds the whole trace",
    ),
  },
  "src/core/factory/gameJudge.ts": {
    SHOWS_MAX: physical(
      "what shows a broken line is cut to 300 characters on the card; the version's own changes hold the rest",
    ),
  },
  "src/shared/game/path.ts": {
    GAME_FILE_MAX_BYTES: physical(
      "a file over 50 MiB is refused in words; the person adds a smaller copy",
    ),
    GAME_PICTURES_MAX: physical(
      "the 41st picture is refused in words; the person removes one, or keeps the rest in the game's own folder",
    ),
    GAME_NAME_MAX: physical("a longer name is refused; the person shortens it"),
  },
  "src/core/game/gameEditors.ts": {
    PICTURE_MAX_BYTES: physical(
      "a record whose picture is larger shows without it; the person points the record at a smaller picture",
    ),
  },
  "src/shared/editors/editor.ts": {
    EDITOR_FILE_MAX_BYTES: physical(
      "the editor says its file cannot be read and offers Ask the GM to fix it; the helper splits it into two editors",
    ),
    EDITOR_DATA_MAX_BYTES: physical(
      "the editor names the game file it cannot read and offers Ask the GM to fix it; the helper splits that file",
    ),
  },
  "src/shared/editors/changes.ts": {
    LINES_MAX: physical(
      "the notice says how many more changes there are, and the helper reads the game's file for them",
    ),
    VALUE_MAX: physical(
      "a longer value is shown cut, and the helper reads the game's file for the whole",
    ),
    NAMES_MAX: physical(
      "a new property's line names the first ones, and the helper reads the game's file for the rest",
    ),
  },
};
