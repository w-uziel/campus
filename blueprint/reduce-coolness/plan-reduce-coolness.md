# Overview

* Add a “Reduce coolness” setting with Alive, Muted, and Dead levels.
* Default to Alive; effects follow Campus’s selection instead of the device’s reduced motion preference.
* Place the control on the Settings page, reached through the existing header settings icon.
* Keep motion preferences separate from visual style and color mode.

# Expected behavior

* Alive retains the current effects for the selected visual style; Professional keeps its existing quiet presentation.
* Muted removes decorative movement, looping effects, and moving entrances while keeping subtle fades and color changes.
* Dead removes all animations and transitions; feedback appears immediately.
* Muted and Dead hide decorative doodles and margin notes.
* Changes take effect immediately throughout Campus.
* Follow the existing appearance preference pattern: remember the choice locally across reloads and synchronize it across tabs.
* Reset demo data preserves the coolness preference, as it does other appearance settings.

# Changes

* Add an Alive / Muted / Dead selector labeled “Reduce coolness” beside existing appearance controls.
* Apply the selected level from the first page display and on subsequent navigation.
* Make page entrances, hover effects, decorative loops, completion marks, grade changes, and theme changes follow the selected level.
* Update assignment dismissal and course reordering to follow the same preference as other effects.
* Replace automatic device reduced motion overrides with the explicit Campus preference.
* Verify all levels in Sketch and Professional, light and dark, including reloads, tab synchronization, and a device set to reduce motion.
* Muted assignment dismissal uses a brief fade without scratching or sliding; Dead dismisses immediately.
* Muted and Dead keep hover feedback stationary and retain course dragging without settling animations.
