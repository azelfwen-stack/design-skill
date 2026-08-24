# Task 6 report — Component fidelity and safe editor return

## Scope delivered

- `AppSelect` now owns one controlled dropdown surface for both fixture preview and user interaction. It no longer renders an Element Plus select beside a separate hand-built menu.
- `AppDialog` supports `preview`; preview is rendered in place with the configured header, body, footer, and sizing, without teleport, overlay, modal semantics, or publishing side effects. `ComponentPreviewFixture` uses this mode.
- `ThemeEditorPage` now provides `返回资产中心`. Clean drafts return immediately; unsaved work opens a choice dialog:
  - 保存草稿并返回 only routes after `saveNow` has cleared the current unsaved flag.
  - 放弃修改并返回 restores the saved snapshot and cancels the pending debounced save before routing.
  - 取消 closes the choice dialog and retains the editor state.

## TDD evidence

New `tests/web/component-fidelity.test.ts` was added before implementation. Its RED run exposed the existing Element Plus Select/Dialog paths and the missing editor-return action. The final test checks one rendered Select listbox, an in-place non-modal Dialog preview, and save/discard/cancel leave behavior.

## Verification

- `npm test` — 12 files, 97 tests passed.
- `npm run typecheck` — passed.
- `npm run build` — passed. The build required the approved unrestricted filesystem execution because the sandbox could not read the repository's Vite config; no Vite configuration was changed. Vite reported two pre-existing `@vueuse/core` PURE-comment warnings but completed successfully.
