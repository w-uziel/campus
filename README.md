# School View

School View currently runs on demo data while a Schoology app integration is planned.
The browser extension and JSON snapshot transfer have been retired.
Existing browser-saved Schoology data is left intact but is no longer loaded.

Appearance settings offer Default and Sketch styles, with independent
light/dark and Alive/Muted/Dead controls.

Feedback is submitted directly from `/feedback` to `/api/feedback`. The server
creates an issue in `w-uziel/campus` and sends an email to
`william.m.uziel@gmail.com` when those destinations are configured. Visitors do
not need GitHub accounts or an email application.

To enable delivery, set `CAMPUS_FEEDBACK_GITHUB_TOKEN` in `.env.local` to a
fine-grained GitHub token scoped to `w-uziel/campus` with **Issues: write**
permission. Restart the development server after changing it. For deployment,
add the same server-only variable in the Vercel project environment and redeploy.
Do not use a `NEXT_PUBLIC_` variable for this credential.

For email delivery, configure `RESEND_API_KEY` and `CAMPUS_FEEDBACK_EMAIL_FROM`
in `.env.local` and your Vercel project environment. The sender must be authorized
in your Resend account. A verified-domain sender works for production; Resend’s
`onboarding@resend.dev` test sender can only deliver to your Resend account email.
Every subject starts with `School View Feedback:`, followed by the category and title.
The plain-text email includes the category, details, and optional School View page.
The recipient is fixed on the server and cannot be changed by form submissions.

Email and GitHub are attempted independently. You can configure either one or
both. If at least one provider confirms receipt, the form reports success and
clears the draft. Failed destinations are reported in server logs, without report
contents or credentials; they are not retried automatically. If neither confirms
receipt, the form preserves the draft and reports the failure.

The form keeps its draft on failure and clears it only after confirmed delivery.
The endpoint validates fields, bounds request size, accepts same-origin browser
submissions, and limits submissions to five per minute per IP per server instance.

### Grade planning (local demo)

Course gradebooks now use complete, immutable demo snapshots. Their calculated
baselines match the existing displayed grades. Recorded scores, points, source
exceptions and submission data have no student setter. Saved task completion and
dismissal values are merged by assignment ID; saved copies of scores are ignored.

Turn on **What-if mode** inside a course gradebook to try linked point/percentage
scores, drop/undrop items, add and rename hypothetical assignments, or reset an
item/category/course scenario. Editing starts off on each page load. One scenario
per course saves automatically in `school-view-grade-planning-v1`; turning editing
off retains it. **Reset Everything** resets that course's scenario only. Period
and overall-course goals have separate resets, as do GPA settings. Projection
visibility is independent: enabled projections appear beside recorded grades on
the dashboard, Grades page and course header.

Quick sliders use the active scenario and full gradebook totals. A preview saves
only when explicitly added. Final-share previews create separate course final
components and leave existing final shares fixed; shares cannot exceed 100%.
Ungraded finals are omitted, with remaining counted components normalized.
Course/period targets and weighted/unweighted GPA targets solve for an originally
ungraded or hypothetical assignment/final while holding all other changes fixed.
The solver enumerates allowed scores (at most 20,001 candidates), returns the
first candidate meeting the target, and reports unavailable ranges explicitly.

Current-term GPA is a configurable **estimate**, using the displayed demo
plus/minus mapping, explicit credits and AP/Honors bonuses. Missing grades/credits
prevent a complete estimate; pass/fail and source exclusions are omitted. There
is no cumulative transcript or school-reported GPA. History charts contain only
separately seeded timestamped demo observations, never scenario edits or inferred
due-date grades. Charts include readable tables.

The source contract is `lib/grades/types.ts` and `ReadonlyGradebookSource` in
`lib/schoology-service.ts`. A future adapter must provide complete source scores,
category/period/final membership and weights, increments/bounds, exception/drop/
extra-credit/rounding policies, precision, scale and observation provenance.
Incomplete or unsupported source rules disable projections while preserving the
reported grade. No Schoology authentication, fetching, or grade writes are added.

Verified rule references: [PowerSchool grade calculations](https://uc.powerschool-docs.com/en/schoology/latest/grade-calculations),
[grading structures](https://uc.powerschool-docs.com/en/schoology/latest/create-grading-structures),
[exception behavior](https://uc.powerschool-docs.com/en/schoology/latest/exception-types-and-grading-behavior),
[final-grade settings](https://uc.powerschool-docs.com/en/schoology/latest/grade-setup-final-grade-settings),
and [category API fields](https://developer.schoology.com/api-documentation/rest-api-v1/grading-categories/).
Unrounded intermediate values reproduce the published 88.35% example. Demo drop
ranking uses lowest percentage and source-order ties; percentage categories use
explicit item weights; zero-point extra credit is supported only in configured
points categories. These are explicit demo policies where exact Schoology/Bessy
behavior is not established. Full Schoology or Bessy calculation parity is not
claimed.

Run `npm run test:grades` for grade calculations, source immutability, scenarios,
GPA, exhaustive solver references, history transforms and persistence validation.
