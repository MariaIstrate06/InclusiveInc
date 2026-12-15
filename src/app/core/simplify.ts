/**
 * Demo "simplification" module: rule-based rewriting of Romanian administrative
 * language. In the real platform this would be a language model, validated by people.
 */

const RULES: [string, string][] = [
  ['prin prezenta se adeverește că', 'Acest document arată că'],
  ['prin prezenta', 'prin acest document'],
  ['se eliberează pentru a-i servi la', 'este dat pentru'],
  ['se eliberează', 'este dat'],
  ['în vederea', 'pentru'],
  ['conform prevederilor legale în vigoare', 'așa cum cere legea'],
  ['în conformitate cu', 'după'],
  ['la solicitarea', 'la cererea'],
  ['solicitare', 'cerere'],
  ['solicită', 'cere'],
  ['exclusiv', 'doar'],
  ['în incintă', 'în clădire'],
  ['intervalul orar stabilit', 'orele stabilite'],
  ['intervalul orar', 'orele'],
  ['obținerea', 'primirea'],
  ['forma de învățământ cu frecvență', 'merge zilnic la cursuri'],
  ['ulterior', 'mai târziu'],
  ['în prezent', 'acum'],
  ['dispoziții', 'reguli'],
  ['beneficiarul', 'persoana care primește ajutorul'],
  ['beneficiar', 'persoana care primește'],
  ['documente justificative', 'acte care dovedesc'],
  ['în termen de', 'în cel mult'],
  ['se impune', 'trebuie'],
];

// \b does not work with Romanian letters, so match on Unicode letter boundaries.
const REPLACEMENTS: [RegExp, string][] = RULES.map(([a, b]) => [new RegExp(`(?<!\\p{L})${a}(?!\\p{L})`, 'giu'), b]);

export function simplifyText(text: string): string[] {
  let t = text.replace(/\s+/g, ' ').trim();
  for (const [re, rep] of REPLACEMENTS) t = t.replace(re, rep);

  const sentences = t.split(/(?<=[.!?])\s+/).filter(Boolean);
  const out: string[] = [];
  for (const s of sentences) {
    const words = s.split(' ');
    if (words.length <= 18) {
      out.push(cap(s));
      continue;
    }
    // Break long sentences at commas into shorter ones.
    const parts = s.split(/,\s+/);
    let cur = '';
    for (const p of parts) {
      if ((cur + ' ' + p).split(' ').length > 14 && cur) {
        out.push(cap(cur.trim()) + '.');
        cur = p;
      } else {
        cur = cur ? cur + ', ' + p : p;
      }
    }
    if (cur) out.push(cap(cur.trim().replace(/[.,]?$/, '.')));
  }
  return out;
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface GlossaryEntry {
  term: string;
  label?: string;
  ro: string;
  en: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  { term: 'adeverință', ro: 'Un act oficial care confirmă ceva (de exemplu, că ești elev sau angajat).', en: 'An official paper confirming a fact, e.g. that you are a student or an employee.' },
  { term: 'alocați', label: 'alocație', ro: 'Bani pe care statul îi dă lunar pentru fiecare copil.', en: 'Money the state pays monthly for each child (child benefit).' },
  { term: 'prezenta', label: 'prin prezenta', ro: '„Prin prezenta” înseamnă „prin acest document”.', en: '"Prin prezenta" means "by this document".' },
  { term: 'eliberează', label: 'se eliberează', ro: 'Aici: „se dă” sau „se emite” documentul.', en: 'Here: the document "is issued".' },
  { term: 'frecvență', label: 'cu frecvență', ro: '„Cu frecvență” înseamnă că elevul merge zilnic la cursuri.', en: '"Cu frecvență" means the student attends classes daily.' },
  { term: 'specializarea', label: 'specializare', ro: 'Domeniul pe care îl studiază elevul în profilul ales.', en: 'The field the student studies within the chosen track.' },
  { term: 'profilul', label: 'profil', ro: 'Tipul de liceu ales: real, uman, tehnologic etc.', en: 'The high-school track: sciences, humanities, technical, etc.' },
  { term: 'prevederilor', label: 'prevederi legale', ro: 'Regulile scrise într-o lege.', en: 'The rules written in a law.' },
  { term: 'vigoare', label: 'în vigoare', ro: '„În vigoare” înseamnă că legea se aplică acum.', en: '"În vigoare" means the law currently applies.' },
  { term: 'solicitarea', label: 'solicitare', ro: 'Cererea cuiva.', en: 'Someone\'s request.' },
  { term: 'incintă', ro: 'Spațiul din interiorul unei clădiri sau curți.', en: 'The area inside a building or its grounds.' },
  { term: 'exclusiv', ro: 'Doar, numai.', en: 'Only.' },
];

export function findTerms(text: string): GlossaryEntry[] {
  const low = text.toLowerCase();
  return GLOSSARY.filter((g) => low.includes(g.term));
}

/** Word-level diff (LCS) for showing what a contribution changes. */
export interface DiffPart {
  text: string;
  kind: 'same' | 'del' | 'add';
}

export function wordDiff(a: string, b: string): { before: DiffPart[]; after: DiffPart[] } {
  const A = a.split(/\s+/).filter(Boolean);
  const B = b.split(/\s+/).filter(Boolean);
  const dp = Array.from({ length: A.length + 1 }, () => new Array<number>(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--)
    for (let j = B.length - 1; j >= 0; j--)
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const before: DiffPart[] = [];
  const after: DiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) {
      before.push({ text: A[i], kind: 'same' });
      after.push({ text: B[j], kind: 'same' });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      before.push({ text: A[i++], kind: 'del' });
    } else {
      after.push({ text: B[j++], kind: 'add' });
    }
  }
  while (i < A.length) before.push({ text: A[i++], kind: 'del' });
  while (j < B.length) after.push({ text: B[j++], kind: 'add' });
  return { before, after };
}

export function download(name: string, content: string, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ts(sec: number, sep: string) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.round((sec % 1) * 1000);
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${p(h)}:${p(m)}:${p(s)}${sep}${p(ms, 3)}`;
}

export function toSrt(cues: { start: number; end: number; speaker: string; text: string }[], speakers: boolean) {
  return cues
    .map((c, i) => `${i + 1}\n${ts(c.start, ',')} --> ${ts(c.end, ',')}\n${speakers ? `[${c.speaker}] ` : ''}${c.text}\n`)
    .join('\n');
}

export function toVtt(cues: { start: number; end: number; speaker: string; text: string }[], speakers: boolean) {
  return (
    'WEBVTT\n\n' +
    cues.map((c) => `${ts(c.start, '.')} --> ${ts(c.end, '.')}\n${speakers ? `<v ${c.speaker}>` : ''}${c.text}\n`).join('\n')
  );
}

export function clock(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
