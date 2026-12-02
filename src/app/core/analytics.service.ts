/*
 * Analíticas de visitas, sin cookies ni IPs:
 *  - Un id de sesión aleatorio en sessionStorage (se pierde al cerrar la pestaña).
 *  - Respeta "Do Not Track".
 *  - Clasifica cada visita: humano, humano llegado desde una IA, agente de IA,
 *    buscador, bot o navegador automatizado.
 * Límite técnico: los rastreadores de IA que solo descargan el HTML sin ejecutar
 * JavaScript (GPTBot, ClaudeBot…) no son visibles desde una web estática.
 */
import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { APP_CONFIG, isSupabaseConfigured } from '../config';
import { supabaseClient } from './db/supabase-client';
import { AuthService } from './auth.service';

export type VisitKind = 'humano' | 'humano-ia' | 'ia' | 'buscador' | 'bot' | 'automatizado';

/** Agentes de IA conocidos (user-agent → proveedor) */
export const AI_AGENTS: [RegExp, string][] = [
  [/GPTBot|ChatGPT-User|OAI-SearchBot|ChatGPT/i, 'OpenAI (ChatGPT)'],
  [/ClaudeBot|Claude-User|Claude-SearchBot|Claude-Web|anthropic-ai/i, 'Anthropic (Claude)'],
  [/PerplexityBot|Perplexity-User/i, 'Perplexity'],
  [/Google-Extended|Google-CloudVertexBot|GoogleOther|Gemini/i, 'Google (Gemini)'],
  [/Meta-ExternalAgent|meta-externalfetcher|FacebookBot/i, 'Meta AI'],
  [/Applebot-Extended/i, 'Apple Intelligence'],
  [/Amazonbot/i, 'Amazon'],
  [/Bytespider/i, 'ByteDance'],
  [/CCBot/i, 'Common Crawl'],
  [/cohere-ai|cohere-training/i, 'Cohere'],
  [/MistralAI-User/i, 'Mistral'],
  [/DuckAssistBot/i, 'DuckDuckGo IA'],
  [/YouBot/i, 'You.com'],
  [/Diffbot|ImagesiftBot|Timpibot|omgili|PetalBot/i, 'Otros (IA/datos)']
];
const SEARCH_BOTS: [RegExp, string][] = [
  [/Googlebot|Google-InspectionTool|Storebot-Google/i, 'Google'], [/bingbot|BingPreview/i, 'Bing'], [/YandexBot/i, 'Yandex'],
  [/Baiduspider/i, 'Baidu'], [/DuckDuckBot/i, 'DuckDuckGo'], [/Applebot/i, 'Apple'], [/Qwantbot/i, 'Qwant']
];
const PREVIEW_BOTS: [RegExp, string][] = [
  [/WhatsApp/i, 'WhatsApp'], [/TelegramBot/i, 'Telegram'], [/facebookexternalhit|Facebot/i, 'Facebook'], [/Twitterbot/i, 'X/Twitter'],
  [/LinkedInBot/i, 'LinkedIn'], [/Slackbot/i, 'Slack'], [/Discordbot/i, 'Discord']
];
/** Webs de IA desde las que llegan personas (referrer) */
export const AI_REFERRERS: [RegExp, string][] = [
  [/chatgpt\.com|chat\.openai\.com/i, 'ChatGPT'], [/perplexity\.ai/i, 'Perplexity'], [/claude\.ai/i, 'Claude'],
  [/gemini\.google\.com|bard\.google\.com/i, 'Gemini'], [/copilot\.microsoft\.com|bing\.com\/chat/i, 'Copilot'],
  [/chat\.deepseek\.com|deepseek\.com/i, 'DeepSeek'], [/grok\.com|x\.ai/i, 'Grok'], [/meta\.ai/i, 'Meta AI'],
  [/chat\.mistral\.ai/i, 'Mistral'], [/poe\.com/i, 'Poe'], [/you\.com/i, 'You.com'], [/phind\.com/i, 'Phind']
];

export interface Classification { kind: VisitKind; agent: string; }

export function classify(ua: string, referrer: string, webdriver: boolean): Classification {
  for (const [re, name] of AI_AGENTS) if (re.test(ua)) return { kind: 'ia', agent: name };
  for (const [re, name] of SEARCH_BOTS) if (re.test(ua)) return { kind: 'buscador', agent: name };
  for (const [re, name] of PREVIEW_BOTS) if (re.test(ua)) return { kind: 'bot', agent: 'Vista previa ' + name };
  if (/bot|crawler|spider|crawl|slurp|fetch|python-requests|curl|wget|httpclient|axios|node-fetch|go-http/i.test(ua)) return { kind: 'bot', agent: 'Bot genérico' };
  if (webdriver || /HeadlessChrome|Headless|PhantomJS|Puppeteer|Playwright|Selenium|Electron/i.test(ua)) return { kind: 'automatizado', agent: 'Navegador automatizado (posible agente IA)' };
  for (const [re, name] of AI_REFERRERS) if (re.test(referrer)) return { kind: 'humano-ia', agent: name };
  return { kind: 'humano', agent: '' };
}

export function parseUA(ua: string) {
  const device = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'móvil' : 'escritorio';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Otro';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iOS/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Otro';
  return { device, browser, os };
}

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private router = inject(Router);
  private auth = inject(AuthService);
  private started = false;
  private lastPath = '';

  /** Empieza a registrar visitas (una por cada cambio de página) */
  start() {
    if (this.started || !isSupabaseConfigured()) return;
    if (navigator.doNotTrack === '1' || (window as { doNotTrack?: string }).doNotTrack === '1') return;
    this.started = true;
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(e => {
      // sin ids ni usuarios concretos
      const path = e.urlAfterRedirects.split('?')[0].replace(/\/[a-z0-9-]{16,}(\/|$)/gi, '/:id$1').replace(/^\/(u|mensajes)\/[^/]+/, '/$1/:usuario');
      if (path === this.lastPath) return;
      this.lastPath = path;
      this.track(path);
    });
  }

  private sessionId() {
    try {
      let id = sessionStorage.getItem('bw:sid');
      if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('bw:sid', id); }
      return id;
    } catch { return 'sin-sesion'; }
  }

  private async track(path: string) {
    try {
      const ua = navigator.userAgent;
      const referrer = document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : '';
      const c = classify(ua, referrer, !!navigator.webdriver);
      const body = {
        p: {
          session_id: this.sessionId(), path, referrer: referrer ? new URL(referrer).hostname : '', user_agent: ua,
          kind: c.kind, agent: c.agent, ...parseUA(ua), lang: navigator.language,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone, screen: `${screen.width}x${screen.height}`
        }
      };
      const key = APP_CONFIG.supabase.anonKey;
      const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
      // Si hay sesión real, el servidor sabrá qué usuario es (no se puede falsear)
      const u = this.auth.user();
      if (u) {
        const { data } = await (await supabaseClient()).auth.getSession();
        if (data.session) headers['Authorization'] = 'Bearer ' + data.session.access_token;
      }
      await fetch(`${APP_CONFIG.supabase.url}/rest/v1/rpc/track`, { method: 'POST', headers, body: JSON.stringify(body), keepalive: true });
    } catch { /* las analíticas nunca deben romper la app */ }
  }
}
