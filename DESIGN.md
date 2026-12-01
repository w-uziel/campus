---
name: School View — Default
description: Compact student workspace reconstructed from Linear’s public March 2026 interface references.
colors:
  dark-paper: "#141415"
  dark-sidebar: "#101011"
  dark-raised: "#19191b"
  dark-soft: "#222224"
  dark-ink: "#eeeeef"
  dark-ink-soft: "#c6c6c9"
  dark-muted: "#9c9ca3"
  dark-faint: "#777780"
  dark-line: "#45454b"
  dark-line-soft: "#2b2b2e"
  dark-control-line: "#85858e"
  dark-accent: "#a49cff"
  dark-accent-hover: "#b9b3ff"
  dark-accent-soft: "#29263c"
  dark-accent-ink: "#141121"
  dark-selected: "#272729"
  dark-danger: "#f0787e"
  dark-warning: "#d9b66c"
  dark-success: "#79b99d"
  light-paper: "#ffffff"
  light-sidebar: "#f7f7f8"
  light-soft: "#f2f2f3"
  light-ink: "#252529"
  light-ink-soft: "#4d4d55"
  light-muted: "#6b6b73"
  light-faint: "#76767e"
  light-line: "#d1d1d6"
  light-line-soft: "#e9e9ec"
  light-control-line: "#888892"
  light-accent: "#6155c5"
  light-accent-hover: "#5044ad"
  light-accent-soft: "#f0eefb"
  light-accent-ink: "#ffffff"
  light-selected: "#eaeaed"
  light-danger: "#b93d48"
  light-warning: "#856214"
  light-success: "#28714e"
  button-primary: "#6e5ed2"
  button-primary-hover: "#6756c9"
typography:
  headline:
    fontFamily: "\"Inter\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-.025em"
  section:
    fontFamily: "\"Inter\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-.015em"
  body:
    fontFamily: "\"Inter\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "13px"
    lineHeight: 1.5
    letterSpacing: "-.011em"
  control:
    fontFamily: "\"Inter\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "12px"
    fontWeight: 450
    letterSpacing: "-.005em"
  nav:
    fontFamily: "\"Inter\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "13px"
    fontWeight: 450
  label:
    fontFamily: "\"Inter\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "11px"
    fontWeight: 500
rounded:
  control: "5px"
  surface: "6px"
  course: "7px"
  segment: "4px"
  pill: "999px"
spacing:
  navigation-gap: "3px"
  control-gap: "8px"
  small: "12px"
  mobile-inset: "16px"
  card-inset: "18px"
  section-gap: "24px"
  page-inset: "32px"
components:
  button-primary:
    backgroundColor: "{colors.button-primary}"
    textColor: "{colors.light-paper}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 11px"
  button-primary-hover:
    backgroundColor: "{colors.button-primary-hover}"
    textColor: "{colors.light-paper}"
  button-secondary-dark:
    backgroundColor: "{colors.dark-raised}"
    textColor: "{colors.dark-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 11px"
  button-ghost:
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 11px"
  course-card:
    rounded: "{rounded.course}"
    padding: "{spacing.card-inset}"
  nav-item:
    typography: "{typography.nav}"
    rounded: "{rounded.control}"
    padding: "6px 10px"
  status-pill:
    rounded: "{rounded.pill}"
    padding: "2px 9px 0"
---
# Design System: School View — Default

## Overview

**Creative North Star: "The student workspace"**

Default is a compact student workspace: subdued navigation, warm neutral planes, soft separators, and a restrained violet action color. Its visual authority is Linear’s public March 2026 application refresh, reconstructed around School View’s existing student content and workflows.

This document scopes the Default system. Sketch remains an independent available style; do not apply these normalization rules to it. The authenticated Linear application was not inspected, and pixel equality with the whole application is not established.

**Key Characteristics:**
- Compact sans-serif hierarchy and stationary state feedback.
- Separate sidebar, location bar, and working surface.
- Independent visual style, light/dark mode, and motion preferences.

Sources of implementation truth: `app/default-theme.css`, Default normalization in `app/globals.css`, and `lib/theme.ts`. `PRODUCT.md` owns product truth. The reference and verification boundaries are recorded in `docs/default-theme-direction.md`.

## Colors

### Primary

Violet marks actions, focus, selection details, and in-progress state. Use mode-specific accent, hover, soft, and ink tokens. Primary buttons have their own shared violet fill and hover tokens in both color modes, with white text; do not substitute the lighter dark-mode accent for that button fill.

### Neutral

The paper family separates sidebar, page, raised, and inset surfaces. Ink steps distinguish primary text, supporting text, metadata, and quiet detail. Soft lines divide rows and cards; control lines provide stronger unchecked-control boundaries. Light raised surfaces share the light paper token; the sidebar doubles as the deeper plane in each mode.

Danger, warning, and success are semantic status colors, paired with their source-defined soft fills. Course colors and shared overdue tokens remain content-specific; do not turn them into a global accent.

**The Quiet Plane Rule.** Use tonal layers and soft separators for persistent structure; reserve strong color for meaningful state and action.

## Typography

The implementation names Inter first, then the platform sans-serif stack in the frontmatter. Inter is not self-hosted or downloaded by this change, and its availability is not established. Rendered typography depends on the available platform fallback.

Use the headline role for page and course-detail headings, section for compact section titles, body for working content, control for shared controls, and label for small group labels. Assignment-list titles are regular-weight working text; navigation becomes medium-weight when active. Scores use tabular numerals, with the large grade score at (28px), weight (550), line height (1.2).

## Layout

The desktop shell has a fixed sidebar (232px), a location/tool bar (48px), and a main workspace. At widths up to (1100px), the sidebar narrows to (208px), the dashboard becomes one main column, and course directories use two columns. At widths from (1600px), directories use four columns; the intermediate desktop directory uses three. The dashboard course grid uses two columns.

The main workspace is at most (1600px) wide with padding (28px 32px 72px). The dashboard splits into a flexible main area and a (290px) supporting column with a (24px) gap. Settings cap their width at (960px), using flat preference rows and right-aligned controls.

At widths up to (760px), the sidebar becomes a (248px) drawer, page padding becomes (24px 16px 48px), supporting content and task quadrants stack, and settings controls move below their copy. The explicit navigation button opens the drawer; Escape or navigation closes it, focus stays inside while open, and background scrolling is locked. Search and color-mode controls remain reachable. At widths up to (370px), the course grid becomes one column and search narrows further.

## Elevation & Depth

Cards are flat at rest and on hover; Default removes Sketch’s rotations, paper marks, decorative pseudo-elements, and shadows on persistent cards and controls. Floating menus and the mobile drawer retain the float shadow; drag previews retain the drag shadow. Exact mode-specific shadow values live in the sidecar.

**The Stationary Feedback Rule.** Default disables animation and transition duration for all descendants and pseudo-elements. Show state immediately through fill, border, text, and focus outline. Preserve the independently stored motion preference for Sketch.

## Shapes

Use the documented small control and surface radii. Course cards have a slightly larger corner; segmented options use the smaller segment corner. Status pills remain fully rounded. Assignment completion uses a circular control (18px), with a stronger neutral boundary and a success fill when checked. Standard separators are solid (1px). Keyboard focus uses an accent outline (2px) offset (3px).

## Components

### Buttons

Compact controls have minimum height (30px). Primary buttons use the shared button tokens; secondary controls use a raised surface, ghost controls are transparent, and danger controls use semantic danger text and border. Secondary hover uses the soft surface and stronger neutral line. All retain visible focus without movement; disabled buttons retain the incumbent reduced opacity.

### Inputs / Fields

Use a raised surface, a soft neutral border, and the control corner. Focus changes the border to the mode accent. General fields retain height (42px); task filters use (32px), while header search uses (28px), width (196px) on desktop and (130px) on mobile.

### Navigation

The sidebar is a separate plane, not a card. Rows use minimum height (32px), muted text, and a selected neutral fill with medium-weight text when active. Course links remain visible within the navigation. The location bar provides route context and global tools.

### Chips

Status pills use soft neutral fill and subdued text. In-progress, ready, submitted/graded, and overdue states retain their semantic accent, warning, success, and danger treatments. Task tags use smaller rounded corners and content-assigned colors.

### Cards / Containers

Course cards use a soft border, paper surface, minimum height (118px), and the documented card inset. Hover or focus strengthens the neutral border without movement. Dashboard widgets use flat section structure; content cards retain soft boundaries. Mobile course links use padding (14px 12px) and minimum height (136px).

### Preferences and migration

Appearance has three independent stored dimensions: color mode (`campus-theme-v1`: system/light/dark), style (`campus-visual-style-v1`: default/sketch), and motion (`campus-coolness-v1`: alive/muted/dead). Default is the first-visit and invalid-style fallback. Legacy Professional maps to Default; legacy Digital maps to Sketch. Both legacy migrations persist their resolved style when storage is available, without changing color, motion, or student data. Explicit Sketch stays Sketch. Storage failures use safe read fallbacks and keep explicit changes for the current session. The pre-paint script and React provider share the migration result.

The direction document defines verification scope for migration, persistence, storage failures, light/dark, navigation, search, assignments, course routes, settings, and Sketch preservation; it does not by itself record completed test results.

## Do's and Don'ts

### Do:
- **Do** scope Default rules to the Default visual style.
- **Do** preserve student workflows, recorded grades as read-only, and separate hypothetical grade scenarios.
- **Do** use the active mode’s semantic surface, ink, separator, and state colors.
- **Do** retain immediate feedback and visible keyboard focus in Default.

### Don't:
- **Don’t** change Sketch’s visual language or motion while extending Default.
- **Don’t** bundle color mode or motion choices into visual-style selection.
- **Don’t** assume Inter is installed or downloaded.
- **Don’t** describe the reconstruction as an authenticated inspection or a pixel-equivalent Linear clone.
