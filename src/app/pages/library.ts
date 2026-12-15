import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../core/i18n';
import { IntakeService } from '../core/intake.service';
import { StoreService } from '../core/store.service';
import { Icon } from '../shared/icon';
import { ItemStatus } from '../shared/item-status';

/** List of documents or of transcripts, depending on the route's `kind` data. */
@Component({
  selector: 'app-library',
  imports: [RouterLink, Icon, TPipe, ItemStatus],
  template: `
    <div class="page">
      <header class="page-head row-between">
        <div>
          <h1>{{ (kind() === 'docs' ? 'lib.docs' : 'lib.transcripts') | t }}</h1>
          <p class="lead">{{ (kind() === 'docs' ? 'lib.docsLead' : 'lib.transcriptsLead') | t }}</p>
        </div>
        <div class="btn-row">
          @if (kind() === 'transcripts') {
            <a class="btn btn-primary" routerLink="/transcrieri/live"><app-icon name="mic" />{{ 'lib.live' | t }}</a>
          }
          <button type="button" class="btn" [class.btn-primary]="kind() === 'docs'" [class.btn-outline-primary]="kind() !== 'docs'"
            (click)="f.click()">
            <app-icon name="upload" />{{ (kind() === 'docs' ? 'lib.uploadDoc' : 'lib.uploadMedia') | t }}
          </button>
          <input #f type="file" class="sr-only" tabindex="-1" aria-hidden="true"
            [accept]="kind() === 'docs' ? 'image/*,.txt,text/plain' : 'audio/*,video/*'" (change)="pick($event)" />
        </div>
      </header>

      <ul class="grid-cards">
        @for (it of list(); track it.id) {
          <li class="card item-card">
            <span class="row-icon" [class]="'row-icon ' + (it.kind === 'doc' ? 'blue' : 'teal')">
              <app-icon [name]="it.kind === 'doc' ? 'doc' : it.kind === 'live' ? 'mic' : 'cc'" />
            </span>
            <h2 class="item-title">{{ it.name }}</h2>
            <p class="muted small">{{ ('kind.' + it.kind) | t }}@if (it.kind !== 'doc') { · {{ it.cues.length }} {{ 'lib.segments' | t }}}</p>
            <div class="row-between">
              <app-item-status [item]="it" />
              <a class="btn btn-ghost" [routerLink]="[kind() === 'docs' ? '/documente' : '/transcrieri', it.id]">
                {{ 'open' | t }}<span class="sr-only">: {{ it.name }}</span>
              </a>
            </div>
          </li>
        } @empty {
          <li class="muted">{{ 'home.none' | t }}</li>
        }
      </ul>
    </div>
  `,
})
export class Library {
  private store = inject(StoreService);
  private intake = inject(IntakeService);
  readonly kind = input<'docs' | 'transcripts'>('docs');
  protected list = computed(() =>
    this.store.items().filter((i) => (this.kind() === 'docs' ? i.kind === 'doc' : i.kind !== 'doc')),
  );

  pick(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f) this.intake.handle(f);
    input.value = '';
  }
}
