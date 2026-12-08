import assert from 'node:assert/strict'
import test from 'node:test'
import { ttsService } from '../src/services/tts.ts'

test('an isolated I cue uses the pronoun sound', () => {
  const spoken: string[] = []
  class Utterance {
    text: string

    constructor(text: string) {
      this.text = text
    }
  }
  const speechSynthesis = {
    speaking: false,
    pending: false,
    cancel() {},
    getVoices: () => [],
    speak: (utterance: Utterance) => spoken.push(utterance.text),
  }
  Object.assign(globalThis, {
    window: { speechSynthesis, SpeechSynthesisUtterance: Utterance },
    SpeechSynthesisUtterance: Utterance,
  })
  try {
    ttsService.speak('I', 'en-US', 1, true)
    ttsService.speak('I can', 'en-US', 1, true)
    ttsService.speak('I can help.', 'en-US', 1)
    assert.deepEqual(spoken, ['eye', 'I can', 'I can help.'])
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'SpeechSynthesisUtterance')
  }
})
