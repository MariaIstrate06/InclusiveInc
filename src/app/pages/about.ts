import { Component, inject } from '@angular/core';
import { AnnouncerService } from '../core/announcer.service';
import { I18n, TPipe } from '../core/i18n';
import { StoreService } from '../core/store.service';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-about',
  imports: [Icon, TPipe],
  template: `
    <div class="page narrow">
      <header class="page-head">
        <span class="eyebrow">{{ 'about.eyebrow' | t }}</span>
        <h1>{{ 'about.title' | t }}</h1>
        <p class="lead">{{ 'about.lead' | t }}</p>
      </header>

      <section class="pillars" [attr.aria-label]="'about.pillars' | t">
        <div class="card pillar"><span class="tile-icon blue"><app-icon name="brain" /></span><h2 class="h-sm">{{ 'about.p1' | t }}</h2><p>{{ 'about.p1s' | t }}</p></div>
        <div class="card pillar"><span class="tile-icon teal"><app-icon name="users2" /></span><h2 class="h-sm">{{ 'about.p2' | t }}</h2><p>{{ 'about.p2s' | t }}</p></div>
        <div class="card pillar"><span class="tile-icon sun"><app-icon name="logo" /></span><h2 class="h-sm">{{ 'about.p3' | t }}</h2><p>{{ 'about.p3s' | t }}</p></div>
      </section>

      <section class="card" aria-labelledby="real-h">
        <h2 id="real-h">{{ 'about.realTitle' | t }}</h2>
        <div class="table-scroll">
          <table>
            <thead><tr><th scope="col">{{ 'about.col.f' | t }}</th><th scope="col">{{ 'about.col.d' | t }}</th><th scope="col">{{ 'about.col.how' | t }}</th></tr></thead>
            <tbody>
              @for (r of rows; track r) {
                <tr>
                  <th scope="row">{{ ('about.r.' + r) | t }}</th>
                  <td><span class="badge" [class.badge-teal]="real(r)" [class.badge-sun]="!real(r)">{{ (real(r) ? 'about.real' : 'about.sim') | t }}</span></td>
                  <td>{{ ('about.h.' + r) | t }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="muted small">{{ 'about.browser' | t }}</p>
      </section>

      <section class="card" aria-labelledby="why-h">
        <h2 id="why-h">{{ 'about.why' | t }}</h2>
        <div class="stats">
          <div><span class="stat-n">942.889</span><span class="small">{{ 'about.s1' | t }}</span></div>
          <div><span class="stat-n">68,77%</span><span class="small">{{ 'about.s2' | t }}</span></div>
          <div><span class="stat-n red">27,7%</span><span class="small">{{ 'about.s3' | t }}</span></div>
          <div><span class="stat-n">746</span><span class="small">{{ 'about.s4' | t }}</span></div>
        </div>
        <p class="muted small">{{ 'about.sources' | t }}</p>
      </section>

      <section class="card" aria-labelledby="reset-h">
        <h2 id="reset-h" class="h-sm">{{ 'about.reset' | t }}</h2>
        <p class="muted">{{ 'about.resetLead' | t }}</p>
        <button type="button" class="btn btn-outline" (click)="reset()"><app-icon name="refresh" />{{ 'about.resetBtn' | t }}</button>
      </section>
    </div>
  `,
})
export class About {
  private store = inject(StoreService);
  private toast = inject(AnnouncerService);
  private i18n = inject(I18n);
  protected rows = ['ocr', 'tts', 'stt', 'subs', 'simplify', 'validate', 'a11y'];
  real(r: string) {
    return ['ocr', 'tts', 'stt', 'subs', 'a11y'].includes(r);
  }
  reset() {
    this.store.resetDemo();
    this.toast.say(this.i18n.t('about.resetDone'), 'ok');
  }
}
