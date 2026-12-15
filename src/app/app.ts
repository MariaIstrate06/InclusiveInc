import { Component, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { A11yService, TextSize } from './core/a11y.service';
import { AnnouncerService } from './core/announcer.service';
import { I18n, TPipe } from './core/i18n';
import { SpeechService } from './core/speech.service';
import { Icon } from './shared/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, TPipe],
  templateUrl: './app.html',
})
export class App {
  protected readonly a11y = inject(A11yService);
  protected readonly i18n = inject(I18n);
  protected readonly speech = inject(SpeechService);
  protected readonly toasts = inject(AnnouncerService);
  private router = inject(Router);

  protected readonly settingsOpen = signal(false);
  protected readonly nav = [
    { path: '/', icon: 'home', key: 'nav.home', exact: true },
    { path: '/documente', icon: 'doc', key: 'nav.docs', exact: false },
    { path: '/transcrieri', icon: 'cc', key: 'nav.transcripts', exact: false },
    { path: '/comunitate', icon: 'people', key: 'nav.community', exact: false },
    { path: '/despre', icon: 'info', key: 'nav.about', exact: false },
  ];
  protected readonly sizes: { v: TextSize; px: number; key: string }[] = [
    { v: 'md', px: 16, key: 'a11y.size.md' },
    { v: 'lg', px: 19, key: 'a11y.size.lg' },
    { v: 'xl', px: 22, key: 'a11y.size.xl' },
  ];

  constructor() {
    effect(() => (document.documentElement.lang = this.i18n.lang()));
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.settingsOpen.set(false);
      if (this.speech.owner() === 'page') this.speech.stop();
      // Move focus to the page heading so screen readers announce the new page.
      setTimeout(() => {
        const h = document.querySelector<HTMLElement>('main h1');
        if (h) {
          h.setAttribute('tabindex', '-1');
          h.focus({ preventScroll: true });
        }
        window.scrollTo({ top: 0 });
      });
    });
  }

  protected readPage() {
    if (this.speech.owner() === 'page' && this.speech.state() !== 'idle') {
      this.speech.stop();
      return;
    }
    const main = document.querySelector('main');
    if (!main) return;
    const text = Array.from(main.querySelectorAll<HTMLElement>('h1, h2, p, li, button, a, label'))
      .filter((el) => el.offsetParent !== null && !el.closest('[data-no-read]'))
      .map((el) => el.innerText.trim())
      .filter(Boolean)
      .join('. ');
    this.speech.speak(this.speech.splitSentences(text), {
      owner: 'page',
      lang: this.i18n.lang() === 'ro' ? 'ro-RO' : 'en-US',
    });
  }

  protected skip(e: Event) {
    e.preventDefault();
    const h = document.querySelector<HTMLElement>('main h1');
    h?.setAttribute('tabindex', '-1');
    h?.focus();
  }
}
