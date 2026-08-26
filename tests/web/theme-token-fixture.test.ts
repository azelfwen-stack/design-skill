import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { themeDefaults, themeSchema, type ThemePayloadV2, type ThemeSectionId } from '../../packages/contracts/src/theme.js'
import { readFile } from 'node:fs/promises'

let server: ViteDevServer

beforeAll(async () => {
  server = await createServer({
    appType: 'custom',
    configFile: false,
    plugins: [vue()],
    root: resolve('.'),
    server: { fs: { strict: false }, middlewareMode: true },
  })
})

afterAll(async () => {
  await server?.close()
})

describe('theme token fixture', () => {
  it('renders every promised wrapper in the colors fixture and preserves the supplied impact names', async () => {
    const html = await renderFixture('colors', ['AppButton', 'AppInput', 'AppSelect', 'AppTable', 'AppDialog'])

    for (const wrapper of ['AppButton', 'AppInput', 'AppSelect', 'AppTable', 'AppDialog']) {
      expect(html).toContain(wrapper)
    }
    expect(html).toContain('影响 5 个组件')
  })

  it('left-aligns all four visible colors AppButtons within their shared 72 px by Theme-height contract', async () => {
    const html = await renderFixture('colors', ['AppButton'])
    const source = await readFile(resolve('apps/web/src/preview/ThemeTokenFixture.vue'), 'utf8')
    const sizedButtons = html.match(/<button[^>]*theme-token-fixture__color-button[^>]*>/g) ?? []
    const sizingRule = source.match(/\.theme-token-fixture__color-button\.app-button\s*\{([^}]*)\}/)?.[1] ?? ''

    expect(sizedButtons).toHaveLength(4)
    expect(sizingRule).toContain('width: 72px')
    expect(sizingRule).toContain('--sd-button-height: var(--theme-component-app-button-height, 32px)')
    expect(sizingRule).toContain('justify-self: start')
    expect(sizingRule).toContain('margin-left: 0')
  })

  it('uses the real runtime Schema component names in the colors impact footer', async () => {
    const impacts = [...new Set(themeSchema.colors.fields.flatMap((field) => field.impacts))]
    const html = await renderFixture('colors', impacts)

    expect(impacts).toEqual(['AppButton', 'AppInput', 'AppSelect', 'AppDialog', 'AppTable'])
    expect(html).toContain('影响 5 个组件 · AppButton、AppInput、AppSelect、AppDialog、AppTable')
  })

  it('maps every advertised success, warning, xs and small/large radius Token into a real wrapper preview', async () => {
    const source = await readFile(resolve('apps/web/src/preview/ThemeTokenFixture.vue'), 'utf8')

    expect(source).toContain('--sd-button-primary-color: var(--theme-color-success)')
    expect(source).toContain('--sd-select-border-color: var(--theme-color-warning)')
    expect(source).toContain('--sd-button-icon-gap: var(--theme-spacing-xs)')
    expect(source).toContain('--sd-button-radius: var(--theme-radius-sm)')
    expect(source).toContain('--sd-dialog-radius: var(--theme-radius-lg)')
  })

  it('renders visible real-wrapper consumers for the remaining editable color and spacing Tokens', async () => {
    const source = await readFile(resolve('apps/web/src/preview/ThemeTokenFixture.vue'), 'utf8')
    const html = await renderFixture('spacing', ['AppButton', 'AppInput', 'AppSelect', 'AppTable', 'AppDialog'])

    expect(source).toContain('<AppButton class="theme-token-fixture__color-button" type="primary" disabled>信息</AppButton>')
    expect(source).toContain('<AppInput model-value="" placeholder="辅助文本 Token" />')
    expect(source).toContain('<AppSelect open model-value="course" :options="options" />')
    expect(html).toContain('app-dialog--preview')
    expect(html).toContain('教育管理主题')
    expect(html).toContain('组件资产包')
  })

  it('uses spacing.sm as the direct gap between real spacing fixture actions', async () => {
    const source = await readFile(resolve('apps/web/src/preview/ThemeTokenFixture.vue'), 'utf8')
    const html = await renderFixture('spacing', ['AppButton'])

    expect(effectiveRegularActionGap(source)).toBe('var(--theme-spacing-sm, var(--space-2))')
    expect(html).toMatch(/class="theme-token-fixture__regular-action"[^>]*><button/)
    expect(html).toMatch(/上一步[\s\S]*?<\/button><button[\s\S]*?下一步/)
  })

  it('reports only wrappers that consume the danger Token and keeps the supplied footer accurate', async () => {
    const dangerImpacts = themeSchema.colors.fields.find((field) => field.path === 'tokens.color.danger')?.impacts
    const html = await renderFixture('colors', dangerImpacts ?? [])

    expect(dangerImpacts).toEqual(['AppButton', 'AppInput', 'AppSelect'])
    expect(html).toContain('影响 3 个组件 · AppButton、AppInput、AppSelect')
  })

  it.each([
    ['spacing', 'AppTable'],
    ['shape', 'AppDialog'],
    ['componentDefaults', 'AppButton'],
  ] as const)('renders the %s fixture with a real %s wrapper', async (section, wrapper) => {
    const html = await renderFixture(section, [wrapper])

    expect(html).toContain(`theme-token-fixture--${section}`)
    expect(html).toContain(wrapper)
  })
})

async function renderFixture(section: ThemeSectionId, impacts: string[]): Promise<string> {
  const { default: ThemeTokenFixture } = await server.ssrLoadModule('/apps/web/src/preview/ThemeTokenFixture.vue')
  const app = createSSRApp(ThemeTokenFixture, { impacts, section, theme: alternateTheme() })
  app.provide(ID_INJECTION_KEY, { current: 0, prefix: 1024 })
  app.provide(ZINDEX_INJECTION_KEY, { current: 0 })
  return renderToString(app)
}

function alternateTheme(): ThemePayloadV2 {
  return {
    ...themeDefaults,
    components: { AppButton: { height: 40, horizontalPadding: 20, iconGap: 12 } },
    tokens: {
      ...themeDefaults.tokens,
      color: { ...themeDefaults.tokens.color, brandPrimary: '#1677FF' },
      radius: { ...themeDefaults.tokens.radius, md: 10, lg: 14 },
      shadow: { ...themeDefaults.tokens.shadow, card: 'medium' },
      spacing: { ...themeDefaults.tokens.spacing, md: 16 },
    },
  }
}

function effectiveRegularActionGap(source: string): string | undefined {
  const candidates = [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selectors, declarations], order) => selectors.split(',').map((selector) => ({
      declarations,
      order,
      selector: selector.trim(),
    })))
    .filter(({ selector }) => selectorMatchesRegularAction(selector))
    .flatMap(({ declarations, order, selector }) => {
      const gap = declarations.match(/(?:^|;)\s*gap:\s*([^;]+);/)?.[1]?.trim()
      return gap ? [{ gap, order, specificity: selectorSpecificity(selector) }] : []
    })
    .sort((left, right) => compareSpecificity(left.specificity, right.specificity) || left.order - right.order)

  return candidates.at(-1)?.gap
}

function selectorMatchesRegularAction(selector: string): boolean {
  const tokens = selector.replace(/\s*>\s*/g, ' > ').trim().split(/\s+/)
  const nodes = [
    { classes: ['theme-token-fixture__regular-action'], tag: 'span' },
    { classes: [], tag: 'article' },
    { classes: ['theme-token-fixture__spacing'], tag: 'div' },
    { classes: ['theme-token-fixture', 'theme-token-fixture--spacing'], tag: 'section' },
  ]

  return matchesSelectorFromRight(tokens, nodes, tokens.length - 1, 0)
}

function matchesSelectorFromRight(
  tokens: string[],
  nodes: Array<{ classes: string[]; tag: string }>,
  tokenIndex: number,
  nodeIndex: number,
): boolean {
  if (!matchesSimpleSelector(tokens[tokenIndex], nodes[nodeIndex])) return false
  if (tokenIndex === 0) return true

  const directParent = tokens[tokenIndex - 1] === '>'
  const previousTokenIndex = tokenIndex - (directParent ? 2 : 1)
  if (previousTokenIndex < 0) return true

  if (directParent) {
    return nodeIndex + 1 < nodes.length
      && matchesSelectorFromRight(tokens, nodes, previousTokenIndex, nodeIndex + 1)
  }

  return nodes.slice(nodeIndex + 1).some((_, ancestorOffset) => matchesSelectorFromRight(
    tokens,
    nodes,
    previousTokenIndex,
    nodeIndex + ancestorOffset + 1,
  ))
}

function matchesSimpleSelector(selector: string, node: { classes: string[]; tag: string }): boolean {
  const negated = [...selector.matchAll(/:not\(([^)]+)\)/g)].map(([, value]) => value)
  const withoutNegated = selector.replace(/:not\([^)]+\)/g, '')
  const tag = withoutNegated.match(/^[a-z][\w-]*/i)?.[0]
  const classes = withoutNegated.match(/\.[\w-]+/g)?.map((value) => value.slice(1)) ?? []

  return (!tag || tag === node.tag)
    && classes.every((value) => node.classes.includes(value))
    && negated.every((value) => !matchesSimpleSelector(value, node))
}

function selectorSpecificity(selector: string): [number, number, number] {
  const withoutNot = selector.replace(/:not\(([^)]+)\)/g, ' $1 ')
  const ids = (withoutNot.match(/#[\w-]+/g) ?? []).length
  const classes = (withoutNot.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) ?? []).length
  const types = (withoutNot.match(/(^|[\s>+~])([a-z][\w-]*)/gi) ?? []).length
  return [ids, classes, types]
}

function compareSpecificity(left: [number, number, number], right: [number, number, number]): number {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}
