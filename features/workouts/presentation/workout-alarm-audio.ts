"use client"

let audioContext: AudioContext | null = null

export function unlockWorkoutAlarmAudio() {
  if (typeof window === "undefined" || !("AudioContext" in window)) return false

  try {
    audioContext ??= new AudioContext()
    void audioContext.resume().catch(() => undefined)
    return true
  } catch {
    return false
  }
}

export function playWorkoutAlarmAudio() {
  const context = audioContext
  if (!context || context.state !== "running") return false

  try {
    const playBeep = (when: number, duration: number, frequency: number) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = "sine"
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, when)
      gain.gain.exponentialRampToValueAtTime(0.14, when + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(when)
      oscillator.stop(when + duration + 0.03)
    }

    playBeep(context.currentTime, 0.2, 880)
    playBeep(context.currentTime + 0.34, 0.34, 660)
    return true
  } catch {
    return false
  }
}

export async function testWorkoutAlarmAudio() {
  if (!unlockWorkoutAlarmAudio() || !audioContext) return false

  try {
    const context = audioContext
    await context.resume()
    return playWorkoutAlarmAudio()
  } catch {
    return false
  }
}

export function closeWorkoutAlarmAudio() {
  const context = audioContext
  audioContext = null
  if (context && context.state !== "closed")
    void context.close().catch(() => undefined)
}
