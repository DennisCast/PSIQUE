// PSIQUE · M02 Pacientes y expedientes clínicos (lógica, sin pantallas).
import { edad, hoyISO, mesesEntre } from './fechas.js';

export const SEXOS = ['Hombre', 'Mujer', 'Intersexual'];
export const GENEROS = ['Masculino', 'Femenino', 'No binario', 'Mujer trans', 'Hombre trans', 'Otro'];
export const ESCOLARIDAD = ['Sin escolaridad', 'Primaria', 'Secundaria', 'Preparatoria o bachillerato', 'Carrera técnica', 'Licenciatura', 'Posgrado'];
export const ESCOLARIDAD_ESTADO = ['Concluida', 'Trunca', 'En curso'];
export const ESTADO_CIVIL = ['Soltero(a)', 'Casado(a)', 'Unión libre', 'Separado(a)', 'Divorciado(a)', 'Viudo(a)'];
export const DERECHOHABIENCIA = ['IMSS', 'ISSSTE', 'IMSS-Bienestar', 'PEMEX', 'SEDENA o SEMAR', 'Seguro privado', 'Ninguna', 'Otra'];
export const MOTIVOS_FIN = ['Alta clínica', 'Decisión del paciente', 'Referido a otro servicio', 'Fallecimiento', 'Otro'];
export const PRIMER_EXPEDIENTE = 100; // M02.07.C02

export function pacienteVacio() {
  return {
    nombre: '', apellido1: '', apellido2: '', preferido: '', nacimiento: '', sexo: '', genero: '', generoOtro: '', curp: '',
    incorporacion: '',
    contacto: { tel1: '', tel2: '', correo: '', residencia: '', origen: '', emergencia: [] },
    socio: { escolaridad: '', escolaridadEstado: '', ocupacion: '', estadoCivil: '', religion: '', derechohabiencia: '', derechohabienciaOtra: '' },
    estado: 'Activo', motivoFin: '', motivoFinOtro: '',
  };
}

export const nombreCompleto = (p) => [p.nombre, p.apellido1, p.apellido2].filter(Boolean).join(' ');

// Campos sin los cuales no se puede crear el registro (M02.01 "Si falta").
export function errores(p) {
  const e = [];
  if (!p.nombre?.trim()) e.push('Falta el nombre.');
  if (!p.apellido1?.trim()) e.push('Falta el primer apellido.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.nacimiento || '')) e.push('Falta la fecha de nacimiento.');
  else if (p.nacimiento > hoyISO()) e.push('La fecha de nacimiento no puede ser futura.');
  if (!SEXOS.includes(p.sexo)) e.push('Falta el sexo.');
  if (p.curp && !/^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d$/.test(p.curp)) e.push('La CURP no tiene el formato de 18 caracteres.');
  return e;
}

// Obligatorios que no impiden guardar: se muestran como pendientes de completar.
export function faltantes(p) {
  const f = [];
  const c = p.contacto, s = p.socio;
  if (!c.tel1) f.push('Teléfono principal');
  if (!c.residencia) f.push('Lugar de residencia');
  if (!c.origen) f.push('Lugar de origen');
  if (!c.emergencia.length) f.push('Contacto de emergencia (recomendado)');
  if (!s.escolaridad) f.push('Escolaridad');
  else if (s.escolaridad !== 'Sin escolaridad' && !s.escolaridadEstado) f.push('Estado de la escolaridad');
  if (!s.ocupacion) f.push('Ocupación actual');
  if (!s.estadoCivil) f.push('Estado civil');
  return f;
}

// M02.01.R03: "Paciente mujer, género femenino, de 34 años…"
export function fraseIdentificacion(p, fecha = hoyISO()) {
  const sexo = p.sexo.toLowerCase();
  const genero = p.genero === 'Otro' ? p.generoOtro : p.genero;
  const años = edad(p.nacimiento, fecha);
  return genero ? `Paciente ${sexo}, género ${genero.toLowerCase()}, de ${años} años` : `Paciente ${sexo} de ${años} años`;
}

export const esMenor = (p, fecha = hoyISO()) => edad(p.nacimiento, fecha) < 18;

const normal = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export class Pacientes {
  constructor(boveda) {
    this.boveda = boveda;
    this.indice = null; // { siguiente, lista: [ { id, expediente, nombre, apellido1, apellido2, nacimiento, sexo, estado, ultimaConsulta } ] }
  }

  async cargar() {
    this.indice = (await this.boveda.cargar('indice', 'pacientes')) || { siguiente: PRIMER_EXPEDIENTE, lista: [] };
    return this.indice;
  }

  async _guardarIndice() {
    return this.boveda.guardar('indice', 'pacientes', this.indice);
  }

  _resumen(p) {
    const { id, expediente, nombre, apellido1, apellido2, nacimiento, sexo, estado, incorporacion } = p;
    const previo = this.indice.lista.find((x) => x.id === id);
    return { id, expediente, nombre, apellido1, apellido2, nacimiento, sexo, estado, incorporacion, ultimaConsulta: previo?.ultimaConsulta || '', pendientes: previo?.pendientes || 0, vence: previo?.vence || '' };
  }

  async registrar(datos) {
    const e = errores(datos);
    if (e.length) throw new Error(e.join(' '));
    const ahora = new Date().toISOString();
    const p = {
      ...pacienteVacio(), ...datos,
      id: globalThis.crypto.randomUUID(),
      expediente: this.indice.siguiente,
      incorporacion: datos.incorporacion || hoyISO(),
      estado: 'Activo',
      creado: ahora, modificado: ahora,
    };
    this.indice.siguiente += 1; // M02.07.R02: nunca se reutiliza
    const ok1 = await this.boveda.guardar('paciente', p.id, p);
    this.indice.lista.push(this._resumen(p));
    const ok2 = await this._guardarIndice();
    await this.boveda.registrar('Paciente registrado', `expediente ${p.expediente}`);
    return { paciente: p, guardado: ok1 && ok2 };
  }

  async obtener(id) {
    return this.boveda.cargar('paciente', id);
  }

  async actualizar(id, cambios, accion = 'Datos del paciente actualizados') {
    const p = await this.obtener(id);
    if (!p) throw new Error('No se encontró el paciente.');
    const nuevo = { ...p, ...cambios, id: p.id, expediente: p.expediente, creado: p.creado, modificado: new Date().toISOString() };
    const e = errores(nuevo);
    if (e.length) throw new Error(e.join(' '));
    if (nuevo.estado === 'Activo') { nuevo.motivoFin = ''; nuevo.motivoFinOtro = ''; } // M02.05.R01
    const ok1 = await this.boveda.guardar('paciente', id, nuevo);
    const i = this.indice.lista.findIndex((x) => x.id === id);
    this.indice.lista[i] = this._resumen(nuevo);
    const ok2 = await this._guardarIndice();
    await this.boveda.registrar(accion, `expediente ${p.expediente}`);
    return { paciente: nuevo, guardado: ok1 && ok2 };
  }

  // Se llama cuando una cita queda "atendida" (y en E3/E4 al firmar notas).
  async marcarConsulta(id, fecha) {
    const r = this.indice.lista.find((x) => x.id === id);
    if (!r || (r.ultimaConsulta && r.ultimaConsulta >= fecha)) return true;
    r.ultimaConsulta = fecha;
    return this._guardarIndice();
  }

  // M09.12: caché de pendientes por paciente (el detalle vive en su historial).
  async ponerPendientes(id, n, vence) {
    const r = this.indice.lista.find((x) => x.id === id);
    if (!r || (r.pendientes === n && r.vence === vence)) return true;
    Object.assign(r, { pendientes: n, vence });
    return this._guardarIndice();
  }

  conPendientes(hoy = hoyISO()) {
    return this.indice.lista.filter((r) => r.estado === 'Activo' && (r.pendientes > 0 || (r.vence && r.vence <= hoy)));
  }

  resumen(id) {
    return this.indice.lista.find((x) => x.id === id);
  }

  // M02.07.R01: solo por nombre/apellidos y número de expediente.
  buscar(texto) {
    const t = normal(texto);
    const lista = [...this.indice.lista].sort((a, b) => b.expediente - a.expediente);
    if (!t) return lista;
    const palabras = t.split(/\s+/);
    return lista.filter((r) => {
      if (/^\d+$/.test(t)) return String(r.expediente) === t;
      const n = normal(nombreCompleto(r));
      return palabras.every((w) => n.includes(w));
    });
  }

  // M02.05.C03: 6 meses sin consulta y sin finalización. Alerta, no estado.
  sinConsultaReciente(hoy = hoyISO()) {
    return this.indice.lista.filter((r) => r.estado === 'Activo' && mesesEntre(r.ultimaConsulta || r.incorporacion, hoy) >= 6);
  }
}
