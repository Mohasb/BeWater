/* Toasts, confirmaciones, visor de fotos, tema y hojas modales (signals) */
import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; msg: string; type: '' | 'ok' | 'err'; }
export interface ConfirmReq { msg: string; ok: string; danger: boolean; resolve: (v: boolean) => void; }
export interface PromptReq { msg: string; placeholder: string; value: string; ok: string; multiline: boolean; resolve: (v: string | null) => void; }
export type Theme = 'auto' | 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class UiService {
  readonly toasts = signal<Toast[]>([]);
  readonly confirmReq = signal<ConfirmReq | null>(null);
  readonly promptReq = signal<PromptReq | null>(null);
  readonly lightbox = signal<{ photos: string[]; index: number } | null>(null);
  readonly locationPickerOpen = signal(false);
  readonly theme = signal<Theme>(this.read('bw:theme', 'auto') as Theme);
  private seq = 0;

  constructor() { this.applyTheme(this.theme()); }

  private read(k: string, d: string) { try { return localStorage.getItem(k) || d; } catch { return d; } }

  toast(msg: string, type: Toast['type'] = '') {
    const id = ++this.seq;
    this.toasts.update(t => [...t, { id, msg, type }]);
    setTimeout(() => this.toasts.update(t => t.filter(x => x.id !== id)), 3000);
  }
  error(e: unknown, fallback = 'Algo ha fallado') {
    console.error(e);
    this.toast(e instanceof Error && e.message ? e.message : fallback, 'err');
  }

  confirm(msg: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
    return new Promise(resolve => this.confirmReq.set({ msg, ok: opts.ok || 'Aceptar', danger: !!opts.danger, resolve }));
  }
  answer(v: boolean) { this.confirmReq()?.resolve(v); this.confirmReq.set(null); }

  prompt(msg: string, opts: { placeholder?: string; value?: string; ok?: string; multiline?: boolean } = {}): Promise<string | null> {
    return new Promise(resolve => this.promptReq.set({ msg, placeholder: opts.placeholder || '', value: opts.value || '', ok: opts.ok || 'Enviar', multiline: opts.multiline ?? true, resolve }));
  }
  answerPrompt(v: string | null) { this.promptReq()?.resolve(v); this.promptReq.set(null); }

  openPhotos(photos: string[], index = 0) { this.lightbox.set({ photos, index }); }

  setTheme(t: Theme) { try { localStorage.setItem('bw:theme', t); } catch { /* sin almacenamiento */ } this.theme.set(t); this.applyTheme(t); }
  isDark() {
    const t = this.theme();
    return t === 'auto' ? matchMedia('(prefers-color-scheme: dark)').matches : t === 'dark';
  }
  private applyTheme(t: Theme) {
    if (t === 'auto') delete document.documentElement.dataset['theme'];
    else document.documentElement.dataset['theme'] = t;
  }

  /** Compartir (menú nativo del móvil o copiar enlace) */
  async share(title: string, path: string, text = '') {
    const url = location.origin + location.pathname + '#' + path;
    try {
      if (navigator.share) { await navigator.share({ title, text, url }); return; }
      await navigator.clipboard.writeText(url);
      this.toast('Enlace copiado 📋', 'ok');
    } catch { /* cancelado */ }
  }
}
