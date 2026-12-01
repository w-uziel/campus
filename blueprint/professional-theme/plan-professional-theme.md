# Professional Theme

## Overview

- Add Professional as an optional visual style while keeping Sketch as the default.
- Treat visual style and System/Light/Dark color preference as independent settings.
- Blend a modern academic portal with a minimal productivity interface.
- Restyle the complete application without restructuring pages or changing product behavior.
- Keep the experience desktop-first for viewports of 1024px and wider.

## Expected behavior

- Users can choose Sketch or Professional from Settings, and the selected style persists until changed.
- New users and users without a saved style continue to receive Sketch.
- Professional works with System, Light, and Dark appearances.
- Switching styles updates every route, dashboard widget, popover, form, calendar, and course view consistently.
- Professional uses a clean sans-serif family, flat surfaces, fine dividers, grayscale foundations, and an academic-navy accent.
- Restrained red, green, and amber remain available for meaningful warning, success, and urgency states.
- Marker lettering, double-stroked icons, doodles, ink marks, irregular contours, rotations, offset shadows, and decorative animation do not appear in Professional.
- Interactions and state changes feel immediate and snappy, without ornamental transitions.
- Existing navigation, filtering, dashboard customization, persistence, assignment workflows, notifications, calendars, and demo behavior remain unchanged.
- Returning to Sketch restores its current personality and effects without losing the selected color preference.

## Changes

- Introduce a persisted visual-style preference that defaults safely to Sketch and remains separate from the existing color-mode preference.
- Add a visual-style control to Settings while retaining the current System/Light/Dark appearance control.
- Define complete Professional light and dark palettes using neutral surfaces, academic navy, accessible text contrast, and restrained semantic colors.
- Add a Professional typography, spacing, border, focus, control, and surface language that works within the existing layouts.
- Provide clean Professional icon presentation wherever the current interface uses sketch artwork.
- Suppress all sketch-only decorative layers and expressive effects while Professional is active.
- Replace animated or irregular Professional states with immediate, precise hover, focus, open, selected, disabled, and drag feedback.
- Apply the style across the application shell, dashboard, courses, assignments, calendars, grades, notifications, settings, overlays, empty states, and error states.
- Preserve existing content hierarchy, route structure, responsive baseline, accessibility semantics, and functional state behavior.
- Verify both visual styles across all three appearance preferences, including reloads, system-theme changes, cross-tab persistence, and reduced-motion environments.
- Resolve the remaining presentation choices before implementation: information density, replacement icon style, whether playful copy changes in Professional, and the Settings selector format.
