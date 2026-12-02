/* Publicaciones guardadas */
import { Component, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SocialService } from '../core/social.service';
import { PostCard } from '../shared/post-card';
import { Empty } from '../shared/ui';

@Component({
  selector: 'app-saved',
  imports: [RouterLink, PostCard, Empty],
  template: `
    <div class="feed-wrap">
      <div class="page-head compact"><h1>🔖 Guardados</h1></div>
      @if (res.isLoading()) { <div class="loading-box"><span class="spinner"></span></div> }
      @for (p of res.value() ?? []; track p.id) { <app-post-card [post]="p" /> }
      @empty { @if (!res.isLoading()) { <app-empty icon="🔖" title="Nada guardado todavía" text="Pulsa el marcador de una publicación para tenerla aquí: trucos, spots, vídeos…"><a class="btn btn-primary" routerLink="/feed">Ir al feed</a></app-empty> } }
    </div>`
})
export class SavedPage {
  private social = inject(SocialService);
  protected res = resource({ loader: () => this.social.savedPosts() });
}
