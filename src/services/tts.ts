export interface SpeechService {
  available(): boolean
  speak(text: string, accent: string, rate: number, cue?: boolean): void
  stop(): void
}
export const ttsService: SpeechService = {
  available: () =>
    'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
  stop() {
    if (this.available()) window.speechSynthesis.cancel()
  },
  speak(text, accent, rate, cue = false) {
    if (!this.available()) return
    const engine = window.speechSynthesis
    if (cue && (engine.speaking || engine.pending)) return
    this.stop()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = accent
    utterance.rate = rate
    const voice = engine
      .getVoices()
      .find((v) => v.lang.replace('_', '-') === accent)
    if (voice) utterance.voice = voice
    engine.speak(utterance)
  },
}
