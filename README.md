# Codex++ Compact Command

A [Codex++](https://github.com/b-nnett/codex-plusplus) tweak that lets typed `/compact` submissions delegate to Codex Desktop's native `Compact` slash-menu action.

## Features

- Intercepts `/compact` when submitted with Enter, composer submit, or send button click.
- Clears the composer before running.
- Activates the native `Compact` row already rendered by Codex Desktop.
- Shows a small toast when the native action is unavailable in the current view.

The tweak does not implement compaction itself. Codex Desktop still owns the actual compaction flow.

## Install

Drop this folder into:

```sh
~/Library/Application\ Support/codex-plusplus/tweaks/
```

Then reload tweaks from Codex++.

## Manifest

Tweak id: `co.bennett.compact-command`
