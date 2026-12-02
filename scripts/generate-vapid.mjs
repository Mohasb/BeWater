// Genera las claves VAPID para las notificaciones push.
// Uso: npm run vapid
//  - La clave PÚBLICA va en src/app/config.ts (vapidPublicKey)
//  - El JSON con las dos claves va como secreto de la función: supabase secrets set VAPID_KEYS='…'
// ¡No subas nunca la clave privada al repositorio!
const { subtle } = globalThis.crypto;
const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicKey = await subtle.exportKey('jwk', kp.publicKey);
const privateKey = await subtle.exportKey('jwk', kp.privateKey);
const raw = Buffer.from(await subtle.exportKey('raw', kp.publicKey)).toString('base64url');

console.log('\n1) Clave pública → src/app/config.ts  (vapidPublicKey):\n');
console.log(raw);
console.log('\n2) Secreto de la función push (un solo comando):\n');
console.log(`supabase secrets set VAPID_KEYS='${JSON.stringify({ publicKey, privateKey })}'`);
console.log('\n3) Elige también un secreto para el cron (cualquier texto largo y aleatorio):\n');
console.log(`supabase secrets set CRON_SECRET=${Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(24))).toString('base64url')}`);
console.log('   y ponlo igual en supabase/cron.sql\n');
