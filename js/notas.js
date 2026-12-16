// PSIQUE · M10 Gestión de notas: borrador → firmada (no editable), adendas,
// orden cronológico y seguimientos de "próxima cita" (M12.06).
import { hcVacia, generarHC, aTexto, revisarHC } from './nota-hc.js';
import { hoyISO } from './fechas.js';

export class Notas {
  constructor(boveda, pacientes, agenda) {
    this.boveda = boveda;
    this.pacientes = pacientes;
    this.agenda = agenda;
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

  async crearHC(paciente, { cita = null, fecha = hoyISO() } = {}) {
    const ahora = new Date().toISOString();
    const numero = this.siguienteNumero(paciente.id);
    const nota = {
      id: globalThis.crypto.randomUUID(), pacienteId: paciente.id, tipo: 'Historia clínica', estado: 'Borrador',
      datos: hcVacia(paciente, { fecha: cita?.fecha || fecha, cita, numero }), adendas: [], creada: ahora, modificada: ahora,
    };
    await this.boveda.guardar('nota', nota.id, nota);
    this.indice.lista.push({ id: nota.id, pacienteId: paciente.id, tipo: nota.tipo, fecha: nota.datos.consulta.fecha, estado: 'Borrador', numero, citaId: cita?.id || '' });
    await this._guardarIndice();
    await this.boveda.registrar('Nota creada (borrador)', this._ref(this.indice.lista.at(-1)));
    return nota;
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
  async firmar(nota, paciente, consultorio) {
    if (nota.estado !== 'Borrador') throw new Error('La nota ya está firmada.');
    const { errores } = revisarHC(nota.datos);
    if (errores.length) return { ok: false, errores };
    const bloques = generarHC(nota.datos, paciente, consultorio);
    const ahora = new Date().toISOString();
    Object.assign(nota, { estado: 'Firmada', firmada: ahora, modificada: ahora, bloques, texto: aTexto(bloques), firmaImagen: consultorio.profesional.firma || '' });
    let ok = await this.boveda.guardar('nota', nota.id, nota);
    const r = this.indice.lista.find((x) => x.id === nota.id);
    Object.assign(r, { estado: 'Firmada', firmada: ahora });
    const co = nota.datos.consulta;
    if (nota.datos.cierre.proximaCita) {
      this.indice.seguimientos.push({ id: globalThis.crypto.randomUUID(), pacienteId: nota.pacienteId, fecha: nota.datos.cierre.proximaCita, notaId: nota.id, estado: 'Pendiente' });
    }
    ok = (await this._guardarIndice()) && ok;
    await this.boveda.registrar('Nota firmada', this._ref(r));
    ok = (await this.pacientes.marcarConsulta(nota.pacienteId, co.fecha)) && ok;
    if (paciente.estado !== 'Activo') await this.pacientes.actualizar(paciente.id, { estado: 'Activo' }, 'Expediente reactivado por nueva consulta'); // M02.05.R01
    const c = co.citaId && this.agenda.buscar(co.citaId);
    if (c && ['Programada', 'Confirmada'].includes(c.estado)) await this.agenda.cambiarEstado(c.id, 'Atendida');
    return { ok: true, guardado: ok };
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
