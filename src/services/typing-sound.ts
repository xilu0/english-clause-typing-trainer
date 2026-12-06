let audio: { context: AudioContext; click: AudioBuffer } | undefined

function createClick(context: AudioContext) {
  const duration = 0.025
  const { sampleRate } = context
  const click = context.createBuffer(1, Math.round(sampleRate * duration), sampleRate)
  const samples = click.getChannelData(0)
  const lowPass = 1 - Math.exp(-2 * Math.PI * 2200 / sampleRate)
  let noise = 0

  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate
    noise += lowPass * (Math.random() * 2 - 1 - noise)
    const attack = Math.min(1, time / 0.001)
    const decay = Math.exp(-time / 0.005) * (1 - i / (samples.length - 1))
    const resonance = Math.sin(2 * Math.PI * 420 * time)
    samples[i] = (noise * 0.18 + resonance * 0.045) * attack * decay
  }
  return click
}

function prepare() {
  if (typeof window.AudioContext !== 'function') return
  try {
    if (!audio || audio.context.state === 'closed') {
      const context = new window.AudioContext()
      audio = { context, click: createClick(context) }
    }
    const { context } = audio
    if (context.state !== 'running') void context.resume().catch(() => {})
  } catch {
    // Typing still works when the browser cannot open audio.
  }
}

export const typingSound = {
  prepare,
  play(isEnabled: () => boolean) {
    if (audio?.context.state !== 'running') prepare()
    if (!audio) return
    const { context, click } = audio
    function playClick() {
      if (!isEnabled()) return
      try {
        const source = context.createBufferSource()
        source.buffer = click
        source.connect(context.destination)
        source.start()
      } catch {
        // A playback failure must never interrupt practice.
      }
    }
    if (context.state === 'running') {
      playClick()
      return
    }

    // The first key can arrive before the browser finishes opening audio.
    const deadline = performance.now() + 100
    const timeout = window.setTimeout(stopWaiting, 100)
    function stopWaiting() {
      window.clearTimeout(timeout)
      context.removeEventListener('statechange', playWhenRunning)
    }
    function playWhenRunning() {
      if (context.state !== 'running') return
      stopWaiting()
      if (performance.now() < deadline) playClick()
    }
    context.addEventListener('statechange', playWhenRunning)
  },
}
