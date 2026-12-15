import { Injectable, NgZone, inject, signal } from '@angular/core';

export type TtsState = 'idle' | 'playing' | 'paused';

export interface SttResult {
  text: string;
  isFinal: boolean;
  confidence: number;
}

/** Text-to-speech and speech-to-text through the browser's Web Speech API. */
@Injectable({ providedIn: 'root' })
export class SpeechService {
  private zone = inject(NgZone);

  readonly ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  readonly voices = signal<SpeechSynthesisVoice[]>([]);
  readonly state = signal<TtsState>('idle');
  readonly index = signal(-1);
  /** Which caller owns the current playback (so several players don't light up at once). */
  readonly owner = signal<string | null>(null);

  private queue: string[] = [];
  private rate = 1;
  private voiceURI: string | null = null;
  private lang = 'ro-RO';
  private runId = 0;

  readonly sttSupported =
    typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  readonly listening = signal(false);
  private rec: any = null;
  private wantListening = false;

  constructor() {
    if (this.ttsSupported) {
      const load = () => this.zone.run(() => this.voices.set(speechSynthesis.getVoices()));
      load();
      speechSynthesis.addEventListener('voiceschanged', load);
    }
  }

  /** Voices for a language prefix, e.g. "ro". Falls back to all voices if none match. */
  voicesFor(prefix: string) {
    const v = this.voices().filter((x) => x.lang.toLowerCase().startsWith(prefix));
    return v;
  }

  splitSentences(text: string): string[] {
    return text
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?…])\s+(?=[A-ZĂÂÎȘȚ„"0-9])/u)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  speak(sentences: string[], opts: { owner: string; rate?: number; voiceURI?: string | null; lang?: string; from?: number }) {
    if (!this.ttsSupported) return;
    this.stop();
    this.queue = sentences;
    this.rate = opts.rate ?? 1;
    this.voiceURI = opts.voiceURI ?? null;
    this.lang = opts.lang ?? 'ro-RO';
    this.owner.set(opts.owner);
    this.state.set('playing');
    this.playFrom(opts.from ?? 0, ++this.runId);
  }

  private playFrom(i: number, run: number) {
    if (run !== this.runId) return;
    if (i >= this.queue.length) {
      this.zone.run(() => {
        this.state.set('idle');
        this.index.set(-1);
        this.owner.set(null);
      });
      return;
    }
    this.zone.run(() => this.index.set(i));
    const u = new SpeechSynthesisUtterance(this.queue[i]);
    u.lang = this.lang;
    u.rate = this.rate;
    const voice = this.voices().find((v) => v.voiceURI === this.voiceURI) ?? this.voicesFor(this.lang.slice(0, 2))[0];
    if (voice) u.voice = voice;
    u.onend = () => this.playFrom(i + 1, run);
    u.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') this.playFrom(i + 1, run);
    };
    speechSynthesis.speak(u);
  }

  pause() {
    if (this.state() !== 'playing') return;
    speechSynthesis.pause();
    this.state.set('paused');
  }

  resume() {
    if (this.state() !== 'paused') return;
    speechSynthesis.resume();
    this.state.set('playing');
  }

  /** Jump to another sentence of the current queue. */
  seek(i: number) {
    if (!this.queue.length) return;
    const n = Math.max(0, Math.min(this.queue.length - 1, i));
    this.runId++;
    speechSynthesis.cancel();
    this.state.set('playing');
    this.playFrom(n, this.runId);
  }

  stop() {
    this.runId++;
    if (this.ttsSupported) speechSynthesis.cancel();
    this.state.set('idle');
    this.index.set(-1);
    this.owner.set(null);
  }

  /** Read a short text once (e.g. a button label or fragment). */
  say(text: string, owner = 'say', lang = 'ro-RO') {
    this.speak(this.splitSentences(text), { owner, lang });
  }

  listen(lang: string, onResult: (r: SttResult) => void, onError?: (code: string) => void) {
    if (!this.sttSupported) {
      onError?.('unsupported');
      return;
    }
    this.stopListening();
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev: any) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        const alt = r[0];
        this.zone.run(() => onResult({ text: alt.transcript.trim(), isFinal: r.isFinal, confidence: alt.confidence ?? 0 }));
      }
    };
    rec.onerror = (ev: any) => {
      if (ev.error === 'no-speech' || ev.error === 'aborted') return;
      this.wantListening = false;
      this.zone.run(() => {
        this.listening.set(false);
        onError?.(ev.error);
      });
    };
    rec.onend = () => {
      // Chrome ends recognition after a silence; restart while the user still wants it.
      if (this.wantListening) {
        try {
          rec.start();
        } catch {}
      } else {
        this.zone.run(() => this.listening.set(false));
      }
    };
    this.rec = rec;
    this.wantListening = true;
    try {
      rec.start();
      this.listening.set(true);
    } catch {
      onError?.('start-failed');
    }
  }

  stopListening() {
    this.wantListening = false;
    if (this.rec) {
      try {
        this.rec.stop();
      } catch {}
      this.rec = null;
    }
    this.listening.set(false);
  }
}
