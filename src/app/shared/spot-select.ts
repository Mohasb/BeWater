/* Selector de spot (buscar, cercanos, favoritos o GPS) */
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Spot, SportId } from '../core/models';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { geolocate } from '../core/utils';
import { Icon, Modal } from './ui';

@Component({
  selector: 'app-spot-select',
  imports: [DecimalPipe, Modal, Icon],
  template: `
    <button type="button" class="spot-select" (click)="open.set(true)">
      <app-icon name="pin" [size]="18" />
      <span>{{ value()?.name || placeholder() }}</span>
      @if (value() && clearable()) { <span class="x" role="button" aria-label="Quitar spot" (click)="$event.stopPropagation(); picked.emit(null)">✕</span> }
    </button>
    @if (open()) {
      <app-modal title="Elige el spot" (closed)="open.set(false)">
        <button type="button" class="btn btn-ghost" style="width:100%" (click)="nearMe()"><app-icon name="target" /> Cerca de mí</button>
        <input class="mt" placeholder="Buscar spot…" autocomplete="off" (input)="q.set($any($event.target).value)">
        <div class="pick-list mt">
          @for (s of list(); track s.id) {
            <button type="button" class="btn btn-ghost btn-sm" (click)="pick(s)">{{ s.name }} <span class="muted small">· {{ s.region }}@if (s.distKm != null) { · {{ s.distKm | number: '1.0-0' }} km }</span></button>
          } @empty { <p class="muted small">Sin resultados. Puedes proponer el spot desde el mapa.</p> }
        </div>
      </app-modal>
    }`,
  host: { style: 'display:block' }
})
export class SpotSelect {
  readonly value = input<{ id: string | null; name: string } | null>(null);
  readonly sport = input<SportId | null>(null);
  readonly placeholder = input('Elegir spot');
  readonly clearable = input(true);
  readonly picked = output<Spot | null>();
  private spots = inject(SpotsService);
  private ui = inject(UiService);
  protected open = signal(false);
  protected q = signal('');
  private origin = signal<{ lat: number; lng: number }>(this.spots.active());
  protected list = computed(() => {
    if (this.q().trim()) return this.spots.search(this.q());
    const fav = this.spots.favorites();
    const near = this.spots.nearest(this.origin(), 12, this.sport()).filter(s => !fav.some(f => f.id === s.id));
    return [...fav, ...near];
  });
  constructor() { this.spots.load(); }
  pick(s: Spot) { this.picked.emit(s); this.open.set(false); }
  async nearMe() { try { this.origin.set(await geolocate()); this.q.set(''); } catch { this.ui.toast('No se pudo obtener tu ubicación', 'err'); } }
}
