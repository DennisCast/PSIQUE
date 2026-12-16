// PSIQUE · Pantalla de documentos (M11): se llenan solos con el expediente,
// se revisan y se imprimen o guardan en PDF desde el navegador.
import { $, $$, esc, ctx, pintar } from './ui.js';
import * as D from './documentos.js';
import * as H from './nota-hc.js';
import { nombreCompleto, esMenor } from './pacientes.js';
import { hoyISO, fechaCorta } from './fechas.js';
import { catalogoMeds } from './vistas-hc.js';

let est = null; // { paciente, h, tipo, campos }

export function htmlDocumento(doc, consultorio) {
  const enc = D.encabezado(consultorio);
  return `<article class="documento"><header class="membrete"><strong>${esc(enc[0])}</strong>${enc.slice(1).map((l) => `<div>${esc(l)}</div>`).join('')}</header>
    ${H.aHTML(doc.bloques, { esc, firma: consultorio.profesional.firma })}</article>`;
}

function imprimir(docs) {
  $('#hoja-impresion').innerHTML = docs.map((d) => htmlDocumento(d, ctx.consultorio)).join('<div class="salto"></div>');
  try { window.print(); } catch { /* sin impresión */ }
}

export async function pantallaDocumentos(id, tipo = '') {
  pintar('<p>Cargando…</p>');
  const paciente = await ctx.pacientes.obtener(id);
  const h = await ctx.historial.obtener(id, paciente);
  est = { paciente, h, tipo, campos: camposIniciales(tipo, paciente, h) };
  dibujar();
}

function camposIniciales(tipo, p, h) {
  const u = h.ultima || {};
  const hoy = hoyISO();
  const consultas = ctx.notas.dePaciente(p.id).filter((n) => n.estado === 'Firmada' && n.tipo !== 'Nota de alta').length;
  const sol = h.solicitudes.at(-1);
  const previo = [...h.documentos].reverse().find((d) => d.tipo === tipo);
  return {
    receta: { fecha: hoy, proximaCita: u.proximaCita && u.proximaCita >= hoy ? u.proximaCita : '' },
    solicitud: { fecha: hoy, estudios: sol ? [...sol.estudios] : [], otros: '' },
    referencia: { fecha: hoy, a: '', nombre: '', motivo: '', solicita: 'valoración y manejo por su servicio' },
    resumen: { fecha: hoy, motivo: u.motivoInicial || '', evolucion: '', recomendaciones: 'Continuar con el tratamiento indicado y con su seguimiento.', conAntecedentes: false, consultas, inicio: h.inicio },
    consentimiento: { fecha: hoy, tutor: '' },
    seguridad: { fecha: hoy, pasos: previo?.campos?.pasos ? { ...previo.campos.pasos } : { profesionales: D.profesionalesPorDefecto(ctx.consultorio) } },
  }[tipo] || {};
}

function documentos() {
  const { paciente, h, tipo, campos: c } = est;
  const u = h.ultima || {};
  const base = { paciente, consultorio: ctx.consultorio, fecha: c.fecha };
  const dx = u.diagnosticos || { psiquiatricos: [] };
  switch (tipo) {
    case 'receta': return D.recetas({ ...base, meds: u.meds || [], alergias: u.alergias, proximaCita: c.proximaCita, diagnosticos: dx, catalogo: catalogoMeds() });
    case 'solicitud': return [D.solicitud({ ...base, estudios: c.estudios, otros: c.otros })];
    case 'referencia': return [D.referencia({ ...base, ...c, diagnosticos: dx, meds: u.meds || [] })];
    case 'resumen': return [D.resumenClinico({ ...base, ...c, diagnosticos: dx, meds: u.meds || [], antecedentes: u.antecedentes })];
    case 'consentimiento': return [D.consentimiento({ ...base, tutor: c.tutor })];
    case 'seguridad': return [D.planSeguridad({ ...base, pasos: c.pasos })];
    default: return [];
  }
}

const campoTxt = (k, t, extra = '') => `<label for="d-${k}">${t}</label><input id="d-${k}" type="text" data-k="${k}" value="${esc(est.campos[k] ?? '')}" ${extra}>`;
const campoArea = (k, t, filas = 3) => `<label for="d-${k}">${t}</label><textarea id="d-${k}" data-k="${k}" rows="${filas}">${esc(est.campos[k] ?? '')}</textarea>`;
const campoFecha = (k, t) => `<label for="d-${k}">${t}</label><input id="d-${k}" type="date" data-k="${k}" value="${esc(est.campos[k] ?? '')}">`;

function formulario() {
  const { tipo, campos: c, h, paciente } = est;
  const u = h.ultima || {};
  if (!h.ultima) return '<p class="aviso">Primero firme la historia clínica: los documentos se llenan con ella.</p>';
  switch (tipo) {
    case 'receta': return `${campoFecha('fecha', 'Fecha')}${campoFecha('proximaCita', 'Próxima cita (opcional)')}
      <p class="nota">Medicamentos de la última nota firmada (${esc(fechaCorta(u.fecha))}). Los marcados como controlados en Mis preferencias salen en una receta aparte y con diagnóstico; la otra dice "Diagnóstico: confidencial".</p>`;
    case 'solicitud': {
      return `${campoFecha('fecha', 'Fecha')}
      <p>Estudios (en la solicitud se escriben con nombre completo):</p>
      <div class="fila">${listaEstudios().map((a) => `<label class="chk"><input type="checkbox" data-est="${esc(a)}" ${c.estudios.includes(a) ? 'checked' : ''}> ${esc(a)}</label>`).join('')}</div>
      ${campoTxt('otros', 'Otros estudios (nombre completo)')}`;
    }
    case 'referencia': return `${campoFecha('fecha', 'Fecha')}${campoTxt('a', 'A quién (especialidad)', 'placeholder="Neurología"')}${campoTxt('nombre', 'Nombre del médico (opcional)')}
      ${campoArea('motivo', 'Motivo de referencia')}${campoArea('solicita', 'Se solicita', 2)}
      <p class="nota">Lleva los diagnósticos reales y el tratamiento actual de la última nota. Solo aparecen sus datos de contacto, no los del paciente.</p>`;
    case 'resumen': return `${campoFecha('fecha', 'Fecha')}${campoArea('motivo', 'Motivo de atención', 2)}${campoArea('evolucion', 'Evolución', 4)}${campoArea('recomendaciones', 'Recomendaciones', 2)}
      <label class="chk"><input type="checkbox" data-k="conAntecedentes" ${c.conAntecedentes ? 'checked' : ''}> Incluir antecedentes de relevancia (según destinatario)</label>`;
    case 'consentimiento': return `${campoFecha('fecha', 'Fecha')}${esMenor(paciente, c.fecha) ? campoTxt('tutor', 'Nombre del tutor legal') : ''}
      <p class="nota">Texto en lenguaje sencillo con las 7 secciones aprobadas. El texto exacto debe verificarse con la normativa vigente antes de uso real (M18.01).</p>`;
    case 'seguridad': return `${campoFecha('fecha', 'Fecha')}<p class="nota">Llénelo con el paciente, en sus palabras (un renglón por idea). Se entrega copia.</p>
      ${D.PASOS_SEGURIDAD.map(([k, t, ayuda]) => `<label for="p-${k}">${esc(t)}</label>${ayuda ? `<span class="nota">${esc(ayuda)}</span>` : ''}<textarea id="p-${k}" data-paso="${k}" rows="3">${esc(c.pasos[k] || '')}</textarea>`).join('')}`;
    default: return '';
  }
}

const listaEstudios = () => ['QS', 'BH', 'PFH', 'PL', 'PFT', 'ES', 'EGO', 'HbA1c', 'PRL', 'Vit D', 'PIE', 'Niveles séricos', 'Toxicológico en orina', 'ECG', 'EEG', 'TAC', 'RM'];

function dibujar() {
  const { paciente, h, tipo } = est;
  const docs = tipo ? documentos() : [];
  const emitidos = [...h.documentos].reverse();
  pintar(`
    <p><button type="button" id="volver">← Expediente</button></p>
    <h1>Documentos</h1>
    <p>Expediente ${paciente.expediente} · ${esc(nombreCompleto(paciente))}</p>
    <div class="fila">${D.TIPOS_DOC.map(([k, t]) => `<button type="button" data-tipo="${k}" ${k === tipo ? 'class="principal"' : ''}>${esc(t)}</button>`).join('')}</div>
    <p class="nota">La nota de alta está en el expediente (es una nota). Para guardar en PDF, en la ventana de impresión elija "Guardar como PDF".</p>
    ${tipo ? `<form id="fd">${formulario()}</form>
      <h2>Vista previa</h2>
      ${docs.length ? docs.map((d) => `<div class="hoja">${htmlDocumento(d, ctx.consultorio)}</div>`).join('') : '<p class="nota">No hay nada que imprimir (revise los datos).</p>'}
      <div class="fila barra-nota"><button type="button" id="imprimir" class="principal" ${docs.length && h.ultima ? '' : 'disabled'}>Imprimir o guardar en PDF${docs.length > 1 ? ` (${docs.length} documentos)` : ''}</button></div>` : ''}
    <h2>Emitidos</h2>
    ${emitidos.length ? `<table class="stack"><thead><tr><th>Fecha</th><th>Documento</th><th></th></tr></thead><tbody>
      ${emitidos.map((d) => `<tr><td>${esc(fechaCorta(d.fecha))}</td><td>${esc(d.titulo)}</td><td><button type="button" class="chico" data-reimprimir="${esc(d.id)}">Volver a imprimir</button></td></tr>`).join('')}</tbody></table>` : '<p class="nota">Aún no se ha emitido ningún documento.</p>'}`);
  $('#volver').onclick = () => ctx.ir('expediente', paciente.id);
  $$('[data-tipo]').forEach((b) => (b.onclick = () => { est.tipo = b.dataset.tipo; est.campos = camposIniciales(est.tipo, paciente, h); dibujar(); }));
  $$('[data-reimprimir]').forEach((b) => (b.onclick = () => imprimir([h.documentos.find((d) => d.id === b.dataset.reimprimir)])));
  const f = $('#fd');
  if (f) {
    const cambio = (ev) => {
      const el = ev.target;
      if (el.dataset.k) est.campos[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value;
      else if (el.dataset.paso) est.campos.pasos[el.dataset.paso] = el.value;
      else if (el.dataset.est) est.campos.estudios = el.checked ? [...est.campos.estudios, el.dataset.est] : est.campos.estudios.filter((x) => x !== el.dataset.est);
      else return;
      if (ev.type === 'change') { const y = window.scrollY; dibujar(); window.scrollTo(0, y); }
    };
    f.addEventListener('input', cambio);
    f.addEventListener('change', cambio);
  }
  const bi = $('#imprimir');
  if (bi) bi.onclick = async () => {
    const lista = documentos();
    for (const d of lista) {
      h.documentos.push({ id: globalThis.crypto.randomUUID(), fecha: est.campos.fecha, tipo: d.tipo, titulo: d.titulo, bloques: d.bloques, campos: JSON.parse(JSON.stringify(est.campos)) });
      await ctx.boveda.registrar('Documento emitido', `expediente ${paciente.expediente} · ${d.titulo}`);
    }
    await ctx.historial.guardar(paciente.id, h, { paciente, reglas: ctx.prefs.vigilancia, catalogo: catalogoMeds() });
    imprimir(lista);
    dibujar();
  };
}
