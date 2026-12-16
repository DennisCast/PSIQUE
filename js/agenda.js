// PSIQUE · M12 Agenda y citas (lógica, sin pantallas).
// Citas guardadas por mes: archivo cifrado agenda-AAAA-MM.
import { aMinutos, diaSemana, fechaLarga, hoyISO } from './fechas.js';

export const MODALIDADES = ['Presencial', 'Videollamada'];
export const TIPOS = ['Primera vez', 'Subsecuente'];
export const ESTADOS = ['Programada', 'Confirmada', 'Atendida', 'Cancelada', 'Inasistencia'];
export const QUIEN_CANCELA = ['Paciente', 'Médica'];
const ACTIVAS = ['Programada', 'Confirmada'];

const mesDe = (fecha) => fecha.slice(0, 7);

export function duracionPorDefecto(tipo, prefs) {
  return tipo === 'Primera vez' ? prefs.duraciones.primeraVez : prefs.duraciones.subsecuente; // M12.02
}

export function erroresCita(c) {
  const e = [];
  if (!c.pacienteId) e.push('Elija el paciente.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fecha || '')) e.push('Falta la fecha.');
  if (!/^\d{2}:\d{2}$/.test(c.hora || '')) e.push('Falta la hora.');
  if (!(c.duracion > 0)) e.push('Falta la duración.');
  if (!MODALIDADES.includes(c.modalidad)) e.push('Elija la modalidad.');
  if (!TIPOS.includes(c.tipo)) e.push('Elija el tipo de consulta.');
  return e;
}

// Avisos que no impiden agendar.
export function avisosCita(c, horario, otras) {
  const a = [];
  const ini = aMinutos(c.hora), fin = ini + c.duracion;
  const h = horario?.[diaSemana(c.fecha)];
  if (h && (!h.activo || ini < aMinutos(h.de) || fin > aMinutos(h.a))) a.push('Queda fuera de su horario de atención.');
  for (const o of otras) {
    if (o.id === c.id || o.fecha !== c.fecha || !ACTIVAS.includes(o.estado)) continue;
    const oi = aMinutos(o.hora), of = oi + o.duracion;
    if (ini < of && oi < fin) a.push(`Se empalma con otra cita a las ${o.hora}.`);
  }
  if (c.fecha < hoyISO()) a.push('La fecha ya pasó.');
  return a;
}

export class Agenda {
  constructor(boveda, pacientes) {
    this.boveda = boveda;
    this.pacientes = pacientes;
    this.meses = new Map(); // 'AAAA-MM' → [citas]
  }

  async cargar() {
    this.meses.clear();
    for (const m of await this.boveda.ids('agenda')) this.meses.set(m, (await this.boveda.cargar('agenda', m)).citas);
  }

  todas() {
    return [...this.meses.values()].flat();
  }

  _guardarMes(mes) {
    return this.boveda.guardar('agenda', mes, { mes, citas: this.meses.get(mes) || [] });
  }

  _ordenar(lista) {
    return lista.sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  }

  delDia(fecha) {
    return this._ordenar((this.meses.get(mesDe(fecha)) || []).filter((c) => c.fecha === fecha));
  }

  entre(desde, hasta) {
    return this._ordenar(this.todas().filter((c) => c.fecha >= desde && c.fecha <= hasta));
  }

  dePaciente(id) {
    return this._ordenar(this.todas().filter((c) => c.pacienteId === id)).reverse();
  }

  buscar(id) {
    return this.todas().find((c) => c.id === id);
  }

  async crear(datos) {
    const e = erroresCita(datos);
    if (e.length) throw new Error(e.join(' '));
    const ahora = new Date().toISOString();
    const c = {
      id: globalThis.crypto.randomUUID(),
      pacienteId: datos.pacienteId, fecha: datos.fecha, hora: datos.hora, duracion: Number(datos.duracion),
      modalidad: datos.modalidad, tipo: datos.tipo, estado: 'Programada',
      cancelaPor: '', motivo: '', historial: [], creado: ahora, modificado: ahora,
    };
    const mes = mesDe(c.fecha);
    this.meses.set(mes, [...(this.meses.get(mes) || []), c]);
    const ok = await this._guardarMes(mes);
    await this.boveda.registrar('Cita agendada', this._ref(c));
    return { cita: c, guardado: ok };
  }

  _ref(c) {
    const r = this.pacientes.resumen(c.pacienteId);
    return `expediente ${r ? r.expediente : '?'} · ${c.fecha} ${c.hora}`;
  }

  // M12.03 y M12.05
  async cambiarEstado(id, estado, { cancelaPor = '', motivo = '' } = {}) {
    if (!ESTADOS.includes(estado)) throw new Error('Estado no válido.');
    const c = this.buscar(id);
    if (!c) throw new Error('No se encontró la cita.');
    if (estado === 'Cancelada' && !QUIEN_CANCELA.includes(cancelaPor)) throw new Error('Indique quién cancela.');
    c.historial.push({ cuando: new Date().toISOString(), cambio: `${c.estado} → ${estado}` });
    c.estado = estado;
    c.cancelaPor = estado === 'Cancelada' ? cancelaPor : '';
    c.motivo = estado === 'Cancelada' ? motivo : '';
    c.modificado = new Date().toISOString();
    let ok = await this._guardarMes(mesDe(c.fecha));
    if (estado === 'Atendida') ok = (await this.pacientes.marcarConsulta(c.pacienteId, c.fecha)) && ok;
    await this.boveda.registrar(`Cita: ${estado.toLowerCase()}`, this._ref(c), estado === 'Cancelada' ? `cancela: ${cancelaPor}` : '');
    return ok;
  }

  // M12.04: cambia la fecha y conserva registro del cambio.
  async reprogramar(id, fecha, hora, motivo = '') {
    const c = this.buscar(id);
    if (!c) throw new Error('No se encontró la cita.');
    if (!ACTIVAS.includes(c.estado)) throw new Error('Solo se reprograman citas programadas o confirmadas.');
    const e = erroresCita({ ...c, fecha, hora });
    if (e.length) throw new Error(e.join(' '));
    const mesViejo = mesDe(c.fecha);
    c.historial.push({ cuando: new Date().toISOString(), cambio: `Reprogramada de ${c.fecha} ${c.hora} a ${fecha} ${hora}`, motivo });
    c.reprogramaciones = (c.reprogramaciones || 0) + 1;
    c.fecha = fecha;
    c.hora = hora;
    c.estado = 'Programada';
    c.modificado = new Date().toISOString();
    const mesNuevo = mesDe(fecha);
    let ok = true;
    if (mesNuevo !== mesViejo) {
      this.meses.set(mesViejo, this.meses.get(mesViejo).filter((x) => x.id !== id));
      this.meses.set(mesNuevo, [...(this.meses.get(mesNuevo) || []), c]);
      ok = await this._guardarMes(mesViejo);
    }
    ok = (await this._guardarMes(mesNuevo)) && ok;
    await this.boveda.registrar('Cita reprogramada', this._ref(c));
    return ok;
  }
}

// M12.07: recordatorio al paciente. Medio propuesto: WhatsApp con mensaje
// prellenado que Dennis envía desde su teléfono (PSIQUE no envía nada solo).
export function textoRecordatorio(c, paciente, consultorio) {
  const quien = paciente.preferido || paciente.nombre;
  const modo = c.modalidad === 'Videollamada' ? 'por videollamada' : 'en el consultorio';
  return `Hola, ${quien}. Le recordamos su cita con ${consultorio.profesional.nombre} el ${fechaLarga(c.fecha)} a las ${c.hora}, ${modo}. Si necesita cancelar o cambiar la cita, avísenos por este medio.`;
}

export function enlaceWhatsApp(telefono, texto) {
  let d = (telefono || '').replace(/\D/g, '');
  if (d.length === 10) d = '52' + d;
  return d ? `https://wa.me/${d}?text=${encodeURIComponent(texto)}` : '';
}
