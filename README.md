# Context Meter for Claude Code

**See your context window and auto-compact point all the time, right above the message box.**
No typing `/context`. No surprise compaction.

![Context Meter: a coloured context bar above the message box, and a details panel](assets/social-preview.png)

## What you get

### One line, always on screen

![The meter line above the message box](assets/meter-line.png)

- **Coloured bar** of what is filling your context window
- **Percentage and token count**, for example `17%  165K / 1M`
- **Auto-compact point** as a fixed percentage, marked on the bar
- **Details** button on the right

### Colour warnings as you fill up

![The meter in blue, amber and red](assets/warning-states.png)

The percentage is blue while there is room, amber from 70% of the way to auto-compact, and red from 90%.
It also asks Claude Code for a pop-up notice at 75% and 90% of the way there, and when compaction starts.
Whether and where that pop-up shows depends on the app; it has not been confirmed in the desktop app, so rely on the colours.

### The full breakdown, one click away

Click **Details** or type `/meter`.

<img src="assets/details-panel.png" width="480" alt="Context window panel with messages, MCP tools, system tools, system prompt, skills, memory files and free space">

Messages, MCP tools, system tools, system prompt, skills, memory files, auto-compact buffer and free space,
with expandable lists of your MCP tools and memory files. The layout follows Claude Code's own context card.

<sub>Images are rendered from the mod's own drawing code with sample numbers. Fonts and button styles can differ slightly in the app.</sub>

## Install

In Claude Code:

```
/plugin install context-meter --marketplace JossefHLV/context-meter
```

Or from a terminal:

```
claude plugin marketplace add JossefHLV/context-meter
claude plugin install context-meter@context-meter
```

Then start a new session and send a message.

## Requirements

- Claude Code **2.1.326 or newer** (the version that supports mods)
- Built and used in the **Code tab of the Claude desktop app** on Windows. Other systems and the terminal have not been tested.

## Privacy

It reads only the usage numbers Claude Code provides. It keeps each session's last numbers in Claude Code's mod storage on your computer
so the line can draw sooner. It changes nothing in your conversation,
and contacts no outside service of its own. While the details panel is open, Claude Code counts tokens the same way `/context` does.
The whole mod is a few hundred lines in [`hooks/`](hooks/), so you can read it before installing.

## Options

Two switches at the top of [`hooks/register.tsx`](hooks/register.tsx):

| Switch | Default | Other choice |
|---|---|---|
| `STYLE` | `'line'`, the wide line | `'chip'`, a small meter beside the message box |
| `SHOW_PLAN` | `false` | `true` adds plan limits to the panel |

## Uninstall

```
claude plugin uninstall context-meter@context-meter
```

## FAQ

**How do I see how much context Claude Code has left?**
With this mod the figure is always above your message box.

**When does auto-compact happen?**
It depends on your model and your own auto-compact setting, and it can differ per model. The meter reads the window
and the exact auto-compact point from Claude Code for each session, so a 600K setting shows `/ 600K` and a 1M model shows `/ 1M`,
each with its own auto-compact percentage. Tested and checked against `/context` with four settings: the default **1M**, **800K**, **600K** and **400K**.
Any other value is read the same way, since nothing is hard-coded, but those have not been tried.

**Why is the line missing in an old session?**
The desktop app stops the process of an idle session, and mods run inside it. The line returns after your next message there.

**How is this different from `/context`?**
`/context` shows a snapshot when you ask. This stays on screen and updates while you work.

## License

[MIT](LICENSE)

---

Unofficial community project. Not affiliated with or endorsed by Anthropic.
