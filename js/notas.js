// PSIQUE · M10 Gestión de notas: borrador → firmada (no editable), adendas,
// orden cronológico y seguimientos de "próxima cita" (M12.06).
import { hcVacia, aTexto } from './nota-hc.js';
import { subVacia } from './nota-sub.js';
import { altaVacia } from './nota-alta.js';
import { MODELOS } from './modelos.js';
import { registrarNota } from './historial.js';
import { hoyISO } from './fechas.js';

export class Notas {
  constructor(boveda, pacientes, agenda) {
    this.boveda = boveda;
    this.pacientes = pacientes;
    this.agenda = agenda;
    this.historial = null; // se asigna después (historial.js)
    this.indice = null; // { lista: [ {id, pacienteId, tipo, fecha, estado, numero, citaId} ], seguimientos: [] }
  }

  async cargar() {
    this.indice = (await this.boveda.cargar('indice', 'notas')) || { lista: [], seguimientos: [] };
    this.indice.seguimientos ||= [];
  }

  _guardarIndice() {
    return this.boveda.guardar('indice', 'notas', this.indice);
  }

  _ref(n) {
    const r = this.pacientes.resumen(n.pacienteId);
    return `expediente ${r ? r.expediente : '?'} · ${n.tipo} · ${n.fecha}`;
  }

  // M10.05: más reciente primero.
  dePaciente(pacienteId) {
    return this.indice.lista.filter((n) => n.pacienteId === pacienteId && n.estado !== 'Descartada')
      .sort((a, b) => (b.fecha + (b.firmada || '')).localeCompare(a.fecha + (a.firmada || '')));
  }

  borradorDeCita(citaId) {
    return this.indice.lista.find((n) => n.citaId && n.citaId === citaId && n.estado === 'Borrador');
  }

  // M02.07.C03: consecutivo por paciente; primera vez = 1.
  siguienteNumero(pacienteId) {
    return this.indice.lista.filter((n) => n.pacienteId === pacienteId && n.estado !== 'Descartada').length + 1;
  }

  async _crear(paciente, tipo, datos, cita) {
    const ahora = new Date().toISOString();
    const nota = { id: globalThis.crypto.randomUUID(), pacienteId: paciente.id, tipo, estado: 'Borrador', datos, adendas: [], creada: ahora, modificada: ahora };
    await this.boveda.guardar('nota', nota.id, nota);
    this.indice.lista.push({ id: nota.id, pacienteId: paciente.id, tipo, fecha: datos.consulta.fecha, estado: 'Borrador', numero: datos.consulta.numero, citaId: cita?.id || '' });
    await this._guardarIndice();
    await this.boveda.registrar('Nota creada (borrador)', this._ref(this.indice.lista.at(-1)));
    return nota;
  }

  crearHC(paciente, { cita = null, fecha = hoyISO() } = {}) {
    return this._crear(paciente, 'Historia clínica', hcVacia(paciente, { fecha: cita?.fecha || fecha, cita, numero: this.siguienteNumero(paciente.id) }), cita);
  }

  // M04: se precarga con el historial del paciente.
  async crearSub(paciente, { cita = null, fecha = hoyISO() } = {}) {
    const h = await this.historial.obtener(paciente.id, paciente);
    return this._crear(paciente, 'Nota subsecuente', subVacia(paciente, h, { fecha: cita?.fecha || fecha, cita, numero: this.siguienteNumero(paciente.id) }), cita);
  }

  // M11.15: nota de alta o finalización.
  async crearAlta(paciente, { fecha = hoyISO() } = {}) {
    const h = await this.historial.obtener(paciente.id, paciente);
    const consultas = this.dePaciente(paciente.id).filter((n) => n.estado === 'Firmada' && n.tipo !== 'Nota de alta').length;
    return this._crear(paciente, 'Nota de alta', altaVacia(paciente, h, { fecha, numero: this.siguienteNumero(paciente.id), consultas }), null);
  }

  obtener(id) {
    return this.boveda.cargar('nota', id);
  }

  async guardarBorrador(nota) {
    if (nota.estado !== 'Borrador') throw new Error('Una nota firmada no se edita; use una adenda.');
    nota.modificada = new Date().toISOString();
    const ok = await this.boveda.guardar('nota', nota.id, nota);
    const r = this.indice.lista.find((x) => x.id === nota.id);
    if (r.fecha !== nota.datos.consulta.fecha) { r.fecha = nota.datos.consulta.fecha; await this._guardarIndice(); }
    return ok;
  }

  async descartar(nota) {
    if (nota.estado !== 'Borrador') throw new Error('Solo se descartan borradores.');
    nota.estado = 'Descartada';
    await this.boveda.guardar('nota', nota.id, nota);
    const r = this.indice.lista.find((x) => x.id === nota.id);
    r.estado = 'Descartada';
    await this._guardarIndice();
    await this.boveda.registrar('Borrador descartado', this._ref(r));
  }

  // M10.02: al firmar se congela el texto. Devuelve { ok, errores }.
  // opciones: { reglas, catalogo } para recalcular pendientes (M09.12, M07.04).
  async firmar(nota, paciente, consultorio, opciones = {}) {
    if (nota.estado !== 'Borrador') throw new Error('La nota ya está firmada.');
    const M = MODELOS[nota.tipo];
    const { errores } = M.revisar(nota.datos);
    if (errores.length) return { ok: false, errores };
    const h = this.historial ? await this.historial.obtener(nota.pacienteId, paciente) : null;
    const bloques = M.generar(nota.datos, paciente, consultorio);
    const ahora = new Date().toISOString();
    Object.assign(nota, { estado: 'Firmada', firmada: ahora, modificada: ahora, bloques, texto: aTexto(bloques), firmaImagen: consultorio.profesional.firma || '' });
    let ok = await this.boveda.guardar('nota', nota.id, nota);
    const d = nota.datos, co = d.consulta;
    const r = this.indice.lista.find((x) => x.id === nota.id);
    // Datos mínimos para estadísticas (M15) sin abrir cada nota.
    Object.assign(r, {
      estado: 'Firmada', firmada: ahora, modalidad: co.modalidad || '', riesgo: d.riesgo?.nivel || '',
      dx: (d.diagnosticos?.psiquiatricos || []).map((x) => (x.texto || '').trim().toLowerCase()).filter(Boolean),
    });
    if (d.cierre?.proximaCita) {
      this.indice.seguimientos.push({ id: globalThis.crypto.randomUUID(), pacienteId: nota.pacienteId, fecha: d.cierre.proximaCita, notaId: nota.id, estado: 'Pendiente' });
    }
    ok = (await this._guardarIndice()) && ok;
    await this.boveda.registrar('Nota firmada', this._ref(r));
    if (h) {
      registrarNota(h, nota, paciente);
      ok = (await this.historial.guardar(nota.pacienteId, h, { paciente, ...opciones })) && ok;
    }
    if (nota.tipo === 'Nota de alta') {
      // M11.15: al firmarse, el expediente pasa a "Atención finalizada" con su motivo.
      await this.pacientes.actualizar(paciente.id, { estado: 'Atención finalizada', motivoFin: d.motivo, motivoFinOtro: d.motivoOtro || '' }, 'Atención finalizada por nota de alta');
      this.indice.seguimientos.filter((x) => x.pacienteId === paciente.id && x.estado === 'Pendiente').forEach((x) => (x.estado = 'Cerrado'));
      await this._guardarIndice();
      return { ok: true, guardado: ok };
    }
    ok = (await this.pacientes.marcarConsulta(nota.pacienteId, co.fecha)) && ok;
    if (paciente.estado !== 'Activo') await this.pacientes.actualizar(paciente.id, { estado: 'Activo' }, 'Expediente reactivado por nueva consulta'); // M02.05.R01
    const c = co.citaId && this.agenda.buscar(co.citaId);
    if (c && ['Programada', 'Confirmada'].includes(c.estado)) await this.agenda.cambiarEstado(c.id, 'Atendida');
    return { ok: true, guardado: ok };
  }

  // Notas firmadas antes de E6 no tienen modalidad, riesgo ni diagnósticos en el índice.
  async completarIndice() {
    const faltan = this.indice.lista.filter((r) => r.estado === 'Firmada' && r.modalidad === undefined);
    if (!faltan.length) return true;
    for (const r of faltan) {
      const n = await this.obtener(r.id);
      const d = n?.datos || {};
      Object.assign(r, { modalidad: d.consulta?.modalidad || '', riesgo: d.riesgo?.nivel || '',
        dx: (d.diagnosticos?.psiquiatricos || []).map((x) => (x.texto || '').trim().toLowerCase()).filter(Boolean) });
    }
    return this._guardarIndice();
  }

  // M10: todas las notas en borrador (para no dejar notas sin firmar).
  borradores() {
    return this.indice.lista.filter((n) => n.estado === 'Borrador').sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  // M10.04: corrección con fecha y motivo; lo original se conserva.
  async adenda(nota, motivo, texto) {
    if (nota.estado !== 'Firmada') throw new Error('Las adendas son solo para notas firmadas.');
    if (!motivo.trim() || !texto.trim()) throw new Error('Escriba el motivo y el texto de la adenda.');
    nota.adendas.push({ fecha: new Date().toISOString(), motivo: motivo.trim(), texto: texto.trim() });
    const ok = await this.boveda.guardar('nota', nota.id, nota);
    await this.boveda.registrar('Adenda agregada', this._ref(this.indice.lista.find((x) => x.id === nota.id)), motivo.trim());
    return ok;
  }

  // M12.06: seguimientos pendientes hasta que se agende una cita para el paciente.
  seguimientosPendientes() {
    return this.indice.seguimientos.filter((s) => s.estado === 'Pendiente').sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  async alAgendar(pacienteId) {
    const p = this.indice.seguimientos.filter((s) => s.pacienteId === pacienteId && s.estado === 'Pendiente');
    if (!p.length) return true;
    p.forEach((s) => (s.estado = 'Agendado'));
    return this._guardarIndice();
  }
}
