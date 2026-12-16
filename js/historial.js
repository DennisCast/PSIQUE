// PSIQUE · Expediente longitudinal: lo que se acumula de nota en nota (M09),
// pendientes clínicos (M09.12), vigilancia por medicamento (M07.04) y
// resumen longitudinal (M04.06). Un archivo cifrado por paciente.
import * as K from './catalogos.js';
import { hoyISO, aFecha, mesesEntre, fechaCorta } from './fechas.js';
import { esMenor } from './pacientes.js';
import * as H from './nota-hc.js';

export function historialVacio() {
  return {
    inicio: '', estudios: [], escalas: [], pesos: [], tratamientos: [], diagnosticos: [], riesgos: [],
    solicitudes: [], manuales: [], cerrados: [], documentos: [], ultima: null,
  };
}

// Abreviatura con la que se nombra un estudio en el plan y en la solicitud (M03.20).
export function abreviaturaEstudio(e) {
  if (e.tipo === 'Otro') return e.otro || 'Otro';
  const cat = K.ESTUDIOS.find((x) => x[0] === e.tipo);
  return cat ? cat[1] : e.tipo;
}

// Un estudio cuenta como resultado solo si trae algún valor o texto.
const conResultado = (e) => (e.valores ? e.valores.some((v) => v.valor !== '' && v.valor != null) : !!e.texto?.trim());

const sumarMeses = (iso, n) => { const f = aFecha(iso); f.setMonth(f.getMonth() + Number(n)); return hoyISO(f); };
const copia = (x) => JSON.parse(JSON.stringify(x));

// Dosis total al día en mg (para "dosis máxima" del resumen longitudinal).
const FRACCION = { 0: 0, '¼': 0.25, '½': 0.5, 1: 1, '1½': 1.5, 2: 2 };
export function dosisDiaria(m) {
  const c = parseFloat(String(m.concentracion).replace(',', '.')) || 0;
  const tomas = [m.m, m.t, m.n].reduce((s, x) => s + (FRACCION[x] ?? (parseFloat(x) || 0)), 0);
  return +(c * tomas).toFixed(2);
}

// Agrega al historial lo que deja una nota firmada (HC, subsecuente o alta).
export function registrarNota(h, nota, paciente) {
  const d = nota.datos;
  const fecha = d.consulta.fecha;
  const notaId = nota.id;
  h.inicio ||= fecha;
  for (const e of d.estudios || []) if (e.tipo && conResultado(e)) h.estudios.push({ ...copia(e), fecha: e.fecha || fecha, notaId });
  for (const e of d.escalas || []) if (e.escala && e.puntaje !== '') h.escalas.push({ ...copia(e), fecha: e.fecha || fecha, notaId });
  const peso = d.ef?.peso;
  if (peso) h.pesos.push({ fecha, peso, notaId });
  const meds = (d.analisis?.meds || []).filter((m) => m.generico);
  if (d.analisis) h.tratamientos.push({ fecha, notaId, meds: copia(meds) });
  if (d.diagnosticos) h.diagnosticos.push({ fecha, notaId, dx: nota.tipo === 'Historia clínica' ? H.diagnosticosResueltos(d) : copia(d.diagnosticos) });
  if (d.riesgo?.nivel) h.riesgos.push({ fecha, nivel: d.riesgo.nivel, notaId });
  const md = d.analisis?.medidas;
  if (md?.estudios) {
    const sol = nota.tipo === 'Historia clínica' ? H.estudiosSolicitados(d, paciente) : md.estudiosLista || [];
    if (sol.length) h.solicitudes.push({ fecha, estudios: [...sol], notaId });
  }
  const ant = h.ultima || {};
  const esHC = nota.tipo === 'Historia clínica';
  h.ultima = {
    notaId, fecha, tipo: nota.tipo,
    em: d.em ? copia(d.em) : ant.em,
    biotipo: d.ef?.biotipo || ant.biotipo || 'mesomórfico',
    gineco: d.gineco ? copia(d.gineco) : ant.gineco,
    diagnosticos: h.diagnosticos.at(-1)?.dx || ant.diagnosticos,
    meds: d.analisis ? copia(meds.filter((m) => m.estado !== 'suspende')) : ant.meds || [],
    subjetivo: d.s ? H.sinVacios(d.s.evolucion) : ant.subjetivo || '',
    protectores: (d.riesgo?.protectores ?? d.padecimiento?.protectores ?? ant.protectores ?? '').trim(),
    cohabita: d.presentacion?.cohabita ?? ant.cohabita ?? '',
    alergias: esHC ? H.alergiasTexto(d) : d.presentacion?.alergias ?? ant.alergias ?? '',
    antecedentes: esHC ? H.antecedentesRelevancia(d) : d.presentacion?.antecedentes ?? ant.antecedentes ?? '',
    intentos: esHC ? H.numeroIntentos(d) : ant.intentos || 0,
    tutor: d.consulta.tutor || '',
    proximaCita: d.cierre?.proximaCita || '',
    motivoInicial: esHC ? H.cita(d.motivo.paciente, 'paciente') : ant.motivoInicial || '',
  };
  return h;
}

// Medicamentos que el paciente toma ahora, con su fecha de inicio (para vigilancia).
export function medsActuales(h) {
  const actuales = h.ultima?.meds || [];
  return actuales.map((m) => {
    let inicio = h.ultima.fecha;
    for (let i = h.tratamientos.length - 1; i >= 0; i--) {
      if (h.tratamientos[i].meds.some((x) => x.generico === m.generico && x.estado !== 'suspende')) inicio = h.tratamientos[i].fecha;
      else break;
    }
    return { ...m, inicio };
  });
}

export function grupoDe(generico, catalogo) {
  const c = catalogo.find(([g]) => g.toLowerCase() === (generico || '').toLowerCase());
  return c ? c[4] : '';
}

// M09.12: estudios sin resultado, vigilancia vencida, tutor legal no confirmado y pendientes manuales.
// Devuelve { lista: [{clave, texto, tipo}], proxVence }.
export function pendientes(h, { paciente, reglas = [], catalogo = K.MEDICAMENTOS, hoy = hoyISO() } = {}) {
  const lista = [];
  const cerr = new Set(h.cerrados);
  const ultimoEstudio = (abrev) => h.estudios.filter((e) => abreviaturaEstudio(e) === abrev).map((e) => e.fecha).sort().at(-1) || '';
  for (const s of h.solicitudes) {
    const clave = `sol:${s.notaId}`;
    if (cerr.has(clave)) continue;
    const faltan = s.estudios.filter((a) => ultimoEstudio(a) < s.fecha || !ultimoEstudio(a));
    if (faltan.length) lista.push({ clave, tipo: 'estudios', texto: `Estudios solicitados el ${fechaCorta(s.fecha)} sin resultado: ${faltan.join(', ')}` });
  }
  let proxVence = '';
  const meds = medsActuales(h);
  for (const r of reglas) {
    const m = meds.find((x) => x.generico.toLowerCase() === r.med.toLowerCase() || grupoDe(x.generico, catalogo) === r.med);
    if (!m || !(Number(r.meses) > 0)) continue;
    for (const v of r.vigilar) {
      const ultimo = v === 'Peso' ? h.pesos.map((p) => p.fecha).sort().at(-1) || '' : ultimoEstudio(v);
      const ref = ultimo > m.inicio ? ultimo : m.inicio;
      const vence = sumarMeses(ref, r.meses);
      const clave = `vig:${m.generico}:${v}:${vence}`;
      if (vence <= hoy) { if (!cerr.has(clave)) lista.push({ clave, tipo: 'vigilancia', texto: `Toca vigilancia de ${v === 'Peso' ? 'peso' : v} por ${m.generico.toLowerCase()} (cada ${r.meses} meses)` }); }
      else if (!proxVence || vence < proxVence) proxVence = vence;
    }
  }
  if (paciente && esMenor(paciente, hoy) && h.ultima && h.ultima.tutor !== 'Sí' && !cerr.has('tutor')) {
    lista.push({ clave: 'tutor', tipo: 'tutor', texto: 'Tutor legal no confirmado en la última consulta' });
  }
  for (const x of h.manuales) if (!x.cerrado) lista.push({ clave: `man:${x.id}`, tipo: 'manual', texto: x.texto });
  return { lista, proxVence };
}

// M04.06 Resumen longitudinal (solo para Dennis; no entra a la nota).
export function resumenLongitudinal(h) {
  const meds = new Map();
  for (const t of h.tratamientos) {
    const vistos = new Set();
    for (const m of t.meds) {
      vistos.add(m.generico);
      const r = meds.get(m.generico) || { generico: m.generico, inicio: t.fecha, fin: '', max: 0, unidad: m.unidad || 'mg', actual: '', motivos: [] };
      if (r.fin) { r.fin = ''; r.motivos.push(`${fechaCorta(t.fecha)}: se reinicia`); }
      r.max = Math.max(r.max, dosisDiaria(m));
      r.actual = H.textoMedicamento(m, { conEstado: false });
      if (m.motivoCambio?.trim()) r.motivos.push(`${fechaCorta(t.fecha)}: ${m.estado}, ${H.sinPunto(m.motivoCambio)}`);
      else if (['aumenta', 'disminuye'].includes(m.estado)) r.motivos.push(`${fechaCorta(t.fecha)}: ${m.estado}`);
      if (m.estado === 'suspende') r.fin = t.fecha;
      meds.set(m.generico, r);
    }
    // Lo que ya no aparece en una nota posterior se considera suspendido en esa fecha.
    for (const r of meds.values()) if (!vistos.has(r.generico) && !r.fin) r.fin = t.fecha;
  }
  const dx = [];
  let previo = '';
  for (const d of h.diagnosticos) {
    const t = H.lineasDiagnosticos(d.dx).slice(1).join(' ');
    if (t !== previo) dx.push({ fecha: d.fecha, texto: t, cambio: !!previo });
    previo = t;
  }
  const escalas = {};
  for (const e of [...h.escalas].sort((a, b) => a.fecha.localeCompare(b.fecha))) (escalas[e.escala] ||= []).push(e);
  return {
    tratamientos: [...meds.values()],
    diagnosticos: dx,
    riesgos: [...h.riesgos].sort((a, b) => a.fecha.localeCompare(b.fecha)),
    estudios: H.textoEstudios(h.estudios),
    escalas,
    pesos: [...h.pesos].sort((a, b) => a.fecha.localeCompare(b.fecha)),
  };
}

// Clinimetría acumulada (M04.03.C04): "PHQ-9: 16 (17/11/2026) · 9 (15/12/2026)."
export function textoClinimetria(escalas) {
  const g = {};
  for (const e of [...escalas].sort((a, b) => a.fecha.localeCompare(b.fecha))) (g[e.escala] ||= []).push(`${e.puntaje} (${fechaCorta(e.fecha)})`);
  return Object.entries(g).map(([k, xs]) => `${k}: ${xs.join(' · ')}.`).join(' ');
}

export class Historial {
  constructor(boveda, pacientes, notas) {
    this.boveda = boveda;
    this.pacientes = pacientes;
    this.notas = notas;
  }

  // Si no existe (expedientes de E3), se reconstruye con las notas firmadas.
  async obtener(pacienteId, paciente) {
    paciente ||= await this.pacientes.obtener(pacienteId);
    const h = await this.boveda.cargar('historial', pacienteId);
    if (h) return { ...historialVacio(), ...h };
    const nuevo = historialVacio();
    const firmadas = this.notas.dePaciente(pacienteId).filter((n) => n.estado === 'Firmada').reverse();
    for (const r of firmadas) {
      const nota = await this.notas.obtener(r.id);
      if (nota) registrarNota(nuevo, nota, paciente);
    }
    return nuevo;
  }

  // Guarda y deja en el índice de pacientes cuántos pendientes hay (para Inicio sin abrir expedientes).
  async guardar(pacienteId, h, { paciente, reglas, catalogo } = {}) {
    const ok = await this.boveda.guardar('historial', pacienteId, h);
    if (paciente) {
      const { lista, proxVence } = pendientes(h, { paciente, reglas, catalogo });
      await this.pacientes.ponerPendientes(pacienteId, lista.length, proxVence);
    }
    return ok;
  }
}
