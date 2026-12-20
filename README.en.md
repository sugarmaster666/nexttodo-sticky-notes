# Sticky Notes

Jot down quick thoughts that aren't tasks: a plain-text note wall, coloured by tag, with search, pinning and archiving. Everything you write syncs with your own account.

Unlike tasks, a note has no due date or done state and never shows up in Next or the calendar. It just catches what flashes through your head.

## How to use

- In NextTodo, open Settings → Plugins → Add plugin and enter `sugarmaster666/nexttodo-sticky-notes`; or download `plugin.zip` from a Release and install it from a file. Once installed, "Notes" appears in the desktop sidebar and before "Settings" in the phone's bottom bar.
- Tap **+** at the bottom right to create a note; what you type is saved automatically. An empty note is not kept when you go back.
- Tap the tag icon at the top right (or "+ Tags" at the end of the tag row) to create a tag and pick its colour. A note with a tag gets a card tinted in that colour. Each note has one tag, which you can change at the top of the editor.
- The top of the page filters by tag and searches note text and tag names. Cards are ordered with pinned notes first, then the most recently changed.
- In a note, the flag at the top right pins it, and **…** archives it, copies its text, or moves it to Trash. Archive and Trash are in the **…** menu of the main page; notes in Trash can be restored, deleted permanently, or all emptied at once.
- On the Next page, a "Quick note" panel takes a line of text and a tag, and saves it straight to the wall. Up to three pinned notes are shown below it. Ctrl/⌘ + Enter saves from the panel; Enter makes a new line.
- The **…** menu of the main page exports everything to a JSON file and merges an exported JSON file back in. Export first if you want a copy before removing the plugin.
- Notes and tags live in the plugin's own synced data: phones and computers signed in to the same NextTodo account see the same notes once they install the same plugin. In local mode they stay on this device only.

## Data and limits

- Notes are plain text; images and attachments are not supported.
- All of the plugin's data together can be at most 1 MB (check **… → Storage used**), and one note can be at most 100,000 characters.
- Writes are limited to 60 a minute; autosave is debounced. Importing many notes may stop with "Some notes were left" — wait a minute and import again; notes already imported are not duplicated.

## Permissions

None. The plugin uses only its own storage and never reads or changes tasks or folders in NextTodo.
