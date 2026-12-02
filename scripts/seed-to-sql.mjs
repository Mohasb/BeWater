// Genera supabase/seed.sql (spots + artículos iniciales) a partir de los datos de la web.
// Uso: npm run seed:sql
import { writeFileSync } from 'node:fs';
import { SEED_SPOTS } from '../src/app/core/data/spots.ts';
import { SEED_ARTICLES } from '../src/app/core/data/articles.ts';

const q = v => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const arr = a => `array[${a.map(q).join(', ')}]::text[]`;

let sql = `-- =====================================================================
-- BE WATER · datos iniciales (spots y artículos). Generado por scripts/seed-to-sql.mjs
-- Ejecútalo en Supabase → SQL Editor DESPUÉS de setup.sql. Se puede repetir:
-- no duplica spots (por nombre) ni artículos (por slug).
-- =====================================================================

`;
sql += `insert into public.spots (name, lat, lng, orientation, sports, region, difficulty, description, approved)\nselect v.* from (values\n`;
sql += SEED_SPOTS.map(([name, lat, lng, o, sports, region, diff, desc]) =>
  `  (${q(name)}, ${lat}, ${lng}, ${o ?? 'null::int'}, ${arr(sports)}, ${q(region)}, ${q(diff)}, ${q(desc)}, true)`).join(',\n');
sql += `\n) as v(name, lat, lng, orientation, sports, region, difficulty, description, approved)\nwhere not exists (select 1 from public.spots s where s.name = v.name);\n\n`;

sql += `insert into public.articles (slug, title, subtitle, sport, tags, read_min, featured, body, published, builtin) values\n`;
sql += SEED_ARTICLES.map(a =>
  `  (${q(a.slug)}, ${q(a.title)}, ${q(a.subtitle)}, ${q(a.sport)}, ${arr(a.tags)}, ${a.read_min}, ${a.featured ? 'true' : 'false'}, ${q(a.body)}, true, true)`).join(',\n');
sql += `\non conflict (slug) do nothing;\n\nselect (select count(*) from public.spots) as spots, (select count(*) from public.articles) as articulos;\n`;

writeFileSync(new URL('../supabase/seed.sql', import.meta.url), sql);
console.log(`supabase/seed.sql: ${SEED_SPOTS.length} spots, ${SEED_ARTICLES.length} artículos`);
