import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AnnouncerService } from './announcer.service';
import { I18n } from './i18n';
import { DocItem, MediaItem } from './models';
import { OcrService } from './ocr.service';
import { StoreService, uid } from './store.service';

/** Turns whatever the user drops in (image, text, audio, video) into a library item. */
@Injectable({ providedIn: 'root' })
export class IntakeService {
  private store = inject(StoreService);
  private ocr = inject(OcrService);
  private router = inject(Router);
  private toast = inject(AnnouncerService);
  private i18n = inject(I18n);

  readonly accept = 'image/*,audio/*,video/*,.txt,text/plain';

  async handle(file: File) {
    const type = file.type;
    if (type.startsWith('image/')) return this.image(file);
    if (type.startsWith('video/') || type.startsWith('audio/')) return this.media(file);
    if (type.startsWith('text/') || file.name.endsWith('.txt')) return this.text(await file.text(), file.name);
    if (type === 'application/pdf') {
      this.toast.say(this.i18n.t('intake.pdf'), 'warn');
      return;
    }
    this.toast.say(this.i18n.t('intake.unknown'), 'warn');
  }

  image(file: Blob, name = (file as File).name || 'imagine.jpg') {
    const url = URL.createObjectURL(file);
    const item: DocItem = {
      id: uid(), kind: 'doc', name, imageUrl: url, status: 'processing', progress: 0, paragraphs: [], createdAt: Date.now(),
    };
    this.store.add(item);
    this.router.navigate(['/documente', item.id]);
    this.runOcr(item.id, file);
  }

  runOcr(id: string, source: Blob | string) {
    this.store.patch<DocItem>(id, { status: 'processing', progress: 0, error: undefined });
    this.ocr
      .recognize(source, (p) => this.store.patch<DocItem>(id, { progress: p }))
      .then((paragraphs) => {
        this.store.patch<DocItem>(id, { paragraphs, status: 'ready', progress: 1, simplified: undefined });
        this.toast.say(this.i18n.t('intake.ocrDone'), 'ok');
      })
      .catch((e) => {
        console.error(e);
        this.store.patch<DocItem>(id, { status: 'error', error: String(e?.message ?? e) });
        this.toast.say(this.i18n.t('intake.ocrFail'), 'warn');
      });
  }

  text(text: string, name?: string) {
    const paragraphs = text
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => p.split('\n').map((l) => l.split(/\s+/).filter(Boolean).map((w) => ({ text: w, conf: 100 }))));
    const item: DocItem = {
      id: uid(), kind: 'doc', name: name || this.i18n.t('intake.pastedName'), imageUrl: null, status: 'ready', progress: 1,
      paragraphs, createdAt: Date.now(),
    };
    this.store.add(item);
    this.router.navigate(['/documente', item.id]);
  }

  media(file: File) {
    const item: MediaItem = {
      id: uid(), kind: 'media', name: file.name, mediaUrl: URL.createObjectURL(file),
      mediaType: file.type.startsWith('audio/') ? 'audio' : 'video', status: 'empty', cues: [], createdAt: Date.now(),
    };
    this.store.add(item);
    this.router.navigate(['/transcrieri', item.id]);
  }
}
