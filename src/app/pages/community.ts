import { Component, computed, inject, signal } from '@angular/core';
import { AnnouncerService } from '../core/announcer.service';
import { I18n, TPipe } from '../core/i18n';
import { Contribution, ContributionStatus } from '../core/models';
import { wordDiff } from '../core/simplify';
import { SpeechService } from '../core/speech.service';
import { StoreService } from '../core/store.service';
import { Icon } from '../shared/icon';

type Filter = 'pending' | 'accepted' | 'rejected';

@Component({
  selector: 'app-community',
  imports: [Icon, TPipe],
  template: `
    <div class="page">
      <header class="page-head row-between wrap">
        <div>
          <h1>{{ 'com.title' | t }}</h1>
          <p class="lead">{{ 'com.lead' | t }}</p>
        </div>
        <span class="badge badge-teal big"><app-icon name="shield" [size]="18" />{{ 'com.role' | t }}</span>
      </header>

      <ol class="loop" [attr.aria-label]="'com.loop' | t">
        <li><span class="loop-n">1</span><strong>{{ 'com.l1' | t }}</strong><span class="muted small">{{ 'com.l1s' | t }}</span></li>
        <li class="here"><span class="loop-n">2 · {{ 'com.here' | t }}</span><strong>{{ 'com.l2' | t }}</strong><span class="small">{{ 'com.l2s' | t }}</span></li>
        <li><span class="loop-n">3</span><strong>{{ 'com.l3' | t }}</strong><span class="muted small">{{ 'com.l3s' | t }}</span></li>
        <li><span class="loop-n">4</span><strong>{{ 'com.l4' | t }}</strong><span class="muted small">{{ 'com.l4s' | t }}</span></li>
      </ol>

      <div class="com-layout">
        <section class="card queue" aria-labelledby="q-h">
          <h2 id="q-h" class="h-sm">{{ 'com.queue' | t }}</h2>
          <div class="seg small-seg" role="tablist" [attr.aria-label]="'com.queue' | t">
            @for (f of filters; track f.v) {
              <button type="button" role="tab" [attr.aria-selected]="filter() === f.v" (click)="setFilter(f.v)">
                {{ f.key | t }} ({{ count(f.v) }})
              </button>
            }
          </div>
          <ul class="queue-list">
            @for (c of list(); track c.id) {
              <li>
                <button type="button" class="queue-item" [attr.aria-current]="selected()?.id === c.id" (click)="selectedId.set(c.id); note.set('')">
                  <span class="queue-title">{{ ('ctype.' + c.type) | t }}@if (c.status === 'second') { · <em>{{ 'com.second' | t }}</em> }</span>
                  <span class="muted small">{{ c.source }} · {{ c.location }}</span>
                  @if (c.mine) { <span class="badge badge-blue tiny">{{ 'com.mine' | t }}</span> }
                </button>
              </li>
            } @empty {
              <li class="muted">{{ 'com.empty' | t }}</li>
            }
          </ul>
        </section>

        @if (selected(); as c) {
          <section class="card detail" aria-labelledby="d-h">
            <div class="row-between wrap">
              <h2 id="d-h" class="h-md">{{ ('ctype.' + c.type) | t }} · {{ c.location }}</h2>
              <button type="button" class="btn btn-outline btn-sm" (click)="listen(c)">
                <app-icon name="sound" [size]="18" />{{ 'com.listen' | t }}
              </button>
            </div>
            <div class="diff">
              <div class="diff-col before">
                <span class="eyebrow">{{ 'com.ai' | t }}</span>
                <p lang="ro">
                  @for (p of diff().before; track $index) {
                    @if (p.kind === 'del') { <del>{{ p.text }}</del>{{ ' ' }} } @else { {{ p.text + ' ' }} }
                  }
                </p>
              </div>
              <div class="diff-col after">
                <span class="eyebrow">{{ 'com.proposed' | t }}</span>
                <p lang="ro">
                  @for (p of diff().after; track $index) {
                    @if (p.kind === 'add') { <ins>{{ p.text }}</ins>{{ ' ' }} } @else { {{ p.text + ' ' }} }
                  }
                </p>
              </div>
            </div>
            <div class="chips">
              <span class="chip">{{ 'com.by' | t }}: {{ (c.mine ? 'com.byYou' : 'com.byAnon') | t }}</span>
              <span class="chip">{{ 'com.source' | t }}: {{ c.source }}</span>
              <span class="chip" [class.chip-ok]="c.consent" [class.chip-no]="!c.consent">
                {{ 'com.consent' | t }}: {{ (c.consent ? 'yes' : 'no') | t }}
              </span>
            </div>
            @if (!c.consent) {
              <p class="note small">{{ 'com.noConsent' | t }}</p>
            }

            @if (c.status === 'pending' || c.status === 'second') {
              <label class="field-col">{{ 'com.note' | t }}
                <textarea rows="2" [value]="note()" (input)="note.set($any($event.target).value)" [placeholder]="'com.notePh' | t"></textarea>
              </label>
              <div class="btn-row">
                <button type="button" class="btn btn-teal btn-lg" (click)="decide(c, 'accepted')"><app-icon name="check" />{{ 'com.accept' | t }}</button>
                <button type="button" class="btn btn-outline-danger btn-lg" (click)="decide(c, 'rejected')"><app-icon name="x" />{{ 'com.reject' | t }}</button>
                @if (c.status !== 'second') {
                  <button type="button" class="btn btn-outline btn-lg" (click)="decide(c, 'second')">{{ 'com.askSecond' | t }}</button>
                }
              </div>
            } @else {
              <div class="note" [class.ok]="c.status === 'accepted'">
                <p><strong>{{ ('com.st.' + c.status) | t }}</strong>@if (c.note) { — {{ c.note }} }</p>
              </div>
              <button type="button" class="btn btn-ghost" (click)="decide(c, 'pending')"><app-icon name="refresh" />{{ 'com.undo' | t }}</button>
            }
            <p class="privacy"><app-icon name="shield" [size]="18" />{{ 'privacy' | t }}</p>
          </section>
        } @else {
          <section class="card detail empty-state"><p>{{ 'com.pick' | t }}</p></section>
        }
      </div>

      <section class="card" aria-labelledby="upd-h">
        <h2 id="upd-h" class="h-sm">{{ 'com.update' | t }}</h2>
        <p class="muted">{{ 'com.updateLead' | t }}</p>
        <div class="stats">
          <div><span class="stat-n">{{ store.accepted().length }}</span><span class="small">{{ 'com.f.accepted' | t }}</span></div>
          <div><span class="stat-n">{{ store.pending().length }}</span><span class="small">{{ 'com.f.pending' | t }}</span></div>
          <div><span class="stat-n">{{ store.rejected().length }}</span><span class="small">{{ 'com.f.rejected' | t }}</span></div>
          <div><span class="stat-n">{{ trainable() }}</span><span class="small">{{ 'com.trainable' | t }}</span></div>
        </div>
      </section>
    </div>
  `,
})
export class Community {
  protected store = inject(StoreService);
  private speech = inject(SpeechService);
  private toast = inject(AnnouncerService);
  private i18n = inject(I18n);

  protected filters: { v: Filter; key: string }[] = [
    { v: 'pending', key: 'com.f.pending' },
    { v: 'accepted', key: 'com.f.accepted' },
    { v: 'rejected', key: 'com.f.rejected' },
  ];
  protected filter = signal<Filter>('pending');
  protected selectedId = signal<string | null>(null);
  protected note = signal('');

  protected list = computed(() => {
    const f = this.filter();
    return f === 'pending' ? this.store.pending() : f === 'accepted' ? this.store.accepted() : this.store.rejected();
  });
  protected selected = computed(() => {
    const l = this.list();
    return l.find((c) => c.id === this.selectedId()) ?? l[0] ?? null;
  });
  protected diff = computed(() => {
    const c = this.selected();
    return c ? wordDiff(c.aiText, c.proposedText) : { before: [], after: [] };
  });
  protected trainable = computed(() => this.store.accepted().filter((c) => c.consent).length);

  count(f: Filter) {
    return f === 'pending' ? this.store.pending().length : f === 'accepted' ? this.store.accepted().length : this.store.rejected().length;
  }

  setFilter(f: Filter) {
    this.filter.set(f);
    this.selectedId.set(null);
  }

  listen(c: Contribution) {
    this.speech.say(c.proposedText, 'com');
  }

  decide(c: Contribution, status: ContributionStatus) {
    this.store.setStatus(c.id, status, this.note());
    this.note.set('');
    const key = status === 'accepted' ? 'com.t.accepted' : status === 'rejected' ? 'com.t.rejected' : status === 'second' ? 'com.t.second' : 'com.t.undo';
    this.toast.say(this.i18n.t(key), status === 'rejected' ? 'warn' : 'ok');
    if (status === 'accepted' || status === 'rejected') this.selectedId.set(null);
  }
}
