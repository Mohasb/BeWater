/* Formulario de spot (proponer desde el mapa / editar desde el panel de admin) */
import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Difficulty, Spot, SportId } from '../core/models';
import { DIRS } from '../core/utils';
import { Modal, SportPicker } from './ui';

export type SpotDraft = Pick<Spot, 'name' | 'lat' | 'lng' | 'sports' | 'orientation' | 'description' | 'difficulty' | 'region'> & { id?: string; approved?: boolean };

@Component({
  selector: 'app-spot-editor',
  imports: [FormsModule, Modal, SportPicker],
  template: `
    <app-modal [title]="title()" (closed)="closed.emit()">
      <form (ngSubmit)="save()">
        <div class="field"><label for="se-n">Nombre</label><input id="se-n" name="n" [(ngModel)]="d.name" maxlength="80" placeholder="Ej. Playa de Muchavista" required></div>
        <div class="field"><label>Deportes que se practican</label>
          <app-sport-picker [multi]="true" [value]="sports()" (changed)="sports.set($event)" /></div>
        <div class="grid-2">
          <div class="field"><label for="se-o">¿Hacia dónde mira la playa?</label>
            <select id="se-o" name="o" [(ngModel)]="d.orientation">
              <option [ngValue]="null">No lo sé</option>
              @for (x of dirs; track x[0]) { <option [ngValue]="x[1]">Al {{ x[0] }} ({{ x[1] }}°)</option> }
            </select>
            <small class="muted">Mirando al mar desde la arena. Sirve para saber si el viento es terral.</small></div>
          <div class="field"><label for="se-d">Nivel</label>
            <select id="se-d" name="d" [(ngModel)]="d.difficulty">
              <option value="todos">Todos los niveles</option><option value="intermedio">Intermedio</option><option value="avanzado">Avanzado</option>
            </select></div>
        </div>
        <div class="field"><label for="se-r">Zona / región</label><input id="se-r" name="r" [(ngModel)]="d.region" maxlength="60" placeholder="Ej. Costa Blanca"></div>
        <div class="field"><label for="se-de">Descripción y consejos</label>
          <textarea id="se-de" name="de" [(ngModel)]="d.description" maxlength="1000" placeholder="Cuándo funciona, fondo, peligros, aparcamiento…"></textarea></div>
        @if (admin()) {
          <div class="grid-2">
            <div class="field"><label for="se-la">Latitud</label><input id="se-la" name="la" type="number" step="0.0001" [(ngModel)]="d.lat"></div>
            <div class="field"><label for="se-ln">Longitud</label><input id="se-ln" name="ln" type="number" step="0.0001" [(ngModel)]="d.lng"></div>
          </div>
          <label class="check"><input type="checkbox" name="ap" [(ngModel)]="d.approved"> Aprobado (visible para todos)</label>
        } @else { <p class="small muted">📍 {{ d.lat.toFixed(4) }}, {{ d.lng.toFixed(4) }} · Lo revisará el equipo antes de publicarlo.</p> }
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancelar</button>
          <button class="btn btn-primary" [disabled]="!d.name.trim() || !sports().length">{{ admin() ? 'Guardar' : 'Proponer spot' }}</button>
        </div>
      </form>
    </app-modal>`
})
export class SpotEditor {
  readonly draft = input.required<SpotDraft>();
  readonly title = input('Proponer un spot');
  readonly admin = input(false);
  readonly saved = output<SpotDraft>();
  readonly closed = output<void>();
  protected dirs = DIRS;
  protected d!: SpotDraft;
  protected sports = signal<SportId[]>([]);
  ngOnInit() { const src = structuredClone(this.draft()); this.d = { ...src, difficulty: src.difficulty || ('todos' as Difficulty), region: src.region ?? '', description: src.description ?? '', orientation: src.orientation ?? null }; this.sports.set(this.d.sports || []); }
  save() { this.saved.emit({ ...this.d, name: this.d.name.trim(), sports: this.sports() }); }
}
