import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnnouncerService } from '../core/announcer.service';
import { I18n, TPipe } from '../core/i18n';
import { IntakeService } from '../core/intake.service';
import { DocItem, OcrParagraph } from '../core/models';
import { download, findTerms, simplifyText } from '../core/simplify';
import { SpeechService } from '../core/speech.service';
import { StoreService, docPlainText } from '../core/store.service';
import { Icon } from '../shared/icon';
import { TtsBar } from '../shared/tts-bar';

interface WordRef {
  text: string;
  conf: number;
  p: number;
  l: number;
  w: number;
}
interface Sentence {
  idx: number;
  words: WordRef[];
}
interface ParaView {
  sentences: Sentence[];
}

const LOW = 70;

@Component({
  selector: 'app-document',
  imports: [RouterLink, Icon, TPipe, TtsBar],
  templateUrl: './document.html',
})
export class DocumentPage {
  private store = inject(StoreService);
  private intake = inject(IntakeService);
  private toast = inject(AnnouncerService);
  protected speech = inject(SpeechService);
  protected i18n = inject(I18n);

  readonly id = input.required<string>();
  protected doc = computed(() => {
    const it = this.store.get(this.id());
    return it?.kind === 'doc' ? it : null;
  });

  protected view = signal<'full' | 'simple'>('full');
  protected explainOpen = signal(false);
  protected simplifying = signal(false);
  protected editing = signal<WordRef | null>(null);
  protected editValue = signal('');
  protected consent = signal(true);

  protected owner = computed(() => 'doc:' + this.id() + ':' + this.view());

  /** Paragraphs regrouped into sentences, keeping each word's position for corrections. */
  protected paras = computed<ParaView[]>(() => {
    const d = this.doc();
    if (!d) return [];
    let idx = 0;
    return d.paragraphs.map((p: OcrParagraph, pi) => {
      const words: WordRef[] = [];
      p.forEach((line, li) => line.forEach((wd, wi) => words.push({ ...wd, p: pi, l: li, w: wi })));
      const sentences: Sentence[] = [];
      let cur: WordRef[] = [];
      words.forEach((wd, i) => {
        cur.push(wd);
        const next = words[i + 1];
        if (!next || (/[.!?…]$/.test(wd.text) && /^[A-ZĂÂÎȘȚ„"0-9]/u.test(next.text))) {
          sentences.push({ idx: idx++, words: cur });
          cur = [];
        }
      });
      return { sentences };
    });
  });

  protected fullSentences = computed(() =>
    this.paras().flatMap((p) => p.sentences.map((s) => s.words.map((w) => w.text).join(' '))),
  );
  protected simpleSentences = computed(() => this.doc()?.simplified ?? []);
  protected readSentences = computed(() => (this.view() === 'full' ? this.fullSentences() : this.simpleSentences()));

  protected lowCount = computed(() => this.paras().flatMap((p) => p.sentences.flatMap((s) => s.words)).filter((w) => w.conf < LOW).length);
  protected avgConf = computed(() => {
    const ws = this.doc()?.paragraphs.flat(2) ?? [];
    return ws.length ? Math.round(ws.reduce((a, w) => a + w.conf, 0) / ws.length) : 0;
  });
  protected terms = computed(() => findTerms(this.fullSentences().join(' ')));

  protected active = computed(() => (this.speech.owner() === this.owner() ? this.speech.index() : -1));

  constructor() {
    // Stop reading when leaving the page or switching documents.
    effect((onCleanup) => {
      this.id();
      onCleanup(() => {
        if (this.speech.owner()?.startsWith('doc:')) this.speech.stop();
      });
    });
  }

  setView(v: 'full' | 'simple') {
    if (this.speech.owner()?.startsWith('doc:')) this.speech.stop();
    this.view.set(v);
    if (v === 'simple' && !this.doc()?.simplified) this.simplify();
  }

  simplify() {
    const d = this.doc();
    if (!d) return;
    this.simplifying.set(true);
    // A short delay stands in for the language model call.
    setTimeout(() => {
      this.store.patch<DocItem>(d.id, { simplified: simplifyText(docPlainText(d)) });
      this.simplifying.set(false);
      this.toast.say(this.i18n.t('doc.simplified'), 'ok');
    }, 900);
  }

  rerun() {
    const d = this.doc();
    if (d?.imageUrl) this.intake.runOcr(d.id, d.imageUrl);
  }

  readFrom(i: number) {
    if (this.speech.owner() === this.owner() && this.speech.state() !== 'idle') this.speech.seek(i);
  }

  startEdit(w: WordRef) {
    this.editing.set(w);
    this.editValue.set(w.text);
    setTimeout(() => document.getElementById('fix-input')?.focus());
  }

  saveEdit() {
    const w = this.editing();
    const d = this.doc();
    if (!w || !d) return;
    const value = this.editValue().trim();
    if (!value) return;
    const oldLine = d.paragraphs[w.p][w.l].map((x) => x.text).join(' ');
    const paragraphs = d.paragraphs.map((p, pi) =>
      pi !== w.p ? p : p.map((line, li) => (li !== w.l ? line : line.map((x, wi) => (wi === w.w ? { text: value, conf: 100 } : x)))),
    );
    this.store.patch<DocItem>(d.id, { paragraphs, simplified: d.sample ? d.simplified : undefined });
    const newLine = paragraphs[w.p][w.l].map((x) => x.text).join(' ');
    if (value !== w.text) {
      this.store.contribute({
        type: 'ocr', source: d.name, location: `p. ${w.p + 1}, r. ${w.l + 1}`,
        aiText: oldLine, proposedText: newLine, consent: this.consent(),
      });
      this.toast.say(this.i18n.t('doc.fixSaved'), 'ok');
    }
    this.editing.set(null);
  }

  downloadText() {
    const d = this.doc();
    if (!d) return;
    const text = this.view() === 'full' ? docPlainText(d) : this.simpleSentences().join('\n');
    download(d.name.replace(/\.[^.]+$/, '') + (this.view() === 'full' ? '.txt' : '-simplificat.txt'), text);
  }

  explain(text: string) {
    this.speech.say(text, 'explain', this.i18n.lang() === 'ro' ? 'ro-RO' : 'en-US');
  }

  isLow(w: WordRef) {
    return w.conf < LOW;
  }
}
