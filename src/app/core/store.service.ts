import { Injectable, computed, signal } from '@angular/core';
import { Contribution, ContributionStatus, Cue, DocItem, LibraryItem, LiveItem, MediaItem, OcrParagraph } from './models';

export const uid = () => Math.random().toString(36).slice(2, 10);

/** Builds OCR paragraphs from plain lines; words listed in `low` get that confidence. */
function para(lines: string[], low: Record<string, number> = {}): OcrParagraph {
  return lines.map((l) => l.split(/\s+/).filter(Boolean).map((w) => ({ text: w, conf: low[w] ?? 93 })));
}

const BASE = 'demo/';

function seedDoc(): DocItem {
  return {
    id: 'adeverinta',
    kind: 'doc',
    name: 'Adeverință_scanată.jpg',
    imageUrl: BASE + 'adeverinta-scanata.jpg',
    status: 'ready',
    progress: 1,
    sample: true,
    createdAt: Date.now() - 3600_000,
    paragraphs: [
      para(['COLEGIUL NAȚIONAL „MIHAI EMINESCU” IAȘI', 'Nr. 2417 / 14.10.2026']),
      para(['ADEVERINȚĂ']),
      para(
        [
          'Prin prezenta se adeverește că eleva Popescu Ana-Maria,',
          'născută la data de 12.03.2010, este înscrisă în anul școlar',
          '2026–2027 la Colegiul Național „Mihai Eminescu” Iași, în',
          'clasa a X-a, profilul uman, specializarea fi1ologie, forma',
          'de învățământ cu frecvență.',
        ],
        { 'fi1ologie,': 41 },
      ),
      para([
        'Adeverința se eliberează pentru a-i servi la obținerea',
        'alocației de stat pentru copii, conform prevederilor legale',
        'în vigoare, la solicitarea părintelui.',
      ]),
      para(['Director, Secretar,', 'prof. Ionescu Maria Vasilescu Elena'], { 'Vasilescu': 64 }),
    ],
    simplified: [
      'Acest document arată că Ana-Maria Popescu este elevă la Colegiul Național „Mihai Eminescu” din Iași.',
      'Ea este în clasa a X-a, la profilul uman (filologie), în anul școlar 2026–2027.',
      'Merge zilnic la cursuri (învățământ cu frecvență).',
      'Părintele are nevoie de document ca să primească alocația de la stat pentru copii.',
    ],
  };
}

function seedVideo(): MediaItem {
  const c = (start: number, end: number, speaker: string, text: string, extra: Partial<Cue> = {}): Cue => ({
    id: uid(), start, end, speaker, text, ...extra,
  });
  return {
    id: 'curs-istorie',
    kind: 'media',
    name: 'Curs_istorie_lecția3.mp4',
    mediaUrl: BASE + 'curs-istorie-lectia3.mp4',
    mediaType: 'video',
    status: 'ready',
    sample: true,
    createdAt: Date.now() - 7200_000,
    cues: [
      c(0.5, 4.5, 'Profesor', 'Bună ziua. Astăzi vorbim despre formarea statului român modern.'),
      c(4.8, 9.5, 'Profesor', 'Unirea Principatelor are loc pe 24 ianuarie 1859.'),
      c(9.8, 13.8, 'Elev 1', 'Și cine a fost ales dominator atunci?', { flagged: true, aiText: 'Și cine a fost ales dominator atunci?' }),
      c(14, 19, 'Profesor', 'Alexandru Ioan Cuza, ales domnitor atât în Moldova, cât și în Țara Românească.'),
      c(19.3, 24, 'Profesor', 'Prin dubla alegere, cele două principate au avut același conducător.'),
      c(24.3, 28.5, 'Elev 2', 'Iar capitala a devenit Bu cu rești mai târziu?', { flagged: true, aiText: 'Iar capitala a devenit Bu cu rești mai târziu?' }),
      c(28.8, 34.5, 'Profesor', 'Exact, din 1862 capitala Principatelor Unite a fost stabilită la București.'),
    ],
  };
}

function seedLive(): LiveItem {
  return {
    id: 'sedinta-parinti',
    sample: true,
    kind: 'live',
    name: 'Ședință_părinți_octombrie',
    createdAt: Date.now() - 86_400_000,
    cues: [
      { id: uid(), start: 0, end: 4, speaker: 'Vorbitor 1', text: 'Bună seara, începem cu situația notelor pe primul semestru.' },
      { id: uid(), start: 4, end: 7, speaker: 'Vorbitor 2', text: 'Puteți repeta data ședinței următoare?' },
      { id: uid(), start: 7, end: 11, speaker: 'Vorbitor 1', text: 'Sigur, pe doișpe decembrie, la ora cinci.', flagged: true },
    ],
  };
}

function seedContributions(): Contribution[] {
  const now = Date.now();
  return [
    {
      id: uid(), type: 'transcript', source: 'Curs_istorie_lecția3.mp4', location: '00:09',
      aiText: 'Și cine a fost ales dominator atunci?',
      proposedText: 'Și cine a fost ales domnitor atunci, Cuza?',
      consent: true, status: 'pending', note: '', createdAt: now - 1800_000,
    },
    {
      id: uid(), type: 'ocr', source: 'Adeverință_scanată.jpg', location: 'p. 1, r. 4',
      aiText: 'profilul uman, specializarea fi1ologie, forma',
      proposedText: 'profilul uman, specializarea filologie, forma',
      consent: true, status: 'pending', note: '', createdAt: now - 3600_000,
    },
    {
      id: uid(), type: 'tts', source: 'Lexicon pronunție', location: '„Negruzzi”',
      aiText: 'ne-gru-zi (accent pe „gru”)',
      proposedText: 'ne-grúț-ți (accent pe „gruț”)',
      consent: true, status: 'pending', note: '', createdAt: now - 5400_000,
    },
    {
      id: uid(), type: 'simplify', source: 'Regulament_internat.pdf', location: 'art. 12',
      aiText: 'Accesul în incintă este permis exclusiv în intervalul orar stabilit de conducere.',
      proposedText: 'Poți intra în clădire doar la orele stabilite de conducere.',
      consent: false, status: 'pending', note: '', createdAt: now - 7200_000,
    },
    {
      id: uid(), type: 'transcript', source: 'Ședință_părinți_octombrie', location: '00:07',
      aiText: 'Sigur, pe doișpe decembrie, la ora cinci.',
      proposedText: 'Sigur, pe 12 decembrie, la ora 17.',
      consent: true, status: 'accepted', note: 'Cifrele sunt mai ușor de citit.', createdAt: now - 86_400_000,
    },
  ];
}

const CONTRIB_KEY = 'ii.contributions.v1';

@Injectable({ providedIn: 'root' })
export class StoreService {
  readonly items = signal<LibraryItem[]>([seedDoc(), seedVideo(), seedLive()]);
  readonly contributions = signal<Contribution[]>(this.loadContributions());

  readonly pending = computed(() => this.contributions().filter((c) => c.status === 'pending' || c.status === 'second'));
  readonly accepted = computed(() => this.contributions().filter((c) => c.status === 'accepted'));
  readonly rejected = computed(() => this.contributions().filter((c) => c.status === 'rejected'));

  get(id: string) {
    return this.items().find((i) => i.id === id);
  }

  add(item: LibraryItem) {
    this.items.update((l) => [item, ...l]);
  }

  patch<T extends LibraryItem>(id: string, changes: Partial<T>) {
    this.items.update((l) => l.map((i) => (i.id === id ? ({ ...i, ...changes } as LibraryItem) : i)));
  }

  remove(id: string) {
    this.items.update((l) => l.filter((i) => i.id !== id));
  }

  contribute(c: Omit<Contribution, 'id' | 'status' | 'note' | 'createdAt'>) {
    const full: Contribution = { ...c, id: uid(), status: 'pending', note: '', createdAt: Date.now(), mine: true };
    this.contributions.update((l) => [full, ...l]);
    this.saveContributions();
    return full;
  }

  setStatus(id: string, status: ContributionStatus, note = '') {
    this.contributions.update((l) => l.map((c) => (c.id === id ? { ...c, status, note: note || c.note } : c)));
    this.saveContributions();
  }

  resetDemo() {
    this.items.set([seedDoc(), seedVideo(), seedLive()]);
    this.contributions.set(seedContributions());
    this.saveContributions();
  }

  private loadContributions(): Contribution[] {
    try {
      const raw = localStorage.getItem(CONTRIB_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return seedContributions();
  }

  private saveContributions() {
    try {
      localStorage.setItem(CONTRIB_KEY, JSON.stringify(this.contributions()));
    } catch {}
  }
}

export function docPlainText(d: DocItem): string {
  return d.paragraphs.map((p) => p.map((l) => l.map((w) => w.text).join(' ')).join(' ')).join('\n\n');
}

export function cueText(cues: Cue[], withSpeaker = true): string {
  return cues.map((c) => (withSpeaker ? `${c.speaker}: ${c.text}` : c.text)).join('\n');
}
