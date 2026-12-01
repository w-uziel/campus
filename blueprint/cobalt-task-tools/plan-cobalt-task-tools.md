# Overview

* Bring Cobalt’s capabilities into Schoolview, combining the strongest parts of both where they overlap.
* Start with task creation, personal edits, tags, Eisenhower priorities, quick-add, and bulk actions.
* Preserve Schoolview’s existing design, navigation, themes, grade planning, materials, and unrelated work.
* Keep this phase local to the current demo experience; live Schoology integration and assignment submission are separate work.
* Retain the broader feature roadmap: focus/Pomodoro with music, bookmarks, translation, reminders, cosmetic rewards, account preferences, and calendar improvements. Their details remain for later planning.

# Expected behavior

* Personal tasks appear alongside school assignments and tests. They support a title, notes, optional course and due date/time, multiple tags, urgency, importance, and task/test type.
* Quick-add recognizes dates, course names, and tags. A preview shows the interpretation before saving; ambiguous input remains editable.
* Personal title, date, and course edits to school assignments are overrides. Original values remain available for reference and reset; earned grades remain read-only.
* Tags replace folders. An item can belong to multiple tags; opening any tag shows its active tasks and tests, with archived items available separately.
* Tags have names and user-chosen colors. Deleting a tag removes its associations and preserves every item.
* Urgency and importance are independent choices. Until both are selected, an item remains in an Unclassified area.
* Once selected, either choice can be replaced but cannot be cleared. Existing items begin without invented classifications.
* Existing assignment lists gain priority labels and filters, plus an optional four-quadrant Eisenhower view. Dragging an item into a quadrant explicitly sets both choices; equivalent controls support keyboard and touch use.
* Suggest urgent only for items with no urgency choice whose timed deadline is overdue or within 36 hours. Settings allow changing the threshold. Ignore date-only and absent deadlines for suggestions.
* Suggestions never apply automatically. The user must press a button to accept one, or choose urgency manually. Existing choices are not challenged by new suggestions.
* Bulk actions complete, restore, dismiss, add/remove tags, change course, set urgency/importance, and set one shared due date. Completion remains personal planning, distinct from submission.
* Personal tasks and overrides persist across reloads. Existing saved progress, preferences, and grade scenarios remain intact.

# Changes

* Extend the existing assignment experience with personal-task creation and editing, while allowing items without a course or deadline.
* Keep original academic records separate from personal edits and organizational metadata; resetting overrides must not erase tags or unrelated planning choices.
* Add shared tag management and tag views within Schoolview’s existing navigation conventions; preserve current course and status filters.
* Add urgency/importance controls, the Unclassified area, matrix view, explicit suggestion buttons, and the configurable urgency threshold.
* Add quick-add interpretation and preview, selection controls, and the agreed bulk actions. Preview shared date changes before applying them.
* Carry the same personal titles, dates, tags, and completion state consistently across lists, detail pages, dashboard, calendars, search, and course views; keep recorded grade displays tied to their original source records.
* Introduce persistence that preserves existing saved data and leaves original records recoverable. Check reload behavior, invalid saved data, and unavailable storage.
* Deliver in working increments: personal items and overrides; tags; Eisenhower controls and suggestions; matrix dragging; quick-add and bulk actions.
* Verify mixed personal/school items, multi-tag membership and deletion, original-value reset, archived tag views, priority replacement, explicit suggestion acceptance, date-only exclusion, the 36-hour boundary, timezone handling, keyboard access, and all existing visual themes. Run appropriate existing grade and application checks before calling implementation complete.
* Review each later Cobalt feature against Schoolview’s existing equivalent before expanding scope. Do not treat Cobalt’s unverified backend behavior as an implementation specification.
