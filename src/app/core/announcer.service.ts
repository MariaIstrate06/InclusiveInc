import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'info' | 'warn';
}

/** Visible toasts that are also read out by screen readers (aria-live region). */
@Injectable({ providedIn: 'root' })
export class AnnouncerService {
  readonly toasts = signal<Toast[]>([]);
  private n = 0;

  say(text: string, tone: Toast['tone'] = 'info') {
    const id = ++this.n;
    this.toasts.update((t) => [...t, { id, text, tone }]);
    setTimeout(() => this.dismiss(id), 4500);
  }

  dismiss(id: number) {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }
}
