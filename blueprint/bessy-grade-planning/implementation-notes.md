# Grade-planning implementation and verification

Implemented locally on October 15, 2026. No deployment or live Schoology connection was performed.

## Confirmed product choices

- Hypothetical scores accept linked points and percentages, submitted as a separate scenario score using the configured point increment.
- Reset Everything clears the current course's scenario only. Goals and GPA settings have separate resets.
- Goals are separately saved for each grading period and the overall course.

## Delivered behavior

- Complete, deeply frozen demo gradebooks calculate to the existing course grades: Biology 94%, History 88%, Precalculus 91%, English 93%.
- Recorded scores, possible points, exceptions and observations are independent of local task workflow and hypothetical changes. No recorded-grade setter or grade-write request was added.
- What-if mode starts off on page load. Per-item edits, manual drop/undrop, multiple hypothetical rows, rename/delete, item/category/course resets, and final-component previews use the shared engine.
- One scenario per course, separate goals, GPA preferences and projection visibility save in a new validated namespace. The legacy workflow/theme/material namespaces are preserved. Saved workflow is merged by assignment ID, accepting task status/dismissal but never saved scores.
- Labeled projections appear beside recorded values on the dashboard, Grades page and course header only when enabled. Turning editing off retains the scenario.
- Quick previews use the active scenario, derive existing totals and save only on explicit addition. A final-share preview adds a separate course component without changing existing final shares.
- Course/period and weighted/unweighted GPA targets solve for originally ungraded or hypothetical assignments/finals while holding other changes fixed. The exhaustive search respects permitted increments, bounds, drop changes, and discrete GPA bands; it supports at most 20,001 candidates and explicitly reports unsupported ranges.
- Current-term GPA has configurable mappings, credits, inclusion and course levels/bonuses. Missing required data prevents a complete estimate. Source exclusions and pass/fail remain excluded.
- Timestamped demo history and cross-course recorded/projected/goal comparisons use responsive SVG and readable tables. Scenario changes never create history points.

## Calculation rules and source limits

The published unrounded-intermediate [PowerSchool calculation example](https://uc.powerschool-docs.com/en/schoology/latest/grade-calculations) is covered by an independent test producing 88.35%.
[Grading structures](https://uc.powerschool-docs.com/en/schoology/latest/create-grading-structures),
[exception behavior](https://uc.powerschool-docs.com/en/schoology/latest/exception-types-and-grading-behavior),
[final settings](https://uc.powerschool-docs.com/en/schoology/latest/grade-setup-final-grade-settings),
and [category API fields](https://developer.schoology.com/api-documentation/rest-api-v1/grading-categories/) were inspected.

Exact drop ties and every percentage/extra-credit interaction remain unproven for Schoology and Bessy. Supported policies are explicit: percentage or earned-point drop ranking; source-order ties; configured item weights; zero-point extra credit only for points categories; missing-zero or missing-exclusion; excused/exempt exclusion; proportional category/period/final weights; even redistribution of empty-category weight when configured; and optional category/period/course rounding. Unknown/incomplete configurations produce diagnostics. Full product parity is not claimed.

The GPA preset and historical observations are demo data, not institutional GPA rules or a transcript. The future source contract is documented in `lib/grades/types.ts` and `ReadonlyGradebookSource` in `lib/schoology-service.ts`.

## Verification

- 49 Node tests pass: 31 grade-planning tests plus existing feedback, material-download and digital-theme regressions.
- Full grade-planning coverage includes independently calculated weighted/points examples, item weights, exceptions, extra credit, drops/ties, period/final rounding, score bounds, frozen-source immutability, resets, GPA credits/bonuses/exclusions, target minimums compared with a small exhaustive reference, persistence reconciliation and corrupt-payload safe subsets.
- Edited-file ESLint, standalone TypeScript with incremental output disabled, `git diff --check`, and production webpack build pass. Build and standalone TypeScript were run sequentially.
- Browser-tested at 532×790 mobile and 1280×900 desktop, with no page-level horizontal overflow. All six combinations of Sketch/Professional/Digital and light/dark rendered; reduced effects were checked through the existing Dead setting.
- Browser actions checked: score entry, linked units, drop/undrop, add/rename, explicit quick-preview saving, refresh persistence with editing off, projection preference on all three surfaces, scenario-only reset retaining a period goal, course target, GPA target final, applying the solved score without changing its recorded blank, GPA bonus changes, goal/chart comparisons, and keyboard Space/focus restoration after deletion.
- The October course-target example returned 108.75/100 for a 95% target under the permitted 110% extra-credit cap. The GPA-final example returned 87.08/100, reaching the A band and a 3.814 calculated unweighted GPA against a 3.8 target with other courses fixed. These browser test scenarios/goals were removed afterward.
- No browser runtime errors were observed. A development Fast Refresh full-reload warning occurred during source/build edits. No grade-write transport exists in the new modules/components.
- OS-level reduced-motion emulation and a separate screen-reader session were not performed. Native labels, keyboard controls, table alternatives and existing reduced-motion CSS are preserved; the new charts add no animation.

## Preservation

A pre-edit baseline archive is saved at `/private/tmp/bessy-grade-planning-baseline/checkout.tar`. No reset, stash, cleanup, dependency installation, commit, or push was performed.

The existing checkout was already extensively dirty. Changes were applied to the plan's affected files; unrelated original source files were compared to the baseline. Five other files changed concurrently and were left intact: `app/digital.css`, `components/course-card.tsx`, `components/digital-effects-provider.tsx`, `components/ui/digital-scene.tsx`, and `lib/theme.ts`.

Temporary browser test scenario values and goals were cleared, projection visibility returned to off, and the original Digital/dark/Alive appearance was restored. Original saved assignment workflow, notification counts and course order were retained.
