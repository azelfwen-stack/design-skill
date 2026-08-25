# Task 4 report — Token consumer wrappers and live multi-component previews

## Scope delivered

- Added `ThemeTokenFixture` for `colors`, `spacing`, `shape`, and `componentDefaults`. It renders existing AppButton, AppInput, AppSelect, AppTable, and AppDialog wrappers as applicable, and its footer reports exactly the supplied Schema impact count and names.
- Replaced the legacy generic Theme canvas preview with `ThemeTokenFixture` for every Theme section. The Button state and list-page preview remain only in `componentDefaults`; the old static impact tags are removed.
- Added `--sd-*` → `--theme-*` → existing default fallbacks to AppButton, AppInput, AppSelect, AppTable, and AppDialog. AppSelect stays Element Plus and non-teleported; AppDialog stays a local non-blocking preview.

## TDD evidence

### RED

1. Added `tests/web/theme-token-fixture.test.ts` and Theme fallback assertions in `component-fidelity.test.ts`.
2. Ran `npm test -- tests/web/theme-token-fixture.test.ts tests/web/component-fidelity.test.ts`.
3. Observed the expected failures: `ThemeTokenFixture.vue` did not exist and AppButton lacked `var(--sd-button-primary-color, var(--theme-color-brand-primary, ...))`.
4. During final review, added a non-preview Dialog surface fallback assertion and observed its expected failure before correcting the scope of the CSS custom property.

### GREEN

- Implemented the smallest corresponding fixture, page integration, wrapper fallbacks, and Dialog correction.
- Targeted regression: `npm test -- tests/web/theme-token-fixture.test.ts tests/web/component-fidelity.test.ts tests/web/component-fixtures.test.ts` → 75 passed.

## Browser evidence

Used the in-app browser at 1440px with an isolated API on `8788`, isolated Vite on `5175`, and a task-only SQLite file. Existing `8787` / `5173` processes were not stopped or replaced; temporary services and data were removed afterwards.

- Colors: `brandPrimary` changed `#409EFF` → `#1677FF`; the fixture primary Button computed to `rgb(22, 119, 255)` and the focused Input border updated to the same color.
- Spacing: `spacing.md` changed `12` → `18`; Button gap and Table cell padding both computed to `18px`.
- Radius: `radius.md` changed `8` → `10`; Button and local Dialog computed to `10px`.
- Shadow: `shadow.card` changed `light` → `medium`; Table shadow changed from the light `1px 2px` shadow to the medium `4px 12px` shadow.
- Component default: AppButton height changed `32` → `40`; its fixture Button computed to `40px`.
- The colors fixture visibly contained the five real wrappers; the Select rendered an Element Plus open listbox and the Dialog rendered as a local `group`, not a global overlay.

The browser control API permits read-only computed-style evaluation, so it cannot inject a synthetic `--sd-*` value. Automated wrapper-fidelity coverage verifies the requested `--sd-*`-first fallback chain in all five wrappers.

## Automated verification

- `npm test` → 16 files, 127 tests passed.
- `npm run typecheck` → passed.
- `npm run build` → passed with the required sandbox exception for Vite config traversal.

## Concerns

- The full test run reports a pre-existing Vite WebSocket port `24678` collision while concurrent test servers are active; test results remain green.
- The production build reports two third-party `@vueuse/core` `/* #__PURE__ */` annotation notices; build completes successfully.

## Review follow-up

The independent review identified four gaps. This follow-up used new failing tests before each correction:

- Runtime Theme Schema impacts now use actual wrapper names rather than category placeholders; the API-driven colors union is `AppButton`, `AppInput`, `AppSelect`, `AppDialog`, `AppTable`, and the fixture footer reports that supplied count/names.
- `success`, `warning`, `spacing.xs`, `radius.sm`, and `radius.lg` now map into compact real wrapper examples through the existing component-override variables, so each advertised Token has an observable consumer.
- AppButton keeps its legacy `theme` input but converts it into `--theme-*` variables rather than inline physical styles. An SSR regression test proves it no longer emits standalone inline height or radius declarations that could outrank `--sd-*`.
- `toThemeCssVariables()` converts shadow enums into valid CSS shadow values. Both ThemeTokenFixture and the retained Button state/list preview now inherit valid `--theme-shadow-*` values.

Review-fix verification:

- RED: 4 expected failures across fixture impacts/consumers, legacy Button precedence, and valid shadow conversion.
- Focused GREEN: 4 files, 82 tests passed.
- Full regression: 16 files, 130 tests passed.
- `npm run typecheck` and `npm run build` passed; build used the known Vite sandbox exception and retained only the existing third-party annotation notices.

## Final remediation — visible token consumers

The post-review code audit found that the fixture still did not make all editable Tokens visibly active in the matching section. This narrowly updates the fixture only; no wrapper API, CSS precedence, Schema, or editor behavior changed.

### RED

- Added `renders visible real-wrapper consumers for the remaining editable color and spacing Tokens` to `tests/web/theme-token-fixture.test.ts`.
- Ran `npm test -- tests/web/theme-token-fixture.test.ts` and observed the expected failure because the colors fixture did not render the disabled information Button consumer.

### GREEN

- Colors now render a disabled AppButton for `info` and an empty AppInput with a visible placeholder for `textSecondary`; existing Button/Input/Select/Table/Dialog states cover the other color consumers.
- Spacing now renders `xs` and `sm` through real AppButton consumers, an open non-teleported AppSelect for `xl`, non-empty AppTable rows for `md`, and a local AppDialog for `lg`.
- The shape fixture opens its existing Element Plus Select so its raised-shadow option list is active, and the component-default Button has two visible child elements so `iconGap` is observable.

### Verification

- Focused: `npm test -- tests/web/theme-token-fixture.test.ts tests/web/component-fidelity.test.ts tests/web/component-fixtures.test.ts` → 3 files, 79 tests passed.
- Full: `npm test` → 16 files, 131 tests passed. The existing Vite WebSocket port `24678` collision warning remained non-fatal.
- `npm run typecheck` → passed.
- `npm run build` → passed after the required Vite sandbox traversal exception; only the existing third-party `@vueuse/core` annotation notices remained.
- Browser automation was not used because this remediation did not include browser-control authorization. The required preview-state behavior is covered by SSR fixture tests and source-level wrapper-consumer checks.

## Precision remediation — remaining P1 findings

### RED

- Added a fixture-rendering test that requires the `spacing.sm` Button consumer to render two visible child spans; it failed while the Button had only the single `常规间距` slot child.
- Added a runtime Schema/footer test for `tokens.color.danger`; it failed because the impact list incorrectly included `AppDialog`.

### GREEN

- The `spacing.sm` Button now renders `+` and `常规间距` as two visible spans, making its existing `--sd-button-icon-gap: var(--theme-spacing-sm)` declaration observable.
- `danger` now accurately reports only `AppButton`, `AppInput`, and `AppSelect`. The fixture footer is driven by that runtime list and reports the matching three names/count when supplied that field's impacts.

### Verification

- Target: `npm test -- tests/web/theme-token-fixture.test.ts` → 9 passed.
- Full: `npm test` → 16 files, 133 tests passed. The known non-fatal Vite WebSocket port `24678` collision was emitted.
- `npm run typecheck` → passed.
- `npm run build` → passed. It retains the existing third-party `@vueuse/core` PURE-annotation notices.
