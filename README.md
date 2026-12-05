# Context Meter

A Claude Code mod that shows how full your context window is, and where auto-compact happens.

- One line above the message box: coloured usage bar, percentage, tokens, auto-compact point.
- A details panel (click **Details**, or type `/meter`) with the breakdown by category.
- Pop-up warnings as you get close to auto-compact.

It only reads the usage numbers the app provides, and writes no files. It contacts no outside service of its own;
while the panel is open, the app counts tokens the same way `/context` does.

## Install

Type this in Claude Code:

```
/plugin install context-meter --marketplace JossefHLV/context-meter
```

Then start a new session. Needs Claude Code 2.1.326 or newer. Built for the Code tab of the Claude desktop app.
