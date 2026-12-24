import { BgmTrackId } from '../types/game';

interface NoteStep {
  melody?: number; // MIDI note number
  harmony?: number;
  bass?: number;
  arp?: number;
}

interface TrackPattern {
  tempo: number; // BPM
  melodyWave: OscillatorType;
  harmonyWave: OscillatorType;
  bassWave: OscillatorType;
  steps: NoteStep[]; // 16th/8th note grid (1 step = half beat)
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 5 首原創童話循環旋律（致敬老楓之谷溫馨洗腦感：C大調弓箭手村感、夜市五聲活潑感、歌劇院空靈八音盒、金錢豹俏皮華爾滋）
const TRACKS: Record<BgmTrackId, TrackPattern> = {
  title: {
    tempo: 108,
    melodyWave: 'triangle',
    harmonyWave: 'sine',
    bassWave: 'sine',
    steps: [
      { melody: 72, harmony: 64, bass: 48, arp: 67 },
      { arp: 72 },
      { melody: 76, arp: 67 },
      { melody: 79, arp: 72 },
      { melody: 81, harmony: 69, bass: 53, arp: 72 },
      { arp: 77 },
      { melody: 79, arp: 72 },
      { melody: 76, arp: 69 },
      { melody: 74, harmony: 67, bass: 55, arp: 71 },
      { arp: 74 },
      { melody: 76, arp: 71 },
      { melody: 74, arp: 67 },
      { melody: 72, harmony: 64, bass: 48, arp: 67 },
      { arp: 72 },
      { melody: 67, arp: 64 },
      { arp: 67 },
      { melody: 76, harmony: 67, bass: 57, arp: 72 },
      { arp: 76 },
      { melody: 79, arp: 72 },
      { melody: 81, arp: 76 },
      { melody: 84, harmony: 72, bass: 53, arp: 77 },
      { arp: 81 },
      { melody: 79, arp: 77 },
      { melody: 76, arp: 72 },
      { melody: 74, harmony: 69, bass: 50, arp: 69 },
      { melody: 76, arp: 74 },
      { melody: 79, harmony: 71, bass: 55, arp: 71 },
      { melody: 74, arp: 74 },
      { melody: 72, harmony: 64, bass: 48, arp: 67 },
      { arp: 72 },
      { arp: 76 },
      { arp: 72 },
    ],
  },
  // 台中公園（湖心亭）：弓箭手村感的陽光童話微風旋律
  taichung_park: {
    tempo: 116,
    melodyWave: 'triangle',
    harmonyWave: 'sine',
    bassWave: 'sine',
    steps: [
      { melody: 76, harmony: 64, bass: 48, arp: 67 },
      { melody: 79, arp: 72 },
      { melody: 81, arp: 67 },
      { melody: 79, arp: 72 },
      { melody: 76, harmony: 67, bass: 55, arp: 71 },
      { melody: 74, arp: 74 },
      { melody: 72, arp: 71 },
      { arp: 67 },
      { melody: 74, harmony: 65, bass: 53, arp: 69 },
      { melody: 76, arp: 72 },
      { melody: 77, arp: 69 },
      { melody: 76, arp: 72 },
      { melody: 74, harmony: 67, bass: 55, arp: 71 },
      { arp: 74 },
      { melody: 79, arp: 71 },
      { arp: 67 },
      { melody: 84, harmony: 72, bass: 57, arp: 76 },
      { melody: 81, arp: 72 },
      { melody: 79, arp: 76 },
      { melody: 76, arp: 72 },
      { melody: 77, harmony: 69, bass: 53, arp: 72 },
      { melody: 76, arp: 69 },
      { melody: 74, arp: 72 },
      { melody: 72, arp: 69 },
      { melody: 74, harmony: 65, bass: 50, arp: 69 },
      { melody: 76, arp: 74 },
      { melody: 74, harmony: 67, bass: 55, arp: 71 },
      { melody: 71, arp: 74 },
      { melody: 72, harmony: 64, bass: 48, arp: 67 },
      { arp: 72 },
      { melody: 76, arp: 67 },
      { arp: 72 },
    ],
  },
  // 逢甲夜市：輕快活潑、帶點台灣五聲音階與木琴跳躍感的夜市派對曲
  fengjia_market: {
    tempo: 132,
    melodyWave: 'triangle',
    harmonyWave: 'triangle',
    bassWave: 'sine',
    steps: [
      { melody: 79, harmony: 67, bass: 55, arp: 71 },
      { melody: 81 },
      { melody: 83, arp: 74 },
      { melody: 79 },
      { melody: 76, harmony: 64, bass: 52, arp: 71 },
      { melody: 79 },
      { melody: 81, arp: 76 },
      { arp: 71 },
      { melody: 83, harmony: 67, bass: 48, arp: 72 },
      { melody: 86 },
      { melody: 83, arp: 76 },
      { melody: 81 },
      { melody: 79, harmony: 69, bass: 50, arp: 74 },
      { melody: 76 },
      { melody: 74, arp: 69 },
      { arp: 74 },
      { melody: 79, harmony: 67, bass: 55, arp: 71 },
      { melody: 76 },
      { melody: 79, arp: 74 },
      { melody: 83 },
      { melody: 86, harmony: 71, bass: 52, arp: 76 },
      { melody: 83 },
      { melody: 81, arp: 79 },
      { melody: 79 },
      { melody: 76, harmony: 64, bass: 48, arp: 72 },
      { melody: 79 },
      { melody: 81, harmony: 69, bass: 50, arp: 74 },
      { melody: 83 },
      { melody: 79, harmony: 67, bass: 55, arp: 74 },
      { arp: 79 },
      { melody: 86, arp: 74 },
      { arp: 71 },
    ],
  },
  // 台中國家歌劇院：空靈夢幻八音盒＋魔法森林感弦樂琶音
  taichung_opera: {
    tempo: 98,
    melodyWave: 'sine',
    harmonyWave: 'triangle',
    bassWave: 'sine',
    steps: [
      { melody: 76, harmony: 64, bass: 52, arp: 71 },
      { arp: 76 },
      { melody: 79, arp: 83 },
      { arp: 76 },
      { melody: 83, harmony: 67, bass: 48, arp: 72 },
      { arp: 79 },
      { melody: 81, arp: 84 },
      { melody: 79, arp: 76 },
      { melody: 78, harmony: 66, bass: 50, arp: 74 },
      { arp: 78 },
      { melody: 81, arp: 86 },
      { arp: 78 },
      { melody: 79, harmony: 67, bass: 55, arp: 71 },
      { arp: 74 },
      { melody: 76, arp: 79 },
      { arp: 74 },
      { melody: 88, harmony: 72, bass: 57, arp: 76 },
      { arp: 81 },
      { melody: 86, arp: 84 },
      { melody: 84, arp: 81 },
      { melody: 83, harmony: 71, bass: 52, arp: 76 },
      { arp: 79 },
      { melody: 79, arp: 83 },
      { melody: 76, arp: 79 },
      { melody: 78, harmony: 66, bass: 47, arp: 71 },
      { melody: 79, arp: 75 },
      { melody: 81, harmony: 69, bass: 50, arp: 78 },
      { melody: 78, arp: 74 },
      { melody: 76, harmony: 64, bass: 52, arp: 71 },
      { arp: 76 },
      { arp: 79 },
      { arp: 83 },
    ],
  },
  // 金錢豹：俏皮華麗的童話爵士華爾滋（Walking Bass＋閃亮鐘琴）
  golden_leopard: {
    tempo: 126,
    melodyWave: 'triangle',
    harmonyWave: 'sawtooth',
    bassWave: 'triangle',
    steps: [
      { melody: 81, harmony: 69, bass: 45, arp: 72 },
      { arp: 76 },
      { melody: 84, bass: 48 },
      { melody: 83, arp: 76 },
      { melody: 81, harmony: 68, bass: 52, arp: 76 },
      { melody: 76 },
      { melody: 79, bass: 50, arp: 74 },
      { melody: 76 },
      { melody: 77, harmony: 65, bass: 53, arp: 69 },
      { arp: 72 },
      { melody: 81, bass: 55 },
      { melody: 79, arp: 74 },
      { melody: 76, harmony: 64, bass: 52, arp: 71 },
      { arp: 76 },
      { melody: 80, bass: 47, arp: 74 },
      { melody: 83 },
      { melody: 84, harmony: 72, bass: 48, arp: 76 },
      { melody: 86 },
      { melody: 88, bass: 52, arp: 79 },
      { melody: 84 },
      { melody: 83, harmony: 71, bass: 50, arp: 77 },
      { melody: 81 },
      { melody: 79, bass: 55, arp: 74 },
      { melody: 77 },
      { melody: 76, harmony: 69, bass: 57, arp: 72 },
      { melody: 79 },
      { melody: 80, harmony: 68, bass: 52, arp: 76 },
      { melody: 83 },
      { melody: 81, harmony: 69, bass: 45, arp: 72 },
      { arp: 76 },
      { melody: 88, bass: 52, arp: 81 },
      { arp: 76 },
    ],
  },
};

const REAL_AUDIO_TRACKS: Partial<Record<BgmTrackId, string>> = {
  title: './audio/taichung_park.mp3',
  taichung_park: './audio/taichung_park.mp3',
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private timerId: number | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private currentTrack: BgmTrackId | null = null;
  private stepIndex = 0;
  private muted = false;
  private bgmVolume = 0.42;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.bgmAudio && this.bgmAudio.paused && !this.muted) {
      void this.bgmAudio.play().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
    if (this.bgmAudio) {
      this.bgmAudio.muted = this.muted;
      if (!this.muted && this.bgmAudio.paused) {
        void this.bgmAudio.play().catch(() => {});
      }
    }
    return this.muted;
  }

  public getCurrentTrack(): BgmTrackId | null {
    return this.currentTrack;
  }

  public playBgm(trackId: BgmTrackId): void {
    if (this.currentTrack === trackId && (this.timerId !== null || this.bgmAudio !== null)) {
      if (this.bgmAudio && this.bgmAudio.paused && !this.muted) {
        void this.bgmAudio.play().catch(() => {});
      }
      return;
    }
    this.stopBgm();
    this.currentTrack = trackId;

    // 優先播放真實樂器音源編曲的 MP3 BGM（如台中公園・湖心亭！）
    const audioUrl = REAL_AUDIO_TRACKS[trackId];
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.loop = true;
      audio.volume = 0.55;
      audio.muted = this.muted;
      this.bgmAudio = audio;
      void audio.play().catch(() => {});
      return;
    }

    this.stepIndex = 0;
    const track = TRACKS[trackId];
    const stepMs = (60 / track.tempo / 2) * 1000;

    const tick = () => {
      if (!this.ctx || !this.bgmGain || this.ctx.state !== 'running') {
        return;
      }
      const step = track.steps[this.stepIndex % track.steps.length];
      const now = this.ctx.currentTime;
      const dur = stepMs / 1000;

      if (step.melody) {
        this.playTone(
          midiToFreq(step.melody),
          track.melodyWave,
          now,
          dur * 1.65,
          0.16,
          this.bgmGain,
          2400
        );
        // 柔和八音盒泛音點綴
        this.playTone(
          midiToFreq(step.melody + 12),
          'sine',
          now,
          dur * 0.85,
          0.038,
          this.bgmGain,
          3600
        );
      }
      if (step.harmony) {
        this.playTone(
          midiToFreq(step.harmony),
          track.harmonyWave,
          now,
          dur * 2.4,
          track.harmonyWave === 'sawtooth' ? 0.03 : 0.065,
          this.bgmGain,
          1200
        );
      }
      if (step.bass) {
        this.playTone(
          midiToFreq(step.bass),
          track.bassWave,
          now,
          dur * 1.9,
          0.17,
          this.bgmGain,
          650
        );
      }
      if (step.arp) {
        this.playTone(
          midiToFreq(step.arp),
          'sine',
          now,
          dur * 0.9,
          0.055,
          this.bgmGain,
          2600
        );
      }

      this.stepIndex = (this.stepIndex + 1) % track.steps.length;
    };

    this.timerId = window.setInterval(tick, stepMs);
  }

  public stopBgm(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
      this.bgmAudio = null;
    }
    this.currentTrack = null;
  }

  private playTone(
    freq: number,
    wave: OscillatorType,
    startTime: number,
    duration: number,
    peakGain: number,
    destination: AudioNode,
    cutoff = 2800
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public playSfx(
    kind:
      | 'jump'
      | 'doubleJump'
      | 'attack'
      | 'magic'
      | 'hit'
      | 'coin'
      | 'pickup'
      | 'drinkTea'
      | 'levelUp'
      | 'portal'
      | 'questComplete'
      | 'hurt'
  ): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    switch (kind) {
      case 'jump': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(560, now + 0.12);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }
      case 'doubleJump': {
        this.playTone(440, 'triangle', now, 0.09, 0.15, this.sfxGain);
        this.playTone(680, 'sine', now + 0.05, 0.12, 0.14, this.sfxGain);
        break;
      }
      case 'attack': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }
      case 'magic': {
        [660, 880, 1175].forEach((f, i) => {
          this.playTone(f, 'sine', now + i * 0.04, 0.18, 0.13, this.sfxGain!);
        });
        break;
      }
      case 'hit': {
        this.playTone(210, 'triangle', now, 0.07, 0.22, this.sfxGain, 900);
        this.playTone(340, 'sine', now + 0.02, 0.06, 0.12, this.sfxGain);
        break;
      }
      case 'hurt': {
        this.playTone(180, 'sawtooth', now, 0.14, 0.11, this.sfxGain, 600);
        break;
      }
      case 'coin': {
        this.playTone(1046, 'sine', now, 0.09, 0.16, this.sfxGain, 4200);
        this.playTone(1396, 'sine', now + 0.055, 0.18, 0.16, this.sfxGain, 4500);
        break;
      }
      case 'pickup': {
        this.playTone(784, 'triangle', now, 0.08, 0.15, this.sfxGain);
        this.playTone(1046, 'triangle', now + 0.05, 0.12, 0.16, this.sfxGain);
        break;
      }
      case 'drinkTea': {
        this.playTone(523, 'sine', now, 0.1, 0.15, this.sfxGain);
        this.playTone(659, 'sine', now + 0.07, 0.12, 0.15, this.sfxGain);
        this.playTone(784, 'sine', now + 0.14, 0.2, 0.16, this.sfxGain);
        break;
      }
      case 'portal': {
        [523, 659, 784, 1046].forEach((f, i) => {
          this.playTone(f, 'sine', now + i * 0.05, 0.24, 0.14, this.sfxGain!);
        });
        break;
      }
      case 'levelUp': {
        [523, 659, 784, 1046, 1318].forEach((f, i) => {
          this.playTone(f, 'triangle', now + i * 0.075, 0.32, 0.18, this.sfxGain!);
        });
        break;
      }
      case 'questComplete': {
        [587, 740, 880, 1175].forEach((f, i) => {
          this.playTone(f, 'triangle', now + i * 0.08, 0.3, 0.17, this.sfxGain!);
        });
        break;
      }
    }
  }
}

export const soundEngine = new SoundEngine();
