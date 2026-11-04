/**
 * dsh-voice-input-ru — plugin-owned stylesheet.
 *
 * Injected as one <style data-plugin data-plugin-css> tag inside apply() and
 * removed by the disposer, so a stopped or HMR-reloaded plugin never leaves a
 * stray sheet behind. Every rule is scoped through the plugin's own
 * data-plugin attribute — never through host internals — and colors come only
 * from the host's semantic alias tokens, so the mic follows light/dark themes.
 */

export const STYLE_ID = 'dsh-voice-input-ru/styles'

export const CSS_TEXT = `
[data-plugin="dsh-voice-input-ru"].dshvmic {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: none;
  margin: 0;
  padding: 0;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  border: 0;
  border-radius: 50%;
  cursor: pointer;
  outline: none;
  transition: color 120ms ease, background-color 120ms ease;
}
[data-plugin="dsh-voice-input-ru"].dshvmic:hover:not(:disabled),
[data-plugin="dsh-voice-input-ru"].dshvmic:focus-visible {
  background: var(--dsw-alias-interactive-bg-hover);
}
[data-plugin="dsh-voice-input-ru"].dshvmic:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
}
[data-plugin="dsh-voice-input-ru"].dshvmic:focus-visible {
  box-shadow: 0 0 0 2px var(--dsw-alias-border-l3);
}
[data-plugin="dsh-voice-input-ru"].dshvmic:disabled {
  color: var(--dsw-alias-label-dimmed);
  cursor: default;
}
[data-plugin="dsh-voice-input-ru"].dshvmic[aria-pressed="true"] {
  color: var(--dsw-alias-state-error-primary);
  background: var(--dsw-alias-interactive-bg-hover-danger);
}
[data-plugin="dsh-voice-input-ru"].dshvmic[aria-pressed="true"] .dshvmic-wave {
  animation: dshvmic-pulse 1.3s ease-in-out infinite;
}
@keyframes dshvmic-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
@media (prefers-reduced-motion: reduce) {
  [data-plugin="dsh-voice-input-ru"].dshvmic[aria-pressed="true"] .dshvmic-wave {
    animation: none;
  }
}
`

/** Append the sheet once; returns a disposer when this call added the tag. */
export function injectStyles(): (() => void) | undefined {
  if (typeof document === 'undefined') return undefined
  if (document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`) !== null) return undefined
  const tag = document.createElement('style')
  tag.dataset.plugin = 'dsh-voice-input-ru'
  tag.dataset.pluginCss = STYLE_ID
  tag.textContent = CSS_TEXT
  document.head.appendChild(tag)
  return () => {
    tag.remove()
  }
}
