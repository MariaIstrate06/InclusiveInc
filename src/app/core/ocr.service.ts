import { Injectable, NgZone, inject } from '@angular/core';
import { OcrParagraph } from './models';

/** Real OCR in the browser with Tesseract.js (Romanian model, loaded from a CDN on first use). */
@Injectable({ providedIn: 'root' })
export class OcrService {
  private zone = inject(NgZone);
  private workerPromise: Promise<any> | null = null;
  private onProgress: ((p: number) => void) | null = null;

  private worker() {
    if (!this.workerPromise) {
      // tesseract.js is CommonJS: depending on the bundler, createWorker sits on the module or on its default export.
      this.workerPromise = import('tesseract.js').then((m: any) =>
        (m.createWorker ?? m.default?.createWorker)('ron', 1, {
          logger: (m: any) => {
            if (m.status === 'recognizing text' && this.onProgress) {
              const p = m.progress as number;
              this.zone.run(() => this.onProgress?.(0.15 + p * 0.85));
            }
          },
        }),
      );
      this.workerPromise.catch(() => (this.workerPromise = null));
    }
    return this.workerPromise;
  }

  async recognize(image: string | Blob, onProgress: (p: number) => void): Promise<OcrParagraph[]> {
    this.onProgress = onProgress;
    onProgress(0.05);
    const worker = await this.worker();
    onProgress(0.15);
    const { data } = await worker.recognize(image, {}, { blocks: true, text: true });
    this.onProgress = null;
    const paragraphs: OcrParagraph[] = [];
    for (const block of data.blocks ?? []) {
      for (const p of block.paragraphs ?? []) {
        const lines = (p.lines ?? [])
          .map((l: any) =>
            (l.words ?? [])
              .map((w: any) => ({ text: String(w.text).trim(), conf: Math.round(w.confidence) }))
              .filter((w: any) => w.text),
          )
          .filter((l: any[]) => l.length);
        if (lines.length) paragraphs.push(lines);
      }
    }
    if (!paragraphs.length && data.text?.trim()) {
      paragraphs.push(
        data.text
          .trim()
          .split('\n')
          .map((l: string) => l.split(/\s+/).filter(Boolean).map((t) => ({ text: t, conf: 80 }))),
      );
    }
    return paragraphs;
  }
}
