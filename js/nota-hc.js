// PSIQUE · M03 Historia clínica psiquiátrica de primera vez: modelo y redacción.
// Funciones puras: reciben los datos capturados y devuelven la nota en bloques.
import * as K from './catalogos.js';
import { edad, fechaCorta } from './fechas.js';
import { fraseIdentificacion, nombreCompleto, esMenor } from './pacientes.js';

// ---------- utilidades de redacción ----------
export const VACIO = '___';
// "a, b y c"; "e" antes de palabra que empieza con sonido i ("e ideación").
export const lista = (xs) => {
  if (xs.length <= 1) return xs.join('');
  const ultimo = xs[xs.length - 1];
  return `${xs.slice(0, -1).join(', ')} ${/^(i|hi)(?!e)/i.test(ultimo) ? 'e' : 'y'} ${ultimo}`;
};
export const punto = (t) => { t = (t || '').trim(); return !t ? '' : /[.!?:]$/.test(t) ? t : t + '.'; };
export const sinPunto = (t) => (t || '').trim().replace(/[.\s]+$/, '');
export const minus = (t) => (t && /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
export const mayus = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const fem = (p) => p.sexo === 'Mujer';

// Tipo A (DEC-064): una frase que conserva un espacio vacío no aparece en la nota.
// Respeta líneas numeradas ("1. …").
export function sinVacios(texto) {
  return (texto || '').split('\n').map((linea) => {
    const m = linea.match(/^\s*(\d+\.)\s+(.*)$/);
    const cuerpo = m ? m[2] : linea;
    const frases = cuerpo.split(/(?<=[.!?])\s+/).filter((f) => f.trim() && !f.includes(VACIO));
    const limpio = frases.join(' ').trim();
    return limpio ? (m ? `${m[1]} ${limpio}` : limpio) : '';
  }).filter(Boolean).join('\n');
}
export const cuentaVacios = (texto) => (texto || '').split(/(?<=[.!?])\s+/).filter((f) => f.includes(VACIO)).length;

// Cita literal (M00.06.R09): "texto" (fuente).
export function cita(texto, fuente) {
  const t = sinPunto(texto).replace(/^["“”]+|["“”]+$/g, '');
  return t ? `"${t}" (${fuente}).` : '';
}

// ---------- nota vacía con valores por defecto ----------
export function hcVacia(paciente, { fecha, cita: c = null, numero = 1 } = {}) {
  const modalidad = c?.modalidad || 'Presencial';
  const rubrosApp = Object.fromEntries(K.RUBROS_APP.map(([k]) => [k, []]));
  return {
    tipo: 'Historia clínica de primera vez',
    consulta: {
      fecha, horario: c?.hora || '', citaId: c?.id || '', numero, modalidad,
      fuente: 'Directa', fuenteQuien: '', noConfiable: false, noConfiableMotivo: '',
      acompanante: '', parentesco: '', tutor: '', aviso: true, aSolas: false,
    },
    motivo: { paciente: '', literal: true, informante: '', expectativa: '' },
    heredo: { interrogado: true, medicos: [], psiquiatricos: [], desconoce: [] },
    noPatologicos: Object.fromEntries(K.NO_PATOLOGICOS.map(([k, , plantilla]) => [k, plantilla])),
    patologicos: { interrogado: true, ...rubrosApp },
    gineco: {
      activo: paciente.sexo === 'Mujer', menarca: '', ciclos: '', cada: '', dias: '', fum: '',
      p: '', c: '', a: '', embarazo: 'No', lactancia: 'No', metodo: 'Ninguno', metodoOtro: '', menopausia: '', hormonal: '',
    },
    sustancias: { interrogado: true, lista: [], ampliar: false, riesgos: [], riesgoOtro: '', psicosis: '', tratamiento: [] },
    saludMental: Object.fromEntries(K.SALUD_MENTAL.map(([k, , plantilla]) => [k, { negado: true, texto: plantilla }])),
    perinatales: { interrogado: true, texto: K.PERINATALES_PLANTILLA, concordantes: true, hitos: {}, enuresis: false, enuresisTexto: '' },
    padecimiento: {
      ...Object.fromEntries(K.PADECIMIENTO.map(([k, , plantilla]) => [k, plantilla])),
      estresores: [], fantasias: false, ideacion: false, intencion: false, plan: false, protectores: '', negativos: [...K.NEGATIVOS],
    },
    iays: Object.fromEntries(K.SISTEMAS.map((s) => [s, ''])),
    ef: { texto: K.plantillaEF(modalidad), biotipo: 'mesomórfico', ta: '', fc: '', fr: '', temp: '', peso: '', talla: '' },
    em: {
      expresion: K.EM.expresion[0], psicomotriz: K.EM.psicomotriz[0], contenido: [K.EM.contenido[0]], afecto: K.EM.afecto[0],
      senso: K.EM.senso[0], conciencia: K.EM.conciencia[0], curso: K.EM.curso[0], juicio: K.EM.juicio[0],
      otros: {}, animo: '', manual: false, texto: '',
    },
    riesgo: { excluidos: [], actuales: [], otro: '', protectores: null, nivel: '' },
    estudios: [],
    escalas: [],
    diagnosticos: { psiquiatricos: [], personalidad: 'aplazado', otraCondicion: null, estresores: null, efg: '' },
    analisis: {
      texto: '', meds: [],
      medidas: { educacion: true, efectos: true, alarma: true, estudios: true, estudiosLista: null, extra: [] },
    },
    pronostico: { vida: '', funcion: '' },
    cierre: { proximaCita: '' },
  };
}

// ---------- cálculos que se "jalan" de lo ya capturado ----------
export function aplicaPIE(hc, paciente) {
  const g = hc.gineco;
  return paciente.sexo === 'Mujer' && g.activo && g.menarca !== '' && !g.menopausia && edad(paciente.nacimiento, hc.consulta.fecha) < 55;
}
export function estudiosSolicitados(hc, paciente) {
  return hc.analisis.medidas.estudiosLista || [...K.ESTUDIOS_PRIMERA_VEZ, ...(aplicaPIE(hc, paciente) ? ['PIE'] : [])];
}
export function alertaEmbarazo(hc) {
  const g = hc.gineco;
  return g.activo && (g.embarazo !== 'No' || g.lactancia === 'Sí');
}
export function numeroIntentos(hc) {
  const sm = hc.saludMental.intentos;
  if (sm.negado) return 0;
  const t = sinVacios(sm.texto);
  if (!t) return 0;
  return t.split('\n').filter((l) => /^\d+\./.test(l)).length || 1;
}
const positivoSM = (hc, k) => !hc.saludMental[k].negado && !!sinVacios(hc.saludMental[k].texto);

export function factoresRiesgoAuto(hc) {
  const f = [];
  const n = numeroIntentos(hc);
  if (n === 1) f.push('intento suicida previo');
  if (n > 1) f.push(`intentos suicidas previos (${n})`);
  if (positivoSM(hc, 'autolesiones')) f.push('conductas autolesivas previas');
  if (positivoSM(hc, 'hospitalizaciones')) f.push('hospitalización psiquiátrica previa');
  if (positivoSM(hc, 'violencia')) f.push('antecedente de violencia');
  const sust = hc.sustancias.interrogado ? hc.sustancias.lista.filter((s) => s.estado !== 'Sin consumo').map(nombreSustancia) : [];
  if (sust.length) f.push(`consumo de ${lista(sust.map((s) => s.toLowerCase()))}`);
  const pa = hc.padecimiento;
  if (pa.estresores.length) f.push(`estresores ${lista(pa.estresores)}`);
  if (pa.fantasias) f.push('fantasías de muerte');
  if (pa.ideacion) f.push('ideación suicida actual');
  if (pa.intencion) f.push('intención suicida actual');
  if (pa.plan) f.push('plan suicida actual');
  return f;
}
export function factoresRiesgo(hc, auto = factoresRiesgoAuto) {
  const r = hc.riesgo;
  return [...auto(hc).filter((x) => !r.excluidos.includes(x)), ...r.actuales, ...(r.otro.trim() ? [r.otro.trim()] : [])];
}
export const protectores = (hc) => (hc.riesgo.protectores ?? hc.padecimiento.protectores).trim();

export function cronicosTexto(hc) {
  return hc.patologicos.interrogado ? hc.patologicos.cronicos.map((x) => sinPunto(x.texto)).filter((t) => t && !t.includes(VACIO)) : [];
}
export function otraCondicionAuto(hc) {
  const c = cronicosTexto(hc);
  return c.length ? `${c.join(', ')}, resto en estudio` : 'en estudio';
}
export const estresoresAuto = (hc) => (hc.padecimiento.estresores.length ? `estresores ${lista(hc.padecimiento.estresores)}` : '');

const nombreSustancia = (s) => (s.sustancia === 'Otro' ? s.otro || 'otra sustancia' : s.sustancia);

// M00.06.R05 v4: "Fluoxetina 20 mg tabletas vía oral 1-0-0 (inicia)"
export function textoMedicamento(m, { conEstado = true } = {}) {
  const base = `${m.generico} ${m.concentracion} ${m.unidad || 'mg'} ${m.forma} vía ${m.via} ${m.m}-${m.t}-${m.n}`;
  const prn = m.prn ? ` en caso de ${sinPunto(m.prnMotivo) || 'necesidad'}${m.prnMax ? `, máximo ${sinPunto(m.prnMax)} al día` : ''}` : '';
  const est = conEstado && m.estado ? ` (${m.estado})` : '';
  const ind = m.indicacion?.trim() ? `, ${sinPunto(m.indicacion)}` : '';
  return mayus(`${base}${prn}${est}${ind}`);
}

export const decada = (años) => ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima'][Math.max(0, Math.min(9, Math.ceil(años / 10) - 1))];

// Borrador del análisis (M03.23): Dennis lo edita; las frases con ___ no entran a la nota.
export function borradorAnalisis(hc, paciente) {
  const años = edad(paciente.nacimiento, hc.consulta.fecha);
  const cron = cronicosTexto(hc);
  const quien = paciente.preferido || paciente.nombre;
  const sexo = paciente.sexo.toLowerCase();
  const pa = hc.padecimiento;
  const espectro = espectroSuicida(pa).replace(/^Niega/, 'niega').replace(/^Refiere/, 'refiere').replace(/\.$/, '');
  const comp = hc.consulta.acompanante ? ` en compañía de su ${hc.consulta.parentesco || hc.consulta.acompanante}` : '';
  const prev = hc.saludMental.psiquiatrica.negado ? 'Sin atención psiquiátrica previa.' : 'Recibió atención psiquiátrica en ___ con ___, con ___ apego, actualmente ___.';
  return [
    `Se trata de ${quien}, paciente ${sexo} de la ${decada(años)} década de la vida, ${cron.length ? `con antecedente de ${lista(cron)}` : 'sin antecedentes médicos de importancia'}.`,
    `Quien desde ___ cursa con sintomatología ___, asociado a ___.`,
    prev,
    `Presentó exacerbación de la sintomatología ___, motivo por el que acude el día de hoy a valoración${comp}.`,
    `Durante la entrevista refiere ___, ${espectro}${protectores(hc) ? ', identifica factores disuasorios' : ''} y expresa ___.`,
    'Se decide ___.',
  ].join(' ');
}

export function espectroSuicida(pa) {
  const items = [['fantasias', 'fantasías de muerte'], ['ideacion', 'ideación'], ['intencion', 'intención'], ['plan', 'plan']];
  // "fantasías de muerte, ideación, intención y plan suicida"
  const frase = (claves) => {
    const t = items.filter(([k]) => claves.includes(k)).map(([, x]) => x);
    return lista(t) + (claves.some((k) => k !== 'fantasias') ? ' suicida' : '');
  };
  const si = items.filter(([k]) => pa[k]).map(([k]) => k);
  const no = items.filter(([k]) => !pa[k]).map(([k]) => k);
  return [si.length ? `Refiere ${frase(si)}.` : '', no.length ? `Niega ${frase(no)}.` : ''].filter(Boolean).join(' ');
}

// ---------- redacción por bloques ----------
// Cada bloque: { titulo, lineas: [texto] }. "**x**" = negritas (estudios alterados).
export function generarHC(hc, paciente, consultorio) {
  const B = [];
  const add = (titulo, lineas) => { lineas = lineas.filter((l) => l && l.trim()); if (lineas.length) B.push({ titulo, lineas }); };
  const f = fem(paciente);
  const co = hc.consulta;

  // M03.01 Datos de la consulta
  const fuente = { Directa: 'directa', Indirecta: `indirecta${co.fuenteQuien ? ` (${co.fuenteQuien})` : ''}`, 'Directa e indirecta': `directa e indirecta${co.fuenteQuien ? ` (${co.fuenteQuien})` : ''}` }[co.fuente];
  const datos = [`${fechaCorta(co.fecha)} · Consulta n.º ${co.numero} · Modalidad: ${co.modalidad.toLowerCase()}. Fuente de información: ${fuente}.${co.noConfiable ? ` Informante no confiable${co.noConfiableMotivo ? `: ${sinPunto(co.noConfiableMotivo)}` : ''}.` : ''}`];
  if (esMenor(paciente, co.fecha)) {
    if (co.parentesco) {
      const tutora = /a$|^madre/i.test(co.parentesco.trim().split(' ')[0]) ? 'tutora' : 'tutor';
      datos.push(`Acude ${f ? 'acompañada' : 'acompañado'} por su ${co.parentesco}${co.tutor === 'No' ? `, quien no es su ${tutora} legal` : ''}.`
        + (co.aviso ? ` Se informa ${f ? 'a la paciente' : 'al paciente'} y a su acompañante sobre los límites de la confidencialidad.` : '')
        + (co.aSolas ? ` Se realiza parte de la entrevista a solas con ${f ? 'la paciente' : 'el paciente'}.` : ''));
    }
  } else if (co.parentesco) {
    datos.push(`Acude ${f ? 'acompañada' : 'acompañado'} por su ${co.parentesco}.`);
  }
  add('CONSULTA DE PRIMERA VEZ / HISTORIA CLÍNICA', datos);

  // M03.02 Ficha de identificación
  const c = paciente.contacto, s = paciente.socio;
  const partes = [fraseIdentificacion(paciente, co.fecha)];
  const lugar = [c.origen && `${f ? 'originaria' : 'originario'} de ${c.origen}`, c.residencia && `residente de ${c.residencia}`].filter(Boolean);
  let oracion = partes[0] + (lugar.length ? `, ${lugar.join(', y ')}` : '');
  const socio = [
    s.escolaridad && `escolaridad ${[s.escolaridad.toLowerCase(), s.escolaridad !== 'Sin escolaridad' && s.escolaridadEstado ? s.escolaridadEstado.toLowerCase() : ''].filter(Boolean).join(' ')}`,
    s.ocupacion && `ocupación ${s.ocupacion}`, s.estadoCivil && `estado civil ${s.estadoCivil.toLowerCase()}`, s.religion && `religión ${s.religion}`,
  ].filter(Boolean);
  if (socio.length) oracion += `; ${socio.join('; ')}`;
  const contacto = [c.tel1 && `Teléfono: ${c.tel1}`, c.tel2 && `Teléfono alternativo: ${c.tel2}`, c.correo && `Correo: ${c.correo}`,
    c.emergencia.length && `Contacto de emergencia: ${c.emergencia.map((e) => `${e.nombre}${e.parentesco ? ` (${e.parentesco})` : ''}${e.telefono ? `, ${e.telefono}` : ''}`).join('; ')}`].filter(Boolean);
  add('FICHA DE IDENTIFICACIÓN', [
    `Expediente: ${paciente.expediente}${paciente.curp ? ` · CURP: ${paciente.curp}` : ''}`,
    `Nombre: ${nombreCompleto(paciente)}${paciente.preferido ? ` (${paciente.preferido})` : ''}`,
    punto(oracion),
    contacto.length ? punto(contacto.join(' · ')) : '',
  ]);

  // M03.03 Motivo y expectativa
  const mo = hc.motivo;
  const quienInf = co.fuenteQuien || 'familiar';
  add('MOTIVO DE CONSULTA', [
    mo.literal ? cita(mo.paciente, 'paciente') : punto(mo.paciente),
    co.fuente !== 'Directa' && mo.informante ? cita(mo.informante, quienInf) : '',
  ]);
  add('EXPECTATIVA', [cita(mo.expectativa, 'paciente')]);

  // M03.04 Heredofamiliares
  const he = hc.heredo;
  const bloqueHeredo = (items, extra = []) => {
    if (!he.interrogado) return ['No interrogados.'];
    const v = items.filter((x) => x.enfermedad?.trim()).map((x) => `• ${x.familiar === 'Otro' ? mayus(x.otro || 'Otro familiar') : x.familiar} con antecedente de ${sinPunto(x.enfermedad)}.`);
    return [...v, v.length ? 'Resto negados.' : 'Negados.', ...extra];
  };
  const desc = he.interrogado && he.desconoce.length ? [`Desconoce antecedentes de ${he.desconoce.length > 1 ? 'las líneas materna y paterna' : `la línea ${he.desconoce[0].toLowerCase()}`}.`] : [];
  add('ANTECEDENTES HEREDOFAMILIARES MÉDICOS', bloqueHeredo(he.medicos, desc));
  add('ANTECEDENTES HEREDOFAMILIARES PSIQUIÁTRICOS', bloqueHeredo(he.psiquiatricos, desc));

  // M03.05 No patológicos
  add('ANTECEDENTES PERSONALES NO PATOLÓGICOS', K.NO_PATOLOGICOS.map(([k, titulo]) => {
    const t = sinVacios(hc.noPatologicos[k]).replace(/\n/g, ' ');
    return t ? `${titulo}: ${minus(t)}` : '';
  }));

  // M03.06 Patológicos
  const ap = hc.patologicos;
  if (!ap.interrogado) add('ANTECEDENTES PERSONALES PATOLÓGICOS', ['No interrogados.']);
  else {
    const vi = [];
    for (const [k, titulo] of K.RUBROS_APP) {
      let items;
      if (k === 'alergias') items = ap.alergias.filter((x) => x.sustancia?.trim()).map((x) => `${sinPunto(x.sustancia)}${x.reaccion ? ` (${(x.reaccion === 'Otro' ? x.otra || 'otra reacción' : x.reaccion).toLowerCase()})` : ''}`);
      else items = ap[k].map((x) => [sinPunto(x.texto), sinPunto(x.cuando)].filter(Boolean).join(' ')).filter((t) => t && !t.includes(VACIO));
      if (items.length) vi.push(`• ${titulo}: ${items.join('; ')}.`);
    }
    const hayAlergias = vi.some((l) => l.startsWith('• Alergias'));
    if (!vi.length) add('ANTECEDENTES PERSONALES PATOLÓGICOS', ['Negados. Alergias: negadas.']);
    else {
      // M03.06.R01: alergias siempre explícitas, en su lugar (después de Crónicos).
      if (!hayAlergias) vi.splice(vi[0].startsWith('• Crónicos') ? 1 : 0, 0, '• Alergias: negadas.');
      add('ANTECEDENTES PERSONALES PATOLÓGICOS', [...vi, 'Resto negados.']);
    }
  }

  // M03.07 Ginecoobstétricos
  const g = hc.gineco;
  if (g.activo) {
    const frases = [];
    const pr = [g.menarca && `Menarca a los ${g.menarca} años`, g.ciclos && `ciclos ${g.ciclos}${g.cada && g.dias ? ` ${g.cada} x ${g.dias}` : ''}`, g.fum && `FUM ${sinPunto(g.fum)}`].filter(Boolean);
    frases.push(punto(mayus(pr.join(', '))));
    const n = (x) => Number(x) || 0;
    if (g.p !== '' || g.c !== '' || g.a !== '') frases.push(`G${n(g.p) + n(g.c) + n(g.a)} P${n(g.p)} C${n(g.c)} A${n(g.a)}.`);
    frases.push(`Método anticonceptivo: ${(g.metodo === 'Otro' ? g.metodoOtro || 'otro' : g.metodo).toLowerCase()}.`);
    if (g.menopausia) frases.push(`Menopausia a los ${g.menopausia} años.`);
    if (g.hormonal) frases.push(`Tratamiento hormonal: ${sinPunto(g.hormonal)}.`);
    if (g.embarazo === 'No' && g.lactancia === 'No') frases.push('Niega embarazo y lactancia actuales.');
    else {
      frases.push({ Sí: 'Embarazo actual.', Posible: 'Posible embarazo actual.', No: 'Niega embarazo actual.' }[g.embarazo]);
      frases.push(g.lactancia === 'Sí' ? 'Lactancia actual.' : 'Niega lactancia actual.');
    }
    add('ANTECEDENTES GINECOOBSTÉTRICOS', [frases.join(' ')]);
  }

  // M03.08 Sustancias
  const su = hc.sustancias;
  if (!su.interrogado) add('ANTECEDENTES DE CONSUMO DE SUSTANCIAS', ['No interrogados.']);
  else {
    const vi = su.lista.map((x) => {
      const d = [x.inicio && `inicio a los ${x.inicio} años`];
      if (x.estado === 'Sin consumo') d.push(`sin consumo desde ${sinPunto(x.desde) || 'fecha no precisada'}`);
      else d.push(x.cantidad && `en el último año ${sinPunto(x.cantidad)}`, x.ultimo && `último consumo ${sinPunto(x.ultimo)}`);
      return `• ${nombreSustancia(x)}: ${d.filter(Boolean).join('; ') || 'consumo referido'}.`;
    });
    if (su.ampliar) {
      const pos = [...su.riesgos, ...(su.riesgoOtro ? [su.riesgoOtro] : [])];
      const l = [pos.length && lista(pos), su.psicosis && `síntomas psicóticos asociados al consumo (${sinPunto(su.psicosis)})`,
        su.tratamiento.length && `tratamiento previo por consumo: ${lista(su.tratamiento)}`].filter(Boolean);
      if (l.length) vi.push(`Consumo problemático previo: ${l.join('; ')}.`);
    }
    add('ANTECEDENTES DE CONSUMO DE SUSTANCIAS', vi.length ? [...vi, 'Resto negados.'] : ['Niega consumo de sustancias.']);
  }

  // M03.09 Salud mental previa
  const sm = [];
  for (const [k, titulo] of K.SALUD_MENTAL) {
    const t = hc.saludMental[k].negado ? '' : sinVacios(hc.saludMental[k].texto);
    const tit = k === 'intentos' && t ? `${titulo} (${numeroIntentos(hc)})` : titulo;
    if (t) sm.push(`${tit}:`, ...t.split('\n'));
    else sm.push(`${tit}: interrogados y negados.`);
  }
  add('SALUD MENTAL PREVIA', sm);

  // M03.10 Perinatales
  const pe = hc.perinatales;
  if (!pe.interrogado) add('ANTECEDENTES PERINATALES', ['No interrogados.']);
  else {
    const hitos = K.HITOS.map(([k, nombre]) => {
      const h = pe.hitos[k];
      if (!h || (!h.valor && !h.desconoce)) return '';
      return h.desconoce ? `${nombre}: desconoce` : `${nombre} a los ${h.valor} ${h.unidad || 'meses'}`;
    }).filter(Boolean);
    const conc = `Refiere los hitos del desarrollo ${pe.concordantes ? 'concordantes' : 'no concordantes'} con sus pares${hitos.length ? `: ${hitos.join(', ')}` : ''}.`;
    const enu = pe.enuresis ? punto(pe.enuresisTexto || 'Refiere enuresis o encopresis') : 'Niega enuresis o encopresis.';
    add('ANTECEDENTES PERINATALES', [[sinVacios(pe.texto).replace(/\n/g, ' '), conc, enu].filter(Boolean).join(' ')]);
  }

  // M03.13 Padecimiento actual
  const pa = hc.padecimiento;
  const p4 = [sinVacios(pa.actual).replace(/\n/g, ' '), espectroSuicida(pa), pa.protectores.trim() && `Considera como factores protectores: ${sinPunto(pa.protectores)}.`,
    pa.negativos.length ? `Niega otros síntomas ${lista(pa.negativos)}.` : ''].filter(Boolean).join(' ');
  add('PADECIMIENTO ACTUAL', [sinVacios(pa.antecedente), sinVacios(pa.inicio), sinVacios(pa.evento), p4].map((t) => t.replace(/\n/g, ' ')));

  // M03.16 Interrogatorio por aparatos y sistemas: solo si hay positivos
  const ia = K.SISTEMAS.filter((x) => hc.iays[x]?.trim()).map((x) => `${x}: ${sinPunto(hc.iays[x])}.`);
  if (ia.length) add('INTERROGATORIO POR APARATOS Y SISTEMAS', [`${ia.join(' ')} Resto interrogados y negados.`]);

  // M03.17 Exploración física
  const ef = hc.ef;
  const genero = paciente.genero === 'Otro' ? paciente.generoOtro : paciente.genero;
  const primera = `Paciente ${paciente.sexo.toLowerCase()}${genero ? `, género ${genero.toLowerCase()}` : ''}, se encuentra alerta, de edad aparente similar a la cronológica, adecuado estado de hidratación mucotegumentario, biotipo ${ef.biotipo}.`;
  const imc = calcularIMC(ef.peso, ef.talla);
  const efl = [];
  if (co.modalidad === 'Presencial') {
    const sv = [ef.ta && `TA ${ef.ta} mmHg`, ef.fc && `FC ${ef.fc} lpm`, ef.fr && `FR ${ef.fr} rpm`, ef.temp && `Temp ${ef.temp} °C`].filter(Boolean);
    const so = [ef.peso && `Peso ${ef.peso} kg`, ef.talla && `talla ${ef.talla} m`, imc && `IMC ${imc}`].filter(Boolean);
    if (sv.length || so.length) efl.push([sv.length ? `Signos vitales: ${sv.join(', ')}.` : '', so.length ? punto(so.join(', ')) : ''].filter(Boolean).join(' '));
  } else {
    const so = [ef.peso && `peso referido ${ef.peso} kg`, ef.talla && `talla referida ${ef.talla} m`, imc && `IMC ${imc}`].filter(Boolean);
    if (so.length) efl.push(punto(mayus(so.join(', '))));
  }
  efl.push(`${primera} ${sinVacios(ef.texto).replace(/\n/g, ' ')}`.trim());
  add('EXPLORACIÓN FÍSICA', efl);

  // M03.18 Examen mental
  add('EXAMEN MENTAL', [examenMental(hc, paciente)]);

  // M03.19 Evaluación de riesgos
  const fr = factoresRiesgo(hc);
  add('EVALUACIÓN DE RIESGOS', [[`Factores de riesgo: ${fr.length ? lista(fr) : 'no se identifican'}.`, protectores(hc) && `Factores protectores: ${sinPunto(protectores(hc))}.`,
    hc.riesgo.nivel && `Riesgo suicida: ${hc.riesgo.nivel}.`].filter(Boolean).join(' ')]);

  // M03.20 Estudios (solo si hay)
  const est = textoEstudios(hc.estudios);
  if (est.length) add('ESTUDIOS DE LABORATORIO Y GABINETE', est);

  // M03.21 Clinimetría (solo si hay)
  const esc = hc.escalas.filter((x) => x.escala && x.puntaje !== '').map((x) => `${x.escala} (${fechaCorta(x.fecha || co.fecha)}): ${x.puntaje} puntos${x.interpretacion ? `, ${sinPunto(x.interpretacion)}` : ''}.`);
  if (esc.length) add('CLINIMETRÍA', [esc.join(' ')]);

  // M03.22 Diagnósticos
  add('DIAGNÓSTICOS', lineasDiagnosticos(diagnosticosResueltos(hc)));

  // M03.23 Análisis y plan
  const an = hc.analisis;
  const plan = [sinVacios(an.texto).replace(/\n/g, ' ')];
  const meds = an.meds.filter((m) => m.generico);
  if (meds.length) plan.push('Tratamiento farmacológico:', ...meds.map((m) => `• ${textoMedicamento(m)}`));
  const md = an.medidas;
  const sol = estudiosSolicitados(hc, paciente);
  const medidas = [
    md.estudios && sol.length ? `Se solicitan estudios de laboratorio (${sol.join(', ')}).` : '',
    ...K.MEDIDAS_DEFECTO.filter(([k]) => md[k]).map(([, t]) => t),
    ...md.extra.map(punto),
  ].filter(Boolean);
  if (medidas.length) plan.push('Medidas adicionales:', ...medidas.map((t) => `• ${t}`));
  add('ANÁLISIS Y PLAN', plan);

  // M03.24 Pronóstico
  const pr = hc.pronostico;
  add('PRONÓSTICO', [[pr.vida && `Para la vida: ${pr.vida}.`, pr.funcion && `Para la función: ${pr.funcion}.`].filter(Boolean).join(' ')]);

  // M03.26 Cierre
  if (hc.cierre.proximaCita) add('PRÓXIMA CITA', [`${fechaCorta(hc.cierre.proximaCita)}.`]);
  const pro = consultorio.profesional;
  B.push({ titulo: (pro.nombre || '').toUpperCase(), firma: true, lineas: [
    [`Cédula profesional ${pro.cedula}`, pro.institucion, pro.cedulaEspecialidad && `Cédula de especialidad ${pro.cedulaEspecialidad}`].filter(Boolean).join(' · '),
  ] });
  return B;
}

// Diagnósticos con "otra condición" y "estresores" ya resueltos (sin cálculo automático pendiente).
export function diagnosticosResueltos(hc) {
  const dx = hc.diagnosticos;
  return { ...dx, psiquiatricos: dx.psiquiatricos.map((d) => ({ ...d })), otraCondicion: (dx.otraCondicion ?? otraCondicionAuto(hc)).trim(), estresores: (dx.estresores ?? estresoresAuto(hc)).trim() };
}
// M03.22 v2 (DEC-128): mismo formato en historia clínica, subsecuente, resumen y alta.
export function lineasDiagnosticos(dx) {
  const psq = dx.psiquiatricos.filter((d) => d.texto?.trim()).map((d) => `${sinPunto(d.texto)}${d.clasificacion && d.clasificacion !== 'DSM-5-TR' ? ` (${d.clasificacion})` : ''}`);
  const otra = (dx.otraCondicion || '').trim(), estr = (dx.estresores || '').trim();
  return [
    'Cuenta con los siguientes diagnósticos según DSM-5-TR, CIE-10, CIE-11:',
    psq.length === 1 ? `• Psiquiátrico: ${psq[0]}.` : psq.length > 1 ? `• Psiquiátricos: ${psq.map((d, i) => `${i + 1}. ${d}.`).join(' ')}` : '',
    (dx.personalidad || '').trim() && `• Personalidad: ${sinPunto(dx.personalidad)}.`,
    otra && `• Otra condición médica: ${sinPunto(otra)}.`,
    estr && `• Estresores: ${sinPunto(estr)}.`,
    dx.efg && `• EFG: ${dx.efg} puntos.`,
  ].filter(Boolean);
}

// M04.01 bloque 6: antecedentes de relevancia tomados de la salud mental previa.
export function antecedentesRelevancia(hc) {
  return ['intentos', 'hospitalizaciones', 'autolesiones', 'violencia', 'legales'].map((k) => {
    const x = hc.saludMental[k];
    const t = x.negado ? '' : sinVacios(x.texto).split('\n').map((l) => l.replace(/^\d+\.\s*/, '')).join('; ');
    const titulo = K.SALUD_MENTAL.find(([c]) => c === k)[1];
    return t ? `${minus(titulo)}${k === 'intentos' ? ` (${numeroIntentos(hc)})` : ''}: ${sinPunto(t)}` : '';
  }).filter(Boolean).join('; ');
}

// Alergias como texto corto: "penicilina (exantema)" o "negadas".
export function alergiasTexto(hc) {
  const ap = hc.patologicos;
  if (!ap.interrogado) return '';
  const a = ap.alergias.filter((x) => x.sustancia?.trim()).map((x) => `${sinPunto(x.sustancia)}${x.reaccion ? ` (${(x.reaccion === 'Otro' ? x.otra || 'otra reacción' : x.reaccion).toLowerCase()})` : ''}`);
  return a.length ? a.join('; ') : 'negadas';
}

export function calcularIMC(peso, talla) {
  const p = parseFloat(String(peso).replace(',', '.')), t = parseFloat(String(talla).replace(',', '.'));
  return p > 0 && t > 0 ? (p / (t * t)).toFixed(1) : '';
}

export function examenMental(hc, paciente) {
  const em = hc.em;
  if (em.manual && em.texto.trim()) return em.texto.trim();
  const f = fem(paciente);
  const o = (k) => (em.otros[k]?.trim() ? em.otros[k].trim() : em[k]);
  const genero = paciente.genero === 'Otro' ? paciente.generoOtro : paciente.genero;
  const psicom = o('psicomotriz') === 'sin alteraciones' ? 'sin alteraciones' : `con ${o('psicomotriz')}`;
  const contenido = lista([...em.contenido, ...(em.otros.contenido?.trim() ? [em.otros.contenido.trim()] : [])]);
  const pa = hc.padecimiento;
  const ideacion = pa.ideacion ? 'refiere ideación suicida y niega ideación homicida al momento de la entrevista' : 'niega ideación suicida u homicida al momento de la entrevista';
  const senso = o('senso');
  const sensoFrase = senso === 'Sin alteraciones sensoperceptivas.' ? senso : punto(`Refiere ${senso}`);
  const animo = em.animo.trim()
    ? `Estado de ánimo referido como "${sinPunto(em.animo).replace(/^["“]|["”]$/g, '')}" (paciente), afecto impresiona ${o('afecto')}, congruente y resonante con ánimo referido.`
    : `Afecto impresiona ${o('afecto')}.`;
  return [
    `Paciente ${paciente.sexo.toLowerCase()}${genero ? `, género ${genero.toLowerCase()}` : ''}, de edad aparente similar a la cronológica, somatotipo ${hc.ef.biotipo}.`,
    'Se encuentra en adecuadas condiciones de higiene y aliño, vestimenta acorde al contexto consistente en ropa cómoda.',
    'Posición sedente sobre una silla la cual mantiene durante toda la entrevista.',
    `Facies no características, expresión facial que denota ${o('expresion')}, reactiva a la temática abordada.`,
    'Establece adecuado contacto visual con la entrevistadora.',
    `Función psicomotriz ${psicom}, actitud cooperadora, abordable y asequible.`,
    `Se encuentra alerta, con atención y concentración conservadas, ${f ? 'orientada' : 'orientado'} en tiempo, persona, lugar y circunstancia.`,
    'Lenguaje de predominio oral, discurso espontáneo y fluido, coherente y congruente. Volumen, velocidad, cantidad y tono adecuados, latencia de respuesta adecuada e inmediata a preguntas.',
    `Pensamiento de curso ${o('curso')}, con ${contenido}, ${ideacion}.`,
    animo,
    sensoFrase,
    `Funciones mentales impresionan conservadas, ${o('conciencia')} conciencia de la enfermedad.`,
    `Juicio ${o('juicio')}.`,
  ].join(' ');
}

export function textoEstudios(estudios) {
  const porFecha = new Map();
  for (const e of estudios) {
    if (!e.tipo) continue;
    const cat = K.ESTUDIOS.find((x) => x[0] === e.tipo);
    const abrev = e.tipo === 'Otro' ? e.otro || 'Otro estudio' : cat ? cat[1] : e.tipo;
    let txt;
    if (cat && cat[2]) {
      const v = (e.valores || []).filter((x) => x.valor !== '' && x.valor != null).map((x) => {
        const s = `${x.analito} ${x.valor} ${x.unidad}`;
        return x.alterado ? `**${s}**` : s;
      });
      if (!v.length) continue;
      // HbA1c, PRL y Vit D: el analito ya es el estudio.
      txt = ['HbA1c', 'PRL', 'Vit D'].includes(e.tipo) ? v.join(', ') : `${abrev} ${v.join(', ')}`;
    } else {
      if (!e.texto?.trim()) continue;
      const t = sinPunto(e.texto);
      txt = e.alterado ? `${abrev} **${t}**` : `${abrev} ${t}`;
    }
    const k = e.fecha || '';
    porFecha.set(k, [...(porFecha.get(k) || []), txt]);
  }
  return [...porFecha.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([fe, xs]) => `${fe ? `${fechaCorta(fe)}: ` : ''}${xs.join('. ')}.`);
}

export function interpretarEscala(escala, puntaje) {
  const e = K.ESCALAS.find((x) => x[0] === escala);
  const n = Number(puntaje);
  if (!e || puntaje === '' || Number.isNaN(n) || !e[2].length) return '';
  return (e[2].find(([hasta]) => n <= hasta) || ['', ''])[1];
}

// ---------- validación antes de firmar ----------
export function revisarHC(hc) {
  const errores = [], avisos = [];
  if (!hc.motivo.paciente.trim()) errores.push('Falta el motivo de consulta del paciente.');
  if (!hc.riesgo.nivel) errores.push('Falta el nivel de riesgo suicida (bajo, moderado o alto).');
  if (!hc.diagnosticos.psiquiatricos.some((d) => d.texto?.trim())) avisos.push('No hay diagnóstico psiquiátrico.');
  if (!sinVacios(hc.analisis.texto)) avisos.push('El análisis está vacío.');
  if (!hc.pronostico.vida || !hc.pronostico.funcion) avisos.push('Falta el pronóstico.');
  if (!hc.cierre.proximaCita) avisos.push('No hay fecha de próxima cita.');
  const textos = [...Object.values(hc.noPatologicos), ...Object.values(hc.saludMental).filter((x) => !x.negado).map((x) => x.texto),
    hc.perinatales.texto, ...K.PADECIMIENTO.map(([k]) => hc.padecimiento[k]), hc.analisis.texto];
  const vacios = textos.reduce((n, t) => n + cuentaVacios(t), 0);
  if (vacios) avisos.push(`${vacios} frase(s) con espacios vacíos (___) no aparecerán en la nota.`);
  return { errores, avisos };
}

// ---------- salida ----------
export function aTexto(bloques) {
  return bloques.map((b) => [b.titulo, ...b.lineas].filter(Boolean).join('\n')).join('\n\n').replace(/\*\*(.+?)\*\*/g, '$1');
}
// M03.06.C07 / M04.01: renglón de alergias con alguna alergia (no "negadas") → se destaca en rojo.
export function alergiaPositiva(linea) {
  const m = /^(?:•\s*)?(?:\*\*)?Alergias:(?:\*\*)?\s*(.*)$/i.exec(String(linea).trim());
  return !!m && !!m[1].trim() && !/^negad/i.test(m[1].trim());
}

export function aHTML(bloques, { esc, firma = '' }) {
  const neg = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return bloques.map((b) => `<section class="bloque">${b.titulo ? `<h3>${esc(b.titulo)}</h3>` : ''}${b.lineas.map((l) => `<p${alergiaPositiva(l) ? ' class="alergia-positiva"' : ''}>${neg(l)}</p>`).join('')}${b.firma && firma ? `<img class="firma" src="${esc(firma)}" alt="Firma">` : ''}</section>`).join('');
}
