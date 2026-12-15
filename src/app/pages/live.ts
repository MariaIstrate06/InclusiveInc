import { Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AnnouncerService } from '../core/announcer.service';
import { I18n, TPipe } from '../core/i18n';
import { Cue, LiveItem } from '../core/models';
import { clock, download } from '../core/simplify';
import { SpeechService } from '../core/speech.service';
import { StoreService, cueText, uid } from '../core/store.service';
import { Icon } from '../shared/icon';

const SCRIPT: { s: number; text: string; conf: number }[] = [
  { s: 0, text: 'Bună ziua, începem ședința cu părinții clasei a X-a.', conf: 0.93 },
  { s: 1, text: 'Bună ziua. Puteți să ne spuneți când e următoarea ședință?', conf: 0.9 },
  { s: 0, text: 'Sigur, pe doișpe ianuarie, la ora cinci, în sala doișpe.', conf: 0.58 },
  { s: 1, text: 'Mulțumesc. Iar materialele pentru proiect le primim pe email?', conf: 0.88 },
  { s: 0, text: 'Da, le trimit diriginta până vineri, împreună cu orarul.', conf: 0.62 },
];

@Component({
  selector: 'app-live',
  imports: [RouterLink, Icon, TPipe],
  template: `
    <div class="page">
      <header class="page-head">
        <a routerLink="/transcrieri" class="back"><app-icon name="back" [size]="18" />{{ 'live.back' | t }}</a>
        <div class="row-between wrap">
          <div>
            <h1>{{ 'live.title' | t }}</h1>
            <p class="lead" role="status">
              @if (running()) {
                <span class="rec-dot" aria-hidden="true"></span>{{ (simulating() ? 'live.simulating' : 'live.recording') | t }} · {{ clock(elapsed()) }}
              } @else if (cues().length) {
                {{ 'live.stopped' | t }} · {{ cues().length }} {{ 'lib.segments' | t }}
              } @else {
                {{ 'live.lead' | t }}
              }
            </p>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-outline icon-only" [attr.aria-label]="'live.smaller' | t" (click)="size.set(Math.max(16, size() - 2))">A−</button>
            <button type="button" class="btn btn-outline icon-only" [attr.aria-label]="'live.bigger' | t" (click)="size.set(Math.min(34, size() + 2))">A+</button>
          </div>
        </div>
      </header>

      <div class="live-layout">
        <section class="card live-card" [attr.aria-label]="'live.transcript' | t">
          <div class="bubbles" #scroller aria-live="polite" [style.font-size.px]="size()">
            @for (c of cues(); track c.id) {
              <div class="bubble" [class.right]="c.speaker === speakers[1]" [class.flag]="c.flagged">
                <span class="who" [class.alt]="c.speaker === speakers[1]">{{ c.speaker }} · {{ clock(c.start) }}</span>
                @if (fixing() === c.id) {
                  <label class="fix-label" [attr.for]="'fix-' + c.id">{{ 'live.fixLabel' | t }}</label>
                  <input [id]="'fix-' + c.id" type="text" [value]="c.text" #fx (keydown.enter)="saveFix(c, fx.value)" />
                  <label class="check small"><input type="checkbox" [checked]="consent()" (change)="consent.set(!consent())" />{{ 'consent.send' | t }}</label>
                  <div class="btn-row">
                    <button type="button" class="btn btn-teal btn-sm" (click)="saveFix(c, fx.value)">{{ 'save' | t }}</button>
                    <button type="button" class="btn btn-ghost btn-sm" (click)="fixing.set(null)">{{ 'cancel' | t }}</button>
                  </div>
                } @else {
                  <p lang="ro">{{ c.text }}</p>
                  @if (c.flagged) {
                    <button type="button" class="link-btn small" (click)="startFix(c)">{{ 'live.unsure' | t }}</button>
                  }
                }
              </div>
            } @empty {
              @if (!interim()) {
                <div class="empty-state">
                  <app-icon name="mic" [size]="40" />
                  <p>{{ 'live.empty' | t }}</p>
                </div>
              }
            }
            @if (interim()) {
              <div class="bubble interim" [class.right]="speaker() === 1">
                <span class="who">{{ speakers[speaker()] }}</span>
                <p lang="ro">{{ interim() }}…</p>
              </div>
            }
          </div>
        </section>

        <aside class="card live-side">
          <h2 class="h-sm">{{ 'live.speaking' | t }}</h2>
          <div class="seg" role="group" [attr.aria-label]="'live.speaking' | t">
            @for (s of speakers; track s; let i = $index) {
              <button type="button" [attr.aria-pressed]="speaker() === i" (click)="speaker.set(i)">{{ s }}</button>
            }
          </div>
          <p class="muted small">{{ 'live.speakerHint' | t }}</p>

          <label class="field-col">{{ 'live.lang' | t }}
            <select [value]="lang()" (change)="lang.set($any($event.target).value)" [disabled]="running()">
              <option value="ro-RO">Română</option>
              <option value="en-US">English</option>
            </select>
          </label>

          @if (error(); as e) {
            <div class="note warn" role="alert">
              <p>{{ e | t }}</p>
            </div>
          }
          @if (!speech.sttSupported) {
            <div class="note warn"><p>{{ 'live.unsupported' | t }}</p></div>
          }

          <div class="stack">
            @if (!running()) {
              <button type="button" class="btn btn-primary btn-lg" [disabled]="!speech.sttSupported" (click)="start()">
                <app-icon name="mic" />{{ (cues().length ? 'live.continue' : 'live.start') | t }}
              </button>
              <button type="button" class="btn btn-outline btn-lg" (click)="simulate()">
                <app-icon name="play" />{{ 'live.simulate' | t }}
              </button>
            } @else {
              <button type="button" class="btn btn-danger btn-lg" (click)="stop()"><app-icon name="stop" />{{ 'live.pause' | t }}</button>
            }
            @if (cues().length && !running()) {
              <button type="button" class="btn btn-teal btn-lg" (click)="save()"><app-icon name="check" />{{ 'live.save' | t }}</button>
              <button type="button" class="btn btn-outline" (click)="exportTxt()"><app-icon name="download" />{{ 'live.export' | t }}</button>
              <button type="button" class="btn btn-ghost" (click)="clear()"><app-icon name="trash" />{{ 'live.clear' | t }}</button>
            }
          </div>
        </aside>
      </div>
    </div>
  `,
})
export class LivePage implements OnDestroy {
  protected speech = inject(SpeechService);
  private store = inject(StoreService);
  private router = inject(Router);
  private toast = inject(AnnouncerService);
  private i18n = inject(I18n);
  protected readonly Math = Math;
  protected readonly clock = clock;

  private scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  protected speakers = ['Vorbitor 1', 'Vorbitor 2'];
  protected cues = signal<Cue[]>([]);
  protected interim = signal('');
  protected speaker = signal(0);
  protected size = signal(22);
  protected lang = signal('ro-RO');
  protected elapsed = signal(0);
  protected simulating = signal(false);
  protected error = signal<string | null>(null);
  protected fixing = signal<string | null>(null);
  protected consent = signal(true);
  protected running = computed(() => this.speech.listening() || this.simulating());

  private timer: any;
  private segStart = 0;
  private simTimers: any[] = [];

  start() {
    this.error.set(null);
    this.startClock();
    this.segStart = this.elapsed();
    this.speech.listen(
      this.lang(),
      (r) => {
        if (!r.text) return;
        if (r.isFinal) {
          this.push(r.text, r.confidence > 0 && r.confidence < 0.7);
          this.interim.set('');
          this.segStart = this.elapsed();
        } else {
          this.interim.set(r.text);
        }
        this.scrollDown();
      },
      (code) => {
        this.stopClock();
        this.error.set(code === 'not-allowed' || code === 'service-not-allowed' ? 'live.errMic' : code === 'network' ? 'live.errNet' : 'live.errGeneric');
      },
    );
  }

  simulate() {
    this.error.set(null);
    this.simulating.set(true);
    this.startClock();
    let t = 300;
    SCRIPT.forEach((line) => {
      const words = line.text.split(' ');
      words.forEach((_, i) => {
        this.simTimers.push(
          setTimeout(() => {
            this.speaker.set(line.s);
            this.interim.set(words.slice(0, i + 1).join(' '));
            this.scrollDown();
          }, t + i * 170),
        );
      });
      t += words.length * 170 + 250;
      this.simTimers.push(
        setTimeout(() => {
          this.segStart = Math.max(0, this.elapsed() - 3);
          this.push(line.text, line.conf < 0.7);
          this.interim.set('');
          this.scrollDown();
        }, t),
      );
      t += 700;
    });
    this.simTimers.push(setTimeout(() => this.stop(), t));
  }

  stop() {
    this.simTimers.forEach(clearTimeout);
    this.simTimers = [];
    this.simulating.set(false);
    this.speech.stopListening();
    if (this.interim()) {
      this.push(this.interim(), false);
      this.interim.set('');
    }
    this.stopClock();
  }

  private push(text: string, flagged: boolean) {
    const end = Math.max(this.elapsed(), this.segStart + 1);
    this.cues.update((l) => [
      ...l,
      { id: uid(), start: this.segStart, end, speaker: this.speakers[this.speaker()], text, flagged, aiText: flagged ? text : undefined },
    ]);
  }

  startFix(c: Cue) {
    this.fixing.set(c.id);
    setTimeout(() => document.getElementById('fix-' + c.id)?.focus());
  }

  saveFix(c: Cue, value: string) {
    const v = value.trim();
    if (!v) return;
    this.cues.update((l) => l.map((x) => (x.id === c.id ? { ...x, text: v, flagged: false } : x)));
    if (v !== c.text) {
      this.store.contribute({
        type: 'transcript', source: this.i18n.t('live.title'), location: clock(c.start),
        aiText: c.aiText ?? c.text, proposedText: v, consent: this.consent(),
      });
      this.toast.say(this.i18n.t('doc.fixSaved'), 'ok');
    }
    this.fixing.set(null);
  }

  save() {
    const d = new Date();
    const item: LiveItem = {
      id: uid(), kind: 'live',
      name: `${this.i18n.t('live.fileName')}_${d.toLocaleDateString('ro-RO').replace(/\./g, '-')}_${d.getHours()}-${String(d.getMinutes()).padStart(2, '0')}`,
      cues: this.cues(), createdAt: Date.now(),
    };
    this.store.add(item);
    this.toast.say(this.i18n.t('live.saved'), 'ok');
    this.router.navigate(['/transcrieri', item.id]);
  }

  exportTxt() {
    download('transcriere.txt', cueText(this.cues()));
  }

  clear() {
    this.cues.set([]);
    this.elapsed.set(0);
  }

  private startClock() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.elapsed.update((e) => e + 1), 1000);
  }

  private stopClock() {
    clearInterval(this.timer);
  }

  private scrollDown() {
    queueMicrotask(() => {
      const el = this.scroller()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  ngOnDestroy() {
    this.stop();
  }
}
