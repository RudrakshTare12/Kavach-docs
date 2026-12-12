"use client";

class SoundEngine {
    private ctx: AudioContext | null = null;
    public muted = false;

    private getContext(): AudioContext | null {
        if (this.muted || typeof window === "undefined") return null;
        const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
                .webkitAudioContext;
        if (!AudioCtx) return null;

        if (!this.ctx) {
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    private tone(
        freq: number,
        duration: number,
        type: OscillatorType = "sine",
        gainPeak = 0.06,
        delay = 0,
        endFreq?: number
    ) {
        const ctx = this.getContext();
        if (!ctx) return;

        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq) {
            osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
        }

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    playClick() {
        this.tone(620, 0.05, "triangle", 0.035, 0, 780);
    }

    playOpen() {
        this.tone(440, 0.14, "sine", 0.045, 0);
        this.tone(554.37, 0.16, "sine", 0.045, 0.08);
        this.tone(659.25, 0.24, "sine", 0.05, 0.16);
    }

    playSuccess() {
        // Clean upbeat triad when job completes safely / good condition
        this.tone(523.25, 0.16, "triangle", 0.055, 0);
        this.tone(659.25, 0.18, "triangle", 0.055, 0.09);
        this.tone(783.99, 0.28, "sine", 0.06, 0.18);
    }

    playWarning() {
        // Subtle two-step alert when risk / red flags / scam detected
        this.tone(392.0, 0.16, "sawtooth", 0.035, 0);
        this.tone(311.13, 0.26, "sawtooth", 0.04, 0.14);
    }
}

export const soundFx = new SoundEngine();