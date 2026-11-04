/**
 * dsh-voice-input-ru — Client half (installed package bundle entry).
 *
 * Registers the microphone seat into the composer's `conversation.input.right`
 * slot (compact controls before the submit action), right next to the message
 * input. The seat runs the browser's Web Speech API and writes recognized text
 * into the composer draft through the session standard kit (`useInput` +
 * `inputActions.setDraft`), which the host hands to every entry of that slot —
 * no other client service is needed.
 *
 * This module is the body of the package's `./client` export: tsdown bundles
 * it (external `react` — the browser module table supplies it via the injected
 * `require`) into the web boot handoff shape
 * (`window.__ModuleLoader__.load({ id, factory })`).
 */

import { createElement as h } from 'react'
import { MicSeat, type MicSeatProps } from './MicSeat'
import { injectStyles } from './styles'

declare const module: { exports: Record<string, unknown> }

const NS = 'dsh-voice-input-ru'

/** Structural face of the client root context for the services we declare. */
interface VoiceInputCtx {
  slots: {
    inject(slot: string, callback: () => unknown): unknown
    register(options: Record<string, unknown>, component: (props: unknown) => unknown): unknown
  }
  effect(fn: () => void | (() => void) | undefined, label?: string): void
}

/** Client plugin body. */
function apply(ctx: VoiceInputCtx): void {
  // One plugin-owned stylesheet, removed again on stop/reload.
  ctx.effect(() => injectStyles(), `${NS}: styles`)

  // Additive list seat: fresh id beside the shipped entries, never a
  // replacement of shipped UI.
  ctx.slots.inject('conversation.input.right', () =>
    ctx.slots.register(
      { name: 'conversation.input.right', id: NS, order: 100 },
      (props: unknown) => h(MicSeat, props as unknown as MicSeatProps),
    ),
  )
}

module.exports = {
  name: NS,
  inject: ['slots'],
  apply,
}
