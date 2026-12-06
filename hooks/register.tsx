import type { Register } from 'claude-code'

// Context Meter: one line above the message box, and a details panel (Details button or /meter).
// It only reads the app's own usage numbers. No files, no changes to your conversation.
// Opening the panel has the app count tokens the way /context does.

// Plan limits in the panel: off, because the app already shows them. Set to true to bring them back.
const SHOW_PLAN: boolean = false

// 'line' = one wide line above the message box. 'chip' = small chip beside it.
const STYLE: 'line' | 'chip' = 'line'

const PANEL = 'context-panel'
const CHIP_WIDTH = 10

// Colours taken from Claude's own context card
const BLUE = '#3987e5'
const ORANGE = '#e66a24'
const TEAL = '#00a38c'
const AMBER = '#d39207'
const RED = '#f85149'
const GREY = '#949494'
const DIM_GREY = '#5f5f5f'
const FREE = '#2c2c2c'
const WHITE = '#ececec'
const PALETTE = [BLUE, ORANGE, TEAL, AMBER]

let tokens: number | undefined
let size = 0 // the window the app measures against: honours your auto-compact window setting
let haveWindow = false // true once `size` comes from the app's own breakdown
let compactAt: number | undefined
let compactOff = false
let detail: any
let limits: { kind: string; percentUsed: number; resetsAt?: string }[] = []
let warned = 0
let timer: unknown
let panelOpen = false
let showTools = false
let showMemory = false
let narrow = false
let chipBroken = false
let asking = false
let logged = false
let savedMark = ''

const short = (n: number) => {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(2)}M`
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}K`
  return `${Math.round(n)}`
}

const compactPercent = () => (compactAt && size ? `${+((compactAt / size) * 100).toFixed(1)}%` : '')

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Blue while there is room, amber from 70% of the way to auto-compact, red from 90%
function chipData() {
  const used = tokens ?? 0
  const limit = compactAt ?? size
  const close = limit > 0 ? (used / limit) * 100 : 0
  const percent = size > 0 ? (used / size) * 100 : 0
  const barColor = close >= 90 ? RED : close >= 70 ? AMBER : BLUE
  return {
    title: tokens === undefined ? '—' : `${Math.round(percent)}%`,
    textColor: close >= 70 ? barColor : WHITE,
    barColor,
    filled: used > 0 ? Math.max(1, Math.min(CHIP_WIDTH, Math.round((percent / 100) * CHIP_WIDTH))) : 0,
    caption: compactAt ? `${short(Math.max(0, compactAt - used)).replace(/\.\d/, '')} left` : `of ${short(size)}`,
  }
}

// The whole meter line as one graphic, so it can never wrap onto a second row
const LINE_HEIGHT = 22
const LIGHT_BLUE = '#7db4f5'
const RIGHT_BLOCK = 286 // room for the percentage, token count and auto-compact tag

// The app measures the line in character columns; 7px each, less room for the Details button
const lineWidth = (columns: number) => Math.max(520, Math.min(1500, Math.round(columns * 7) - 90))

function lineSvg(width: number) {
  const window = size || 1
  const used = tokens ?? 0
  const data = chipData()
  const barX = 68
  const rightX = width - RIGHT_BLOCK
  const barW = rightX - 14 - barX
  const taken: any[] = (detail?.categories ?? [])
    .filter((c: any) => c.kind === 'used' && c.tokens > 0)
    .sort((a: any, b: any) => b.tokens - a.tokens)
  // Scale the category estimates so the bar's length matches the real total
  const sum = taken.reduce((total, c) => total + c.tokens, 0)
  const filled = used > 0 ? Math.max(6, Math.min(1, used / window) * barW) : 0

  let x = barX
  const segments = taken
    .map((c, i) => {
      const part = (c.tokens / (sum || 1)) * filled
      const rect = `<rect x="${x}" y="6" width="${Math.max(0.5, part - 1)}" height="10" fill="${PALETTE[i] ?? GREY}"/>`
      x += part
      return rect
    })
    .join('')
  const marker = compactAt
    ? `<rect x="${barX + Math.min(1, compactAt / window) * barW - 2}" y="2" width="2" height="18" fill="${AMBER}"/>`
    : ''
  const tag = compactAt ? `Auto-compact ${compactPercent()}` : compactOff ? 'Auto-compact off' : ''
  const tagFill = compactAt ? '#3a2c0c' : '#333333'
  const tagText = compactAt ? '#f0b83f' : GREY

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${LINE_HEIGHT}" viewBox="0 0 ${width} ${LINE_HEIGHT}" font-family="system-ui, 'Segoe UI', sans-serif" font-size="13.5">` +
    `<text x="0" y="16" fill="${WHITE}" font-size="14" font-weight="600">Context</text>` +
    `<clipPath id="line"><rect x="${barX}" y="6" width="${barW}" height="10" rx="5"/></clipPath>` +
    `<rect x="${barX}" y="6" width="${barW}" height="10" rx="5" fill="#3d3d3d"/>` +
    `<g clip-path="url(#line)">${segments || `<rect x="${barX}" y="6" width="${filled}" height="10" fill="${BLUE}"/>`}</g>` +
    marker +
    `<text x="${rightX}" y="17" font-size="17" font-weight="700" fill="${data.barColor === BLUE ? LIGHT_BLUE : data.barColor}">${data.title}</text>` +
    `<text x="${rightX + 46}" y="16" fill="#a8a8a8">${short(used)} / ${short(size)}</text>` +
    (tag
      ? `<rect x="${width - 148}" y="0" width="148" height="22" rx="6" fill="${tagFill}"/>` +
        `<text x="${width - 74}" y="15.5" fill="${tagText}" font-size="13" text-anchor="middle">${tag}</text>`
      : '') +
    `</svg>`
  )
}

function cardSvg() {
  const used = tokens ?? 0
  const all: any[] = detail?.categories ?? []
  const window = size || 1
  const taken = all.filter(c => c.kind === 'used' && c.tokens > 0).sort((a, b) => b.tokens - a.tokens)
  const rows = [
    ...taken.map((c, i) => ({ ...c, fill: PALETTE[i] ?? GREY })),
    ...all.filter(c => c.kind === 'buffer').map(c => ({ ...c, fill: DIM_GREY })),
    ...all.filter(c => c.kind === 'free').map(c => ({ ...c, fill: FREE })),
    ...all.filter(c => c.kind === 'deferred' && c.tokens > 0).map(c => ({ ...c, fill: DIM_GREY })),
  ]

  let x = 20
  const segments = rows
    .filter(r => r.kind === 'used')
    .map(r => {
      const width = Math.max(3, (r.tokens / window) * 420)
      const part = `<rect x="${x}" y="52" width="${Math.max(1, width - 2)}" height="10" fill="${r.fill}"/>`
      x += width
      return part
    })
    .join('')

  const marker = compactAt
    ? `<rect x="${20 + Math.min(1, compactAt / window) * 420 - 1}" y="48" width="2" height="18" fill="${AMBER}"/>`
    : ''
  const compactLine = compactAt
    ? `Auto-compact at ${compactPercent()} (${short(compactAt)})  ·  ${short(Math.max(0, compactAt - used))} left`
    : compactOff
      ? 'Auto-compact is off'
      : ''

  const list = rows
    .map((r, i) => {
      const y = 116 + i * 30
      const share = r.kind === 'deferred' ? '—' : `${((r.tokens / window) * 100).toFixed(1)}%`
      return (
        `<rect x="20" y="${y - 11}" width="12" height="12" rx="2" fill="${r.fill}"/>` +
        `<text x="40" y="${y}" fill="${WHITE}">${escape(r.name)}</text>` +
        `<text x="368" y="${y}" fill="${GREY}" text-anchor="end">${short(r.tokens)}</text>` +
        `<text x="440" y="${y}" fill="${WHITE}" text-anchor="end">${share}</text>`
      )
    })
    .join('')

  const height = 112 + rows.length * 30
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="${height}" viewBox="0 0 460 ${height}" font-family="system-ui, 'Segoe UI', sans-serif" font-size="15">` +
    `<rect x="0.5" y="0.5" width="459" height="${height - 1}" rx="12" fill="#1a1a1a" stroke="#2e2e2e"/>` +
    `<circle cx="28" cy="27" r="8" fill="none" stroke="${GREY}" stroke-width="1.5"/>` +
    `<path d="M28 27 V19 A8 8 0 0 1 36 27 Z" fill="${GREY}"/>` +
    `<text x="46" y="32" fill="${WHITE}">Context window</text>` +
    `<text x="440" y="32" fill="${GREY}" text-anchor="end">${short(used)} / ${short(size)} (${Math.round((used / window) * 100)}%)</text>` +
    `<clipPath id="bar"><rect x="20" y="52" width="420" height="10" rx="5"/></clipPath>` +
    `<rect x="20" y="52" width="420" height="10" rx="5" fill="${FREE}"/>` +
    `<g clip-path="url(#bar)">${segments}</g>${marker}` +
    `<text x="20" y="86" fill="${GREY}" font-size="13">${compactLine}</text>` +
    list +
    `</svg>`
  )
}

// The last numbers of each session are kept, so the line can draw at once when it reloads
async function remember($: any) {
  const mark = `${tokens}:${compactAt}`
  if (tokens === undefined || mark === savedMark) return
  const id = await $.session.id()
  await $.store.set(`last:${id}`, { tokens, size, compactAt: compactAt ?? null, categories: detail?.categories ?? [] })
  savedMark = mark
}

async function recall($: any) {
  try {
    const id = await $.session.id()
    const saved: any = await $.store.get(`last:${id}`)
    if (!saved || tokens !== undefined) return
    tokens = saved.tokens
    size = saved.size
    haveWindow = true
    compactAt = saved.compactAt ?? undefined
    detail = detail ?? { categories: saved.categories }
    $.ui.invalidate('ui.render')
  } catch {
    // nothing saved yet
  }
}

// detailed = also work out the per-category list
async function refresh($: any, detailed: boolean) {
  try {
    // 'full' counts the same way /context does; 'summary' is a quick estimate on your PC
    const how = panelOpen ? 'full' : 'summary'
    const usage = await $.session.usage(detailed ? { breakdown: how } : undefined)
    tokens = usage.context.tokens ?? tokens
    const liveWindow = usage.context.window
    limits = usage.rateLimits ?? []

    const found = usage.context.breakdown
    if (found) {
      detail = found
      // maxTokens is the window the app itself uses (a 600K setting gives 600K, not the model's 1M)
      size = found.maxTokens > 0 ? found.maxTokens : liveWindow
      haveWindow = true
      compactOff = found.isAutoCompactEnabled === false
      compactAt = compactOff ? undefined : found.autoCompactThreshold
    }

    // Warn once at 75% and once at 90% of the way to auto-compact
    if (!haveWindow) size = liveWindow // no breakdown yet: the model's own window, for now
    const limit = compactAt ?? size
    if (tokens !== undefined && limit > 0) {
      const close = (tokens / limit) * 100
      const step = close >= 90 ? 90 : close >= 75 ? 75 : 0
      if (step > warned) {
        $.ui.toast(
          `Context is at ${Math.round((tokens / size) * 100)}%` + (compactAt ? `, auto-compact at ${compactPercent()}` : ''),
        )
      }
      warned = step
    }

    if (size) $.ui.invalidate('ui.render')
    await remember($)
  } catch (error) {
    // keep the last numbers, and leave one note in the log for diagnosis
    if (!logged) $.ui.log(`context-meter: could not read usage: ${error}`)
    logged = true
  }
}

async function openPanel($: any) {
  panelOpen = true
  const opened = await $.ui.open({ id: PANEL, title: 'Context' })
  if (opened && opened.isPlaced === false) $.ui.toast('The context panel could not be shown here')
  await refresh($, true)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    // The timer goes first, so no later failure can stop the updates
    if (!timer) {
      let ticks = 0
      timer = $.clock.every(5000, () => {
        ticks += 1
        // The full count is only redone after a turn, not on the timer
        void refresh($, !panelOpen && ticks % 6 === 0)
      })
    }
    await recall($)
    await refresh($, true) // with the breakdown, so the window is right from the first draw
    try {
      await $.command.register({ name: 'meter', description: 'Open the context window panel (or: /meter test, to try the pop-up)', argumentHint: '[test]', immediate: true })
    } catch {
      // another copy already registered /meter
    }
    return result
  })

  // A window opened or came back to this session: draw straight away
  on('session.attach', async ($, e, next) => {
    const result = await next(e)
    await recall($)
    await refresh($, false)
    return result
  })

  // The app pushes new figures after each turn
  on('session.measure', async ($, e, next) => {
    tokens = e.context.tokens ?? tokens
    if (!haveWindow) size = e.context.window
    $.ui.invalidate('ui.render')
    return next(e)
  })

  // /clear empties the conversation: drop the old numbers
  on('command.run', { command: 'clear' }, async ($, e, next) => {
    const result = await next(e)
    tokens = undefined
    detail = undefined
    warned = 0
    savedMark = ''
    void refresh($, true)
    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    await refresh($, true)
    return result
  })

  on('session.compact', async ($, e, next) => {
    $.ui.toast('Compacting now: older messages are being summarised')
    const result = await next(e)
    warned = 0
    tokens = undefined // the old figure no longer applies
    void refresh($, true)
    return result
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'meter' }, async ($, e, next) => {
    // `/meter test` fires a pop-up, so you can see whether this app shows them
    if (e.args.trim().toLowerCase() === 'test') {
      $.ui.toast('Context Meter test: if you can see this, pop-ups work here')
      return { text: 'Test pop-up sent. If no pop-up appeared, this app does not show them.' }
    }
    await openPanel($)
    return {}
  })

  on('ui.message', async ($, e, next) => {
    if ((e.data as any)?.open) await openPanel($)
    return next(e)
  })

  on('ui.fault', ($, e, next) => {
    chipBroken = true
    $.ui.invalidate('ui.render')
    return next(e)
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANEL) panelOpen = false
    return next(e)
  }).catch(($, e, next) => next(e))

  // The side chip, in the free space to the right of the message box
  on('ui.render', { component: 'BesidePrompt' }, ($, e, next) => {
    narrow = e.props.maxColumns < CHIP_WIDTH
    if (STYLE !== 'chip' || !size || narrow) return next(e)
    const elements: any = $.ui.resolve(e)
    const { Box, Text, Client } = elements
    const data = chipData()

    if (Client && !chipBroken) {
      return <Client key="chip" module="./chip.tsx" props={data} width={CHIP_WIDTH} height={3} />
    }
    return (
      <Box flexDirection="column" width={CHIP_WIDTH}>
        <Text bold color={data.textColor}>
          {data.title}
        </Text>
        <Box flexDirection="row">
          <Text color={data.barColor}>{'━'.repeat(data.filled)}</Text>
          <Text dimColor>{'━'.repeat(CHIP_WIDTH - data.filled)}</Text>
        </Box>
        <Text dimColor>{data.caption}</Text>
      </Box>
    )
  })

  // One wide line above the message box (also the fallback when the chip has no room)
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.props.hasSurvey || (STYLE === 'chip' && !narrow)) return next(e)
    // No numbers yet: say so instead of leaving a gap, and ask for them
    if (!size) {
      if (!asking) {
        asking = true
        void refresh($, false).then(() => {
          asking = false
        })
      }
      const { Text } = $.ui.resolve(e)
      return <Text dimColor>Context · reading…</Text>
    }
    const elements: any = $.ui.resolve(e)
    const { Box, Text, Button, Svg } = elements
    const data = chipData()
    const summary = `${data.title} of the context window used` + (compactAt ? `, auto-compact at ${compactPercent()}` : '')

    const width = lineWidth(e.props.bodyColumns)

    // space-between pins Details to the far right
    return (
      <Box flexDirection="row" width="100%" alignItems="center" justifyContent="space-between" paddingX={1}>
        {Svg ? (
          <Svg source={lineSvg(width)} alt={summary} width={width} height={LINE_HEIGHT} />
        ) : (
          <Text color={data.barColor}>{summary}</Text>
        )}
        <Button key="details" plain onPress={() => void openPanel($)}>
          <Text color={LIGHT_BLUE}>Details</Text>
        </Button>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANEL }, ($, e, next) => {
    const elements: any = $.ui.resolve(e)
    const { Box, Text, Button, Svg } = elements
    if (!detail) return <Text dimColor>Counting…</Text>

    const tools: any[] = [...(detail.mcpTools ?? [])].sort((a, b) => b.tokens - a.tokens)
    const memory: any[] = detail.memoryFiles ?? []
    const memoryTotal = memory.reduce((sum, file) => sum + file.tokens, 0)

    return (
      <Box flexDirection="column" gap={1}>
        {Svg ? (
          <Svg source={cardSvg()} alt={`Context window: ${short(tokens ?? 0)} of ${short(size)} used`} />
        ) : (
          <Text>{`Context window: ${short(tokens ?? 0)} of ${short(size)}`}</Text>
        )}
        <Button
          key="tools"
          label={`${showTools ? '⌄' : '›'} MCP tools (${tools.length})`}
          onPress={() => {
            showTools = !showTools
            $.ui.invalidate('ui.render')
          }}
        />
        {showTools ? (
          <Box flexDirection="column">
            {tools.slice(0, 15).map(tool => (
              <Text dimColor>{`${short(tool.tokens)}   ${tool.serverName} · ${tool.name.split('__').pop()}`}</Text>
            ))}
            {tools.length > 15 ? <Text dimColor>{`and ${tools.length - 15} smaller ones`}</Text> : null}
          </Box>
        ) : null}
        <Button
          key="memory"
          label={`${showMemory ? '⌄' : '›'} Memory files (${memory.length}, ${short(memoryTotal)})`}
          onPress={() => {
            showMemory = !showMemory
            $.ui.invalidate('ui.render')
          }}
        />
        {showMemory ? (
          <Box flexDirection="column">
            {memory.map(file => (
              <Text dimColor>{`${short(file.tokens)}   ${file.path}`}</Text>
            ))}
          </Box>
        ) : null}
        {SHOW_PLAN ? (
          <Box flexDirection="column">
            {limits.map(l => (
              <Text dimColor>{`${l.kind === 'five_hour' ? '5-hour' : l.kind === 'seven_day' ? 'weekly' : l.kind} ${Math.round(l.percentUsed)}% used`}</Text>
            ))}
          </Box>
        ) : null}
      </Box>
    )
  })
}
