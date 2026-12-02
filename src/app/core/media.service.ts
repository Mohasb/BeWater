/*
 * Fotos: se comprimen en el móvil (JPEG ~1600 px) y se suben al almacenamiento
 * (Supabase Storage, carpeta del usuario). Los vídeos NO se suben: solo enlaces.
 */
import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { Db } from './db/db';
import { resizeImage } from './utils';

export const MAX_PHOTOS = 8;

@Injectable({ providedIn: 'root' })
export class MediaService {
  private db = inject(Db);
  private auth = inject(AuthService);

  /** Sube una imagen y devuelve su URL pública */
  async uploadImage(file: Blob, folder = 'posts', max = 1600): Promise<string> {
    const uid = this.auth.uid();
    if (!uid) throw new Error('Inicia sesión para subir fotos');
    if (!/^image\//.test(file.type)) throw new Error('Solo se pueden subir imágenes (los vídeos se comparten con un enlace)');
    const blob = await resizeImage(file, max);
    if (blob.size > 5 * 1024 * 1024) throw new Error('La imagen es demasiado grande');
    const id = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36);
    return this.db.upload(`${uid}/${folder}/${id}.jpg`, blob, 'image/jpeg');
  }

  async uploadMany(files: Blob[], folder = 'posts'): Promise<string[]> {
    const out: string[] = [];
    for (const f of files) out.push(await this.uploadImage(f, folder));
    return out;
  }

  remove(urls: (string | null | undefined)[]) {
    const list = urls.filter((u): u is string => !!u);
    return list.length ? this.db.removeFiles(list).catch(() => undefined) : Promise.resolve();
  }
}
