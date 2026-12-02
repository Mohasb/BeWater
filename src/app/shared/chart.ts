/* Envoltorio de Chart.js controlado por signals: se redibuja cuando cambia `config` */
import { Component, ElementRef, OnDestroy, effect, input, viewChild } from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-chart',
  template: `<div class="chart-box" [class.short]="short()"><canvas #cv [attr.aria-label]="label()"></canvas></div>`
})
export class ChartView implements OnDestroy {
  readonly config = input.required<ChartConfiguration>();
  readonly label = input('Gráfico');
  readonly short = input(false);
  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private chart: Chart | null = null;

  constructor() {
    effect(() => {
      const cfg = this.config();
      const el = this.canvas().nativeElement;
      this.chart?.destroy();
      this.chart = new Chart(el, cfg);
    });
  }
  ngOnDestroy() { this.chart?.destroy(); }
}
