// PSIQUE · Almacenamiento. Todo lo que llega aquí ya va cifrado,
// salvo la cabecera de la bóveda (que solo contiene llaves envueltas).
// Interfaz común: conectar(), leer(nombre), escribir(nombre, texto), listar(prefijo).

export class AlmacenMemoria {
  constructor() {
    this.archivos = new Map();
    this.descripcion = 'memoria (pruebas)';
    this.falla = false; // para simular falta de internet en pruebas
  }
  async conectar() {}
  async leer(nombre) {
    if (this.falla) throw new Error('Sin conexión');
    return this.archivos.has(nombre) ? this.archivos.get(nombre) : null;
  }
  async escribir(nombre, texto) {
    if (this.falla) throw new Error('Sin conexión');
    this.archivos.set(nombre, texto);
  }
  async listar(prefijo = '') {
    if (this.falla) throw new Error('Sin conexión');
    return [...this.archivos.keys()].filter((n) => n.startsWith(prefijo)).sort();
  }
}

// Modo de prueba: guarda en el navegador (IndexedDB). Solo para datos ficticios.
export class AlmacenLocal {
  constructor() {
    this.descripcion = 'este navegador (modo de prueba, solo datos ficticios)';
  }
  async conectar() {
    try {
      await this._abrir();
    } catch {
      // Navegador sin IndexedDB (p. ej. vista previa): se usa memoria y se pierde al cerrar.
      const m = new AlmacenMemoria();
      Object.assign(this, { leer: m.leer.bind(m), escribir: m.escribir.bind(m), listar: m.listar.bind(m) });
      this.descripcion = 'memoria temporal (modo de prueba; se borra al cerrar)';
    }
  }
  async _abrir() {
    this.db = await new Promise((ok, mal) => {
      const r = indexedDB.open('psique-prueba', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('archivos');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error);
    });
  }
  _tx(modo, fn) {
    return new Promise((ok, mal) => {
      const t = this.db.transaction('archivos', modo);
      const r = fn(t.objectStore('archivos'));
      t.oncomplete = () => ok(r && r.result);
      t.onerror = () => mal(t.error);
    });
  }
  async leer(nombre) {
    const v = await this._tx('readonly', (s) => s.get(nombre));
    return v === undefined ? null : v;
  }
  async escribir(nombre, texto) {
    await this._tx('readwrite', (s) => s.put(texto, nombre));
  }
  async listar(prefijo = '') {
    const ks = await this._tx('readonly', (s) => s.getAllKeys());
    return ks.filter((n) => n.startsWith(prefijo)).sort();
  }
  async borrarTodo() {
    await this._tx('readwrite', (s) => s.clear());
  }
}

// Google Drive de la cuenta médica. Permiso drive.file: la app solo ve
// los archivos que ella misma creó, dentro de la carpeta "PSIQUE".
const API = 'https://www.googleapis.com/drive/v3';
const SUBIDA = 'https://www.googleapis.com/upload/drive/v3';
const ALCANCE = 'https://www.googleapis.com/auth/drive.file';

export class AlmacenDrive {
  constructor(clienteId) {
    this.clienteId = clienteId;
    this.descripcion = 'Google Drive (carpeta PSIQUE)';
    this.token = null;
    this.vence = 0;
    this.carpeta = null;
    this.ids = new Map();
  }

  async _cargarGoogle() {
    if (globalThis.google?.accounts?.oauth2) return;
    await new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.onload = ok;
      s.onerror = () => mal(new Error('No se pudo cargar el inicio de sesión de Google. Revise su conexión.'));
      document.head.appendChild(s);
    });
  }

  async _pedirToken(prompt) {
    await this._cargarGoogle();
    return new Promise((ok, mal) => {
      const cliente = google.accounts.oauth2.initTokenClient({
        client_id: this.clienteId,
        scope: ALCANCE,
        callback: (r) => {
          if (r.error) return mal(new Error('Google no dio permiso: ' + r.error));
          this.token = r.access_token;
          this.vence = Date.now() + (Number(r.expires_in) - 60) * 1000;
          ok();
        },
        error_callback: (e) => mal(new Error('Inicio de sesión cancelado (' + (e.type || 'error') + ').')),
      });
      cliente.requestAccessToken({ prompt });
    });
  }

  async _f(url, opciones = {}, reintento = true) {
    if (!this.token || Date.now() > this.vence) await this._pedirToken('');
    const r = await fetch(url, {
      ...opciones,
      headers: { ...(opciones.headers || {}), Authorization: 'Bearer ' + this.token },
    });
    if (r.status === 401 && reintento) {
      this.token = null;
      return this._f(url, opciones, false);
    }
    if (!r.ok) throw new Error('Google Drive respondió ' + r.status);
    return r;
  }

  async conectar() {
    await this._pedirToken('select_account');
    const q = encodeURIComponent("name='PSIQUE' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    const r = await (await this._f(`${API}/files?q=${q}&fields=files(id)&spaces=drive`)).json();
    if (r.files.length) this.carpeta = r.files[0].id;
    else {
      const c = await this._f(`${API}/files?fields=id`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'PSIQUE', mimeType: 'application/vnd.google-apps.folder' }),
      });
      this.carpeta = (await c.json()).id;
    }
    await this._indexar();
  }

  async _indexar() {
    this.ids.clear();
    let pagina = '';
    do {
      const q = encodeURIComponent(`'${this.carpeta}' in parents and trashed=false`);
      const r = await (
        await this._f(`${API}/files?q=${q}&fields=nextPageToken,files(id,name)&pageSize=1000${pagina ? '&pageToken=' + pagina : ''}`)
      ).json();
      for (const f of r.files) this.ids.set(f.name, f.id);
      pagina = r.nextPageToken || '';
    } while (pagina);
  }

  async leer(nombre) {
    const id = this.ids.get(nombre);
    if (!id) return null;
    return (await this._f(`${API}/files/${id}?alt=media`)).text();
  }

  async escribir(nombre, texto) {
    const id = this.ids.get(nombre);
    if (id) {
      await this._f(`${SUBIDA}/files/${id}?uploadType=media`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: texto,
      });
      return;
    }
    const limite = 'psique' + Math.random().toString(36).slice(2);
    const meta = JSON.stringify({ name: nombre, parents: [this.carpeta], mimeType: 'application/json' });
    const cuerpo =
      `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
      `--${limite}\r\nContent-Type: application/json\r\n\r\n${texto}\r\n--${limite}--`;
    const r = await this._f(`${SUBIDA}/files?uploadType=multipart&fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${limite}` },
      body: cuerpo,
    });
    this.ids.set(nombre, (await r.json()).id);
  }

  async listar(prefijo = '') {
    return [...this.ids.keys()].filter((n) => n.startsWith(prefijo)).sort();
  }
}
