// PSIQUE · Cifrado en el dispositivo (D2, F2-00).
// Llave de datos (DEK) AES-GCM 256 aleatoria. Se guarda envuelta dos veces:
//  - con una llave derivada de la frase maestra (PBKDF2-SHA256)
//  - con una llave derivada de la clave de recuperación
// Google Drive solo recibe datos cifrados y la cabecera con llaves envueltas.

const sutil = globalThis.crypto.subtle;
export const ITERACIONES = 600000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export const b64 = {
  de(bytes) {
    let s = '';
    const u = new Uint8Array(bytes);
    for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s);
  },
  a(texto) {
    const s = atob(texto);
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  },
};

export function aleatorio(n) {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

// Clave de recuperación: 160 bits en base32 sin caracteres confusos, en grupos de 4.
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 símbolos, sin I, O, 0, 1
export function generarClaveRecuperacion() {
  const bytes = aleatorio(20);
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let s = '';
  for (let i = 0; i < bits.length; i += 5) s += ALFABETO[parseInt(bits.slice(i, i + 5), 2)];
  return s.match(/.{4}/g).join('-'); // 32 símbolos → 8 grupos
}
export function normalizarClave(clave) {
  return clave.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/I/g, '1');
}
export function claveValida(clave) {
  const n = normalizarClave(clave);
  return n.length === 32 && [...n].every((c) => ALFABETO.includes(c));
}

async function derivar(secreto, sal, iteraciones) {
  const base = await sutil.importKey('raw', enc.encode(secreto), 'PBKDF2', false, ['deriveKey']);
  return sutil.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones },
    base,
    { name: 'AES-KW', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

async function envolver(dek, secreto, iteraciones) {
  const sal = aleatorio(16);
  const kek = await derivar(secreto, sal, iteraciones);
  const envuelta = await sutil.wrapKey('raw', dek, kek, 'AES-KW');
  return { sal: b64.de(sal), iteraciones, llave: b64.de(envuelta) };
}

async function desenvolver(sobre, secreto, extraible = false) {
  const kek = await derivar(secreto, b64.a(sobre.sal), sobre.iteraciones);
  return sutil.unwrapKey('raw', b64.a(sobre.llave), kek, 'AES-KW', { name: 'AES-GCM', length: 256 }, extraible, [
    'encrypt',
    'decrypt',
  ]);
}

export function validarFrase(frase) {
  const f = (frase || '').trim();
  const errores = [];
  if (f.length < 16) errores.push('Debe tener al menos 16 caracteres (se recomienda una frase de 4 o más palabras).');
  if (f.split(/\s+/).length < 3 && f.length < 24) errores.push('Use al menos 3 palabras.');
  return errores;
}

// Crea una bóveda nueva. Devuelve la cabecera (para guardar en Drive),
// la llave de datos lista para usar y la clave de recuperación (para imprimir).
export async function crearBoveda(frase, iteraciones = ITERACIONES) {
  const dek = await sutil.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const clave = generarClaveRecuperacion();
  const cabecera = {
    formato: 'psique-boveda',
    version: 1,
    creada: new Date().toISOString(),
    frase: await envolver(dek, frase, iteraciones),
    recuperacion: await envolver(dek, normalizarClave(clave), iteraciones),
    verificador: null,
  };
  // Copia no extraíble para el uso diario; la extraíble se descarta.
  const llave = await sutil.importKey('raw', await sutil.exportKey('raw', dek), 'AES-GCM', false, ['encrypt', 'decrypt']);
  cabecera.verificador = await cifrar(llave, { psique: 'ok' });
  return { cabecera, llave, clave };
}

export async function comprobar(llave, cabecera) {
  const v = await descifrar(llave, cabecera.verificador);
  if (!v || v.psique !== 'ok') throw new Error('verificador');
}

export async function abrirConFrase(cabecera, frase) {
  try {
    const llave = await desenvolver(cabecera.frase, frase);
    await comprobar(llave, cabecera);
    return llave;
  } catch {
    throw new Error('La frase maestra no es correcta.');
  }
}

export async function abrirConClave(cabecera, clave) {
  try {
    const llave = await desenvolver(cabecera.recuperacion, normalizarClave(clave));
    await comprobar(llave, cabecera);
    return llave;
  } catch {
    throw new Error('La clave de recuperación no es correcta.');
  }
}

// Cambia la frase maestra. Requiere la frase actual o la clave de recuperación.
// La clave de recuperación sigue siendo la misma.
export async function cambiarFrase(cabecera, { fraseActual, clave }, fraseNueva) {
  let dek;
  try {
    dek = fraseActual
      ? await desenvolver(cabecera.frase, fraseActual, true)
      : await desenvolver(cabecera.recuperacion, normalizarClave(clave), true);
    await comprobar(dek, cabecera);
  } catch {
    throw new Error('La frase o clave actual no es correcta.');
  }
  return { ...cabecera, frase: await envolver(dek, fraseNueva, cabecera.frase.iteraciones) };
}

// Cifra un objeto JSON. Resultado: texto { v, iv, datos } (base64).
export async function cifrar(llave, objeto) {
  const iv = aleatorio(12);
  const datos = await sutil.encrypt({ name: 'AES-GCM', iv }, llave, enc.encode(JSON.stringify(objeto)));
  return { v: 1, iv: b64.de(iv), datos: b64.de(datos) };
}

export async function descifrar(llave, sobre) {
  const claro = await sutil.decrypt({ name: 'AES-GCM', iv: b64.a(sobre.iv) }, llave, b64.a(sobre.datos));
  return JSON.parse(dec.decode(claro));
}

export async function sha256(texto) {
  const h = await sutil.digest('SHA-256', enc.encode(texto));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
