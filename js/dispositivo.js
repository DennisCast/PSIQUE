// PSIQUE · Recordar en este dispositivo.
// Guarda en el navegador la llave de datos ya abierta, como objeto CryptoKey
// NO extraíble: el navegador la usa para cifrar y descifrar, pero ningún
// programa puede leer sus bytes. Lo que va a Google Drive sigue cifrado.
// Al "olvidar" se borra y vuelve a pedirse la frase maestra.

const BD = 'psique-dispositivo';
const memoria = new Map(); // respaldo si el navegador no tiene IndexedDB (pruebas)

function abrir() {
  if (!globalThis.indexedDB) return Promise.resolve(null);
  return new Promise((ok) => {
    const r = indexedDB.open(BD, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('llaves');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(null);
  });
}

async function tx(modo, fn) {
  const db = await abrir();
  if (!db) { const r = fn(null); return r && r.result; }
  return new Promise((ok, mal) => {
    const t = db.transaction('llaves', modo);
    const r = fn(t.objectStore('llaves'));
    t.oncomplete = () => { db.close(); ok(r && r.result); };
    t.onerror = () => { db.close(); mal(t.error); };
  });
}

export async function recordar(id, llave) {
  if (!id || !llave) return;
  await tx('readwrite', (s) => (s ? s.put(llave, id) : memoria.set(id, llave)));
}

export async function recuperar(id) {
  if (!id) return null;
  const v = await tx('readonly', (s) => (s ? s.get(id) : { result: memoria.get(id) }));
  return v || null;
}

export async function olvidar(id) {
  if (!id) return;
  await tx('readwrite', (s) => (s ? s.delete(id) : memoria.delete(id)));
}
