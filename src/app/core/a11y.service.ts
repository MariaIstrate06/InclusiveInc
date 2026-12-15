import { Injectable, effect, signal } from '@angular/core';

export type TextSize = 'md' | 'lg' | 'xl';

interface A11yPrefs {
  textSize: TextSize;
  contrast: boolean;
  spacing: boolean;
  reduceMotion: boolean;
}

const KEY = 'ii.a11y.v1';

@Injectable({ providedIn: 'root' })
export class A11yService {
  readonly textSize = signal<TextSize>('md');
  readonly contrast = signal(false);
  readonly spacing = signal(false);
  readonly reduceMotion = signal(false);

  constructor() {
    try {
      const p: Partial<A11yPrefs> = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (p.textSize) this.textSize.set(p.textSize);
      this.contrast.set(!!p.contrast);
      this.spacing.set(!!p.spacing);
      this.reduceMotion.set(!!p.reduceMotion);
    } catch {}

    effect(() => {
      const root = document.documentElement;
      root.dataset['text'] = this.textSize();
      root.classList.toggle('hc', this.contrast());
      root.classList.toggle('wide', this.spacing());
      root.classList.toggle('calm', this.reduceMotion());
      const prefs: A11yPrefs = {
        textSize: this.textSize(),
        contrast: this.contrast(),
        spacing: this.spacing(),
        reduceMotion: this.reduceMotion(),
      };
      try {
        localStorage.setItem(KEY, JSON.stringify(prefs));
      } catch {}
    });
  }
}
