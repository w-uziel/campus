# Light Mode

## Overview

- Add a global light appearance without removing or weakening the existing dark appearance.
- Preserve Campus's handmade chalk-and-paper identity in both themes.
- Use a warm off-white paper palette with dark pencil-like ink for light mode.
- Follow the operating-system color preference until the user makes an explicit choice.
- Persist the appearance preference independently from assignments, notifications, and dashboard layout.
- Apply the resolved theme before first paint so reloads do not flash the wrong appearance.
- Expose a quick theme control beside the profile icon and a fuller Appearance control in Settings.
- Keep the work global across every existing route, popover, dashboard state, form control, and decorative layer.

## Expected behavior

- A first-time visitor sees the theme that matches `prefers-color-scheme`.
- A user can change the theme from a control immediately to the left of the profile icon.
- A user can inspect and change the appearance preference from the Settings page.
- A manual choice takes precedence over the operating-system preference on future visits.
- The chosen preference survives reloads and client-side navigation.
- The correct theme is present before the first visible paint on a hard load.
- Theme switching updates the document background, surfaces, text, borders, controls, focus states, shadows, textures, doodles, and hover effects together.
- Light mode uses warm paper surfaces and dark ink while retaining the current irregular contours, sketches, and notebook texture.
- Dark mode keeps its existing visual appearance except where token cleanup is necessary for shared behavior or contrast.
- Native controls receive the matching browser color scheme through the document's `color-scheme` value.
- Resetting demo data does not alter the appearance preference.
- Missing, invalid, or inaccessible theme storage falls back safely to the operating-system preference.

## Implementation plan

- Modify `app/globals.css` to split the current dark values from shared semantic tokens.
  - Keep layout, typography, motion, and component rules theme-neutral.
  - Define explicit dark values and a light override selected by a document-level `data-theme` attribute.
  - Add light values for `--paper`, `--paper-deep`, `--paper-raised`, `--paper-soft`, `--ink`, `--ink-soft`, `--ink-muted`, `--ink-faint`, `--line`, `--line-soft`, `--chalk-fill`, `--chalk-ink`, panels, alerts, and shadows.
  - Replace dark-specific gradient colors, paper grain, drop shadows, text shadows, and fixed black shadow values with semantic theme tokens.
  - Provide theme-specific contour artwork for the encoded SVG border whose stroke is currently fixed to `#d8d2c5`.
  - Set `color-scheme` from the active theme so inputs, selects, and browser-provided UI render correctly.
  - Add any approved color transition behind a theme-changing state class so the initial page load is never animated from the wrong theme.
  - Honor `prefers-reduced-motion` if theme transitions are enabled.
- Create `lib/theme.ts` for the theme contract and shared constants.
  - Define the supported stored preference and resolved theme types.
  - Define a dedicated versioned storage key that is separate from `campus-demo-v1`.
  - Centralize preference validation and system-theme resolution.
  - Treat missing or invalid stored data as system-controlled behavior.
- Create `components/theme-provider.tsx` as the client-side theme owner.
  - Read the theme already resolved on the root element before hydration.
  - Expose the current preference, resolved theme, and preference setter through context.
  - Apply `data-theme` and the corresponding `color-scheme` to the root document element.
  - Persist only explicit appearance preference data under the dedicated theme key.
  - Subscribe to `matchMedia("(prefers-color-scheme: dark)")` whenever system-controlled behavior is active.
  - Clean up media-query listeners and tolerate unavailable or throwing browser storage.
  - Optionally synchronize theme changes across tabs if that behavior is selected during refinement.
- Modify `app/layout.tsx` to initialize the theme before first paint.
  - Add `suppressHydrationWarning` to the root `<html>` element because the pre-hydration script sets its theme attribute.
  - Add a small synchronous inline initializer in `<head>` following the installed Next.js 16 guidance for preventing flash before hydration.
  - Validate the stored value, otherwise resolve the system preference, and set `data-theme` plus `color-scheme` before content paints.
  - Wrap the application shell with `ThemeProvider` while preserving the existing `DemoProvider`, chaos layer, hover effects, and persistent header.
  - Add browser theme-color metadata only if browser chrome adaptation is selected during refinement.
- Create `components/theme-toggle.tsx` for the compact header control.
  - Render an accessible button with an explicit label, title, and pressed or state semantics.
  - Place it immediately before the profile button in the header tools.
  - Toggle between resolved light and dark appearances without disturbing the notification, search, or settings controls.
  - Show a hand-drawn theme glyph consistent with the existing header icons.
- Modify `components/app-header.tsx` to render `ThemeToggle` next to the profile icon.
  - Preserve the current top-right order and spacing.
  - Keep the control available on every route.
- Modify `components/ui/sketch-icon.tsx` to add the required hand-drawn sun, moon, and optional system-display glyphs.
  - Reuse the component's doubled-stroke drawing convention.
  - Keep icons decorative when the containing control supplies the accessible name.
- Modify `app/settings/page.tsx` to add an Appearance section above or alongside Demo data.
  - Bind the control to the shared theme context.
  - Explain when the operating-system setting is active and which theme is currently resolved.
  - Keep the existing Reset demo action scoped to demo state only.
  - Use the final control model selected during refinement: three-way selector, two-way selector, or system switch plus light/dark choice.
- Extend `app/globals.css` with styles for the header toggle and Settings appearance control.
  - Match the existing irregular borders, display type, hover movement, focus treatment, and surface hierarchy.
  - Verify that active and hover states remain legible in both themes.
- Optionally modify `app/icon.svg` if an adaptive favicon is selected.
  - Use SVG media-query styling or separate metadata assets so the mark remains recognizable against both browser tab themes.
- Keep `components/demo-provider.tsx` behavior unchanged.
  - Do not place theme state in its persisted payload.
  - Do not clear the theme storage key in `resetDemo`.
- Update `package.json` only if the selected automated-testing scope requires new test runners or scripts.
  - Avoid adding test dependencies if refinement selects manual visual verification only.

## Implementation phases

- **Phase 1 — Theme foundation**
  - Add theme types, validation, storage isolation, system preference resolution, and the provider.
  - Add the pre-paint initializer to the root layout.
  - Confirm that first load, reload, and invalid storage resolve without a flash or hydration warning.
- **Phase 2 — Light visual system**
  - Define the warm paper and dark ink token set.
  - Convert hard-coded shadows, gradients, texture colors, and encoded contour strokes to theme-aware values.
  - Audit every existing route and overlay in both themes.
- **Phase 3 — User controls**
  - Add the hand-drawn theme icons and header toggle beside the profile icon.
  - Add the Settings Appearance section using the selected preference model.
  - Confirm that the two controls stay synchronized.
- **Phase 4 — Browser integration and polish**
  - Add the selected theme transition behavior.
  - Add adaptive browser chrome and favicon behavior if approved.
  - Tune focus, hover, selection, alert, and disabled states for both themes.
- **Phase 5 — Verification**
  - Add the selected automated coverage.
  - Run lint, type checking, build verification, and the complete light/dark route audit.
  - Verify no existing demo persistence or reset behavior regresses.

## Testing strategy

- Run `pnpm lint`, `pnpm typecheck`, and `pnpm build` after implementation.
- Unit-test preference validation and resolution for `system`, `light`, `dark`, missing values, corrupt values, and unavailable storage if a unit-test runner is added.
- Component-test the provider against light and dark system preferences, manual overrides, live system changes, and listener cleanup if component testing is selected.
- Component-test the header and Settings controls to ensure both reflect and update the same preference.
- Verify the pre-paint initializer sets the correct root attribute before hydration for saved light, saved dark, no preference with a light system, and no preference with a dark system.
- Verify hard refreshes produce no wrong-theme flash and no hydration warnings.
- Verify client-side navigation preserves the active appearance without rerunning or resetting the preference.
- Verify Reset demo restores assignment, notification, and widget data while leaving appearance untouched.
- Verify invalid storage content falls back to the system preference and can be replaced by a valid manual choice.
- Verify behavior when `localStorage` and `matchMedia` are missing or throw.
- Visually audit Dashboard, Courses, course detail and subnavigation, Assignments, assignment detail, Calendar, Grades, Notifications, Settings, and Not Found.
- Visually audit search results, notification and course popovers, dashboard customization and dragging states, forms, status pills, tables, cards, focus rings, text selection, and empty states.
- Check text, border, icon, focus, disabled, and alert contrast in both appearances.
- Check theme controls with keyboard navigation and screen-reader names.
- Check reduced-motion behavior if animated theme changes are selected.
- Add light and dark visual snapshots and an end-to-end persistence flow if the full automated-testing option is selected.

## Open questions

- Should Settings expose System, Light, and Dark directly; only Light and Dark; or a separate system-following switch?
- When system-controlled behavior is active, should Campus react immediately to an operating-system theme change or wait for the next load?
- Should theme changes be instant, use a subtle reduced-motion-aware transition, or use a more expressive handmade transition?
- Should the favicon, browser toolbar color, both, or neither adapt to the active theme?
- Should verification add unit, component, end-to-end, and visual-snapshot infrastructure; only an end-to-end flow; or remain lint, type-check, build, and manual visual QA?
- Should a preference change synchronize immediately across multiple open Campus tabs?
