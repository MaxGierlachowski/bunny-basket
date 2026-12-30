import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio'
import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { errorText } from './api'
import { t } from './i18n'

/** What went wrong, for a notice in the chat. `settings`: the system will not ask again, only the settings help. */
export type VoiceProblem = { message: string; settings?: boolean }
export type VoicePhase = 'idle' | 'recording' | 'transcribing'

type Options = {
  /** False when the AI provider cannot turn speech into text. Tapping the mic then says so instead of recording. */
  canTranscribe: boolean
  transcribe: (uri: string) => Promise<string>
  onText: (text: string) => void
}

/** Shorter than this is a slip of the finger, not a question. */
const MIN_MILLIS = 600

/** Tap to record, tap again to stop and turn the speech into text. Every failure ends up in `problem`. */
export function useVoiceInput({ canTranscribe, transcribe, onText }: Options) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const { durationMillis } = useAudioRecorderState(recorder, 250)
  const [phase, setPhase] = useState<VoicePhase>('idle')
  const [problem, setProblem] = useState<VoiceProblem | null>(null)
  const recording = useRef(false)

  const stopRecorder = async () => {
    recording.current = false
    await recorder.stop().catch(() => undefined)
    await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined)
  }

  // Leaving the screen ends the recording and frees the microphone, nothing is sent. On unmount expo-audio
  // releases the recorder itself as well.
  useFocusEffect(
    useCallback(
      () => () => {
        if (!recording.current) return
        void stopRecorder()
        setPhase('idle')
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [recorder],
    ),
  )

  const start = async () => {
    if (!canTranscribe) return setProblem({ message: t('Spracheingabe geht nur mit einem OpenAI Schlüssel oder einer eigenen Adresse. Schreib Buddy einfach.') })
    const permission = await requestRecordingPermissionsAsync().catch(() => null)
    if (!permission?.granted) {
      return setProblem(
        permission && !permission.canAskAgain
          ? { message: t('Das Mikrofon ist für Bunny Basket gesperrt. Du kannst es in den Einstellungen erlauben.'), settings: true }
          : { message: t('Ohne Mikrofon kann Buddy dich nicht hören. Tipp nochmal und erlaube den Zugriff.') },
      )
    }
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
      recording.current = true
      setPhase('recording')
    } catch {
      await stopRecorder()
      setProblem({ message: t('Die Aufnahme konnte nicht starten. Vielleicht nutzt gerade eine andere App das Mikrofon.') })
    }
  }

  const finish = async () => {
    const { durationMillis: length } = recorder.getStatus()
    await stopRecorder()
    const uri = recorder.uri
    if (!uri || length < MIN_MILLIS) {
      setPhase('idle')
      return setProblem({ message: t('Ich habe nichts gehört. Tipp aufs Mikrofon, sprich und tipp dann zum Senden nochmal.') })
    }
    setPhase('transcribing')
    try {
      const text = (await transcribe(uri)).trim()
      setPhase('idle')
      if (!text) return setProblem({ message: t('Ich habe nichts verstanden. Sprich etwas lauter oder näher am Handy.') })
      onText(text)
    } catch (e) {
      setPhase('idle')
      setProblem({ message: `${t('Ich konnte die Aufnahme nicht in Text umwandeln.')} ${errorText(e)}` })
    }
  }

  const toggle = () => {
    if (phase === 'transcribing') return
    setProblem(null)
    return phase === 'recording' ? finish() : start()
  }

  return { phase, seconds: Math.floor(durationMillis / 1000), problem, dismiss: () => setProblem(null), toggle }
}
