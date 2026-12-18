let ctx: AudioContext | null = null;

/** Bipe curto de alerta. Falha em silêncio se o navegador bloquear áudio. */
export function beep(freq = 880, durationMs = 140, volume = 0.05): void {
  try {
    ctx ??= new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.value = volume;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + durationMs / 1000);
    osc.start(t);
    osc.stop(t + durationMs / 1000);
  } catch {
    // áudio indisponível: a demo segue sem som
  }
}

export function alertChime(): void {
  beep(988, 120);
  setTimeout(() => beep(1319, 180), 130);
}
