# Task 8 report — Component style coverage audit and preview repairs

## Scope and result

Added rendered-preview plus wrapper-consumption coverage for every editable Schema field. The test renders each component fixture with non-default approved overrides, verifies each emitted `--sd-*` variable, then verifies that the matching wrapper consumes that variable.

| Component | Fields covered | Result |
| --- | --- | --- |
| AppButton | height, horizontalPadding, radius, primaryColor, dangerColor, disabledColor, shadow, iconGap | 8/8 consumed; repaired disabled-color fallback cycle |
| AppInput | height, horizontalPadding, radius, borderColor, focusBorderColor, focusShadow, placeholderColor | 7/7 consumed; no repair needed |
| AppSelect | height, horizontalPadding, radius, borderColor, focusBorderColor, dropdownRadius, selectedBackground, optionHeight | 8/8 consumed; no repair needed |
| AppForm | labelWidth, labelColor, fieldGap, requiredColor, validationColor | 5/5 consumed; no repair needed |
| AppTable | headerHeight, headerBackground, headerTextColor, rowHeight, borderColor, stripeBackground, hoverBackground, emptySpacing | 8/8 consumed; fixture repaired so stripe and hover are both visible |
| AppDialog | width, radius, headerPadding, contentPadding, footerPadding, maskOpacity, footerButtonGap | 7/7 consumed; no repair needed |

## Repairs

- `AppButton`: replaced the disabled background/border fallback's self-reference with Element Plus's `--el-color-primary-light-5`, so `disabledColor` resolves instead of entering a custom-property cycle.
- `AppTable` fixture: added a third data row and moved forced hover to row 0. Row 1 remains striped and the empty-state table remains rendered separately.
- Review repair — `AppSelect`: the first Select fixture now passes `open`. The existing Element Plus `ElSelect` gains a focused ref plus `automatic-dropdown`, which opens its one non-teleported Element Plus popper after mount; no duplicate dropdown surface was added. This makes `dropdownRadius`, `selectedBackground`, and `optionHeight` available on the actual popper branch.
- Review repair — `AppDialog`: the in-place preview now contains an `aria-hidden` local backdrop behind the dialog. Its background uses `--sd-dialog-mask-opacity`; `pointer-events: none` keeps the editor preview non-blocking and it does not use Element Plus's modal `el-overlay`.

## TDD evidence

- RED: `npm test -- tests/web/component-fidelity.test.ts` failed for the Button disabled-color cycle and for the Table fixture's two-row body.
- GREEN: the same targeted test passed 13/13 after the two minimal repairs.
- Review RED: targeted tests failed because the Select fixture supplied no `open` state and Dialog SSR output had no preview backdrop.
- Review GREEN: targeted fidelity tests passed 15/15 after adding the Element Plus Select open path and the local Dialog backdrop.

## Verification

- `npm test` — 12 files, 109 tests passed.
- `npm run typecheck` — passed.
- `npm run build` — passed. The initial sandboxed build was blocked when esbuild read parent paths while resolving Vite config; the same command completed successfully with approved elevated filesystem access. Rollup emitted two existing third-party `@vueuse/core` `#__PURE__` annotation warnings, but completed successfully.
