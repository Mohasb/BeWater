/*
 * Panel de administración de Be Water.
 * Resumen · Usuarios · Contenido · Denuncias · Spots · Artículos · Quedadas · Anuncios · Notificar · Analíticas
 * (La seguridad real está en la base de datos: todo pasa por is_admin() en Supabase.)
 */
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { AdminService, AdminUser, Visit } from '../core/admin.service';
import { ContentService } from '../core/content.service';
import { MediaService } from '../core/media.service';
import { Announcement, Article, Comment, Post, Report, Spot, SportId } from '../core/models';
import { ProfilesService } from '../core/profiles.service';
import { SPORT, SPORTS } from '../core/scoring';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { cssVar, fmtDate, isoDate, normalize } from '../core/utils';
import { ChartView } from '../shared/chart';
import { SpotDraft, SpotEditor } from '../shared/spot-editor';
import { AgoPipe, Avatar, BwSrc, Icon, MarkdownPipe, Modal } from '../shared/ui';

type Tab = 'resumen' | 'usuarios' | 'contenido' | 'denuncias' | 'spots' | 'articulos' | 'quedadas' | 'anuncios' | 'notificar' | 'analiticas';
interface HBar { label: string; value: number; sub?: string; }

const KIND_LABEL: Record<string, string> = {
  humano: '🧑 Persona', 'humano-ia': '🧑‍💻 Persona desde IA', ia: '🤖 Agente IA', buscador: '🔎 Buscador', bot: '🕷️ Bot', automatizado: '🦾 Automatizado'
};
const count = <T,>(arr: T[], key: (x: T) => string | null | undefined, max = 10): HBar[] => {
  const m: Record<string, number> = {};
  for (const x of arr) { const k = key(x); if (k) m[k] = (m[k] || 0) + 1; }
  return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, max).map(([label, value]) => ({ label, value }));
};
const slugify = (s: string) => normalize(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const fmtDT = (iso: string | null) => (iso ? new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

@Component({
  selector: 'app-hbars',
  template: `
    @if (rows().length) {
      <div class="bars-h">
        @for (r of rows(); track r.label) {
          <div class="bar-h" [title]="r.label + ': ' + r.value">
            <span class="lbl">{{ r.label }}</span>
            <span class="track"><i [style.width.%]="r.value / max() * 100" [style.background]="color()"></i></span>
            <span class="val">{{ r.value }}</span>
          </div>
        }
      </div>
    } @else { <p class="muted small">Sin datos todavía.</p> }`
})
export class HBars {
  readonly rows = input<HBar[]>([]);
  readonly color = input('var(--primary)');
  protected max = computed(() => Math.max(0.0001, ...this.rows().map(r => r.value)));
}

@Component({
  selector: 'app-admin',
  imports: [FormsModule, RouterLink, ChartView, HBars, SpotEditor, Modal, Avatar, Icon, BwSrc, AgoPipe, MarkdownPipe],
  template: `
    <div class="page-head"><div><h1>🛡️ Administración</h1><p>Todo lo que pasa en Be Water.</p></div>
      <button class="btn btn-ghost btn-sm" (click)="reload()"><app-icon name="refresh" [size]="16" /> Recargar</button></div>
    <div class="tabs scroll-x admin-tabs">
      @for (t of tabs; track t[0]) {
        <button [class.active]="tab() === t[0]" (click)="setTab(t[0])">{{ t[1] }}
          @if (t[0] === 'denuncias' && (stats.value()?.reports ?? 0) > 0) { <span class="dot">{{ stats.value()?.reports }}</span> }
          @if (t[0] === 'spots' && (stats.value()?.pendingSpots ?? 0) > 0) { <span class="dot">{{ stats.value()?.pendingSpots }}</span> }
        </button>
      }
    </div>

    @switch (tab()) {
      <!-- ============ RESUMEN ============ -->
      @case ('resumen') {
        @if (stats.value(); as s) {
          <div class="kpis">
            <div class="kpi"><div class="label">Usuarios</div><div class="value">{{ s.users }}</div><div class="sub">+{{ s.users7 }} esta semana</div></div>
            <div class="kpi"><div class="label">Publicaciones</div><div class="value">{{ s.posts }}</div><div class="sub">+{{ s.posts7 }} esta semana</div></div>
            <div class="kpi"><div class="label">Sesiones</div><div class="value">{{ s.sessions }}</div><div class="sub">registradas</div></div>
            <div class="kpi"><div class="label">Comentarios</div><div class="value">{{ s.comments }}</div></div>
            <div class="kpi"><div class="label">Quedadas</div><div class="value">{{ s.events }}</div></div>
            <div class="kpi"><div class="label">Push activos</div><div class="value">{{ s.subs }}</div><div class="sub">dispositivos</div></div>
            <button class="kpi kpi-link" [class.alert]="s.reports > 0" (click)="setTab('denuncias')"><div class="label">Denuncias abiertas</div><div class="value">{{ s.reports }}</div></button>
            <button class="kpi kpi-link" [class.alert]="s.pendingSpots > 0" (click)="setTab('spots')"><div class="label">Spots por revisar</div><div class="value">{{ s.pendingSpots }}</div></button>
          </div>
        } @else { <div class="loading-box"><span class="spinner"></span></div> }
        @if (activity.value(); as a) {
          <div class="card mt"><h3>Actividad (30 días)</h3><app-chart [config]="activityChart()" label="Actividad diaria" /></div>
          <div class="grid-2 mt">
            <div class="card"><h3>Publicaciones por deporte</h3><app-hbars [rows]="postsBySport()" /></div>
            <div class="card"><h3>Sesiones por deporte</h3><app-hbars [rows]="sessionsBySport()" color="var(--accent)" /></div>
          </div>
        }
      }

      <!-- ============ USUARIOS ============ -->
      @case ('usuarios') {
        <div class="search-box"><app-icon name="search" [size]="18" /><input type="search" [ngModel]="uq()" (ngModelChange)="uq.set($event)" placeholder="Buscar por nombre, usuario o correo…" aria-label="Buscar usuarios"></div>
        @if (users.error()) { <div class="callout">⚠️ {{ errMsg(users.error()) }}</div> }
        <p class="small muted">{{ filteredUsers().length }} usuarios</p>
        <div class="admin-list">
          @for (u of filteredUsers(); track u.user_id) {
            <div class="card admin-user" [class.off]="u.blocked">
              <div class="row">
                <span class="avatar" style="width:42px;height:42px">{{ u.avatar || '🌊' }}</span>
                <div class="grow">
                  <b>{{ u.name || '(sin perfil)' }}</b> @if (u.verified) { <span class="verified" title="Verificado">✔</span> } @if (u.is_admin) { <span class="badge">admin</span> } @if (u.blocked) { <span class="badge danger">bloqueado</span> }
                  <br><small class="muted">&#64;{{ u.username }} · {{ u.email }}</small>
                  <br><small class="muted">Alta {{ date(u.created_at) }} · último acceso {{ dt(u.last_sign_in_at) }} · {{ u.posts }} posts · {{ u.sessions }} sesiones @if (!u.confirmed) { · <b class="warn">correo sin confirmar</b> }</small>
                </div>
              </div>
              <div class="row wrap admin-actions">
                @if (u.username) { <a class="btn btn-ghost btn-sm" [routerLink]="['/u', u.username]">Perfil</a> }
                <button class="btn btn-ghost btn-sm" (click)="toggleVerified(u)">{{ u.verified ? 'Quitar verificado' : '✔ Verificar' }}</button>
                @if (!u.is_admin) {
                  <button class="btn btn-ghost btn-sm" (click)="toggleBlock(u)">{{ u.blocked ? 'Desbloquear' : '🚫 Bloquear' }}</button>
                  <button class="btn btn-danger btn-sm" (click)="removeUser(u)"><app-icon name="trash" [size]="14" /></button>
                }
              </div>
            </div>
          } @empty { @if (users.isLoading()) { <div class="loading-box"><span class="spinner"></span></div> } }
        </div>
      }

      <!-- ============ CONTENIDO ============ -->
      @case ('contenido') {
        <div class="row wrap">
          <div class="search-box grow"><app-icon name="search" [size]="18" /><input type="search" [ngModel]="pq()" (ngModelChange)="pq.set($event)" placeholder="Buscar texto…" aria-label="Buscar publicaciones"></div>
          <label class="check"><input type="checkbox" [ngModel]="onlyHidden()" (ngModelChange)="onlyHidden.set($event)"> Solo ocultas</label>
        </div>
        <div class="tabs small-tabs"><button [class.active]="contentTab() === 'posts'" (click)="contentTab.set('posts')">Publicaciones</button><button [class.active]="contentTab() === 'comments'" (click)="contentTab.set('comments')">Comentarios</button></div>
        @if (contentTab() === 'posts') {
          <div class="admin-list">
            @for (p of posts.value() ?? []; track p.id) {
              <div class="card admin-post" [class.off]="p.hidden">
                <div class="row">
                  <app-avatar [profile]="profiles.get(p.user_id)" [size]="34" />
                  <div class="grow"><b>{{ profiles.get(p.user_id)?.name || '…' }}</b> <small class="muted">{{ p.created_at | ago }} · {{ p.kind }} @if (p.sport) { · {{ sp(p.sport).emoji }} }</small>
                    @if (p.pinned) { <span class="badge">📌 fijada</span> } @if (p.hidden) { <span class="badge danger">oculta</span> }
                    <p class="clamp-3">{{ p.text || '(sin texto)' }}</p>
                    @if (p.photos.length) { <div class="thumbs">@for (f of p.photos.slice(0, 4); track f) { <img [bwSrc]="f" alt="" (click)="ui.openPhotos(p.photos, $index)"> }</div> }
                    @if (p.video_url) { <small class="muted">🎬 {{ p.video_url }}</small> }
                  </div>
                </div>
                <div class="row wrap admin-actions">
                  <a class="btn btn-ghost btn-sm" [routerLink]="['/post', p.id]">Ver</a>
                  <button class="btn btn-ghost btn-sm" (click)="setPost(p, { pinned: !p.pinned })">{{ p.pinned ? 'Desfijar' : '📌 Fijar' }}</button>
                  <button class="btn btn-ghost btn-sm" (click)="setPost(p, { hidden: !p.hidden })">{{ p.hidden ? 'Mostrar' : '🙈 Ocultar' }}</button>
                  <button class="btn btn-danger btn-sm" (click)="deletePost(p)"><app-icon name="trash" [size]="14" /></button>
                </div>
              </div>
            } @empty { <p class="muted">No hay publicaciones.</p> }
          </div>
        } @else {
          <div class="admin-list">
            @for (c of comments.value() ?? []; track c.id) {
              <div class="card row admin-comment">
                <app-avatar [profile]="profiles.get(c.user_id)" [size]="30" />
                <div class="grow"><b>{{ profiles.get(c.user_id)?.name || '…' }}</b> <small class="muted">{{ c.created_at | ago }}</small><p>{{ c.text }}</p></div>
                <a class="btn btn-ghost btn-sm" [routerLink]="['/post', c.post_id]">Ver</a>
                <button class="btn btn-danger btn-sm" (click)="deleteComment(c)"><app-icon name="trash" [size]="14" /></button>
              </div>
            } @empty { <p class="muted">No hay comentarios.</p> }
          </div>
        }
      }

      <!-- ============ DENUNCIAS ============ -->
      @case ('denuncias') {
        <div class="chips">
          @for (s of reportStatuses; track s[0]) { <button class="chip" [class.active]="reportStatus() === s[0]" (click)="reportStatus.set(s[0])">{{ s[1] }}</button> }
        </div>
        <div class="admin-list">
          @for (r of reports.value() ?? []; track r.id) {
            <div class="card admin-report">
              <div class="row between"><b>{{ targetLabel(r) }}</b><small class="muted">{{ r.created_at | ago }}</small></div>
              <p>“{{ r.reason }}”</p>
              <small class="muted">Denunciado por {{ profiles.get(r.reporter_id)?.name || '…' }} · estado: {{ r.status }}</small>
              <div class="row wrap admin-actions">
                @if (targetLink(r); as l) { <a class="btn btn-ghost btn-sm" [routerLink]="l">Ver</a> }
                @if (r.target_type === 'post') { <button class="btn btn-ghost btn-sm" (click)="hideReported(r)">🙈 Ocultar publicación</button> }
                @if (r.target_type === 'user') { <button class="btn btn-ghost btn-sm" (click)="blockReported(r)">🚫 Bloquear usuario</button> }
                @if (r.status !== 'resuelta') { <button class="btn btn-primary btn-sm" (click)="setReport(r, 'resuelta')">✔ Resuelta</button> }
                @if (r.status !== 'descartada') { <button class="btn btn-ghost btn-sm" (click)="setReport(r, 'descartada')">Descartar</button> }
              </div>
            </div>
          } @empty { <p class="muted">No hay denuncias {{ reportStatus() ? reportStatus() + 's' : '' }}. 🎉</p> }
        </div>
      }

      <!-- ============ SPOTS ============ -->
      @case ('spots') {
        <div class="row wrap">
          <div class="search-box grow"><app-icon name="search" [size]="18" /><input type="search" [ngModel]="sq()" (ngModelChange)="sq.set($event)" placeholder="Buscar spot…" aria-label="Buscar spots"></div>
          <button class="btn btn-accent btn-sm" (click)="newSpot()"><app-icon name="plus" [size]="16" /> Nuevo spot</button>
        </div>
        <p class="small muted">{{ pendingSpots().length }} pendientes de revisar · {{ allSpots.value()?.length ?? 0 }} en total</p>
        <div class="admin-list">
          @for (s of filteredSpots(); track s.id) {
            <div class="card admin-spot" [class.pending]="!s.approved">
              <div class="row between"><div><b>📍 {{ s.name }}</b> @if (!s.approved) { <span class="badge warn">pendiente</span> }
                <br><small class="muted">{{ s.region || '—' }} · {{ s.lat.toFixed(4) }}, {{ s.lng.toFixed(4) }} · {{ spotSports(s) }}</small>
                @if (s.created_by && !s.approved) { <br><small class="muted">Propuesto por {{ profiles.get(s.created_by)?.name || '…' }}</small> }</div></div>
              @if (s.description) { <p class="small clamp-3">{{ s.description }}</p> }
              <div class="row wrap admin-actions">
                @if (!s.approved) { <button class="btn btn-primary btn-sm" (click)="approveSpot(s)">✔ Aprobar</button> }
                <a class="btn btn-ghost btn-sm" [routerLink]="['/spot', s.id]">Ver</a>
                <button class="btn btn-ghost btn-sm" (click)="editSpot(s)"><app-icon name="edit" [size]="14" /> Editar</button>
                <button class="btn btn-danger btn-sm" (click)="deleteSpot(s)"><app-icon name="trash" [size]="14" /></button>
              </div>
            </div>
          }
        </div>
        @if (spotDraft(); as d) {
          <app-spot-editor [draft]="d" [admin]="true" [title]="d.id ? 'Editar spot' : 'Nuevo spot'" (saved)="saveSpot($event)" (closed)="spotDraft.set(null)" />
        }
      }

      <!-- ============ ARTÍCULOS ============ -->
      @case ('articulos') {
        <div class="row wrap">
          <div class="search-box grow"><app-icon name="search" [size]="18" /><input type="search" [ngModel]="aq()" (ngModelChange)="aq.set($event)" placeholder="Buscar artículo…" aria-label="Buscar artículos"></div>
          <button class="btn btn-accent btn-sm" (click)="newArticle()"><app-icon name="plus" [size]="16" /> Nuevo artículo</button>
        </div>
        <div class="admin-list">
          @for (a of filteredArticles(); track a.id) {
            <div class="card admin-article" [class.off]="!a.published">
              <div class="row between"><div><b>{{ a.title }}</b> @if (a.featured) { <span class="badge">⭐ destacado</span> } @if (!a.published) { <span class="badge warn">borrador</span> }
                <br><small class="muted">/{{ a.slug }} · {{ a.sport === 'general' ? 'General' : sp(a.sport).name }} · {{ a.read_min }} min · {{ date(a.created_at) }}</small></div></div>
              <div class="row wrap admin-actions">
                <a class="btn btn-ghost btn-sm" [routerLink]="['/articulo', a.slug]">Ver</a>
                <button class="btn btn-ghost btn-sm" (click)="editArticle(a)"><app-icon name="edit" [size]="14" /> Editar</button>
                <button class="btn btn-ghost btn-sm" (click)="quickArticle(a, { published: !a.published })">{{ a.published ? 'Despublicar' : 'Publicar' }}</button>
                <button class="btn btn-ghost btn-sm" (click)="quickArticle(a, { featured: !a.featured })">{{ a.featured ? 'Quitar destacado' : '⭐ Destacar' }}</button>
                <button class="btn btn-danger btn-sm" (click)="deleteArticle(a)"><app-icon name="trash" [size]="14" /></button>
              </div>
            </div>
          } @empty { @if (articles.isLoading()) { <div class="loading-box"><span class="spinner"></span></div> } @else { <p class="muted">No hay artículos.</p> } }
        </div>

        @if (artDraft(); as d) {
          <app-modal [title]="d.id ? 'Editar artículo' : 'Nuevo artículo'" [wide]="true" (closed)="artDraft.set(null)">
            <form (ngSubmit)="saveArticle()" class="article-editor">
              <div class="field"><label for="ae-t">Título</label><input id="ae-t" name="t" [ngModel]="d.title" (ngModelChange)="patchArt({ title: $event }, true)" maxlength="140" required></div>
              <div class="grid-2">
                <div class="field"><label for="ae-s">URL (slug)</label><input id="ae-s" name="s" [ngModel]="d.slug" (ngModelChange)="patchArt({ slug: slug($event) })" maxlength="80"></div>
                <div class="field"><label for="ae-sp">Deporte</label><select id="ae-sp" name="sp" [ngModel]="d.sport" (ngModelChange)="patchArt({ sport: $event })">
                  <option value="general">🌊 General</option>@for (s of sports; track s.id) { <option [value]="s.id">{{ s.emoji }} {{ s.name }}</option> }</select></div>
              </div>
              <div class="field"><label for="ae-st">Subtítulo</label><input id="ae-st" name="st" [ngModel]="d.subtitle" (ngModelChange)="patchArt({ subtitle: $event })" maxlength="220"></div>
              <div class="field"><label for="ae-tg">Etiquetas <small class="muted">(separadas por comas)</small></label><input id="ae-tg" name="tg" [ngModel]="tagsText()" (ngModelChange)="setTags($event)" placeholder="principiantes, seguridad, mediterraneo"></div>
              <div class="field"><label>Portada</label>
                <div class="row wrap">
                  @if (d.cover_url) { <img class="cover-thumb" [bwSrc]="d.cover_url" alt="Portada"> }
                  <label class="btn btn-ghost btn-sm"><app-icon name="image" [size]="16" /> {{ d.cover_url ? 'Cambiar' : 'Subir imagen' }}<input type="file" accept="image/*" hidden (change)="uploadCover($any($event.target))"></label>
                  @if (d.cover_url) { <button type="button" class="btn btn-ghost btn-sm" (click)="patchArt({ cover_url: null })">Quitar (portada generada)</button> }
                </div></div>
              <div class="field">
                <div class="row between"><label for="ae-b">Contenido <small class="muted">(Markdown: ## título, **negrita**, - lista, > nota, [enlace](url), ![foto](url))</small></label>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="preview.set(!preview())">{{ preview() ? 'Editar' : 'Vista previa' }}</button></div>
                @if (preview()) { <div class="prose md-preview" [innerHTML]="d.body || '' | md"></div> }
                @else {
                  <textarea id="ae-b" name="b" rows="16" [ngModel]="d.body" (ngModelChange)="patchArt({ body: $event })" class="mono"></textarea>
                  <label class="btn btn-ghost btn-sm mt"><app-icon name="image" [size]="14" /> Insertar foto<input type="file" accept="image/*" hidden (change)="insertImage($any($event.target))"></label>
                }
              </div>
              <div class="row wrap">
                <label class="check"><input type="checkbox" name="pub" [ngModel]="d.published" (ngModelChange)="patchArt({ published: $event })"> Publicado</label>
                <label class="check"><input type="checkbox" name="fe" [ngModel]="d.featured" (ngModelChange)="patchArt({ featured: $event })"> Destacado</label>
                <span class="muted small">~{{ readMin(d.body || '') }} min de lectura</span>
              </div>
              <div class="modal-actions"><button type="button" class="btn btn-ghost" (click)="artDraft.set(null)">Cancelar</button>
                <button class="btn btn-primary" [disabled]="busy() || !d.title?.trim() || !d.body?.trim()">Guardar</button></div>
            </form>
          </app-modal>
        }
      }

      <!-- ============ QUEDADAS ============ -->
      @case ('quedadas') {
        <div class="admin-list">
          @for (e of events.value() ?? []; track e.id) {
            <div class="card row between admin-event">
              <div><b>{{ sp(e.sport).emoji }} {{ e.title }}</b><br><small class="muted">{{ dt(e.starts_at) }} · 📍 {{ e.spot_name }} · por {{ profiles.get(e.user_id)?.name || '…' }}</small></div>
              <button class="btn btn-danger btn-sm" (click)="deleteEvent(e.id)"><app-icon name="trash" [size]="14" /></button>
            </div>
          } @empty { <p class="muted">No hay quedadas.</p> }
        </div>
      }

      <!-- ============ ANUNCIOS ============ -->
      @case ('anuncios') {
        <div class="card">
          <h3>Nuevo anuncio <small class="muted">(barra arriba de la web para todos)</small></h3>
          <textarea rows="2" [ngModel]="annText()" (ngModelChange)="annText.set($event)" maxlength="300" placeholder="Ej. ¡Este sábado campeonato de skim en San Juan!" aria-label="Texto del anuncio"></textarea>
          <div class="row between wrap mt">
            <div class="chips">@for (l of annLevels; track l[0]) { <button class="chip" [class.active]="annLevel() === l[0]" (click)="annLevel.set(l[0])">{{ l[1] }}</button> }</div>
            <button class="btn btn-primary btn-sm" [disabled]="!annText().trim()" (click)="publishAnn()">Publicar</button>
          </div>
        </div>
        <div class="admin-list mt">
          @for (a of content.announcements.value() ?? []; track a.id) {
            <div class="card row between" [class.off]="!a.active">
              <div><b>{{ levelIcon(a.level) }} {{ a.message }}</b><br><small class="muted">{{ a.created_at | ago }}</small></div>
              <div class="row"><label class="switch"><input type="checkbox" [checked]="a.active" (change)="toggleAnn(a)"><span></span></label>
                <button class="btn btn-danger btn-sm" (click)="deleteAnn(a)"><app-icon name="trash" [size]="14" /></button></div>
            </div>
          } @empty { <p class="muted">Sin anuncios.</p> }
        </div>
      }

      <!-- ============ NOTIFICAR A TODOS ============ -->
      @case ('notificar') {
        <div class="card narrow-card">
          <h3>📣 Notificación a todos los usuarios</h3>
          <p class="small muted">Llega a la campana de todos y, como push, a quien tenga las notificaciones activadas. Úsalo con moderación.</p>
          <div class="field"><label for="b-t">Título</label><input id="b-t" [(ngModel)]="bTitle" maxlength="60" placeholder="Be Water"></div>
          <div class="field"><label for="b-b">Mensaje</label><textarea id="b-b" rows="3" [(ngModel)]="bBody" maxlength="200" placeholder="🌊 Llega el mar de fondo del fin de semana: ¡revisa tus avisos!"></textarea></div>
          <div class="field"><label for="b-l">Enlace (opcional)</label><input id="b-l" [(ngModel)]="bLink" placeholder="/prevision o /articulo/…"></div>
          <div class="row end"><button class="btn btn-primary" [disabled]="!bBody.trim() || busy()" (click)="broadcast()">Enviar a todos</button></div>
          @if (bResult()) { <p class="callout mt">{{ bResult() }}</p> }
        </div>
      }

      <!-- ============ ANALÍTICAS ============ -->
      @case ('analiticas') {
        <div class="row between wrap" style="margin-bottom:14px">
          <div class="chips">@for (d of periods; track d[0]) { <button class="chip" [class.active]="days() === d[0]" (click)="days.set(d[0])">{{ d[1] }}</button> }</div>
          <button class="btn btn-ghost btn-sm" (click)="purge()">Borrar historial</button>
        </div>
        @if (visits.hasValue()) {
          @let a = vstats();
          <div class="kpis">
            <div class="kpi"><div class="label">Páginas vistas</div><div class="value">{{ a.views }}</div><div class="sub">{{ a.sessions }} visitas</div></div>
            <div class="kpi"><div class="label">Personas</div><div class="value">{{ a.humans }}</div><div class="sub">visitas de humanos</div></div>
            <div class="kpi"><div class="label">Móvil</div><div class="value">{{ a.mobilePct }}%</div><div class="sub">de las visitas</div></div>
            <div class="kpi"><div class="label">Con sesión</div><div class="value">{{ a.logged }}</div><div class="sub">usuarios distintos</div></div>
            <div class="kpi"><div class="label">Bots / IA</div><div class="value">{{ a.bots }}</div></div>
          </div>
          <div class="card mt"><h3>Visitas por día</h3><app-chart [config]="dailyChart()" label="Visitas por día" /></div>
          <div class="grid-2 mt">
            <div class="card"><h3>Páginas más vistas</h3><app-hbars [rows]="a.byPath" /></div>
            <div class="card"><h3>De dónde vienen</h3><app-hbars [rows]="a.byRef" color="var(--accent)" /></div>
            <div class="card"><h3>Dispositivo · navegador</h3><app-hbars [rows]="a.byDevice" /></div>
            <div class="card"><h3>Tipo de visitante</h3><app-hbars [rows]="a.byKind" color="var(--accent)" /></div>
          </div>
          <div class="card mt">
            <h3>Últimas visitas</h3>
            <div class="table-wrap"><table class="tbl">
              <thead><tr><th>Cuándo</th><th>Tipo</th><th>Página</th><th>Origen</th><th>Dispositivo</th></tr></thead>
              <tbody>
                @for (v of visits.value().slice(0, 60); track v.id) {
                  <tr><td class="small">{{ dt(v.created_at) }}</td><td>{{ kindLabel(v.kind) }}</td><td class="small">{{ v.path }}</td><td class="small">{{ v.agent || v.referrer || '—' }}</td><td class="small">{{ v.device }} · {{ v.browser }} · {{ v.os }}</td></tr>
                } @empty { <tr><td colspan="5" class="muted">Aún no hay visitas en este periodo.</td></tr> }
              </tbody>
            </table></div>
          </div>
          <p class="small muted">Analíticas propias sin cookies ni IPs. Las visitas con sesión no guardan quién eres en el detalle público.</p>
        } @else if (visits.error()) { <div class="callout">⚠️ {{ errMsg(visits.error()) }}</div> }
        @else { <div class="loading-box"><span class="spinner"></span></div> }
      }
    }`
})
export class AdminPage {
  readonly tabParam = input<string>('', { alias: 'tab' });
  readonly qParam = input<string>('', { alias: 'q' });
  protected admin = inject(AdminService);
  protected content = inject(ContentService);
  protected profiles = inject(ProfilesService);
  protected ui = inject(UiService);
  private spotsSvc = inject(SpotsService);
  private media = inject(MediaService);

  protected tabs: [Tab, string][] = [['resumen', '📊 Resumen'], ['usuarios', '👤 Usuarios'], ['contenido', '💬 Contenido'], ['denuncias', '🚩 Denuncias'], ['spots', '📍 Spots'],
    ['articulos', '📚 Artículos'], ['quedadas', '📅 Quedadas'], ['anuncios', '📣 Anuncios'], ['notificar', '🔔 Notificar'], ['analiticas', '📈 Analíticas']];
  protected tab = linkedSignal<Tab>(() => (this.tabs.some(t => t[0] === this.tabParam()) ? this.tabParam() as Tab : 'resumen'));
  protected sports = SPORTS;
  protected periods: [number, string][] = [[1, '24 h'], [7, '7 días'], [30, '30 días'], [90, '90 días']];
  protected annLevels: [Announcement['level'], string][] = [['info', 'ℹ️ Info'], ['aviso', '⚠️ Aviso'], ['evento', '🎉 Evento']];
  protected reportStatuses: [Report['status'] | null, string][] = [['abierta', '🚩 Abiertas'], ['resuelta', '✔ Resueltas'], ['descartada', 'Descartadas'], [null, 'Todas']];
  private tick = signal(0);
  protected busy = signal(false);

  /* ---- resumen ---- */
  protected stats = resource({ params: () => this.tick(), loader: () => this.admin.stats() });
  protected activity = resource({
    params: () => (this.tab() === 'resumen' ? this.tick() : undefined),
    loader: async () => {
      const [users, posts, sessions] = await Promise.all([
        this.admin.createdSince('profiles', 30), this.admin.createdSince('posts', 30, ',sport'), this.admin.createdSince('sessions', 30, ',sport')
      ]);
      return { users, posts, sessions };
    }
  });
  protected postsBySport = computed(() => count(this.activity.value()?.posts ?? [], p => (p.sport ? `${this.sp(p.sport).emoji} ${this.sp(p.sport).name}` : 'Sin deporte')));
  protected sessionsBySport = computed(() => count(this.activity.value()?.sessions ?? [], p => (p.sport ? `${this.sp(p.sport).emoji} ${this.sp(p.sport).name}` : null)));
  protected activityChart = computed<ChartConfiguration>(() => {
    this.ui.theme();
    const a = this.activity.value();
    const days: string[] = [];
    for (let i = 29; i >= 0; i--) days.push(isoDate(new Date(Date.now() - i * 864e5)));
    const per = (rows: { created_at: string }[]) => { const m = days.map(() => 0); for (const r of rows) { const i = days.indexOf(isoDate(new Date(r.created_at))); if (i >= 0) m[i]++; } return m; };
    const text2 = cssVar('--text-2'), border = cssVar('--border');
    const ds = (label: string, data: number[], color: string) => ({ label, data, borderColor: cssVar(color), backgroundColor: cssVar(color), tension: 0.3, pointRadius: 0, borderWidth: 2 });
    return {
      type: 'line',
      data: { labels: days.map(d => `${+d.slice(8)}/${+d.slice(5, 7)}`), datasets: [ds('Altas', per(a?.users ?? []), '--primary'), ds('Publicaciones', per(a?.posts ?? []), '--accent'), ds('Sesiones', per(a?.sessions ?? []), '--ok')] },
      options: {
        maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom', labels: { color: text2, boxWidth: 12 } } },
        scales: { x: { ticks: { color: text2, maxRotation: 0, autoSkip: true }, grid: { display: false } }, y: { beginAtZero: true, ticks: { color: text2, precision: 0 }, grid: { color: border } } }
      }
    };
  });

  /* ---- usuarios ---- */
  protected users = resource({ params: () => (this.tab() === 'usuarios' ? this.tick() : undefined), loader: () => this.admin.users() });
  protected uq = signal('');
  protected filteredUsers = computed(() => {
    const q = normalize(this.uq().trim());
    return (this.users.value() ?? []).filter(u => !q || normalize([u.name, u.username, u.email].join(' ')).includes(q));
  });
  async toggleBlock(u: AdminUser) {
    const block = !u.blocked;
    let reason: string | null = null;
    if (block) { reason = await this.ui.prompt(`¿Bloquear a ${u.name || u.email}? No podrá publicar, comentar ni escribir. Motivo (opcional):`, { ok: 'Bloquear' }); if (reason === null) return; }
    try { await this.admin.setBlocked(u.user_id, block, reason || undefined); this.ui.toast(block ? 'Usuario bloqueado' : 'Usuario desbloqueado', 'ok'); this.reload(); } catch (e) { this.ui.error(e); }
  }
  async toggleVerified(u: AdminUser) {
    try { await this.admin.setVerified(u.user_id, !u.verified); this.reload(); } catch (e) { this.ui.error(e); }
  }
  async removeUser(u: AdminUser) {
    if (!(await this.ui.confirm(`¿ELIMINAR la cuenta de ${u.name || u.email} con todo su contenido? No se puede deshacer.`, { ok: 'Eliminar cuenta', danger: true }))) return;
    try { await this.admin.deleteUser(u.user_id); this.ui.toast('Cuenta eliminada', 'ok'); this.reload(); } catch (e) { this.ui.error(e); }
  }

  /* ---- contenido ---- */
  protected contentTab = signal<'posts' | 'comments'>('posts');
  protected pq = signal('');
  protected onlyHidden = signal(false);
  protected posts = resource({
    params: () => (this.tab() === 'contenido' ? { q: this.pq(), h: this.onlyHidden(), t: this.tick() } : undefined),
    loader: async ({ params }) => { const r = await this.admin.posts(params.q, params.h); await this.profiles.load(r.map(p => p.user_id)); return r; }
  });
  protected comments = resource({
    params: () => (this.tab() === 'contenido' && this.contentTab() === 'comments' ? this.tick() : undefined),
    loader: async () => { const r = await this.admin.comments(); await this.profiles.load(r.map(c => c.user_id)); return r; }
  });
  async setPost(p: Post, patch: Partial<Post>) {
    try { await this.admin.setPost(p.id, patch); this.posts.update(l => l?.map(x => (x.id === p.id ? { ...x, ...patch } : x))); } catch (e) { this.ui.error(e); }
  }
  async deletePost(p: Post) {
    if (!(await this.ui.confirm('¿Eliminar esta publicación y sus fotos?', { ok: 'Eliminar', danger: true }))) return;
    try { await this.admin.deletePost(p); this.posts.update(l => l?.filter(x => x.id !== p.id)); } catch (e) { this.ui.error(e); }
  }
  async deleteComment(c: Comment) {
    if (!(await this.ui.confirm('¿Eliminar este comentario?', { ok: 'Eliminar', danger: true }))) return;
    try { await this.admin.deleteComment(c.id); this.comments.update(l => l?.filter(x => x.id !== c.id)); } catch (e) { this.ui.error(e); }
  }

  /* ---- denuncias ---- */
  protected reportStatus = signal<Report['status'] | null>('abierta');
  protected reports = resource({
    params: () => (this.tab() === 'denuncias' ? { s: this.reportStatus(), t: this.tick() } : undefined),
    loader: async ({ params }) => {
      const r = await this.admin.reports(params.s);
      await this.profiles.load([...r.map(x => x.reporter_id), ...r.filter(x => x.target_type === 'user').map(x => x.target_id)]);
      return r;
    }
  });
  protected targetLabel(r: Report) {
    switch (r.target_type) {
      case 'post': return '📝 Publicación';
      case 'comment': return '💬 Comentario';
      case 'user': return `👤 Usuario: ${this.profiles.get(r.target_id)?.name ?? r.target_id.slice(0, 8)}`;
      case 'spot': return '📍 Spot';
      case 'event': return '📅 Quedada';
    }
  }
  protected targetLink(r: Report): unknown[] | string | null {
    switch (r.target_type) {
      case 'post': return ['/post', r.target_id];
      case 'user': { const u = this.profiles.get(r.target_id); return u ? ['/u', u.username] : null; }
      case 'spot': return ['/spot', r.target_id];
      case 'event': return '/comunidad';
      default: return null;
    }
  }
  async setReport(r: Report, status: Report['status']) {
    try { await this.admin.setReport(r.id, status); this.reports.update(l => l?.filter(x => x.id !== r.id || !this.reportStatus())); this.stats.reload(); } catch (e) { this.ui.error(e); }
  }
  async hideReported(r: Report) {
    try { await this.admin.setPost(r.target_id, { hidden: true }); await this.setReport(r, 'resuelta'); this.ui.toast('Publicación ocultada', 'ok'); } catch (e) { this.ui.error(e); }
  }
  async blockReported(r: Report) {
    const reason = await this.ui.prompt('Motivo del bloqueo (opcional):', { ok: 'Bloquear' });
    if (reason === null) return;
    try { await this.admin.setBlocked(r.target_id, true, reason || undefined); await this.setReport(r, 'resuelta'); this.ui.toast('Usuario bloqueado', 'ok'); } catch (e) { this.ui.error(e); }
  }

  /* ---- spots ---- */
  protected allSpots = resource({
    params: () => (this.tab() === 'spots' ? this.tick() : undefined),
    loader: async () => { const r = await this.admin.allSpots(); await this.profiles.load(r.map(s => s.created_by)); return r; }
  });
  protected sq = signal('');
  protected pendingSpots = computed(() => (this.allSpots.value() ?? []).filter(s => !s.approved));
  protected filteredSpots = computed(() => {
    const q = normalize(this.sq());
    return (this.allSpots.value() ?? []).filter(s => !q || normalize(`${s.name} ${s.region}`).includes(q)).slice(0, 200);
  });
  protected spotDraft = signal<SpotDraft | null>(null);
  protected spotSports = (s: Spot) => s.sports.map(x => this.sp(x).emoji).join(' ');
  newSpot() { const a = this.spotsSvc.active(); this.spotDraft.set({ name: '', lat: a.lat, lng: a.lng, sports: [], orientation: null, description: '', difficulty: 'todos', region: '', approved: true }); }
  editSpot(s: Spot) { this.spotDraft.set({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, sports: s.sports, orientation: s.orientation, description: s.description, difficulty: s.difficulty, region: s.region, approved: s.approved }); }
  async saveSpot(d: SpotDraft) {
    try {
      const { id, ...rest } = d;
      if (id) await this.spotsSvc.save(id, rest);
      else { await this.admin.createSpot(rest); await this.spotsSvc.load(true); }
      this.spotDraft.set(null); this.ui.toast('Spot guardado', 'ok'); this.reload();
    } catch (e) { this.ui.error(e); }
  }
  async approveSpot(s: Spot) { try { await this.spotsSvc.save(s.id, { approved: true }); this.ui.toast('Spot aprobado ✔', 'ok'); this.reload(); } catch (e) { this.ui.error(e); } }
  async deleteSpot(s: Spot) {
    if (!(await this.ui.confirm(`¿Eliminar el spot «${s.name}»? Las sesiones y avisos que lo usan mantienen el nombre.`, { ok: 'Eliminar', danger: true }))) return;
    try { await this.spotsSvc.remove(s.id); this.reload(); } catch (e) { this.ui.error(e); }
  }

  /* ---- artículos ---- */
  protected articles = resource({ params: () => (this.tab() === 'articulos' ? this.tick() : undefined), loader: () => this.content.allArticles() });
  protected aq = linkedSignal(() => this.qParam());
  protected filteredArticles = computed(() => {
    const q = normalize(this.aq());
    return (this.articles.value() ?? []).filter(a => !q || normalize(`${a.title} ${a.slug} ${a.tags.join(' ')}`).includes(q));
  });
  protected artDraft = signal<Partial<Article> | null>(null);
  protected preview = signal(false);
  private slugTouched = false;
  protected slug = slugify;
  protected readMin = (body: string) => Math.max(1, Math.round(body.split(/\s+/).length / 200));
  protected tagsText = computed(() => (this.artDraft()?.tags ?? []).join(', '));
  newArticle() { this.slugTouched = false; this.preview.set(false); this.artDraft.set({ title: '', slug: '', subtitle: '', sport: 'general', tags: [], cover_url: null, body: '', published: true, featured: false }); }
  editArticle(a: Article) { this.slugTouched = true; this.preview.set(false); this.artDraft.set({ ...a }); }
  patchArt(p: Partial<Article>, fromTitle = false) {
    if ('slug' in p) this.slugTouched = true;
    this.artDraft.update(d => {
      const n = { ...d, ...p };
      if (fromTitle && !this.slugTouched) n.slug = slugify(n.title || '');
      return n;
    });
  }
  setTags(t: string) { this.patchArt({ tags: t.split(',').map(x => slugify(x)).filter(Boolean).slice(0, 10) }); }
  async uploadCover(input: HTMLInputElement) {
    const f = input.files?.[0]; input.value = '';
    if (!f) return;
    try { this.busy.set(true); this.patchArt({ cover_url: await this.media.uploadImage(f, 'articles', 1600) }); } catch (e) { this.ui.error(e); } finally { this.busy.set(false); }
  }
  async insertImage(input: HTMLInputElement) {
    const f = input.files?.[0]; input.value = '';
    if (!f) return;
    try {
      this.busy.set(true);
      const url = await this.media.uploadImage(f, 'articles', 1400);
      this.patchArt({ body: `${this.artDraft()?.body ?? ''}\n\n![](${url})\n` });
    } catch (e) { this.ui.error(e); } finally { this.busy.set(false); }
  }
  async saveArticle() {
    const d = this.artDraft();
    if (!d) return;
    const slug = slugify(d.slug || d.title || '');
    if (!slug) { this.ui.toast('Falta la URL del artículo', 'err'); return; }
    const clash = (this.articles.value() ?? []).find(a => a.slug === slug && a.id !== d.id);
    if (clash) { this.ui.toast('Ya hay un artículo con esa URL', 'err'); return; }
    this.busy.set(true);
    try {
      const { builtin, created_at, author_id, ...rest } = d as Article;
      void builtin; void created_at; void author_id;
      await this.content.saveArticle({ ...rest, slug, title: d.title!.trim(), read_min: this.readMin(d.body || '') });
      this.artDraft.set(null); this.ui.toast('Artículo guardado 📚', 'ok'); this.reload();
    } catch (e) { this.ui.error(e); } finally { this.busy.set(false); }
  }
  async quickArticle(a: Article, patch: Partial<Article>) {
    try { await this.content.saveArticle({ id: a.id, ...patch }); this.articles.update(l => l?.map(x => (x.id === a.id ? { ...x, ...patch } : x))); } catch (e) { this.ui.error(e); }
  }
  async deleteArticle(a: Article) {
    if (!(await this.ui.confirm(`¿Eliminar «${a.title}»? Si solo quieres ocultarlo, despublícalo.`, { ok: 'Eliminar', danger: true }))) return;
    try {
      await this.content.deleteArticle(a.id);
      const imgs = [a.cover_url, ...[...a.body.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map(m => m[1])];
      await this.media.remove(imgs).catch(() => undefined);
      this.articles.update(l => l?.filter(x => x.id !== a.id));
    } catch (e) { this.ui.error(e); }
  }

  /* ---- quedadas ---- */
  protected events = resource({ params: () => (this.tab() === 'quedadas' ? this.tick() : undefined), loader: () => this.content.events(false) });
  async deleteEvent(id: string) {
    if (!(await this.ui.confirm('¿Eliminar esta quedada?', { ok: 'Eliminar', danger: true }))) return;
    try { await this.content.deleteEvent(id); this.events.update(l => l?.filter(e => e.id !== id)); } catch (e) { this.ui.error(e); }
  }

  /* ---- anuncios ---- */
  protected annText = signal('');
  protected annLevel = signal<Announcement['level']>('info');
  protected levelIcon = (l: string) => ({ info: 'ℹ️', aviso: '⚠️', evento: '🎉' })[l] || 'ℹ️';
  async publishAnn() {
    try { await this.admin.createAnnouncement(this.annText().trim(), this.annLevel()); this.annText.set(''); this.content.refreshAnnouncements(); this.ui.toast('Anuncio publicado 📣', 'ok'); } catch (e) { this.ui.error(e); }
  }
  async toggleAnn(a: Announcement) { try { await this.admin.setAnnouncement(a.id, !a.active); this.content.refreshAnnouncements(); } catch (e) { this.ui.error(e); } }
  async deleteAnn(a: Announcement) {
    if (!(await this.ui.confirm('¿Eliminar este anuncio?', { ok: 'Eliminar', danger: true }))) return;
    try { await this.admin.deleteAnnouncement(a.id); this.content.refreshAnnouncements(); } catch (e) { this.ui.error(e); }
  }

  /* ---- notificar ---- */
  protected bTitle = 'Be Water';
  protected bBody = '';
  protected bLink = '';
  protected bResult = signal('');
  async broadcast() {
    if (!(await this.ui.confirm('¿Enviar esta notificación a TODOS los usuarios?', { ok: 'Enviar' }))) return;
    this.busy.set(true);
    try { this.bResult.set(await this.admin.broadcast(this.bTitle.trim() || 'Be Water', this.bBody.trim(), this.bLink.trim() || null)); this.bBody = ''; }
    catch (e) { this.ui.error(e); } finally { this.busy.set(false); }
  }

  /* ---- analíticas ---- */
  protected days = signal(7);
  protected visits = resource({ params: () => (this.tab() === 'analiticas' ? { d: this.days(), t: this.tick() } : undefined), loader: ({ params }) => this.admin.visits(params.d) });
  protected kindLabel = (k: string) => KIND_LABEL[k] || k;
  protected vstats = computed(() => {
    const vs: Visit[] = this.visits.value() ?? [];
    const bySession = new Map<string, Visit>();
    for (const v of [...vs].reverse()) if (!bySession.has(v.session_id)) bySession.set(v.session_id, v);
    const ss = [...bySession.values()];
    const humans = ss.filter(v => v.kind === 'humano' || v.kind === 'humano-ia');
    return {
      views: vs.length, sessions: ss.length, humans: humans.length,
      mobilePct: humans.length ? Math.round(humans.filter(v => /m[óo]vil|mobile|tablet/i.test(v.device)).length / humans.length * 100) : 0,
      bots: ss.length - humans.length,
      logged: new Set(vs.map(v => v.username).filter(Boolean)).size,
      byKind: count(ss, v => KIND_LABEL[v.kind] || v.kind),
      byRef: count(ss, v => v.referrer || 'Directo / app'),
      byPath: count(vs, v => v.path),
      byDevice: count(ss, v => `${v.device} · ${v.browser}`)
    };
  });
  protected dailyChart = computed<ChartConfiguration>(() => {
    this.ui.theme();
    const vs = this.visits.value() ?? [];
    const n = Math.max(1, this.days());
    const days: string[] = [];
    for (let i = n - 1; i >= 0; i--) days.push(isoDate(new Date(Date.now() - i * 864e5)));
    const seen = new Set<string>();
    const h = days.map(() => 0), b = days.map(() => 0);
    for (const v of [...vs].reverse()) {
      const d = isoDate(new Date(v.created_at)), key = d + v.session_id;
      if (seen.has(key)) continue; seen.add(key);
      const i = days.indexOf(d); if (i < 0) continue;
      if (v.kind.startsWith('humano')) h[i]++; else b[i]++;
    }
    const text2 = cssVar('--text-2'), border = cssVar('--border');
    const ds = (label: string, data: number[], color: string) => ({ label, data, backgroundColor: cssVar(color), borderRadius: 3, maxBarThickness: 26 });
    return {
      type: 'bar',
      data: { labels: n === 1 ? ['Hoy'] : days.map(d => `${+d.slice(8)}/${+d.slice(5, 7)}`), datasets: [ds('Personas', h, '--primary'), ds('Bots e IA', b, '--text-3')] },
      options: {
        maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom', labels: { color: text2, boxWidth: 12 } } },
        scales: { x: { stacked: true, ticks: { color: text2, maxRotation: 0, autoSkip: true }, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { color: text2, precision: 0 }, grid: { color: border } } }
      }
    };
  });
  async purge() {
    if (!(await this.ui.confirm('¿Borrar todo el historial de visitas?', { ok: 'Borrar', danger: true }))) return;
    try { await this.admin.purgeVisits(); this.reload(); } catch (e) { this.ui.error(e); }
  }

  /* ---- común ---- */
  setTab(t: Tab) { this.tab.set(t); }
  reload() { this.tick.update(v => v + 1); this.content.refreshArticles(); this.content.refreshAnnouncements(); }
  protected sp = (id: string) => SPORT[id as SportId] ?? SPORT.surf;
  protected date = (iso: string) => fmtDate(iso);
  protected dt = fmtDT;
  protected errMsg = (e: unknown) => ((e as Error)?.message || 'Error').includes('admin') ? 'No tienes permisos de administrador.' : (e as Error)?.message;
}
