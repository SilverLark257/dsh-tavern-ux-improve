import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

// 通用设置中的宿主外观组同时包含浅色/深色与系统字体设置。Tavern 自己的外观页仍叫
// 「外观」，因此这里只调整中文文案，明确“系统设置”和“酒馆阅读设置”的边界。
// 宿主升级后若打包结构或文案变化，安全跳过对应条目，而不是阻断安装。
const COPY_RULES = [
  {
    key: 'appearance.title',
    pattern: /("appearance\.title"\s*:\s*)`外观`/g,
    replacement: '$1`系统外观`',
    expected: '系统外观'
  },
  {
    key: 'fontSize.text.title',
    pattern: /("fontSize\.text\.title"\s*:\s*)`字号大小`/g,
    replacement: '$1`系统字号`',
    expected: '系统字号'
  },
  {
    key: 'fontSize.text.description',
    pattern: /("fontSize\.text\.description"\s*:\s*)`(?:仅影响会话内容的字号|影响 DSH 原生界面[^`]*?)`/g,
    replacement: '$1`影响 DSH 界面、输入框、标签和辅助文字；酒馆正文请在 Tavern 外观页调整，未手动设置时沿用当前皮肤默认。`',
    expected: '未手动设置时沿用当前皮肤默认'
  },
  {
    key: 'fontFamily.text.description',
    pattern: /("fontFamily\.text\.description"\s*:\s*)`用于界面与会话正文。多个字体用逗号分隔，留空使用默认字体`/g,
    replacement: '$1`用于 DSH 界面、原生会话及未被酒馆皮肤覆盖的文本。多个字体用逗号分隔，留空使用默认字体。`',
    expected: '未被酒馆皮肤覆盖的文本'
  }
]

export function patchSystemAppearanceTitle(directory) {
  const manifest = JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8'))
  if (manifest.name !== '@deepseek-ai/dsh-client-ui-theme') {
    throw new Error('系统外观文案补丁仅适用于 dsh-client-ui-theme')
  }

  const file = path.join(directory, 'lib', 'client.js')
  let before
  try {
    before = readFileSync(file, 'utf8')
  } catch {
    return null
  }

  let after = before
  let changed = false
  const skipped = []

  for (const rule of COPY_RULES) {
    const matches = [...after.matchAll(rule.pattern)]
    if (matches.length === 1) {
      after = after.replace(rule.pattern, rule.replacement)
      changed = true
    } else if (!after.includes(rule.expected)) {
      skipped.push(rule.key)
    }
  }

  if (!changed) {
    if (skipped.length) return { changed: false, skipped }
    return false
  }

  try {
    writeFileSync(file, after)
  } catch (error) {
    throw error
  }
  return { changed: true, skipped }
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectExecution) {
  const directory = process.argv[2]
  if (!directory) {
    console.error('用法: node system-appearance-title-patch.mjs <dsh-client-ui-theme目录>')
    process.exit(2)
  }

  try {
    const result = patchSystemAppearanceTitle(directory)
    if (result?.changed) {
      const skipped = result.skipped?.length ? `；未匹配并跳过：${result.skipped.join(', ')}` : ''
      console.log(`系统外观文案补丁已应用${skipped}`)
    } else if (result?.skipped?.length) {
      console.log(`当前宿主版本的文案锚点不匹配，已安全跳过：${result.skipped.join(', ')}`)
    } else {
      console.log('系统外观文案已经是目标状态，无需重复修改')
    }
  } catch (error) {
    console.error(`系统外观文案补丁未应用：${error.message}`)
    process.exit(1)
  }
}
