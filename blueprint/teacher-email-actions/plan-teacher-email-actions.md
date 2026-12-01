# Teacher email actions

## Overview

- Promote teacher identity from muted metadata to a labeled contact block across the selected course and assignment surfaces.
- Model teachers as structured contacts so each course can expose multiple names and Schoology-supplied email addresses.
- Treat only normalized addresses with the exact `heschel.org` domain as actionable school email addresses.
- Centralize Gmail compose and history-link generation so recipients, subjects, and search queries are encoded consistently.
- Open Gmail in a new tab with the browser's current Google account; do not add Google authentication or a live Schoology adapter.
- Preserve the compact dashboard and course-assignment widgets; teacher actions appear only on course cards, course headers, assignment details, and the main assignment index.

## Expected behavior

- Every course card shows a labeled Teacher or Teachers area with a larger name and visible email for each instructor.
- The persistent course header shows the same contact information on every tab within that course.
- The main Assignments page shows teacher contacts and actions for active, submitted, and graded assignments.
- Assignment detail pages show the associated course teachers near the assignment heading.
- Compact assignment lists on the dashboard and inside a course do not gain teacher-contact controls.
- Each valid teacher contact exposes two permanently visible actions in this order: “Send email” and “Email history.”
- “Send email” opens Gmail compose in a new tab with the teacher in the recipient field.
- Course-originated compose links use the exact course name as the subject.
- Assignment-originated compose links use the exact assignment title as the subject.
- “Email history” opens Gmail search in a new tab with an OR query covering `from:`, `to:`, and `cc:` for the teacher address.
- Gmail links rely on the browser's current/default Google account and use safe external-link attributes.
- Clicking the displayed email copies it to the clipboard and briefly shows an adjacent, screen-reader-announced “Email copied” confirmation.
- Each teacher receives an independent contact block and independent actions, in the order supplied by Schoology.
- Email normalization trims surrounding whitespace and compares the domain case-insensitively.
- Only the exact `heschel.org` domain is accepted; addresses on subdomains such as `mail.heschel.org` are not actionable.
- A missing, malformed, or non-`heschel.org` email leaves the teacher name visible, replaces the address with “School email unavailable,” and renders both Gmail actions disabled.
- Existing course navigation remains usable after course cards are restructured to avoid nested interactive links.

## Implementation plan

- Modify `lib/types.ts`.
  - Add a `TeacherContact` type with `name` and optional `email` fields.
  - Replace the single `Course.teacher` string with an ordered `Course.teachers: TeacherContact[]` collection.
  - Keep assignment-to-teacher ownership indirect through `Assignment.courseId` so contact data has one source of truth.
- Modify `lib/schoology-service.ts`.
  - Document that `getCourses()` returns ordered teacher contacts with Schoology profile email data when available.
  - Keep the existing asynchronous boundary and leave authentication, profile fetching, and live field mapping outside this change.
- Modify `lib/mock-data.ts`.
  - Migrate every mock course to the `teachers` collection.
  - Add representative `@heschel.org` email addresses.
  - Include at least one multi-teacher fixture and one unavailable or invalid-email fixture so every state is testable.
- Add `lib/gmail.ts`.
  - Define the exact allowed school domain as a named constant.
  - Add a normalization and validation helper that trims addresses, lowercases only for comparison, rejects malformed addresses, and requires the exact `heschel.org` domain.
  - Add a Gmail compose URL builder that accepts a validated recipient and subject and percent-encodes both values.
  - Add a Gmail history URL builder that produces the encoded query `{from:address to:address cc:address}`.
  - Avoid account-index paths such as `/u/0/` so Gmail can use the browser's current/default account.
- Add `components/teacher-contact-actions.tsx` as a client component.
  - Accept an ordered teacher collection, the context subject, and a compact layout variant when needed by course cards or assignment rows.
  - Render the singular “Teacher” or plural “Teachers” label according to the collection size.
  - Render a distinct name, copyable email, “Send email,” and “Email history” controls for every teacher.
  - Use anchors with `target="_blank"` and `rel="noopener noreferrer"` for valid Gmail actions.
  - Render native disabled buttons for invalid or unavailable addresses so disabled state and keyboard behavior are unambiguous.
  - Stop contact-control events from activating surrounding course or assignment navigation.
  - Copy validated addresses with the Clipboard API and maintain per-teacher transient success state.
  - Announce copy success through a local `aria-live="polite"` message and provide a non-disruptive failure message when clipboard access is unavailable.
- Modify `components/course-card.tsx`.
  - Replace the full-card outer `Link` with a non-interactive card container and a dedicated internal course-navigation link.
  - Keep the course name and arrow as the primary route affordance.
  - Add the shared teacher-contact component with the course name as the compose subject.
  - Preserve pointer, keyboard, hover, and focus clarity for both Campus navigation and Gmail actions.
- Modify `components/course-header.tsx`.
  - Replace the muted teacher metadata entry with the shared, prominent teacher-contact component.
  - Pass the course name as the compose subject.
  - Retain room, meeting time, grade navigation, and the existing course-tab layout.
- Modify `components/assignment-list.tsx`.
  - Add an explicit `showTeacherContacts` prop rather than inferring behavior from `compact` alone.
  - Render teacher contacts and Gmail actions for every status group when the prop is enabled.
  - Pass each assignment title as its compose subject.
  - Keep compact dashboard and course-scoped rows unchanged when the prop is disabled.
  - Restructure row navigation as needed so Gmail and clipboard controls are not nested inside assignment links.
- Modify `app/assignments/page.tsx`.
  - Enable `showTeacherContacts` for the cross-course assignment index.
- Keep `app/courses/[courseId]/assignments/page.tsx` compact and without duplicate row-level contact actions.
  - Rely on the persistent course header to provide teacher actions on this route.
- Modify `components/assignment-detail.tsx`.
  - Add the shared teacher-contact component near the assignment title and due-date metadata.
  - Pass the assignment title as the compose subject.
  - Keep status, completion, instructions, and submission interactions unchanged.
- Modify `components/app-header.tsx`.
  - Migrate course search indexing, result details, and the course menu from the removed `teacher` string to the ordered teacher names.
  - Do not add Gmail actions to the global header or course menu.
- Review all remaining `Course.teacher` consumers and migrate them to a small display-name helper or the `teachers` collection.
  - Keep teacher names in existing compact contexts without adding contact buttons outside the approved surfaces.
- Modify `app/globals.css`.
  - Add responsive styles for teacher labels, multi-teacher stacks, names, copyable addresses, action groups, disabled states, and copy feedback.
  - Match the existing hand-drawn button, typography, focus-ring, light-theme, and dark-theme conventions.
  - Expand course-card and assignment-row layouts without allowing long names, addresses, or multiple teachers to overlap status controls.
  - Add hover and focus-within treatment after the course card stops being a single outer link.
  - Stack contact actions at narrower supported widths while keeping both labels visible.
- Use existing `SketchIcon` names for send, search/history, and copy affordances where available.
  - Add a narrowly scoped icon only if the current icon set has no semantically suitable option.

## Implementation phases

- **Phase 1 — Contact data and Gmail helpers**
  - Add `TeacherContact` and migrate mock courses to ordered teacher arrays.
  - Update the service contract and every existing teacher-name consumer.
  - Implement and verify domain validation, compose URLs, and history-search URLs.
- **Phase 2 — Shared teacher-contact UI**
  - Build the reusable client component with valid, invalid, multi-teacher, clipboard, and accessible-feedback states.
  - Add its base and responsive styles using existing visual conventions.
- **Phase 3 — Course integration**
  - Restructure course cards to separate internal navigation from external actions.
  - Add prominent teacher contacts to course cards and persistent course headers.
  - Verify all course tabs retain access to the header actions.
- **Phase 4 — Assignment integration**
  - Opt the main Assignments page into row-level contacts for every status group.
  - Add contacts to assignment detail headings.
  - Confirm dashboard and course-scoped compact lists remain unchanged.
- **Phase 5 — Verification and polish**
  - Exercise Gmail links with spaces, punctuation, multiple teachers, and invalid addresses.
  - Verify clipboard success and failure feedback, keyboard navigation, themes, and supported responsive widths.
  - Run linting, type checking, a production build, automated tests, and a browser walkthrough.

## Testing strategy

- Add focused unit coverage for email normalization and exact-domain validation.
- Test uppercase domains, surrounding whitespace, missing addresses, malformed values, lookalike domains, and rejected subdomains.
- Test compose URLs with course and assignment subjects containing spaces, punctuation, Unicode, and reserved URL characters.
- Test history URLs decode to an OR query containing exactly `from:`, `to:`, and `cc:` for one validated address.
- Test that URL builders cannot produce actionable links for invalid or non-`heschel.org` recipients.
- Add component coverage for singular, plural, multi-teacher, valid-email, and unavailable-email rendering.
- Verify each teacher's actions use that teacher's address and the supplied context subject.
- Verify invalid contacts expose disabled native controls and cannot open Gmail.
- Verify clicking an address copies the normalized email and exposes an `aria-live` confirmation.
- Verify clipboard rejection produces accessible failure feedback without breaking the rest of the contact actions.
- Verify Gmail links open in a new tab and include `noopener noreferrer`.
- Verify the main Assignments page renders contacts for active, submitted, and graded rows.
- Verify compact dashboard and course-assignment rows do not render duplicate teacher actions.
- Verify course-card route navigation still works independently of Gmail and clipboard controls.
- Verify keyboard users can reach the course link, copy control, and both Gmail actions in a logical order.
- Verify long names, long email addresses, multiple teachers, and narrow layouts do not overlap row status controls.
- Run `pnpm lint`, `pnpm typecheck`, and `pnpm build` after implementation.
- Perform a browser walkthrough of course directory, every course tab, main assignment index, and assignment detail in both themes.
- Manually confirm Gmail receives the expected recipient and subject and that history search returns direct and CC correspondence under the active Google account.

## Open questions

- Confirm Gmail's compose and search deep-link formats during implementation because Google does not publish them as a stable application API.
- Confirm the live Schoology instructor and profile-email payload fields when the future adapter is implemented.
- Revisit explicit student `@heschel.org` account routing if Campus later receives a trusted student Google identity.
