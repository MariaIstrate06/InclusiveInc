import { Component, computed, input } from '@angular/core';
import { TPipe } from '../core/i18n';
import { LibraryItem } from '../core/models';

@Component({
  selector: 'app-item-status',
  imports: [TPipe],
  template: `<span class="badge" [class]="'badge badge-' + info().tone">{{ info().key | t }}{{ info().extra }}</span>`,
})
export class ItemStatus {
  readonly item = input.required<LibraryItem>();
  readonly info = computed(() => {
    const it = this.item();
    if (it.kind === 'doc') {
      if (it.status === 'processing') return { tone: 'blue', key: 'status.processing', extra: ` · ${Math.round(it.progress * 100)}%` };
      if (it.status === 'error') return { tone: 'red', key: 'status.error', extra: '' };
      const low = it.paragraphs.flat(2).filter((w) => w.conf < 70).length;
      return low ? { tone: 'sun', key: 'status.check', extra: ` · ${low}` } : { tone: 'teal', key: 'status.ready', extra: '' };
    }
    if (it.kind === 'media' && it.status === 'empty') return { tone: 'grey', key: 'status.noSubs', extra: '' };
    const flagged = it.cues.filter((c) => c.flagged).length;
    return flagged ? { tone: 'sun', key: 'status.check', extra: ` · ${flagged}` } : { tone: 'teal', key: 'status.ready', extra: '' };
  });
}
