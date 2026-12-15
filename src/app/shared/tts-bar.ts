import { Component, computed, inject, input, signal } from '@angular/core';
import { I18n, TPipe } from '../core/i18n';
import { SpeechService } from '../core/speech.service';
import { Icon } from './icon';

/** Read-aloud player: Romanian voice, speed, sentence-by-sentence navigation. */
@Component({
  selector: 'app-tts-bar',
  imports: [Icon, TPipe],
  template: `
    <section class="player" [attr.aria-label]="'tts.label' | t" data-no-read>
      <div class="player-main">
        <button type="button" class="icon-btn" [attr.aria-label]="'tts.prev' | t" [disabled]="!mine()" (click)="speech.seek(speech.index() - 1)">
          <app-icon name="prev" />
        </button>
        <button type="button" class="play-btn" [attr.aria-label]="(playing() ? 'tts.pause' : 'tts.play') | t" (click)="toggle()">
          <app-icon [name]="playing() ? 'pause' : 'play'" [size]="28" />
        </button>
        <button type="button" class="icon-btn" [attr.aria-label]="'tts.next' | t" [disabled]="!mine()" (click)="speech.seek(speech.index() + 1)">
          <app-icon name="next" />
        </button>
        <button type="button" class="icon-btn" [attr.aria-label]="'tts.stop' | t" [disabled]="!mine()" (click)="speech.stop()">
          <app-icon name="stop" />
        </button>
      </div>

      <div class="player-progress">
        <div class="row-between small">
          <span>{{ status() }}</span>
          <span>{{ mine() ? speech.index() + 1 : 0 }} / {{ sentences().length }}</span>
        </div>
        <div class="bar" role="progressbar" [attr.aria-valuenow]="pct()" aria-valuemin="0" aria-valuemax="100"
          [attr.aria-label]="'tts.progress' | t">
          <div class="bar-fill" [style.width.%]="pct()"></div>
        </div>
      </div>

      <label class="player-field">{{ 'tts.speed' | t }}
        <select (change)="setRate($any($event.target).value)">
          @for (r of rates; track r) {
            <option [value]="r" [selected]="r === rate()">{{ r.toString().replace('.', ',') }}×</option>
          }
        </select>
      </label>

      <label class="player-field">{{ 'tts.voice' | t }}
        <select (change)="voice.set($any($event.target).value)">
          @for (v of voices(); track v.voiceURI) {
            <option [value]="v.voiceURI" [selected]="v.voiceURI === voice()">{{ v.name }}</option>
          } @empty {
            <option value="">{{ 'tts.defaultVoice' | t }}</option>
          }
        </select>
      </label>

      @if (speech.ttsSupported && speech.voices().length && !voices().length) {
        <p class="player-note small">{{ 'tts.noVoice' | t }}</p>
      }
      @if (!speech.ttsSupported) {
        <p class="player-note small">{{ 'tts.unsupported' | t }}</p>
      }
    </section>
  `,
})
export class TtsBar {
  protected speech = inject(SpeechService);
  protected i18n = inject(I18n);
  readonly sentences = input.required<string[]>();
  readonly owner = input.required<string>();
  readonly lang = input('ro-RO');

  protected rates = [0.75, 1, 1.25, 1.5];
  protected rate = signal(1);
  protected voice = signal<string | null>(null);

  protected voices = computed(() => this.speech.voicesFor(this.lang().slice(0, 2)));
  protected mine = computed(() => this.speech.owner() === this.owner());
  protected playing = computed(() => this.mine() && this.speech.state() === 'playing');
  protected pct = computed(() => {
    const n = this.sentences().length;
    return this.mine() && n ? Math.round(((this.speech.index() + 1) / n) * 100) : 0;
  });
  protected status = computed(() => {
    if (!this.mine()) return this.i18n.t('tts.ready');
    return this.i18n.t(this.speech.state() === 'paused' ? 'tts.paused' : 'tts.reading');
  });

  toggle() {
    if (this.mine() && this.speech.state() === 'playing') return this.speech.pause();
    if (this.mine() && this.speech.state() === 'paused') return this.speech.resume();
    this.speech.speak(this.sentences(), {
      owner: this.owner(),
      rate: this.rate(),
      voiceURI: this.voice() ?? this.voices()[0]?.voiceURI ?? null,
      lang: this.lang(),
    });
  }

  setRate(v: string) {
    this.rate.set(+v);
    if (this.mine() && this.speech.state() !== 'idle') {
      const i = this.speech.index();
      this.speech.speak(this.sentences(), {
        owner: this.owner(), rate: +v, voiceURI: this.voice() ?? this.voices()[0]?.voiceURI ?? null, lang: this.lang(), from: i,
      });
    }
  }
}
