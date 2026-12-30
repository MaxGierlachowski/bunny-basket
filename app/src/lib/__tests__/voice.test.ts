import { act, renderHook } from '@testing-library/react-native'
import { ApiError } from '../api'
import { useVoiceInput } from '../voice'

const mockAudio = {
  permission: { granted: true, canAskAgain: true },
  millis: 3000,
  uri: 'file:///voice.m4a' as string | null,
  prepare: jest.fn(async () => undefined),
  record: jest.fn(),
  stop: jest.fn(async () => undefined),
  mode: jest.fn(async (_mode: object) => undefined),
}
jest.mock('expo-audio', () => {
  const recorder = {
    prepareToRecordAsync: () => mockAudio.prepare(),
    record: () => mockAudio.record(),
    stop: () => mockAudio.stop(),
    getStatus: () => ({ durationMillis: mockAudio.millis }),
    get uri() {
      return mockAudio.uri
    },
  }
  return {
    RecordingPresets: { HIGH_QUALITY: {} },
    useAudioRecorder: () => recorder,
    useAudioRecorderState: () => ({ durationMillis: mockAudio.millis }),
    requestRecordingPermissionsAsync: async () => mockAudio.permission,
    setAudioModeAsync: (mode: object) => mockAudio.mode(mode),
  }
})
// Blur and unmount: the cleanup of the focus effect runs.
jest.mock('expo-router', () => ({ useFocusEffect: (effect: () => () => void) => jest.requireActual('react').useEffect(effect, [effect]) }))

const setup = async (canTranscribe = true, transcribe = jest.fn(async () => 'Was koche ich heute?')) => {
  const onText = jest.fn()
  const hook = await renderHook(() => useVoiceInput({ canTranscribe, transcribe, onText }))
  return { ...hook, transcribe, onText }
}

beforeEach(() => {
  jest.clearAllMocks()
  mockAudio.permission = { granted: true, canAskAgain: true }
  mockAudio.millis = 3000
  mockAudio.uri = 'file:///voice.m4a'
})

test('records, shows the time and sends what was said', async () => {
  const { result, transcribe, onText } = await setup()
  await act(() => result.current.toggle())
  expect(result.current.phase).toBe('recording')
  expect(result.current.seconds).toBe(3)
  expect(mockAudio.record).toHaveBeenCalled()
  await act(() => result.current.toggle())
  expect(mockAudio.stop).toHaveBeenCalled()
  expect(mockAudio.mode).toHaveBeenLastCalledWith({ allowsRecording: false })
  expect(transcribe).toHaveBeenCalledWith('file:///voice.m4a')
  expect(onText).toHaveBeenCalledWith('Was koche ich heute?')
  expect(result.current.phase).toBe('idle')
  expect(result.current.problem).toBeNull()
})

test('a provider without speech to text says so before recording', async () => {
  const { result } = await setup(false)
  await act(() => result.current.toggle())
  expect(result.current.problem?.message).toMatch(/OpenAI/)
  expect(mockAudio.record).not.toHaveBeenCalled()
  expect(result.current.phase).toBe('idle')
})

test('a denied microphone is explained, with the settings once Android stops asking', async () => {
  mockAudio.permission = { granted: false, canAskAgain: true }
  const { result } = await setup()
  await act(() => result.current.toggle())
  expect(result.current.problem).toEqual({ message: expect.stringMatching(/Mikrofon/) })
  mockAudio.permission = { granted: false, canAskAgain: false }
  await act(() => result.current.toggle())
  expect(result.current.problem).toEqual({ message: expect.stringMatching(/Einstellungen/), settings: true })
  expect(mockAudio.record).not.toHaveBeenCalled()
})

test('a recording that cannot start says so and frees the microphone', async () => {
  mockAudio.prepare.mockRejectedValueOnce(new Error('busy'))
  const { result } = await setup()
  await act(() => result.current.toggle())
  expect(result.current.phase).toBe('idle')
  expect(result.current.problem?.message).toMatch(/nicht starten/)
  expect(mockAudio.mode).toHaveBeenLastCalledWith({ allowsRecording: false })
})

test('too short, nothing heard and a failed transcription each get a notice', async () => {
  mockAudio.millis = 200
  const short = await setup()
  await act(() => short.result.current.toggle())
  await act(() => short.result.current.toggle())
  expect(short.result.current.problem?.message).toMatch(/nichts gehört/)
  expect(short.transcribe).not.toHaveBeenCalled()

  mockAudio.millis = 3000
  const silent = await setup(true, jest.fn(async () => '  '))
  await act(() => silent.result.current.toggle())
  await act(() => silent.result.current.toggle())
  expect(silent.result.current.problem?.message).toMatch(/nichts verstanden/)
  expect(silent.onText).not.toHaveBeenCalled()

  const failing = await setup(true, jest.fn(async () => Promise.reject(new ApiError('server', 502, 'Der Anbieter antwortet nicht.'))))
  await act(() => failing.result.current.toggle())
  await act(() => failing.result.current.toggle())
  expect(failing.result.current.problem?.message).toBe('Ich konnte die Aufnahme nicht in Text umwandeln. Der Anbieter antwortet nicht.')
  expect(failing.onText).not.toHaveBeenCalled()
})

test('leaving the screen stops the recording without sending it', async () => {
  const { result, unmount, transcribe } = await setup()
  await act(() => result.current.toggle())
  await act(() => unmount())
  expect(mockAudio.stop).toHaveBeenCalled()
  expect(mockAudio.mode).toHaveBeenLastCalledWith({ allowsRecording: false })
  expect(transcribe).not.toHaveBeenCalled()
})

/** A promise the test settles by hand, to act while a step is still running. */
const deferred = <T>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

test('leaving while the recorder is being prepared never records and frees the microphone', async () => {
  const prepare = deferred<undefined>()
  mockAudio.prepare.mockReturnValueOnce(prepare.promise)
  const { result, unmount } = await setup()
  let pending: Promise<void> | undefined
  await act(async () => {
    pending = result.current.toggle()
  })
  await act(() => unmount())
  await act(async () => {
    prepare.resolve(undefined)
    await pending
  })
  expect(mockAudio.record).not.toHaveBeenCalled()
  expect(mockAudio.stop).toHaveBeenCalled()
  expect(mockAudio.mode).toHaveBeenLastCalledWith({ allowsRecording: false })
})

test('a double tap starts one recording', async () => {
  const prepare = deferred<undefined>()
  mockAudio.prepare.mockReturnValueOnce(prepare.promise)
  const { result } = await setup()
  let first: Promise<void> | undefined
  await act(async () => {
    first = result.current.toggle()
    void result.current.toggle()
  })
  await act(async () => {
    prepare.resolve(undefined)
    await first
  })
  expect(mockAudio.prepare).toHaveBeenCalledTimes(1)
  expect(mockAudio.record).toHaveBeenCalledTimes(1)
  expect(result.current.phase).toBe('recording')
})

test('leaving during the transcription sends nothing', async () => {
  const heard = deferred<string>()
  const { result, unmount, onText } = await setup(true, jest.fn(() => heard.promise))
  await act(() => result.current.toggle())
  let pending: Promise<void> | undefined
  await act(async () => {
    pending = result.current.toggle()
  })
  expect(result.current.phase).toBe('transcribing')
  await act(() => unmount())
  await act(async () => {
    heard.resolve('Was koche ich heute?')
    await pending
  })
  expect(onText).not.toHaveBeenCalled()
})
