// PSIQUE · Bóveda: une cifrado, almacenamiento, bitácora (M18.05) y
// la cola de guardado sin conexión (D3: requiere internet; lo no guardado
// se conserva solo en memoria y se reintenta al volver la conexión).
import * as cr from './cripto.js';
import * as disp from './dispositivo.js';

const CABECERA = 'boveda.json';

export class Boveda {
  constructor(almacen) {
    this.almacen = almacen;
    this.llave = null;
    this.cabecera = null;
    this.cola = new Map(); // nombre → texto cifrado aún no guardado
    this.alCambiarCola = () => {};
    this.usuario = 'Titular';
    this._bit = null; // { mes, entradas }
    this._candado = Promise.resolve();
  }

  // Serializa escrituras para que la bitácora no pierda entradas.
  _enFila(fn) {
    const p = this._candado.then(fn, fn);
    this._candado = p.catch(() => {});
    return p;
  }

  async existe() {
    return (await this.almacen.leer(CABECERA)) !== null;
  }

  async crear(frase, iteraciones) {
    if (await this.existe()) throw new Error('Ya existe una bóveda en este almacenamiento.');
    const { cabecera, llave, clave } = await cr.crearBoveda(frase, iteraciones);
    await this.almacen.escribir(CABECERA, JSON.stringify(cabecera));
    this.cabecera = cabecera;
    this.llave = llave;
    await this.registrar('Bóveda creada', 'sistema');
    return clave;
  }

  async _leerCabecera() {
    const t = await this.almacen.leer(CABECERA);
    if (!t) throw new Error('No hay bóveda creada.');
    this.cabecera = JSON.parse(t);
  }

  async abrirConFrase(frase) {
    await this._leerCabecera();
    this.llave = await cr.abrirConFrase(this.cabecera, frase);
    await this.registrar('Expedientes abiertos con frase maestra', 'sistema');
  }

  async abrirConClave(clave) {
    await this._leerCabecera();
    this.llave = await cr.abrirConClave(this.cabecera, clave);
    await this.registrar('Expedientes abiertos con clave de recuperación', 'sistema');
  }

  // ---- Recordar en este dispositivo ----
  // Identificador único de la bóveda (el vector aleatorio de su verificador).
  get id() {
    return this.cabecera?.verificador?.iv || null;
  }

  async recordarAqui() {
    this._exigir();
    await disp.recordar(this.id, this.llave);
  }

  async olvidarAqui() {
    if (!this.cabecera) await this._leerCabecera();
    await disp.olvidar(this.id);
  }

  async recordadaAqui() {
    if (!this.cabecera) await this._leerCabecera();
    return !!(await disp.recuperar(this.id));
  }

  // Abre sin frase si este dispositivo la recuerda. Devuelve true o false.
  async abrirConDispositivo() {
    await this._leerCabecera();
    const llave = await disp.recuperar(this.id);
    if (!llave) return false;
    try {
      await cr.comprobar(llave, this.cabecera);
    } catch {
      await disp.olvidar(this.id);
      return false;
    }
    this.llave = llave;
    await this.registrar('Expedientes abiertos en dispositivo recordado', 'sistema');
    return true;
  }

  async cambiarFrase(actual, nueva) {
    const nuevaCab = await cr.cambiarFrase(this.cabecera, actual, nueva);
    await this.almacen.escribir(CABECERA, JSON.stringify(nuevaCab));
    this.cabecera = nuevaCab;
    await this.registrar('Frase maestra cambiada', 'sistema');
  }

  bloquear() {
    this.llave = null;
    this._bit = null;
  }

  get abierta() {
    return !!this.llave;
  }

  _exigir() {
    if (!this.llave) throw new Error('Los expedientes están cerrados.');
  }

  async _escribir(nombre, texto) {
    try {
      await this.almacen.escribir(nombre, texto);
      this.cola.delete(nombre);
      this.alCambiarCola(this.cola.size);
      return true;
    } catch {
      this.cola.set(nombre, texto);
      this.alCambiarCola(this.cola.size);
      return false;
    }
  }

  async reintentar() {
    for (const [nombre, texto] of [...this.cola]) {
      if (!(await this._escribir(nombre, texto))) return false;
    }
    return true;
  }

  async guardar(tipo, id, objeto) {
    this._exigir();
    const nombre = `${tipo}-${id}.psq`;
    const texto = JSON.stringify(await cr.cifrar(this.llave, objeto));
    return this._escribir(nombre, texto);
  }

  async cargar(tipo, id) {
    this._exigir();
    const nombre = `${tipo}-${id}.psq`;
    const t = this.cola.get(nombre) ?? (await this.almacen.leer(nombre));
    return t ? cr.descifrar(this.llave, JSON.parse(t)) : null;
  }

  async ids(tipo) {
    const pre = `${tipo}-`;
    const nombres = new Set([...(await this.almacen.listar(pre)), ...[...this.cola.keys()].filter((n) => n.startsWith(pre))]);
    return [...nombres].map((n) => n.slice(pre.length, -4)).sort();
  }

  // ---- Bitácora (M18.05): quién, cuándo, qué. Encadenada con SHA-256
  // para detectar si una entrada fue alterada o borrada.
  async _cargarMes(mes) {
    const datos = await this.cargar('bitacora', mes);
    return datos ? datos.entradas : [];
  }

  async _ultimoMes() {
    const meses = await this.ids('bitacora');
    return meses.length ? meses[meses.length - 1] : null;
  }

  registrar(accion, objeto, detalle = '') {
    return this._enFila(async () => {
      this._exigir();
      const ahora = new Date();
      const mes = ahora.toISOString().slice(0, 7);
      if (!this._bit) {
        const ultimo = await this._ultimoMes();
        this._bit = ultimo ? { mes: ultimo, entradas: await this._cargarMes(ultimo) } : { mes, entradas: [] };
      }
      const previa = this._bit.entradas[this._bit.entradas.length - 1];
      let previo = previa ? previa.hash : '0';
      let n = previa ? previa.n + 1 : 1;
      if (this._bit.mes !== mes) this._bit = { mes, entradas: [] };
      const entrada = { n, fecha: ahora.toISOString(), usuario: this.usuario, accion, objeto, detalle, previo };
      entrada.hash = await cr.sha256(JSON.stringify(entrada));
      this._bit.entradas.push(entrada);
      await this.guardar('bitacora', mes, { mes, entradas: this._bit.entradas });
      return entrada;
    });
  }

  async leerBitacora() {
    this._exigir();
    const todas = [];
    for (const mes of await this.ids('bitacora')) todas.push(...(await this._cargarMes(mes)));
    return todas;
  }

  // Devuelve { integra, problema } revisando la cadena completa.
  async verificarBitacora() {
    const todas = await this.leerBitacora();
    let previo = '0';
    for (let i = 0; i < todas.length; i++) {
      const { hash, ...resto } = todas[i];
      if (resto.n !== i + 1) return { integra: false, problema: `Falta o sobra la entrada ${i + 1}.` };
      if (resto.previo !== previo) return { integra: false, problema: `La entrada ${resto.n} no enlaza con la anterior.` };
      if ((await cr.sha256(JSON.stringify(resto))) !== hash) return { integra: false, problema: `La entrada ${resto.n} fue modificada.` };
      previo = hash;
    }
    return { integra: true, total: todas.length };
  }
}
