# Task 7 report — Element Plus Select and fixed feedback previews

## Scope delivered

- Replaced the bespoke `AppSelect` trigger and listbox with Element Plus `ElSelect` and `ElOption`. The popper is non-teleported so component-preview variables apply to the actual menu; its trigger, focus, dropdown, selected-option, and option-height schema variables remain mapped in CSS.
- Removed the fixture's forced open prop. The first Select is now opened through Element Plus's real interaction path.
- Split the fixed feedback fallback into three read-only previews: tags only, alert only, and empty state only.
- Moved `返回资产中心` into a left-side topbar group before the breadcrumb/title. Its existing clean-return and save/discard/cancel behavior is unchanged.

## TDD evidence

`tests/web/component-fidelity.test.ts` was changed before production code. The RED run failed for the three intended gaps: no Element Plus Select implementation, shared feedback content, and no left-return marker. The GREEN run then passed all five target tests.

## Verification

- `npm test -- tests/web/component-fidelity.test.ts` — 5 tests passed.
- `npm run typecheck` — passed.
- `npm test` — 12 files, 99 tests passed.
- `npm run build` — passed. The sandbox could not traverse Vite's local config path, so the same existing command was rerun with approved unrestricted filesystem access. Vite completed with two pre-existing `@vueuse/core` PURE-comment warnings.
