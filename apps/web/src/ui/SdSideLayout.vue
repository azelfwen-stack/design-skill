<template>
  <section class="sd-side-layout">
    <header class="sd-side-layout__top"><slot name="top" /></header>
    <aside class="sd-side-layout__left"><slot name="left" /></aside>
    <main class="sd-side-layout__main"><slot /></main>
    <aside class="sd-side-layout__right"><slot name="right" /></aside>
    <footer class="sd-side-layout__bottom"><slot name="bottom" /></footer>
  </section>
</template>

<style scoped>
.sd-side-layout { background: var(--app-bg); display: grid; grid-template-columns: var(--editor-left-width) minmax(var(--editor-canvas-min-width), 1fr) var(--editor-right-width); grid-template-rows: var(--topbar-height) minmax(0, 1fr) var(--editor-summary-height); height: 100vh; overflow: hidden; }
.sd-side-layout__top { background: var(--app-surface); border-bottom: 1px solid var(--el-border-color); grid-column: 1 / -1; }
.sd-side-layout__left { background: var(--app-surface); border-right: 1px solid var(--el-border-color); overflow: auto; }
.sd-side-layout__main { min-width: 0; overflow: auto; padding: var(--space-4); }
.sd-side-layout__right { background: var(--app-surface); border-left: 1px solid var(--el-border-color); overflow: auto; }
.sd-side-layout__bottom { background: var(--app-surface); border-top: 1px solid var(--el-border-color); grid-column: 1 / -1; }
</style>
