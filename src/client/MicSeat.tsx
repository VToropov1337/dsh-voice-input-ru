/**
 * dsh-voice-input-ru — MicSeat: the composer microphone control.
 *
 * Registered into the `conversation.input.right` seat (compact controls
 * before the composer submit action). The component only uses the session
 * standard kit of that seat — `useInput` (live draft snapshot) and
 * `inputActions.setDraft` — plus the browser's Web Speech API, so it renders
 * exactly where the host mounts the seat and needs no other service.
 *
 * Behavior: one press starts a single-utterance SpeechRecognition session
 * (Web Speech API, `SpeechRecognition` / `webkitSpeechRecognition`); final
 * transcripts are appended to the message draft when the session ends (the
 * browser stops it automatically after a pause, or the user presses the
 * button again). Pressing again while listening stops and commits. When the
 * API is unavailable the seat renders a disabled button; when the browser
 * refuses the microphone, the failure shows as a short-lived state on the
 * same control.
 *
 * Recognition language defaults to Russian (`ru-RU`): the Web Speech service
 * transcribes best when the language matches the spoken one, and guessing
 * from browser/UI locales produced English transcripts for Russian speech.
 * Any other BCP-47 tag is set without a rebuild by writing the `LANG_STORAGE_KEY`
 * localStorage entry (see the README); the value is re-read on every start,
 * so a change applies to the next dictation.
 */

import { useEffect, useRef, useState } from 'react'
import { resolveSpeechRecognition, type SpeechRecognitionErrorEvent, type SpeechRecognitionLike } from './speech'

/** Structural face of the InputState consumed from the standard kit. */
export interface InputStateFace {
  readonly draft: string
}

/** Structural face of the InputActions consumed from the standard kit. */
export interface InputActionsFace {
  setDraft(text: string): void
}

/**
 * The standard kit's snapshot-selector hook (`SnapshotSelectorHook<InputState>`):
 * it requires a selector and returns its projection of the live snapshot.
 */
export type UseInputHook = <T>(selector: (state: InputStateFace) => T) => T

/** Props the host passes to entries of `conversation.input.right`. */
export interface MicSeatProps {
  useInput: UseInputHook
  inputActions: InputActionsFace | undefined
}

type MicStatus = 'idle' | 'listening' | 'error' | 'unsupported'

/** Default recognition language (BCP-47): Russian speech is the primary use case. */
export const DEFAULT_RECOGNITION_LANG = 'ru-RU'

/**
 * localStorage key holding the recognition language. Setting it to another
 * BCP-47 tag switches recognition without a rebuild:
 * `localStorage.setItem('dsh-voice-input-ru:language', 'en-US')`.
 * The value is read on every start; an invalid tag falls back to the default.
 */
export const LANG_STORAGE_KEY = 'dsh-voice-input-ru:language'

/** Shape check only — the browser reports real support as `language-not-supported`. */
const BCP47 = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/

/** Read the configured recognition language, falling back to the default. */
function recognitionLanguage(): string {
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY)?.trim()
    if (stored !== undefined && stored !== '' && BCP47.test(stored)) return stored
  } catch {
    // localStorage can be unavailable (private mode, blocked storage) — use the default.
  }
  return DEFAULT_RECOGNITION_LANG
}

/** Pick the UI language for tooltips/aria from the document, else the browser. */
function uiLanguage(): string {
  const root = typeof document !== 'undefined' ? document.documentElement.lang : ''
  const preferred = root !== '' ? root : typeof navigator !== 'undefined' ? navigator.language : 'en'
  return preferred.startsWith('ru') ? 'ru' : 'en'
}

function say(ru: string, en: string): string {
  return uiLanguage() === 'ru' ? ru : en
}

function errorMessage(event: SpeechRecognitionErrorEvent): string {
  switch (event.error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return say('Доступ к микрофону запрещён — разрешите его в браузере', 'Microphone access denied — allow it in the browser')
    case 'audio-capture':
      return say('Микрофон не найден или не подключён', 'No microphone found or connected')
    case 'network':
      return say('Ошибка сети при распознавании речи', 'Speech recognition network error')
    case 'language-not-supported':
      return say('Язык распознавания не поддерживается браузером', 'Recognition language is not supported by the browser')
    case 'aborted':
      return ''
    default:
      return say(`Ошибка распознавания речи (${event.error})`, `Speech recognition error (${event.error})`)
  }
}

const ERROR_RESET_MS = 3500
const MIC_PATH =
  'M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3Z'

export function MicSeat(props: MicSeatProps) {
  const { useInput, inputActions } = props
  // Selector hook of the session standard kit: subscribe to the draft only,
  // so the seat re-renders on text changes without watching the whole machine.
  const draft = useInput(state => state.draft)

  // Event handlers run outside React renders, so read the freshest values
  // through refs instead of closures.
  const draftRef = useRef(draft)
  draftRef.current = draft
  const actionsRef = useRef(inputActions)
  actionsRef.current = inputActions

  const [status, setStatus] = useState<MicStatus>(() =>
    resolveSpeechRecognition() !== undefined ? 'idle' : 'unsupported',
  )
  const [detail, setDetail] = useState('')
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const finalsRef = useRef<string[]>([])
  const errorTimerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => {
      if (errorTimerRef.current !== undefined) window.clearTimeout(errorTimerRef.current)
      recognitionRef.current?.abort()
      recognitionRef.current = null
    }
  }, [])

  const showError = (message: string): void => {
    if (message === '') return
    setDetail(message)
    setStatus('error')
    if (errorTimerRef.current !== undefined) window.clearTimeout(errorTimerRef.current)
    errorTimerRef.current = window.setTimeout(() => {
      errorTimerRef.current = undefined
      setStatus(current => (current === 'error' ? 'idle' : current))
      setDetail('')
    }, ERROR_RESET_MS)
  }

  /** Fold every collected final transcript into the composer draft. */
  const commitFinals = (): void => {
    const collected = finalsRef.current
    finalsRef.current = []
    const text = collected
      .map(part => part.trim())
      .filter(part => part !== '')
      .join(' ')
    if (text === '') return
    const draft = draftRef.current ?? ''
    const separator = draft.length > 0 && !/\s$/u.test(draft) ? ' ' : ''
    actionsRef.current?.setDraft(draft + separator + text)
  }

  const fail = (message: string): void => {
    recognitionRef.current?.abort()
    recognitionRef.current = null
    showError(message)
  }

  const beginListening = (): void => {
    const Ctor = resolveSpeechRecognition()
    if (Ctor === undefined) {
      setStatus('unsupported')
      return
    }
    if (recognitionRef.current !== null) return
    let recognition: SpeechRecognitionLike
    try {
      recognition = new Ctor()
    } catch {
      fail(say('Не удалось запустить распознавание речи', 'Could not start speech recognition'))
      return
    }

    recognition.lang = recognitionLanguage()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    // true once the session ended with an error, so onend does not commit.
    let failed = false
    recognition.onresult = event => {
      const parts: string[] = []
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result === undefined || !result.isFinal) continue
        const transcript = result[0]?.transcript.trim()
        if (transcript !== undefined && transcript !== '') parts.push(transcript)
      }
      if (parts.length > 0) finalsRef.current.push(...parts)
    }
    recognition.onerror = event => {
      const message = errorMessage(event)
      if (message === '') return // 'aborted': our own stop/abort, onend settles
      failed = true
      fail(message)
    }
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null
      setStatus(current => (current === 'listening' ? (failed ? current : 'idle') : current))
      if (!failed) commitFinals()
    }

    recognitionRef.current = recognition
    finalsRef.current = []
    setDetail('')
    setStatus('listening')
    try {
      recognition.start()
    } catch {
      fail(say('Не удалось запустить распознавание речи', 'Could not start speech recognition'))
    }
  }

  const stopListening = (): void => {
    recognitionRef.current?.stop() // onend commits the collected finals
  }

  const listening = status === 'listening'
  const unsupported = status === 'unsupported'
  const unavailable = unsupported || inputActions === undefined

  const label = unsupported
    ? say('Голосовой ввод недоступен в этом браузере', 'Voice input is not available in this browser')
    : listening
      ? say('Слушаю… нажмите, чтобы закончить', 'Listening… press to stop')
      : status === 'error'
        ? `${say('Голосовой ввод', 'Voice input')} — ${detail}`
        : say('Голосовой ввод (микрофон)', 'Voice input (microphone)')

  const title = unsupported
    ? say(
        'Распознавание речи не поддерживается этим браузером. Попробуйте Chrome или Edge.',
        'Speech recognition is not supported by this browser. Try Chrome or Edge.',
      )
    : status === 'error'
      ? `${say('Голосовой ввод', 'Voice input')}: ${detail}`
      : listening
        ? say('Идёт распознавание — нажмите, чтобы закончить и вставить текст', 'Recognizing — press to stop and insert the text')
        : say('Нажмите и говорите — распознанный текст появится в поле ввода', 'Press and speak — the recognized text will be inserted into the input')

  return (
    <button
      type="button"
      className="dshvmic"
      data-plugin="dsh-voice-input-ru"
      aria-label={label}
      aria-pressed={listening}
      title={title}
      disabled={unavailable}
      // Keep focus (and the caret) in the composer when the control is clicked.
      onMouseDown={event => {
        if (event.button === 0) event.preventDefault()
      }}
      onClick={() => {
        if (listening) stopListening()
        else beginListening()
      }}
    >
      <svg
        className="dshvmic-wave"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={MIC_PATH} />
        <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
        <line x1="12" y1="18.5" x2="12" y2="22" />
      </svg>
    </button>
  )
}
