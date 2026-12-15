import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n, TPipe } from '../core/i18n';
import { IntakeService } from '../core/intake.service';
import { LibraryItem } from '../core/models';
import { StoreService } from '../core/store.service';
import { Icon } from '../shared/icon';
import { ItemStatus } from '../shared/item-status';

@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon, TPipe, ItemStatus],
  template: `
    <div class="page">
      <header class="page-head">
        <h1>{{ 'home.title' | t }}</h1>
        <p class="lead">{{ 'home.lead' | t }}</p>
      </header>

      <section class="drop" [class.over]="over()" (dragover)="$event.preventDefault(); over.set(true)"
        (dragleave)="over.set(false)" (drop)="drop($event)" [attr.aria-label]="'home.dropLabel' | t">
        <span class="drop-icon"><app-icon name="upload" [size]="34" /></span>
        <p class="drop-title">{{ 'home.dropTitle' | t }}</p>
        <p class="muted">{{ 'home.dropHint' | t }}</p>
        <div class="btn-row center">
          <button type="button" class="btn btn-primary btn-lg" (click)="file.click()">
            <app-icon name="upload" />{{ 'home.choose' | t }}
          </button>
          <button type="button" class="btn btn-outline-primary btn-lg" (click)="camera.click()">
            <app-icon name="camera" />{{ 'home.photo' | t }}
          </button>
          <button type="button" class="btn btn-outline-primary btn-lg" [attr.aria-expanded]="pasteOpen()"
            aria-controls="paste-box" (click)="pasteOpen.set(!pasteOpen())">
            <app-icon name="text" />{{ 'home.paste' | t }}
          </button>
          <a class="btn btn-outline-primary btn-lg" routerLink="/transcrieri/live">
            <app-icon name="mic" />{{ 'home.record' | t }}
          </a>
        </div>
        <input #file type="file" class="sr-only" tabindex="-1" aria-hidden="true" [accept]="intake.accept" (change)="pick($event)" />
        <input #camera type="file" class="sr-only" tabindex="-1" aria-hidden="true" accept="image/*" capture="environment" (change)="pick($event)" />

        @if (pasteOpen()) {
          <div id="paste-box" class="paste-box">
            <label for="paste-text">{{ 'home.pasteLabel' | t }}</label>
            <textarea id="paste-text" rows="5" #ta [placeholder]="'home.pastePh' | t"></textarea>
            <div class="btn-row">
              <button type="button" class="btn btn-primary" (click)="useText(ta.value)">{{ 'home.pasteGo' | t }}</button>
              <button type="button" class="btn btn-ghost" (click)="pasteOpen.set(false)">{{ 'cancel' | t }}</button>
            </div>
          </div>
        }
      </section>

      <section class="tiles" [attr.aria-label]="'home.quick' | t">
        <a class="tile" routerLink="/documente/adeverinta">
          <span class="tile-icon blue"><app-icon name="doc" /></span>
          <span class="tile-title">{{ 'home.t1' | t }}</span>
          <span class="muted">{{ 'home.t1s' | t }}</span>
        </a>
        <a class="tile" routerLink="/transcrieri/live">
          <span class="tile-icon teal"><app-icon name="mic" /></span>
          <span class="tile-title">{{ 'home.t2' | t }}</span>
          <span class="muted">{{ 'home.t2s' | t }}</span>
        </a>
        <a class="tile" routerLink="/transcrieri/curs-istorie">
          <span class="tile-icon teal"><app-icon name="cc" /></span>
          <span class="tile-title">{{ 'home.t3' | t }}</span>
          <span class="muted">{{ 'home.t3s' | t }}</span>
        </a>
        <button type="button" class="tile" (click)="pasteOpen.set(true)">
          <span class="tile-icon sun"><app-icon name="sparkle" /></span>
          <span class="tile-title">{{ 'home.t4' | t }}</span>
          <span class="muted">{{ 'home.t4s' | t }}</span>
        </button>
      </section>

      <section class="card" aria-labelledby="recent-h">
        <div class="card-head">
          <h2 id="recent-h">{{ 'home.recent' | t }}</h2>
          <label class="search">
            <app-icon name="search" [size]="20" />
            <span class="sr-only">{{ 'home.search' | t }}</span>
            <input type="search" [placeholder]="'home.search' | t" (input)="q.set($any($event.target).value)" />
          </label>
        </div>
        @if (filtered().length) {
          <ul class="rows">
            @for (it of filtered(); track it.id) {
              <li class="row">
                <span class="row-icon" [class]="'row-icon ' + (it.kind === 'doc' ? 'blue' : 'teal')">
                  <app-icon [name]="it.kind === 'doc' ? 'doc' : it.kind === 'live' ? 'mic' : 'cc'" />
                </span>
                <span class="row-main">
                  <span class="row-title">{{ it.name }}</span>
                  <span class="muted small">{{ ('kind.' + it.kind) | t }}</span>
                </span>
                <app-item-status [item]="it" />
                <a class="btn btn-ghost" [routerLink]="link(it)">{{ 'open' | t }}<span class="sr-only">: {{ it.name }}</span></a>
              </li>
            }
          </ul>
        } @else {
          <p class="muted">{{ 'home.none' | t }}</p>
        }
      </section>
    </div>
  `,
})
export class Home {
  protected store = inject(StoreService);
  protected intake = inject(IntakeService);
  protected i18n = inject(I18n);
  protected over = signal(false);
  protected pasteOpen = signal(false);
  protected q = signal('');
  protected filtered = computed(() => {
    const q = this.q().toLowerCase().trim();
    return this.store.items().filter((i) => !q || i.name.toLowerCase().includes(q));
  });

  link(it: LibraryItem) {
    return it.kind === 'doc' ? ['/documente', it.id] : ['/transcrieri', it.id];
  }

  drop(e: DragEvent) {
    e.preventDefault();
    this.over.set(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) this.intake.handle(f);
  }

  pick(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f) this.intake.handle(f);
    input.value = '';
  }

  useText(v: string) {
    if (v.trim()) this.intake.text(v);
  }
}
