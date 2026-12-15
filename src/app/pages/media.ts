import { Component, ElementRef, OnDestroy, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnnouncerService } from '../core/announcer.service';
import { I18n, TPipe } from '../core/i18n';
import { Cue, LiveItem, MediaItem } from '../core/models';
import { clock, download, toSrt, toVtt } from '../core/simplify';
import { SpeechService } from '../core/speech.service';
import { StoreService, cueText, uid } from '../core/store.service';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-media',
  imports: [RouterLink, Icon, TPipe],
  templateUrl: './media.html',
})
export class MediaPage implements OnDestroy {
  private store = inject(StoreService);
  private toast = inject(AnnouncerService);
  protected speech = inject(SpeechService);
  protected i18n = inject(I18n);
  protected readonly clock = clock;

  readonly id = input.required<string>();
  protected item = computed(() => {
    const it = this.store.get(this.id());
    return it && it.kind !== 'doc' ? (it as MediaItem | LiveItem) : null;
  });
  protected cues = computed(() => this.item()?.cues ?? []);
  protected flagged = computed(() => this.cues().filter((c) => c.flagged).length);

  private video = viewChild<ElementRef<HTMLVideoElement>>('video');
  protected time = signal(0);
  protected playing = signal(false);
  protected activeCue = computed(() => this.cues().find((c) => this.time() >= c.start && this.time() < c.end) ?? null);

  protected subSize = signal<'m' | 'l' | 'xl'>('l');
  protected subBg = signal<'solid' | 'soft'>('solid');
  protected showSpeaker = signal(true);
  protected editing = signal<string | null>(null);
  protected consent = signal(true);
  protected assisting = signal(false);
  private segStart = 0;

  constructor() {
    // Keep the active line visible in the transcript list.
    effect(() => {
      const c = this.activeCue();
      if (c && this.playing()) document.getElementById('cue-' + c.id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  isMedia(it: MediaItem | LiveItem): it is MediaItem {
    return it.kind === 'media';
  }

  onTime(v: HTMLVideoElement) {
    this.time.set(v.currentTime);
  }

  seek(c: Cue) {
    const v = this.video()?.nativeElement;
    if (!v) return;
    v.currentTime = c.start + 0.01;
    this.time.set(v.currentTime);
    v.play();
  }

  startEdit(c: Cue) {
    this.editing.set(c.id);
    setTimeout(() => document.getElementById('edit-' + c.id)?.focus());
  }

  saveEdit(c: Cue, value: string) {
    const v = value.trim();
    const it = this.item();
    if (!v || !it) return;
    const cues = it.cues.map((x) => (x.id === c.id ? { ...x, text: v, flagged: false } : x));
    this.store.patch(it.id, { cues });
    if (v !== c.text) {
      this.store.contribute({
        type: 'transcript', source: it.name, location: clock(c.start), aiText: c.aiText ?? c.text, proposedText: v, consent: this.consent(),
      });
      this.toast.say(this.i18n.t('doc.fixSaved'), 'ok');
    }
    this.editing.set(null);
  }

  removeCue(c: Cue) {
    const it = this.item();
    if (it) this.store.patch(it.id, { cues: it.cues.filter((x) => x.id !== c.id) });
  }

  addCue() {
    const it = this.item();
    if (!it) return;
    const t = this.video()?.nativeElement.currentTime ?? 0;
    const cue: Cue = { id: uid(), start: t, end: t + 3, speaker: 'Vorbitor 1', text: this.i18n.t('media.newCue') };
    const cues = [...it.cues, cue].sort((a, b) => a.start - b.start);
    this.store.patch(it.id, { cues, status: 'ready' } as Partial<MediaItem>);
    this.startEdit(cue);
  }

  /** Assisted transcription: play the media and listen through the microphone (speakers on). */
  assist() {
    const v = this.video()?.nativeElement;
    const it = this.item();
    if (!v || !it) return;
    if (this.assisting()) return this.stopAssist();
    this.assisting.set(true);
    this.segStart = v.currentTime;
    v.play();
    this.speech.listen(
      'ro-RO',
      (r) => {
        if (!r.isFinal || !r.text) return;
        const cur = this.item();
        if (!cur) return;
        const end = Math.max(v.currentTime, this.segStart + 1);
        const cue: Cue = {
          id: uid(), start: this.segStart, end, speaker: 'Vorbitor 1', text: r.text,
          flagged: r.confidence > 0 && r.confidence < 0.7, aiText: r.text,
        };
        this.segStart = v.currentTime;
        this.store.patch(cur.id, { cues: [...cur.cues, cue], status: 'ready' } as Partial<MediaItem>);
      },
      (code) => {
        this.assisting.set(false);
        this.toast.say(this.i18n.t(code === 'not-allowed' ? 'live.errMic' : 'live.errGeneric'), 'warn');
      },
    );
  }

  stopAssist() {
    this.assisting.set(false);
    this.speech.stopListening();
    this.video()?.nativeElement.pause();
  }

  base() {
    return (this.item()?.name ?? 'subtitrari').replace(/\.[^.]+$/, '');
  }

  exportSrt() {
    download(this.base() + '.srt', toSrt(this.cues(), this.showSpeaker()));
  }
  exportVtt() {
    download(this.base() + '.vtt', toVtt(this.cues(), this.showSpeaker()), 'text/vtt;charset=utf-8');
  }
  exportTxt() {
    download(this.base() + '.txt', cueText(this.cues()));
  }

  ngOnDestroy() {
    if (this.assisting()) this.speech.stopListening();
  }
}
