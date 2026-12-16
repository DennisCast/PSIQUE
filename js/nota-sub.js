// PSIQUE · M04 Consulta psiquiátrica subsecuente (PSOAP): modelo y redacción.
import * as K from './catalogos.js';
import { edad, fechaCorta } from './fechas.js';
import { nombreCompleto } from './pacientes.js';
import * as H from './nota-hc.js';
import { textoClinimetria } from './historial.js';

const copia = (x) => JSON.parse(JSON.stringify(x));
const { sinVacios, sinPunto, punto, minus, lista } = H;

// "Soltero(a)" → "soltera" / "soltero"
const generoEC = (v, f) => (v || '').replace(/o\(a\)$/, f ? 'a' : 'o').replace(/\(a\)$/, f ? 'a' : '');

export function emVacio() {
  return {
    expresion: K.EM.expresion[0], psicomotriz: K.EM.psicomotriz[0], contenido: [K.EM.contenido[0]], afecto: K.EM.afecto[0],
    senso: K.EM.senso[0], conciencia: K.EM.conciencia[0], curso: K.EM.curso[0], juicio: K.EM.juicio[0],
    otros: {}, animo: '', manual: false, texto: '',
  };
}

// h = historial del paciente (historial.js). Todo lo previo se copia a "previo"
// para que la nota se redacte igual aunque el historial cambie después.
export function subVacia(paciente, h, { fecha, cita = null, numero = 2 } = {}) {
  const u = h.ultima || {};
  const meds = (u.meds || []).map((m) => ({ ...copia(m), estado: 'continúa', motivoCambio: '' }));
  const em = u.em ? { ...copia(u.em), animo: '' } : emVacio();
  return {
    tipo: 'Nota subsecuente',
    consulta: {
      fecha, horario: cita?.hora || '', citaId: cita?.id || '', numero, modalidad: cita?.modalidad || 'Presencial',
      acompanado: false, parentesco: '', tutor: '', aviso: true, aSolas: false,
    },
    previo: {
      fecha: u.fecha || '', notaId: u.notaId || '', subjetivo: u.subjetivo || '', intentos: u.intentos || 0,
      meds: copia(u.meds || []), estudios: copia(h.estudios || []), escalas: copia(h.escalas || []),
    },
    presentacion: { cohabita: u.cohabita || '', alergias: u.alergias || '', antecedentes: u.antecedentes || '' },
    s: { evolucion: '', apego: meds.length ? 'adecuado' : '', apegoMotivo: '', efectos: 'niega', efectosTexto: '', estresoresTexto: '' },
    padecimiento: { estresores: [], fantasias: false, ideacion: false, intencion: false, plan: false, protectores: u.protectores || '', negativos: [...K.NEGATIVOS] },
    em, emRevisado: false,
    ef: { biotipo: u.biotipo || 'mesomórfico', alteraciones: false, texto: '', peso: '' },
    estudios: [], escalas: [],
    gineco: u.gineco ? copia(u.gineco) : { activo: paciente.sexo === 'Mujer', embarazo: 'No', lactancia: 'No', menarca: '', menopausia: '' },
    diagnosticos: u.diagnosticos ? copia(u.diagnosticos) : { psiquiatricos: [], personalidad: 'aplazado', otraCondicion: 'en estudio', estresores: '', efg: '' },
    riesgo: { excluidos: [], actuales: [], otro: '', protectores: null, nivel: '' }, // nivel nunca precargado (M04.04.C02)
    analisis: {
      texto: '', meds,
      medidas: { educacion: true, efectos: true, alarma: true, estudios: false, estudiosLista: [], extra: [] },
    },
    cierre: { proximaCita: '' },
  };
}

export const estudiosSolicitados = (d) => d.analisis.medidas.estudiosLista || [];

export function factoresRiesgoSub(d) {
  const f = [];
  const n = d.previo.intentos;
  if (n === 1) f.push('intento suicida previo');
  if (n > 1) f.push(`intentos suicidas previos (${n})`);
  const pa = d.padecimiento;
  if (pa.estresores.length) f.push(`estresores ${lista(pa.estresores)}`);
  if (d.s.apego === 'nulo') f.push('nulo apego al tratamiento');
  if (pa.fantasias) f.push('fantasías de muerte');
  if (pa.ideacion) f.push('ideación suicida actual');
  if (pa.intencion) f.push('intención suicida actual');
  if (pa.plan) f.push('plan suicida actual');
  return f;
}

// Borrador del análisis (M04.04.C01): Dennis lo corrige; frases con ___ no entran.
export function borradorSub(d) {
  const ap = d.s.apego ? `con apego ${d.s.apego}` : '';
  const ef = d.s.efectos === 'niega' ? 'sin efectos adversos' : `con efectos adversos (${sinPunto(d.s.efectosTexto) || '___'})`;
  return [
    `Paciente con ___ de la sintomatología respecto a la consulta previa${d.previo.meds.length ? `, ${[ap, ef].filter(Boolean).join(' y ')}` : ''}.`,
    'Persiste ___, por lo que se decide ___.',
  ].join(' ');
}

// ---------- redacción ----------
export function generarSub(d, paciente, consultorio) {
  const B = [];
  const add = (titulo, lineas) => { lineas = lineas.filter((l) => l && l.trim()); if (lineas.length) B.push({ titulo, lineas }); };
  const f = paciente.sexo === 'Mujer';
  const co = d.consulta, c = paciente.contacto, s = paciente.socio, pr = d.presentacion;
  const dato = (et, v) => (v ? `**${et}:** ${sinPunto(v)}.` : '');
  const une = (...xs) => xs.filter(Boolean).join(' ');

  // M04.01 P · Presentación (bloques separados por un renglón)
  B.push({ titulo: 'CONSULTA SUBSECUENTE', lineas: [une(dato('Expediente', String(paciente.expediente)), dato('Fecha de consulta', fechaCorta(co.fecha)),
    d.previo.fecha && dato('Fecha de última consulta', fechaCorta(d.previo.fecha)), dato('CURP', paciente.curp))] });
  const genero = paciente.genero === 'Otro' ? paciente.generoOtro : paciente.genero;
  const esco = s.escolaridad ? [s.escolaridad, s.escolaridad !== 'Sin escolaridad' && s.escolaridadEstado && s.escolaridadEstado !== 'Concluida' ? s.escolaridadEstado : ''].filter(Boolean).join(' ').toLowerCase() : '';
  const der = s.derechohabiencia === 'Otra' ? s.derechohabienciaOtra : s.derechohabiencia;
  add('', [une(dato('Nombre', nombreCompleto(paciente)), dato('Fecha de nacimiento', fechaCorta(paciente.nacimiento)), dato('Edad', `${edad(paciente.nacimiento, co.fecha)} años`),
    dato('Sexo', paciente.sexo.toLowerCase()), dato('Identidad de género', genero && genero.toLowerCase()), dato('Residencia', c.residencia), dato('Origen', c.origen),
    dato('Ocupación', s.ocupacion), dato('Escolaridad', esco), dato('Cohabita con', pr.cohabita), dato('Estado civil', generoEC(s.estadoCivil, f).toLowerCase()),
    dato('Religión', s.religion && minus(s.religion)), dato('Derechohabiencia', der && minus(der)))]);
  add('', [`**Alergias:** ${sinPunto(pr.alergias) || 'negadas'}`]);
  add('', H.lineasDiagnosticos(d.diagnosticos));
  const prev = d.previo.meds.map((m) => minus(H.textoMedicamento(m, { conEstado: false })));
  add('', [`**Tratamiento actual indicado en última consulta:** ${prev.length ? prev.join('; ') : 'sin tratamiento farmacológico'}`]);
  if (pr.antecedentes.trim()) add('', [`**Antecedentes de relevancia:** ${punto(minus(pr.antecedentes.trim()))}`]);
  const cont = [c.tel1 && `teléfono ${c.tel1}`, c.correo && `correo ${c.correo}`].filter(Boolean);
  if (cont.length) add('', [`**Contacto:** ${cont.join(', ')}`]);

  // M04.02 S
  const sv = d.s, pa = d.padecimiento;
  const acude = co.acompanado && co.parentesco ? `Acude en compañía de su ${sinPunto(co.parentesco)}.` : `Acude ${f ? 'sola' : 'solo'}.`;
  const apego = sv.apego ? `Refiere apego ${sv.apego} al tratamiento${sv.apego !== 'adecuado' && sv.apegoMotivo.trim() ? ` debido a ${sinPunto(sv.apegoMotivo)}` : ''}` : '';
  const efectos = d.previo.meds.length || sv.efectos !== 'niega' ? (sv.efectos === 'niega' ? 'niega efectos adversos' : `refiere efectos adversos: ${sinPunto(sv.efectosTexto) || 'no especificados'}`) : '';
  const apegoFrase = apego ? `${apego}${efectos ? `; ${efectos}` : ''}.` : efectos ? `${H.mayus(efectos)}.` : '';
  const estr = pa.estresores.length || sv.estresoresTexto.trim()
    ? `Refiere estresores nuevos${pa.estresores.length ? ` ${lista(pa.estresores)}` : ''}${sv.estresoresTexto.trim() ? `: ${sinPunto(sv.estresoresTexto)}` : ''}.` : '';
  add('SUBJETIVO', [une(acude, sinVacios(sv.evolucion).replace(/\n/g, ' '), apegoFrase, estr, H.espectroSuicida(pa),
    pa.protectores.trim() && `Identifica como factores protectores ${sinPunto(pa.protectores)}.`,
    pa.negativos.length ? `Niega otros síntomas ${lista(pa.negativos)}.` : '')]);

  // M04.03 O
  const pres = co.modalidad === 'Presencial';
  const efTxt = d.ef.alteraciones && d.ef.texto.trim() ? punto(d.ef.texto) : pres ? 'Exploración física sin alteraciones.' : 'Exploración física diferida por modalidad a distancia.';
  const est = H.textoEstudios([...d.previo.estudios, ...d.estudios.map((e) => ({ ...e, fecha: e.fecha || co.fecha }))]);
  const esc = textoClinimetria([...d.previo.escalas, ...d.escalas.filter((e) => e.escala && e.puntaje !== '').map((e) => ({ ...e, fecha: e.fecha || co.fecha }))]);
  add('OBJETIVO', [
    `Examen mental: ${H.examenMental(d, paciente)}`,
    efTxt,
    d.ef.peso && `${pres ? 'Peso' : 'Peso referido'}: ${d.ef.peso} kg.`,
    est.length ? `Estudios: ${est.join(' ')}` : '',
    esc && `Clinimetría: ${esc}`,
  ]);

  // M04.04 Análisis y plan
  const an = d.analisis;
  const fr = H.factoresRiesgo(d, factoresRiesgoSub);
  const riesgo = d.riesgo.nivel ? `${fr.length ? `Factores de riesgo: ${lista(fr)}. ` : ''}Riesgo suicida: ${d.riesgo.nivel}.` : '';
  const plan = [une(sinVacios(an.texto).replace(/\n/g, ' '), riesgo)];
  const meds = an.meds.filter((m) => m.generico);
  if (meds.length) plan.push('Tratamiento farmacológico:', ...meds.map((m) => `• ${H.textoMedicamento(m)}`));
  const md = an.medidas;
  const sol = estudiosSolicitados(d);
  const medidas = [
    md.estudios && sol.length ? `Se solicitan estudios de laboratorio (${sol.join(', ')}).` : '',
    ...K.MEDIDAS_DEFECTO.filter(([k]) => md[k]).map(([, t]) => t),
    ...md.extra.filter((t) => t.trim()).map(punto),
  ].filter(Boolean);
  if (medidas.length) plan.push('Medidas adicionales:', ...medidas.map((t) => `• ${t}`));
  add('ANÁLISIS Y PLAN', plan);

  if (d.cierre.proximaCita) add('PRÓXIMA CITA', [`${fechaCorta(d.cierre.proximaCita)}.`]);
  const pro = consultorio.profesional;
  B.push({ titulo: (pro.nombre || '').toUpperCase(), firma: true, lineas: [
    [`Cédula profesional ${pro.cedula}`, pro.institucion, pro.cedulaEspecialidad && `Cédula de especialidad ${pro.cedulaEspecialidad}`].filter(Boolean).join(' · '),
  ] });
  return B;
}

export function revisarSub(d) {
  const errores = [], avisos = [];
  if (!d.riesgo.nivel) errores.push('Falta el nivel de riesgo suicida (bajo, moderado o alto).');
  if (!sinVacios(d.s.evolucion)) avisos.push('El subjetivo no describe la evolución.');
  if (!d.emRevisado) avisos.push('El examen mental viene de la consulta anterior: confirme que no cambió.');
  if (!d.diagnosticos.psiquiatricos.some((x) => x.texto?.trim())) avisos.push('No hay diagnóstico psiquiátrico.');
  if (!sinVacios(d.analisis.texto)) avisos.push('El análisis está vacío.');
  if (!d.cierre.proximaCita) avisos.push('No hay fecha de próxima cita.');
  if (d.analisis.medidas.estudios && !estudiosSolicitados(d).length) avisos.push('Marcó "se solicitan estudios" pero no eligió cuáles.');
  if (['moderado', 'alto'].includes(d.riesgo.nivel)) avisos.push('Riesgo moderado o alto: considere elaborar el plan de seguridad (Documentos).');
  const vacios = [d.s.evolucion, d.analisis.texto].reduce((n, t) => n + H.cuentaVacios(t), 0);
  if (vacios) avisos.push(`${vacios} frase(s) con espacios vacíos (___) no aparecerán en la nota.`);
  return { errores, avisos };
}
