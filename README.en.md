# Sticky Notes

Jot down quick thoughts that aren't tasks: a plain-text note wall, coloured by tag, with search, pinning and archiving. Everything you write syncs with your own account.

Unlike tasks, a note has no due date or done state and never shows up in Next or the calendar. It just catches what flashes through your head.

## How to use

- In NextTodo, open Settings → Plugins → Add plugin and enter `sugarmaster666/nexttodo-sticky-notes`; or download `plugin.zip` from a Release and install it from a file. Once installed, "Notes" appears in the desktop sidebar and before "Settings" in the phone's bottom bar.
- Tap **+** at the bottom right to create a note; what you type is saved automatically. An empty note is not kept when you go back.
- The top of a note has an optional title field. Without a title, the first line of the body is used as the card's title; with one, the card shows both the title and a preview of the body. A note with only a title and no body is saved too.
- Opening a note shows its title and then its items one by one, separated by thin lines, like a ColorNote text note, on NextTodo's default paper background. The **…** at the end of each item edits, copies or deletes that item. Tap the pencil at the top right to edit: each item has a drag handle on the left, its text in the middle and a delete button on the right; "Add item" at the top adds one, and the check at the top right finishes editing. Tapping the pencil does not raise the keyboard by itself; tap an item to start typing. While editing, the tag row, time line and footer are hidden to leave room for the items.
- Reordering happens in editing mode: press the handle on the left and drag up or down right away, no waiting for a long press. The item follows your finger or pointer while the other items slide aside, and the list scrolls when you drag near its top or bottom. Arrow Up and Arrow Down on a focused handle move it too. The **…** menu in view mode no longer has move up or move down.
- Tapping **+** asks which kind of note to make: an **Entry note** keeps one item per line and supports press-and-drag reordering; a **Free note** is one free-flowing piece of text that wraps and is not split into items, for jotting down odds and ends. The **…** menu of a note can turn it into the other kind; older notes open as entry notes. The quick note in the Next page panel is saved as a free note.
- Every item is Markdown, written as in a NextTodo task's description: headings, bold, italic, links, code, quotes, bulleted and numbered lists, and checkboxes. In view mode it is rendered, and checkboxes can be ticked directly. In editing mode the toolbar at the bottom has, from left to right: checkbox, bulleted list, numbered list, outdent, indent and undo, working on the item being edited. Pressing Enter in a checkbox or list item starts the next item automatically (numbered lists count up); Enter on an empty item leaves the list, and Shift + Enter starts a plain item without a list prefix. One item is one line; long text wraps, and empty items are dropped when editing finishes.
- Tap the tag icon at the top right (or "+ Tags" at the end of the tag row) to create a tag and pick its colour. A note with a tag gets a card tinted in that colour. Each note has one tag, which you can change at the top of the note.
- Opening the tag sheet does not preselect a colour or raise the keyboard: pick a colour first, then tap the name field to type. Enter or Add saves the tag and stays on the tag sheet with the form cleared (it does not start another name). The list below shows every saved tag and scrolls when there are many. Tag names are compared ignoring case, full-width forms and extra spaces, so duplicates are refused; same-name tags already in older data are merged on load.
- The top of the page filters by tag and searches note text and tag names; the sort button at the top right orders the wall by modified time, created time or tag colour (pinned notes stay first in the wall). By default cards are ordered with pinned notes first, then the most recently changed. Cards in the wall have a fixed height and show only the modified time at the bottom, with the tag and Pinned mark at the bottom right. In an opened note, the top shows only the modified time, while the created time sits at the bottom on the same line as the character count.
- Multi-select: hold a card in the wall, or tap **… → Select** at the top right, then tap cards to choose them. The top can select all, and the bottom can pin/unpin, tag, archive/unarchive, move to trash, restore or delete permanently for all chosen notes. Archive and Trash offer their matching actions.
- In a note, the labelled Pin button at the top right keeps it at the top of the list (it reads Pinned once pinned), and **…** archives the whole note, copies it, or moves it to Trash. Archive and Trash are in the **…** menu of the main page; notes in Trash can be restored, deleted permanently, or all emptied at once.
- On the Next page, a "Quick note" panel takes a line of text and a tag, and saves it straight to the wall. Up to three pinned notes are shown below it. Ctrl/⌘ + Enter saves from the panel; Enter makes a new line.
- The **…** menu of the main page exports everything to a JSON file and merges an exported JSON file back in. Export first if you want a copy before removing the plugin.
- While the keyboard is open on a note page (entry and free notes alike), the bottom format toolbar still comes up with the keyboard, but it is now a shorter row (38px buttons) to take as little room as possible. The **+** button hides while searching the list.
- The undo button at the bottom of the editor (a left-turning arrow) undoes both toolbar changes and typing; it turns grey when there is nothing left to undo.
- Notes and tags live in the plugin's own synced data: phones and computers signed in to the same NextTodo account see the same notes once they install the same plugin. In local mode they stay on this device only.

## Data and limits

- Notes are plain text; images and attachments are not supported.
- Note bodies are Markdown source; cards in the note wall render a Markdown preview (the first few items), while plain-text summaries in cards and the Next page panel strip the Markdown marks. Plain items of entry notes get a bullet in the card preview (items that already have an ordered list, unordered list or checkbox keep their own marker); when a note mixes checkboxes or an ordered list with plain items, the plain items go into their own list so the checklist style cannot hide their bullets. Free notes get no bullets, so the two kinds are easy to tell apart in the wall.
- All of the plugin's data together can be at most 1 MB (check **… → Storage used**), and one note can be at most 100,000 characters.
- Writes are limited to 60 a minute; autosave is debounced. Importing many notes may stop with "Some notes were left" — wait a minute and import again; notes already imported are not duplicated.

## Permissions

None. The plugin uses only its own storage and never reads or changes tasks or folders in NextTodo.
