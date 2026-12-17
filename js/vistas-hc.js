// PSIQUE · Pantalla de captura de la historia clínica de primera vez (M03),
// vista previa, firma (M10) y nota firmada con adendas.
import { $, $$, esc, ctx, pintar, ocupado, opciones } from './ui.js';
import * as K from './catalogos.js';
import * as H from './nota-hc.js';
import { nombreCompleto, esMenor } from './pacientes.js';
import { hoyISO, fechaCorta } from './fechas.js';
import * as S from './nota-sub.js';
import * as A from './nota-alta.js';
import { pendientes, textoClinimetria } from './historial.js';
import { MOTIVOS_FIN } from './pacientes.js';
import * as IA from './ia.js';

// ---------- acceso por ruta "a.b.c" ----------
const get = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
function set(o, p, v) {
  const ks = p.split('.');
  const u = ks.pop();
  ks.reduce((x, k) => x[k], o)[u] = v;
}

let estado = null; // { nota, paciente, hc, abiertas:Set, timer, modo }

// ---------- piezas de formulario ----------
const lbl = (t, id) => `<label for="${id}">${t}</label>`;
let n = 0;
const nid = () => `c${++n}`;

function txt(p, t, extra = '') {
  const id = nid();
  return `${lbl(t, id)}<input id="${id}" type="text" data-c="${p}" value="${esc(get(estado.hc, p))}" ${extra}>`;
}
function num(p, t, extra = '') {
  const id = nid();
  return `<label class="corto">${t} <input id="${id}" type="text" inputmode="decimal" data-c="${p}" value="${esc(get(estado.hc, p))}" ${extra}></label>`;
}
function fecha(p, t) {
  const id = nid();
  return `${lbl(t, id)}<input id="${id}" type="date" data-c="${p}" value="${esc(get(estado.hc, p))}">`;
}
function sel(p, t, ops, { vacio = 'Elija…', r = false } = {}) {
  const id = nid();
  return `${lbl(t, id)}<select id="${id}" data-c="${p}" ${r ? 'data-r="1"' : ''}>${opciones(ops, get(estado.hc, p), vacio)}</select>`;
}
function chk(p, t, { r = false } = {}) {
  return `<label class="chk"><input type="checkbox" data-c="${p}" ${get(estado.hc, p) ? 'checked' : ''} ${r ? 'data-r="1"' : ''}> ${t}</label>`;
}
function grupo(p, ops, { r = false, inverso = false } = {}) {
  const v = get(estado.hc, p) || [];
  return `<div class="fila">${ops.map((o) => `<label class="chk"><input type="checkbox" data-g="${p}" value="${esc(o)}" ${inverso ? 'data-inv="1"' : ''} ${(inverso ? !v.includes(o) : v.includes(o)) ? 'checked' : ''} ${r ? 'data-r="1"' : ''}> ${esc(o)}</label>`).join('')}</div>`;
}
function area(p, t, { fill = [], plantilla = null, alto = 5 } = {}) {
  const id = nid();
  const v = get(estado.hc, p) || '';
  const vac = H.cuentaVacios(v);
  return `${lbl(t, id)}
    ${fill.length ? `<div class="fila botones-relleno">${fill.map((o) => `<button type="button" class="chico" data-fill="${p}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>` : ''}
    <textarea id="${id}" data-c="${p}" rows="${alto}">${esc(v)}</textarea>
    <div class="fila nota"><span data-vac="${p}">${vac ? `${vac} frase(s) con ___ no aparecerán en la nota.` : ''}</span>
    ${plantilla != null ? `<button type="button" class="chico" data-plantilla="${p}">Restaurar plantilla</button><button type="button" class="chico" data-vaciar="${p}">Vaciar</button>` : ''}
    ${ctx.prefs?.ia?.activa && IA.campoPermitido(p) && estado.ia?.campo !== p ? `<button type="button" class="chico" data-ia="${p}" data-etq="${esc(t.replace(/<[^>]*>/g, ''))}">Redactar con Claude</button>` : ''}</div>
    ${estado.ia?.campo === p ? panelIA() : ''}`;
}

// ---------- E7 · IA de redacción por copiar y pegar (M16) ----------
function prepararIA(campo, etiqueta, funcion) {
  const { hc, paciente } = estado;
  funcion ||= IA.funcionesDe(campo)[0];
  const texto = get(hc, campo) || '';
  const r = IA.preparar(funcion, {
    texto, paciente, hc,
    bloques: funcion === 'analisis' ? estado.M.generar(hc, paciente, ctx.consultorio) : [],
    estructura: funcion === 'analisis' ? (texto.trim() || estado.M.borrador(hc, paciente)) : '',
  });
  estado.ia = { campo, etiqueta, funcion, preparado: r.texto, mapa: r.mapa, respuesta: '', sugerencia: null, aviso: '', vacio: funcion !== 'analisis' && !texto.trim() };
}

function panelIA() {
  const ia = estado.ia;
  const ops = IA.funcionesDe(ia.campo).map((f) => `<option value="${f}" ${f === ia.funcion ? 'selected' : ''}>${esc(IA.FUNCIONES[f])}</option>`).join('');
  const sug = ia.sugerencia;
  return `<div class="caja ia" data-panel-ia>
    <strong>Redactar con Claude · el resultado es solo un borrador</strong>
    <label for="ia-func">Qué hará Claude</label><select id="ia-func">${ops}</select>
    ${ia.vacio ? '<p class="aviso">Primero escriba o dicte el texto en el campo; después vuelva a abrir este panel.</p>' : `
    <label for="ia-texto">1. Revise lo que se copiará. Los nombres ya se cambiaron por marcas como [PACIENTE]. Borre cualquier otro dato que identifique al paciente.</label>
    <textarea id="ia-texto" rows="8">${esc(ia.preparado)}</textarea>
    <details><summary>Ver las instrucciones que se copian junto con el texto</summary><pre class="ia-instr">${esc(IA.instrucciones(ia.funcion, { abreviaturas: ctx.prefs.abreviaturas, etiqueta: ia.etiqueta }))}</pre></details>
    <div class="fila"><button type="button" class="chico principal" data-ia-copiar="1">2. Copiar</button>
      <a class="boton chico" href="${IA.URL_CLAUDE}" target="_blank" rel="noopener noreferrer">3. Abrir Claude y pegar</a></div>
    <p id="ia-aviso" class="${ia.aviso.startsWith('Copiado') ? 'nota' : 'error'}" role="status">${esc(ia.aviso)}</p>
    <label for="ia-resp">4. Pegue aquí la respuesta de Claude</label>
    <textarea id="ia-resp" rows="5">${esc(ia.respuesta)}</textarea>
    <div class="fila"><button type="button" class="chico" data-ia-leer="1">5. Ver sugerencia</button></div>
    ${sug ? `<div class="sugerencia" role="region" aria-label="Sugerencia IA">
      <strong>Sugerencia IA · no forma parte de la nota hasta que usted la acepte</strong>
      <p class="ia-texto">${esc(sug.texto)}</p>
      ${sug.observaciones ? `<p class="nota"><strong>Observaciones de Claude:</strong><br>${esc(sug.observaciones).replace(/\n/g, '<br>')}</p>` : ''}
      ${sug.desconocidas.length ? `<p class="aviso">La respuesta trae marcas que PSIQUE no reconoce (${esc(sug.desconocidas.join(', '))}). Corríjalas después de aceptar.</p>` : ''}
      <div class="fila"><button type="button" class="chico principal" data-ia-aceptar="1">Aceptar y reemplazar mi texto</button><button type="button" class="chico" data-ia-descartar="1">Descartar sugerencia</button></div>
    </div>` : ''}`}
    <div class="fila"><button type="button" class="chico" data-ia-cerrar="1">Cerrar panel</button></div>
    <p class="nota">Antes de usarlo por primera vez: en Claude, Ajustes → Privacidad → desactive "Ayudar a mejorar Claude". Al terminar puede borrar ese chat.</p>
  </div>`;
}

function refNota() {
  try { return ctx.notas._ref(ctx.notas.indice.lista.find((x) => x.id === estado.nota.id) || estado.nota); } catch { return estado.nota.id; }
}

async function copiarIA(boton) {
  const ia = estado.ia;
  ia.preparado = $('#ia-texto').value;
  const restos = IA.restosIdentificables(ia.preparado, estado.paciente, estado.hc);
  if (restos.length) {
    ia.aviso = `Todavía aparece: ${restos.join(', ')}. Bórrelo o cámbielo antes de copiar.`;
  } else {
    try {
      await navigator.clipboard.writeText(IA.armarCopia(ia.funcion, ia.preparado, { abreviaturas: ctx.prefs.abreviaturas, etiqueta: ia.etiqueta }));
      ia.aviso = 'Copiado. Abra Claude, péguelo en un chat nuevo y copie la respuesta.';
      ctx.boveda.registrar('IA: texto desidentificado copiado para Claude', refNota(), `${IA.FUNCIONES[ia.funcion]} · ${ia.etiqueta}`).catch(() => {});
    } catch {
      ia.aviso = 'No se pudo copiar automáticamente. Seleccione el texto y cópielo a mano.';
    }
  }
  const a = $('#ia-aviso');
  if (a) { a.textContent = ia.aviso; a.className = ia.aviso.startsWith('Copiado') ? 'nota' : 'error'; }
  boton.blur();
}
// Lista repetible: campos [k, etiqueta, tipo('text'|'select'|'chk'), opciones]
function listaUI(p, campos, { nuevo, agregar = 'Agregar' } = {}) {
  const items = get(estado.hc, p) || [];
  return `<div class="lista">${items.map((it, i) => `
    <div class="item fila">${campos.map(([k, t, tipo = 'text', ops]) => {
      const a = `data-l="${p}" data-i="${i}" data-k="${k}"`;
      if (tipo === 'select') return `<label class="corto">${t} <select ${a} data-r="1">${opciones(ops, it[k], '—')}</select></label>`;
      if (tipo === 'chk') return `<label class="chk"><input type="checkbox" ${a} ${it[k] ? 'checked' : ''}> ${t}</label>`;
      return `<label class="corto crece">${t} <input type="text" ${a} value="${esc(it[k])}"></label>`;
    }).join('')}<button type="button" class="chico" data-del="${p}" data-i="${i}" aria-label="Quitar">Quitar</button></div>`).join('')}</div>
    ${nuevo ? `<button type="button" class="chico" data-add="${p}" data-nuevo='${esc(JSON.stringify(nuevo))}'>${agregar}</button>` : ''}`;
}
function seccion(id, titulo, cuerpo, resumen = '') {
  return `<details data-sec="${id}" ${estado.abiertas.has(id) ? 'open' : ''}><summary><strong>${titulo}</strong>${resumen ? ` <span class="nota">· ${esc(resumen)}</span>` : ''}</summary><div class="cuerpo">${cuerpo}</div></details>`;
}

// ---------- secciones ----------
function secConsulta() {
  const hc = estado.hc, co = hc.consulta, p = estado.paciente;
  return `
    ${fecha('consulta.fecha', 'Fecha')}
    <p>Consulta n.º ${co.numero}${co.horario ? ` · <span class="nota">Horario programado: ${esc(co.horario)}</span>` : ''}</p>
    ${sel('consulta.modalidad', 'Modalidad', ['Presencial', 'Videollamada'], { r: true })}
    ${sel('consulta.fuente', 'Fuente de información', ['Directa', 'Indirecta', 'Directa e indirecta'], { r: true })}
    ${co.fuente !== 'Directa' ? txt('consulta.fuenteQuien', 'Informante (parentesco o quién)', 'placeholder="Ejemplo: madre"') : ''}
    ${chk('consulta.noConfiable', 'Informante no confiable', { r: true })}
    ${co.noConfiable ? txt('consulta.noConfiableMotivo', 'Motivo (opcional)') : ''}
    ${txt('consulta.acompanante', 'Acompañante (nombre)')}
    ${txt('consulta.parentesco', 'Parentesco del acompañante', 'placeholder="Ejemplo: hermana"')}
    ${esMenor(p, co.fecha) ? `<div class="caja"><strong>Menor de edad</strong>
      ${sel('consulta.tutor', '¿El acompañante es su tutor legal?', ['Sí', 'No'])}
      ${chk('consulta.aviso', 'Se dio el aviso de límites de confidencialidad')}
      ${chk('consulta.aSolas', 'Se realizó parte de la entrevista a solas')}</div>` : ''}`;
}

function secFicha() {
  const B = H.generarHC(estado.hc, estado.paciente, ctx.consultorio).find((b) => b.titulo === 'FICHA DE IDENTIFICACIÓN');
  return `${B.lineas.map((l) => `<p>${esc(l)}</p>`).join('')}
    <p class="nota">Se toma del expediente. Para cambiar un dato: <button type="button" class="chico" data-ir-exp="1">Editar en el expediente</button></p>`;
}

function secMotivo() {
  const co = estado.hc.consulta;
  return `${area('motivo.paciente', 'Motivo de consulta según el paciente *', { alto: 2 })}
    ${chk('motivo.literal', 'Es cita literal (se escribe entre comillas con "(paciente)")')}
    ${co.fuente !== 'Directa' ? area('motivo.informante', `Motivo según ${esc(co.fuenteQuien || 'el informante')}`, { alto: 2 }) : ''}
    ${area('motivo.expectativa', 'Expectativa de la atención (cita literal, opcional)', { alto: 2 })}`;
}

function secHeredo() {
  const h = estado.hc.heredo;
  const campos = [['familiar', 'Familiar', 'select', K.FAMILIARES], ['enfermedad', 'Enfermedad o antecedente']];
  const conOtro = (p) => (get(estado.hc, p).some((x) => x.familiar === 'Otro') ? [...campos, ['otro', 'Otro familiar']] : campos);
  return `${chk('heredo.interrogado', 'Interrogados (todo negado salvo lo que agregue)', { r: true })}
    ${h.interrogado ? `<h4>Médicos</h4>${listaUI('heredo.medicos', conOtro('heredo.medicos'), { nuevo: { familiar: '', enfermedad: '', otro: '' }, agregar: 'Agregar antecedente médico' })}
    <h4>Psiquiátricos</h4>${listaUI('heredo.psiquiatricos', conOtro('heredo.psiquiatricos'), { nuevo: { familiar: '', enfermedad: '', otro: '' }, agregar: 'Agregar antecedente psiquiátrico' })}
    <p>Desconoce antecedentes de la línea:</p>${grupo('heredo.desconoce', ['Materna', 'Paterna'])}` : ''}`;
}

function secNoPatologicos() {
  return K.NO_PATOLOGICOS.map(([k, t, pl, fill]) => area(`noPatologicos.${k}`, t, { fill, plantilla: pl, alto: 3 })).join('');
}

function secPatologicos() {
  const ap = estado.hc.patologicos;
  if (!ap.interrogado) return chk('patologicos.interrogado', 'Interrogados', { r: true });
  const rapidos = (p, catalogo) => `<div class="fila">${catalogo.map(([et, nombre]) => `<button type="button" class="chico" data-quick="${p}" data-v="${esc(nombre)}">${esc(et)}</button>`).join('')}</div>`;
  return `${chk('patologicos.interrogado', 'Interrogados (todo negado salvo lo que agregue)', { r: true })}
    ${K.RUBROS_APP.map(([k, t]) => {
      let cuerpo;
      if (k === 'alergias') {
        const campos = [['sustancia', 'Sustancia o medicamento'], ['reaccion', 'Reacción', 'select', K.REACCIONES]];
        if (ap.alergias.some((x) => x.reaccion === 'Otro')) campos.push(['otra', 'Otra reacción']);
        cuerpo = listaUI('patologicos.alergias', campos, { nuevo: { sustancia: '', reaccion: '', otra: '' }, agregar: 'Agregar alergia' });
      } else if (k === 'medicamentos') {
        cuerpo = listaUI('patologicos.medicamentos', [['texto', 'Medicamento, dosis y esquema']], { nuevo: { texto: '' }, agregar: 'Agregar medicamento' })
          + '<p class="nota">Ejemplo: levotiroxina 50 mcg tabletas vía oral 1-0-0</p>';
      } else {
        const ej = { cronicos: 'diagnosticado hace 5 años', quirurgicos: 'en 2015', transfusionales: 'en 2010' }[k] || 'en 2020';
        cuerpo = (k === 'cronicos' ? rapidos('patologicos.cronicos', K.CRONICOS) : k === 'neurologicos' ? rapidos('patologicos.neurologicos', K.NEUROLOGICOS) : '')
          + listaUI(`patologicos.${k}`, [['texto', k === 'transfusionales' ? 'Detalle' : 'Cuál'], ['cuando', `Cuándo (p. ej. "${ej}")`]], { nuevo: { texto: '', cuando: '' } });
      }
      return `<h4>${t}</h4>${cuerpo}`;
    }).join('')}`;
}

function secGineco() {
  const g = estado.hc.gineco;
  if (!g.activo) return chk('gineco.activo', 'Activar antecedentes ginecoobstétricos', { r: true });
  const G = (Number(g.p) || 0) + (Number(g.c) || 0) + (Number(g.a) || 0);
  return `${chk('gineco.activo', 'Incluir antecedentes ginecoobstétricos', { r: true })}
    <div class="fila">${num('gineco.menarca', 'Menarca (años)')}${sel('gineco.ciclos', 'Ciclos', ['regulares', 'irregulares'], { vacio: '—' })}${num('gineco.cada', 'Cada (días)')}${num('gineco.dias', 'x días de sangrado')}</div>
    ${txt('gineco.fum', 'FUM (fecha o aproximado)', 'placeholder="Ejemplo: hace 3 semanas"')}
    <div class="fila">${num('gineco.p', 'P')}${num('gineco.c', 'C')}${num('gineco.a', 'A')}<span>G${G}</span></div>
    <div class="fila">${sel('gineco.embarazo', 'Embarazo actual', ['No', 'Sí', 'Posible'], { vacio: '—', r: true })}${sel('gineco.lactancia', 'Lactancia actual', ['No', 'Sí'], { vacio: '—', r: true })}</div>
    ${H.alertaEmbarazo(estado.hc) ? '<p class="aviso">Embarazo o lactancia: aparecerá una alerta en el plan farmacológico.</p>' : ''}
    ${sel('gineco.metodo', 'Método anticonceptivo', ['Ninguno', 'Hormonal oral', 'Inyectable', 'Implante', 'DIU', 'Preservativo', 'OTB', 'Otro'], { vacio: '—', r: true })}
    ${g.metodo === 'Otro' ? txt('gineco.metodoOtro', 'Otro método') : ''}
    <div class="fila">${num('gineco.menopausia', 'Menopausia (edad, si aplica)')}</div>
    ${txt('gineco.hormonal', 'Tratamiento hormonal (si aplica)')}`;
}

function secSustancias() {
  const su = estado.hc.sustancias;
  if (!su.interrogado) return chk('sustancias.interrogado', 'Interrogados', { r: true });
  const items = su.lista.map((x, i) => {
    const a = (k) => `data-l="sustancias.lista" data-i="${i}" data-k="${k}"`;
    const v = (k) => esc(x[k] || '');
    return `<div class="item"><strong>${esc(x.sustancia)}</strong>
      ${x.sustancia === 'Otro' ? `<label class="corto">Cuál <input type="text" ${a('otro')} value="${v('otro')}"></label>` : ''}
      <div class="fila"><label class="corto">Edad de inicio <input type="text" inputmode="numeric" ${a('inicio')} value="${v('inicio')}"></label>
      <label class="corto">Estado <select ${a('estado')} data-r="1">${opciones(['Consumo activo', 'Sin consumo'], x.estado, '—')}</select></label></div>
      ${x.estado === 'Sin consumo'
        ? `<label class="corto crece">Sin consumo desde <input type="text" ${a('desde')} value="${v('desde')}" placeholder="hace 2 años"></label>`
        : `<label class="corto crece">Cantidad y frecuencia en el último año <input type="text" ${a('cantidad')} value="${v('cantidad')}"></label>
           <label class="corto crece">Último consumo <input type="text" ${a('ultimo')} value="${v('ultimo')}" placeholder="hace 3 días"></label>`}
      <button type="button" class="chico" data-del="sustancias.lista" data-i="${i}">Quitar</button></div>`;
  }).join('');
  return `${chk('sustancias.interrogado', 'Interrogados (todo negado salvo lo que agregue)', { r: true })}
    <div class="fila">${K.SUSTANCIAS.map((s) => `<button type="button" class="chico" data-add="sustancias.lista" data-nuevo='${esc(JSON.stringify({ sustancia: s, otro: '', inicio: '', cantidad: '', ultimo: '', estado: 'Consumo activo', desde: '' }))}'>${esc(s)}</button>`).join('')}</div>
    ${items}
    ${chk('sustancias.ampliar', 'Ampliar información (sospecha de consumo problemático en el pasado)', { r: true })}
    ${su.ampliar ? `<p>Conductas de riesgo asociadas:</p>${grupo('sustancias.riesgos', K.RIESGOS_CONSUMO)}${txt('sustancias.riesgoOtro', 'Otra conducta de riesgo')}
      ${txt('sustancias.psicosis', 'Síntomas psicóticos asociados al consumo (describa; vacío = no)')}
      <p>Tratamiento previo por consumo:</p>${grupo('sustancias.tratamiento', K.TRATAMIENTO_CONSUMO)}` : ''}`;
}

function secSaludMental() {
  return K.SALUD_MENTAL.map(([k, t, pl, fill]) => {
    const x = estado.hc.saludMental[k];
    return `<h4>${t}${k === 'intentos' && !x.negado ? ` (${H.numeroIntentos(estado.hc)})` : ''}</h4>
      ${chk(`saludMental.${k}.negado`, 'Interrogados y negados', { r: true })}
      ${x.negado ? '' : area(`saludMental.${k}.texto`, 'Descripción (una entrada numerada por evento, en orden cronológico)', { fill, plantilla: pl, alto: 3 })}`;
  }).join('');
}

function secPerinatales() {
  const pe = estado.hc.perinatales;
  if (!pe.interrogado) return chk('perinatales.interrogado', 'Interrogados', { r: true });
  const hitos = K.HITOS.map(([k, nombre, max]) => {
    const h = pe.hitos[k] || {};
    const meses = h.valor ? Number(h.valor) * (h.unidad === 'años' ? 12 : 1) : 0;
    const fuera = !h.desconoce && meses > max;
    return `<div class="fila"><span class="hito">${mayus(nombre)}</span>
      <input type="text" inputmode="decimal" aria-label="${nombre}" data-h="${k}" data-hk="valor" value="${esc(h.valor || '')}" style="width:5rem">
      <select data-h="${k}" data-hk="unidad" aria-label="Unidad">${['meses', 'años'].map((u) => `<option ${(h.unidad || 'meses') === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
      <label class="chk"><input type="checkbox" data-h="${k}" data-hk="desconoce" ${h.desconoce ? 'checked' : ''}> desconoce</label>
      ${fuera ? `<span class="error">Fuera de lo esperado (≈${max < 24 ? `${max} meses` : `${max / 12} años`}; referencia orientativa)</span>` : ''}</div>`;
  }).join('');
  return `${chk('perinatales.interrogado', 'Interrogados', { r: true })}
    ${area('perinatales.texto', 'Texto', { fill: K.PERINATALES_BOTONES, plantilla: K.PERINATALES_PLANTILLA, alto: 5 })}
    <h4>Hitos del desarrollo</h4>${hitos}
    ${chk('perinatales.concordantes', 'Hitos concordantes con sus pares')}
    ${chk('perinatales.enuresis', 'Refiere enuresis o encopresis', { r: true })}
    ${pe.enuresis ? txt('perinatales.enuresisTexto', 'Descripción') : ''}`;
}
const mayus = (t) => t[0].toUpperCase() + t.slice(1);

function secPadecimiento() {
  const pa = estado.hc.padecimiento;
  return `${K.PADECIMIENTO.map(([k, t, pl]) => area(`padecimiento.${k}`, `${t}`, { plantilla: pl, alto: 4 })).join('')}
    <p>Estresores previos al inicio:</p>${grupo('padecimiento.estresores', K.ESTRESORES, { r: true })}
    <h4>Espectro suicida al momento de la valoración (siempre se escribe)</h4>
    <div class="fila">${chk('padecimiento.fantasias', 'Fantasías de muerte', { r: true })}${chk('padecimiento.ideacion', 'Ideación', { r: true })}${chk('padecimiento.intencion', 'Intención', { r: true })}${chk('padecimiento.plan', 'Plan', { r: true })}</div>
    <p class="nota">Lo no marcado se redacta como negado.</p>
    ${txt('padecimiento.protectores', 'Factores protectores', 'placeholder="Ejemplo: su sobrina y su hermana"')}
    <p>Niega otros síntomas (quite los que ya describió en el relato):</p>${grupo('padecimiento.negativos', K.NEGATIVOS)}
    ${pa.ideacion || pa.intencion || pa.plan ? '<p class="aviso">Hay espectro suicida positivo: revise la evaluación de riesgos y el plan.</p>' : ''}`;
}

function secIAyS() {
  return `<p class="nota">Todo negado por defecto. Escriba solo lo positivo (síntoma y tiempo). Si todo queda vacío, el bloque no aparece en la nota.</p>
    ${K.SISTEMAS.map((s) => txt(`iays.${s}`, s)).join('')}`;
}

function secEF() {
  const ef = estado.hc.ef, pres = estado.hc.consulta.modalidad === 'Presencial';
  const imc = H.calcularIMC(ef.peso, ef.talla);
  return `${sel('ef.biotipo', 'Biotipo (también somatotipo del examen mental)', K.BIOTIPOS, { vacio: '—' })}
    ${pres ? `<div class="fila">${num('ef.ta', 'TA (mmHg)')}${num('ef.fc', 'FC (lpm)')}${num('ef.fr', 'FR (rpm)')}${num('ef.temp', 'Temp (°C)')}</div>` : '<p class="nota">Videollamada: no se registran signos vitales.</p>'}
    <div class="fila">${num('ef.peso', pres ? 'Peso (kg)' : 'Peso referido (kg)')}${num('ef.talla', pres ? 'Talla (m)' : 'Talla referida (m)')}<span data-imc>${imc ? `IMC ${imc}` : ''}</span></div>
    ${area('ef.texto', `Exploración por regiones (plantilla ${pres ? 'presencial' : 'videollamada'}; la primera frase se toma de la ficha)`, { plantilla: K.plantillaEF(estado.hc.consulta.modalidad), alto: 6 })}`;
}

function secEM() {
  const em = estado.hc.em;
  if (em.manual) {
    return `${chk('em.manual', 'Editar el texto a mano', { r: true })}
      ${area('em.texto', 'Texto del examen mental', { alto: 10 })}
      <p class="nota">Al desmarcar, se vuelve a usar la plantilla con botones.</p>`;
  }
  const campo = (k, t) => `<div class="fila">${sel(`em.${k}`, t, K.EM[k], { vacio: '—' })}<label class="corto crece">u otro <input type="text" data-c="em.otros.${k}" value="${esc(em.otros[k] || '')}"></label></div>`;
  return `${campo('expresion', 'Expresión facial que denota')}
    ${campo('psicomotriz', 'Función psicomotriz')}
    ${campo('curso', 'Curso del pensamiento')}
    <p>Contenido del pensamiento:</p>${grupo('em.contenido', K.EM.contenido)}
    <label class="corto crece">Otro contenido <input type="text" data-c="em.otros.contenido" value="${esc(em.otros.contenido || '')}"></label>
    ${txt('em.animo', 'Estado de ánimo referido (palabras del paciente)', 'placeholder="Ejemplo: muy triste"')}
    ${campo('afecto', 'Afecto impresiona')}
    ${campo('senso', 'Sensopercepción')}
    ${campo('conciencia', 'Conciencia de la enfermedad')}
    ${campo('juicio', 'Juicio')}
    <p class="nota">Ideación suicida u homicida se toma del espectro suicida del padecimiento actual.</p>
    ${chk('em.manual', 'Editar el texto a mano', { r: true })}`;
}

function secRiesgo() {
  const auto = estado.M.factoresAuto(estado.hc);
  const r = estado.hc.riesgo;
  return `<p>Factores de riesgo tomados de lo capturado (desmarque los que no apliquen):</p>
    ${auto.length ? grupo('riesgo.excluidos', auto, { inverso: true }) : '<p class="nota">Ninguno detectado en lo capturado.</p>'}
    <p>Factores de riesgo actuales:</p>${grupo('riesgo.actuales', K.RIESGOS_ACTUALES)}
    ${txt('riesgo.otro', 'Otro factor de riesgo')}
    <label for="prot">Factores protectores</label><input id="prot" type="text" data-c="riesgo.protectores" value="${esc(r.protectores ?? estado.hc.padecimiento.protectores)}">
    <p class="nota">Se toman del padecimiento actual; si los cambia aquí, se usa lo que escriba aquí.</p>
    <p><strong>Riesgo suicida *</strong> (juicio clínico; PSIQUE no lo calcula)</p>
    <div class="fila">${K.NIVELES_RIESGO.map((x) => `<label class="chk"><input type="radio" name="nivel" data-c="riesgo.nivel" value="${x}" ${r.nivel === x ? 'checked' : ''}> ${x}</label>`).join('')}</div>`;
}

function secEstudios() {
  const items = estado.hc.estudios.map((e, i) => {
    const cat = K.ESTUDIOS.find((x) => x[0] === e.tipo);
    const a = (k) => `data-l="estudios" data-i="${i}" data-k="${k}"`;
    const cuerpo = cat && cat[2]
      ? `<div class="fila">${cat[2].map(([an, u], j) => {
        const v = (e.valores || [])[j] || {};
        return `<label class="corto">${an} <input type="text" inputmode="decimal" data-est="${i}" data-j="${j}" data-ek="valor" value="${esc(v.valor || '')}" style="width:5rem"> ${esc(u)}
          <input type="checkbox" data-est="${i}" data-j="${j}" data-ek="alterado" ${v.alterado ? 'checked' : ''} aria-label="${an} alterado"> alterado</label>`;
      }).join('')}</div>`
      : `<label class="corto crece">Resultado <input type="text" ${a('texto')} value="${esc(e.texto || '')}" placeholder="Ejemplo: sin alteraciones"></label>
         <label class="chk"><input type="checkbox" ${a('alterado')} ${e.alterado ? 'checked' : ''}> alterado</label>`;
    return `<div class="item"><strong>${esc(e.tipo === 'Otro' ? 'Otro estudio' : e.tipo)}</strong>
      ${e.tipo === 'Otro' ? `<label class="corto">Nombre abreviado <input type="text" ${a('otro')} value="${esc(e.otro || '')}"></label>` : ''}
      <label class="corto">Fecha <input type="date" ${a('fecha')} value="${esc(e.fecha || '')}"></label>
      ${cuerpo}<button type="button" class="chico" data-del="estudios" data-i="${i}">Quitar</button></div>`;
  }).join('');
  return `<p class="nota">Resultados que trae el paciente. Lo alterado sale en negritas. Si no hay estudios, el bloque no aparece.</p>
    <div class="fila">${K.ESTUDIOS.map(([t]) => `<button type="button" class="chico" data-estudio="${esc(t)}">${esc(t)}</button>`).join('')}</div>${items}`;
}

function secEscalas() {
  const items = estado.hc.escalas.map((e, i) => {
    const a = (k) => `data-l="escalas" data-i="${i}" data-k="${k}"`;
    const ref = K.ESCALAS.find((x) => x[0] === e.escala);
    return `<div class="item fila"><strong>${esc(e.escala)}</strong>
      <label class="corto">Fecha <input type="date" ${a('fecha')} value="${esc(e.fecha || '')}"></label>
      <label class="corto">Puntaje <input type="text" inputmode="numeric" ${a('puntaje')} data-escala="${i}" value="${esc(e.puntaje)}" style="width:5rem"></label>
      <label class="corto crece">Interpretación <input type="text" ${a('interpretacion')} value="${esc(e.interpretacion)}"></label>
      <span class="nota">${ref && ref[2].length ? `rango 0–${ref[1]}` : 'sin puntaje total'}</span>
      <button type="button" class="chico" data-del="escalas" data-i="${i}">Quitar</button></div>`;
  }).join('');
  return `<p class="nota">PSIQUE no aplica ni califica escalas: usted captura el puntaje y la interpretación se sugiere por rango (orientativo, por verificar).</p>
    <div class="fila">${K.ESCALAS.map(([t]) => `<button type="button" class="chico" data-escala-nueva="${esc(t)}">${esc(t)}</button>`).join('')}</div>${items}`;
}

function secDiagnosticos() {
  const dx = estado.hc.diagnosticos;
  const items = dx.psiquiatricos.map((d, i) => `<div class="item fila">
      <label class="corto crece">Diagnóstico ${i + 1} <input type="text" list="dx-sug" data-l="diagnosticos.psiquiatricos" data-i="${i}" data-k="texto" value="${esc(d.texto)}"></label>
      <label class="corto">Clasificación <select data-l="diagnosticos.psiquiatricos" data-i="${i}" data-k="clasificacion">${opciones(K.CLASIFICACIONES, d.clasificacion, '—')}</select></label>
      <button type="button" class="chico" data-del="diagnosticos.psiquiatricos" data-i="${i}">Quitar</button></div>`).join('');
  const gaf = K.GAF.find(([r]) => r === dx.efg);
  return `<datalist id="dx-sug">${K.DIAGNOSTICOS_FRECUENTES.map((d) => `<option value="${esc(d)}">`).join('')}</datalist>
    <h4>Psiquiátricos (DSM-5-TR por defecto)</h4>${items}
    <button type="button" class="chico" data-add="diagnosticos.psiquiatricos" data-nuevo='${esc(JSON.stringify({ texto: '', clasificacion: 'DSM-5-TR' }))}'>Agregar diagnóstico</button>
    ${txt('diagnosticos.personalidad', 'Personalidad')}
    <label for="otra">Otra condición médica</label><input id="otra" type="text" data-c="diagnosticos.otraCondicion" value="${esc(dx.otraCondicion ?? H.otraCondicionAuto(estado.hc))}">
    <label for="estr">Estresores psicosociales</label><input id="estr" type="text" data-c="diagnosticos.estresores" value="${esc(dx.estresores ?? H.estresoresAuto(estado.hc))}" placeholder="Ejemplo: pérdida de empleo, conflicto de pareja">
    <p class="nota">Se toman de antecedentes patológicos y del padecimiento actual; puede editarlos.</p>
    ${sel('diagnosticos.efg', 'EFG (rango)', K.GAF.map(([r]) => r), { vacio: '—', r: true })}
    ${gaf ? `<p class="nota">${esc(gaf[0])}: ${esc(gaf[1])}</p>` : ''}`;
}

export const catalogoMeds = () => [...K.MEDICAMENTOS, ...(ctx.prefs?.medicamentos || [])];

function medsUI({ motivo = false } = {}) {
  const an = estado.hc.analisis;
  const cat = catalogoMeds();
  const meds = an.meds.map((m, i) => {
    const a = (k) => `data-l="analisis.meds" data-i="${i}" data-k="${k}"`;
    const s = (k, ops, r = false) => `<select ${a(k)} ${r ? 'data-r="1"' : ''}>${ops.map((o) => `<option ${m[k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    return `<div class="item">
      <div class="fila"><label class="corto crece">Medicamento <input type="text" list="med-sug" ${a('generico')} data-med="${i}" value="${esc(m.generico)}"></label>
      <label class="corto">Concentración <input type="text" inputmode="decimal" ${a('concentracion')} value="${esc(m.concentracion)}" style="width:5rem"></label>
      <label class="corto">Unidad ${s('unidad', ['mg', 'mcg', 'gr'])}</label>
      <label class="corto">Forma ${s('forma', K.FORMAS)}</label><label class="corto">Vía ${s('via', K.VIAS)}</label></div>
      <div class="fila"><label class="corto">Mañana ${s('m', K.TOMAS)}</label><label class="corto">Tarde ${s('t', K.TOMAS)}</label><label class="corto">Noche ${s('n', K.TOMAS)}</label>
      <label class="corto">Estado ${s('estado', K.ESTADOS_MED)}</label>
      <label class="chk"><input type="checkbox" ${a('prn')} ${m.prn ? 'checked' : ''} data-r="1"> En caso necesario</label></div>
      ${m.prn ? `<div class="fila"><label class="corto crece">En caso de <input type="text" ${a('prnMotivo')} value="${esc(m.prnMotivo || '')}" placeholder="insomnio"></label><label class="corto">Máximo al día <input type="text" ${a('prnMax')} value="${esc(m.prnMax || '')}" style="width:5rem"></label></div>` : ''}
      <div class="fila"><label class="corto crece">Indicación especial <input type="text" ${a('indicacion')} value="${esc(m.indicacion || '')}" placeholder="aumentar a 1-0-0 en 7 días"></label>
      <label class="corto crece">Objetivo (opcional, no sale en la nota) <input type="text" ${a('objetivo')} value="${esc(m.objetivo || '')}" placeholder="para insomnio"></label></div>
      ${motivo && ['aumenta', 'disminuye', 'suspende'].includes(m.estado) ? `<label class="corto crece">Motivo del cambio (solo para el resumen longitudinal) <input type="text" ${a('motivoCambio')} value="${esc(m.motivoCambio || '')}" placeholder="respuesta parcial"></label>` : ''}
      <p class="nota">En la nota: ${esc(m.generico ? H.textoMedicamento(m) : '—')}</p>
      <button type="button" class="chico" data-del="analisis.meds" data-i="${i}">Quitar</button></div>`;
  }).join('');
  const nuevoMed = { generico: '', concentracion: '', unidad: 'mg', forma: 'tabletas', via: 'oral', m: '1', t: '0', n: '0', estado: 'inicia', prn: false, prnMotivo: '', prnMax: '', indicacion: '', objetivo: '', motivoCambio: '' };
  return `<datalist id="med-sug">${cat.map(([g, mg]) => `<option value="${esc(g)}">${esc(`${g} ${mg} mg`)}</option>`).join('')}</datalist>
    ${meds}<button type="button" class="chico" data-add="analisis.meds" data-nuevo='${esc(JSON.stringify(nuevoMed))}'>Agregar medicamento</button>`;
}

function secAnalisis() {
  const an = estado.hc.analisis, md = an.medidas;
  const sol = estado.M.solicitados(estado.hc, estado.paciente);
  return `${H.alertaEmbarazo(estado.hc) ? '<p class="aviso"><strong>Alerta:</strong> embarazo o lactancia registrados. Considérelo en la elección de medicamentos.</p>' : ''}
    <div class="fila"><button type="button" id="borrador" class="chico">${an.texto.trim() ? 'Reemplazar con borrador de lo capturado' : 'Generar borrador con lo capturado'}</button></div>
    ${area('analisis.texto', 'Análisis (un párrafo; las frases con ___ no entran a la nota)', { alto: 8 })}
    <h4>Tratamiento farmacológico</h4>
    ${estado.nota.tipo === 'Nota subsecuente' ? '<p class="nota">Precargado de la última consulta con "(continúa)". Cambie el estado si aumenta, disminuye o suspende.</p>' : ''}
    ${medsUI({ motivo: estado.nota.tipo === 'Nota subsecuente' })}
    <h4>Medidas adicionales</h4>
    ${chk('analisis.medidas.estudios', `Se solicitan estudios de laboratorio${sol.length ? ` (${sol.join(', ')})` : ''}`, { r: true })}
    ${md.estudios ? `<div class="fila">${sol.length ? '' : '<span class="nota">Elija los estudios:</span>'}${sol.map((e) => `<button type="button" class="chico" data-quitar-est="${esc(e)}">Quitar ${esc(e)}</button>`).join('')}
      <select id="agregar-est" aria-label="Agregar estudio"><option value="">Agregar estudio…</option>${['QS', 'BH', 'PFH', 'PL', 'PFT', 'ES', 'EGO', 'HbA1c', 'PRL', 'Vit D', 'PIE', 'ECG', 'EEG', 'TAC', 'RM'].filter((x) => !sol.includes(x)).map((x) => `<option>${x}</option>`).join('')}</select></div>` : ''}
    ${K.MEDIDAS_DEFECTO.map(([k, t]) => chk(`analisis.medidas.${k}`, t)).join('')}
    <p>Agregar del catálogo:</p><div class="fila">${K.MEDIDAS_CATALOGO.map((t) => `<button type="button" class="chico" data-medida="${esc(t)}">${esc(t.replace(/\.$/, ''))}</button>`).join('')}</div>
    ${md.extra.map((t, i) => `<div class="fila"><input type="text" data-extra="${i}" value="${esc(t)}" aria-label="Medida ${i + 1}" style="flex:1"><button type="button" class="chico" data-del-extra="${i}">Quitar</button></div>`).join('')}
    <button type="button" class="chico" data-medida="">Agregar otra medida</button>`;
}

function secPronosticoCierre() {
  const pro = ctx.consultorio.profesional;
  return `<div class="fila">${sel('pronostico.vida', 'Para la vida', K.PRONOSTICOS, { vacio: '—' })}${sel('pronostico.funcion', 'Para la función', K.PRONOSTICOS, { vacio: '—' })}</div>
    ${fecha('cierre.proximaCita', 'Próxima cita (solo fecha; quedará en la agenda como seguimiento pendiente)')}
    <p class="nota">Cierre: ${esc((pro.nombre || '').toUpperCase())} · Cédula profesional ${esc(pro.cedula)} · ${esc(pro.institucion)}${pro.firma ? ' · con firma' : ' · sin imagen de firma (se carga en Mi consultorio)'}</p>`;
}

// ---------- pantalla principal ----------
export async function pantallaHC(notaId) {
  pintar('<p>Cargando…</p>');
  const nota = await ctx.notas.obtener(notaId);
  const paciente = await ctx.pacientes.obtener(nota.pacienteId);
  if (nota.estado === 'Firmada') return pantallaNotaFirmada(nota, paciente);
  const M = MODELOS_VISTA[nota.tipo];
  estado = { nota, paciente, hc: nota.datos, M, abiertas: new Set(M.abiertas), timer: null, modo: 'editar', guardado: '', pend: [], ia: null };
  if (nota.tipo === 'Nota subsecuente') {
    const h = await ctx.historial.obtener(paciente.id, paciente);
    estado.pend = pendientes(h, { paciente, reglas: ctx.prefs.vigilancia, catalogo: catalogoMeds() }).lista;
  }
  dibujar();
}

const SECCIONES = [
  ['consulta', 'Datos de la consulta', secConsulta],
  ['ficha', 'Ficha de identificación', secFicha],
  ['motivo', 'Motivo de consulta y expectativa', secMotivo],
  ['heredo', 'Antecedentes heredofamiliares', secHeredo],
  ['nopat', 'Antecedentes personales no patológicos', secNoPatologicos],
  ['pat', 'Antecedentes personales patológicos', secPatologicos],
  ['gineco', 'Antecedentes ginecoobstétricos', secGineco],
  ['sust', 'Consumo de sustancias', secSustancias],
  ['sm', 'Salud mental previa', secSaludMental],
  ['peri', 'Antecedentes perinatales y desarrollo', secPerinatales],
  ['pa', 'Padecimiento actual', secPadecimiento],
  ['iays', 'Interrogatorio por aparatos y sistemas', secIAyS],
  ['ef', 'Exploración física', secEF],
  ['em', 'Examen mental', secEM],
  ['riesgo', 'Evaluación de riesgos', secRiesgo],
  ['est', 'Estudios de laboratorio y gabinete', secEstudios],
  ['esc', 'Clinimetría', secEscalas],
  ['dx', 'Diagnósticos', secDiagnosticos],
  ['plan', 'Análisis y plan', secAnalisis],
  ['cierre', 'Pronóstico y cierre', secPronosticoCierre],
];

// ---------- nota subsecuente (M04) ----------
function listaPendientes() {
  if (!estado.pend.length) return '';
  return `<div class="aviso"><strong>Pendientes clínicos</strong><ul>${estado.pend.map((x) => `<li>${esc(x.texto)}</li>`).join('')}</ul>
    <span class="nota">Se cierran solos al capturar el resultado, o en el expediente.</span></div>`;
}

function secSubConsulta() {
  const co = estado.hc.consulta, p = estado.paciente;
  return `${listaPendientes()}
    ${fecha('consulta.fecha', 'Fecha')}
    <p>Consulta n.º ${co.numero}${co.horario ? ` · <span class="nota">Horario programado: ${esc(co.horario)}</span>` : ''}</p>
    ${sel('consulta.modalidad', 'Modalidad', ['Presencial', 'Videollamada'], { r: true })}
    ${chk('consulta.acompanado', 'Acude acompañado(a)', { r: true })}
    ${co.acompanado ? txt('consulta.parentesco', 'En compañía de su (parentesco)', 'placeholder="Ejemplo: madre"') : ''}
    ${esMenor(p, co.fecha) ? `<div class="caja"><strong>Menor de edad</strong>
      ${sel('consulta.tutor', '¿El acompañante es su tutor legal?', ['Sí', 'No'])}
      ${chk('consulta.aviso', 'Se dio el aviso de límites de confidencialidad')}
      ${chk('consulta.aSolas', 'Se realizó parte de la entrevista a solas')}</div>` : ''}`;
}

function secSubP() {
  const B = S.generarSub(estado.hc, estado.paciente, ctx.consultorio);
  const fin = B.findIndex((b) => b.titulo === 'SUBJETIVO');
  return `<div class="nota-clinica">${H.aHTML(B.slice(0, fin < 0 ? 1 : fin), { esc })}</div>
    <p class="nota">Se arma sola con el expediente y la última nota. Puede ajustar:</p>
    ${txt('presentacion.cohabita', 'Cohabita con', 'placeholder="Ejemplo: madre y hermana"')}
    ${txt('presentacion.alergias', 'Alergias', 'placeholder="negadas"')}
    ${area('presentacion.antecedentes', 'Antecedentes de relevancia (vacío = no aparece)', { alto: 2 })}
    <button type="button" class="chico" data-ir-exp="1">Editar datos en el expediente</button>`;
}

function secSubS() {
  const s = estado.hc.s, pa = estado.hc.padecimiento, prev = estado.hc.previo;
  return `${prev.subjetivo ? `<div class="caja previo" role="note"><strong>Subjetivo de la consulta anterior · solo guía, no se copia a la nota</strong><p>${esc(prev.subjetivo)}</p></div>` : ''}
    ${area('s.evolucion', 'Evolución desde la última consulta (mejoría, persistencia, síntomas nuevos; citas con (paciente) o (familiar))', { alto: 4 })}
    <div class="fila">${sel('s.apego', 'Apego al tratamiento', ['adecuado', 'parcial', 'nulo'], { vacio: '— (sin tratamiento)', r: true })}
    ${s.apego && s.apego !== 'adecuado' ? `<label class="corto crece">Motivo <input type="text" data-c="s.apegoMotivo" value="${esc(s.apegoMotivo)}" placeholder="olvidos"></label>` : ''}</div>
    <div class="fila">${sel('s.efectos', 'Efectos adversos', ['niega', 'refiere'], { vacio: '—', r: true })}
    ${s.efectos === 'refiere' ? `<label class="corto crece">Cuáles <input type="text" data-c="s.efectosTexto" value="${esc(s.efectosTexto)}" placeholder="náusea leve"></label>` : ''}</div>
    <p>Estresores nuevos:</p>${grupo('padecimiento.estresores', K.ESTRESORES, { r: true })}
    ${txt('s.estresoresTexto', 'Detalle de estresores nuevos (opcional)')}
    <h4>Espectro suicida (siempre se escribe)</h4>
    <div class="fila">${chk('padecimiento.fantasias', 'Fantasías de muerte', { r: true })}${chk('padecimiento.ideacion', 'Ideación', { r: true })}${chk('padecimiento.intencion', 'Intención', { r: true })}${chk('padecimiento.plan', 'Plan', { r: true })}</div>
    <p class="nota">Lo no marcado se redacta como negado.</p>
    ${txt('padecimiento.protectores', 'Factores protectores', 'placeholder="Ejemplo: a su hija"')}
    <p>Niega otros síntomas:</p>${grupo('padecimiento.negativos', K.NEGATIVOS)}
    ${pa.ideacion || pa.intencion || pa.plan ? '<p class="aviso">Hay espectro suicida positivo: revise el riesgo y considere el plan de seguridad.</p>' : ''}`;
}

function secSubO() {
  const d = estado.hc, pres = d.consulta.modalidad === 'Presencial';
  const est = H.textoEstudios(d.previo.estudios);
  const esc2 = textoClinimetria(d.previo.escalas);
  return `${chk('emRevisado', 'Confirmo el examen mental (viene precargado de la consulta anterior; cambie lo necesario)', { r: true })}
    <h4>Examen mental</h4>${secEM()}
    <h4>Exploración física</h4>
    ${chk('ef.alteraciones', 'Hay alteraciones que describir', { r: true })}
    ${d.ef.alteraciones ? area('ef.texto', 'Exploración física (concisa)', { alto: 2 }) : `<p class="nota">En la nota: ${pres ? 'Exploración física sin alteraciones.' : 'Exploración física diferida por modalidad a distancia.'}</p>`}
    <div class="fila">${num('ef.peso', pres ? 'Peso (kg, opcional)' : 'Peso referido (kg, opcional)')}${sel('ef.biotipo', 'Somatotipo', K.BIOTIPOS, { vacio: '—' })}</div>
    <p class="nota">Estudios y clinimetría anteriores se agregan solos a la nota${est.length || esc2 ? `: ${esc([...est, esc2].filter(Boolean).join(' '))}` : ' (aún no hay)'}. Capture abajo solo los nuevos.</p>`;
}

function secSubCierre() {
  const pro = ctx.consultorio.profesional;
  return `${fecha('cierre.proximaCita', 'Próxima cita (solo fecha; quedará en la agenda como seguimiento pendiente)')}
    <p class="nota">Cierre: ${esc((pro.nombre || '').toUpperCase())} · Cédula profesional ${esc(pro.cedula)} · ${esc(pro.institucion)}</p>`;
}

const SECCIONES_SUB = [
  ['consulta', 'Datos de la consulta', secSubConsulta],
  ['p', 'P · Presentación', secSubP],
  ['s', 'S · Subjetivo', secSubS],
  ['o', 'O · Objetivo', secSubO],
  ['est', 'Estudios nuevos', secEstudios],
  ['esc', 'Clinimetría nueva', secEscalas],
  ['dx', 'Diagnósticos (precargados)', secDiagnosticos],
  ['riesgo', 'Riesgo suicida', secRiesgo],
  ['plan', 'Análisis y plan', secAnalisis],
  ['cierre', 'Próxima cita y cierre', secSubCierre],
];

// ---------- nota de alta (M11.15) ----------
function secAltaMotivo() {
  const d = estado.hc;
  return `${fecha('consulta.fecha', 'Fecha')}
    ${sel('motivo', 'Motivo de la finalización *', MOTIVOS_FIN, { r: true })}
    ${d.motivo === 'Otro' ? txt('motivoOtro', 'Cuál') : ''}
    ${d.motivo === 'Fallecimiento' ? `${fecha('fallecimiento.fecha', 'Fecha de fallecimiento')}${txt('fallecimiento.causa', 'Causa (si se conoce)')}<p class="nota">Con fallecimiento, la nota lleva solo fecha y causa.</p>`
      : `<div class="fila">${fecha('periodo.desde', 'Inicio de la atención')}${num('periodo.consultas', 'Número de consultas')}</div>`}
    <p class="nota">Al firmar, el expediente pasa a "Atención finalizada" con este motivo. Si el paciente regresa, vuelve a Activo y conserva su historial.</p>`;
}
const SECCIONES_ALTA = [
  ['motivo', 'Motivo y periodo de atención', secAltaMotivo],
  ['dx', 'Diagnósticos finales', secDiagnosticos],
  ['evol', 'Evolución', () => area('evolucion', 'Evolución durante la atención', { alto: 5 })],
  ['trat', 'Tratamiento al egreso', () => medsUI()],
  ['rec', 'Recomendaciones y datos de alarma', () => `${area('recomendaciones', 'Recomendaciones y datos de alarma', { alto: 4 })}<p class="nota">Siempre se agrega: "Puede regresar a consulta cuando lo necesite."</p>`],
];

const MODELOS_VISTA = {
  'Historia clínica': {
    titulo: 'Historia clínica de primera vez', secciones: SECCIONES, abiertas: ['consulta', 'motivo'], generar: H.generarHC, revisar: H.revisarHC,
    factoresAuto: H.factoresRiesgoAuto, solicitados: H.estudiosSolicitados, borrador: H.borradorAnalisis,
  },
  'Nota subsecuente': {
    titulo: 'Nota subsecuente', secciones: SECCIONES_SUB, abiertas: ['consulta', 's'], generar: S.generarSub, revisar: S.revisarSub,
    factoresAuto: S.factoresRiesgoSub, solicitados: S.estudiosSolicitados, borrador: S.borradorSub,
  },
  'Nota de alta': {
    titulo: 'Nota de alta o finalización de la atención', secciones: SECCIONES_ALTA, abiertas: ['motivo', 'evol'], generar: A.generarAlta, revisar: A.revisarAlta,
    factoresAuto: () => [], solicitados: () => [], borrador: () => '',
  },
};

function resumenSeccion(id) {
  const hc = estado.hc;
  const f = {
    riesgo: () => (hc.riesgo.nivel ? `riesgo ${hc.riesgo.nivel}` : 'falta el nivel de riesgo'),
    motivo: () => (estado.nota.tipo === 'Historia clínica' ? (hc.motivo.paciente.trim() ? '' : 'falta') : hc.motivo === 'Otro' ? hc.motivoOtro : hc.motivo),
    dx: () => `${hc.diagnosticos.psiquiatricos.filter((d) => d.texto).length} diagnóstico(s)`,
    plan: () => `${hc.analisis.meds.filter((m) => m.generico).length} medicamento(s)`,
    trat: () => `${hc.analisis.meds.filter((m) => m.generico).length} medicamento(s)`,
    gineco: () => (hc.gineco.activo ? '' : 'no incluido'),
    consulta: () => (estado.pend.length ? `${estado.pend.length} pendiente(s) clínico(s)` : ''),
    o: () => (hc.emRevisado ? '' : 'confirme el examen mental'),
  }[id];
  return f ? f() : '';
}

function dibujar() {
  const { paciente } = estado;
  const y = window.scrollY;
  n = 0;
  if (estado.modo === 'vista') return dibujarVista();
  pintar(`
    <p><button type="button" id="volver">← Expediente</button></p>
    <h1>${esc(estado.M.titulo)}</h1>
    <p>Expediente ${paciente.expediente} · ${esc(nombreCompleto(paciente))} · <span class="nota" id="estado-guardado">${esc(estado.guardado || 'Borrador')}</span></p>
    <div class="fila barra-nota">
      <button type="button" id="ver" class="principal">Vista previa y firma</button>
      <button type="button" id="abrir-todo">Abrir todo</button>
      <button type="button" id="cerrar-todo">Cerrar todo</button>
    </div>
    <form id="hc" novalidate>${estado.M.secciones.map(([id, t, fn]) => seccion(id, t, fn(), resumenSeccion(id))).join('')}</form>
    <div class="fila barra-nota"><button type="button" id="ver2" class="principal">Vista previa y firma</button>
      <button type="button" id="descartar">Descartar borrador</button></div>`);
  window.scrollTo(0, y);
  enlazar();
}

function programarGuardado() {
  clearTimeout(estado.timer);
  const e = $('#estado-guardado');
  if (e) e.textContent = 'Cambios sin guardar…';
  estado.timer = setTimeout(guardarYa, 1200);
}
async function guardarYa() {
  clearTimeout(estado.timer);
  const ok = await ctx.notas.guardarBorrador(estado.nota);
  const hora = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  estado.guardado = ok ? `Borrador guardado ${hora}` : 'Sin conexión: se guardará al volver internet';
  const e = $('#estado-guardado');
  if (e) e.textContent = estado.guardado;
}

function refrescarIndicadores(el) {
  const p = el.dataset.c;
  if (p && el.tagName === 'TEXTAREA') {
    const s = $(`[data-vac="${p}"]`);
    const v = H.cuentaVacios(el.value);
    if (s) s.textContent = v ? `${v} frase(s) con ___ no aparecerán en la nota.` : '';
  }
  if (p === 'ef.peso' || p === 'ef.talla') {
    const i = H.calcularIMC(estado.hc.ef.peso, estado.hc.ef.talla);
    const s = $('[data-imc]');
    if (s) s.textContent = i ? `IMC ${i}` : '';
  }
}

function enlazar() {
  const hc = estado.hc;
  const form = $('#hc');
  // Al abrir una sección se vuelve a dibujar su contenido, para que lo que se
  // "jala" de otras secciones (riesgo, diagnósticos, ficha) esté al día.
  $$('details[data-sec]').forEach((d) => d.addEventListener('toggle', () => {
    if (!d.open) return estado.abiertas.delete(d.dataset.sec);
    estado.abiertas.add(d.dataset.sec);
    const s = estado.M.secciones.find(([id]) => id === d.dataset.sec);
    d.querySelector('.cuerpo').innerHTML = s[2]();
  }));
  const alCambiar = (ev) => {
    const el = ev.target;
    if (el.closest('[data-panel-ia]')) {
      if (el.id === 'ia-texto') estado.ia.preparado = el.value;
      else if (el.id === 'ia-resp') estado.ia.respuesta = el.value;
      else if (el.id === 'ia-func' && ev.type === 'change') { prepararIA(estado.ia.campo, estado.ia.etiqueta, el.value); dibujar(); }
      return;
    }
    let re = el.dataset.r === '1';
    if (el.dataset.c) {
      const p = el.dataset.c;
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if (el.type === 'radio') { if (!el.checked) return; v = el.value; }
      set(hc, p, v);
      if (p === 'consulta.modalidad') {
        // Cambia la plantilla de exploración física si no se ha editado.
        const otra = K.plantillaEF(v === 'Presencial' ? 'Videollamada' : 'Presencial');
        if (hc.ef.texto === otra) hc.ef.texto = K.plantillaEF(v);
      }
      if (p === 'em.manual' && v && !hc.em.texto.trim()) hc.em.texto = H.examenMental({ ...hc, em: { ...hc.em, manual: false } }, estado.paciente);
      refrescarIndicadores(el);
    } else if (el.dataset.g) {
      const arr = get(hc, el.dataset.g) || [];
      const marcar = el.dataset.inv ? !el.checked : el.checked;
      set(hc, el.dataset.g, marcar ? [...new Set([...arr, el.value])] : arr.filter((x) => x !== el.value));
    } else if (el.dataset.l) {
      const it = get(hc, el.dataset.l)[Number(el.dataset.i)];
      it[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value;
      if (el.dataset.escala !== undefined && ev.type === 'input') {
        it.interpretacion = H.interpretarEscala(it.escala, el.value);
        const inp = el.closest('.item').querySelector('[data-k="interpretacion"]');
        if (inp) inp.value = it.interpretacion;
      }
      if (el.dataset.med !== undefined && ev.type === 'change') {
        const c = catalogoMeds().find(([g]) => g.toLowerCase() === el.value.trim().toLowerCase());
        if (c) { Object.assign(it, { generico: c[0], concentracion: c[1], forma: c[2], via: c[3] }); re = true; }
      }
    } else if (el.dataset.h) {
      const h = (hc.perinatales.hitos[el.dataset.h] ||= {});
      h[el.dataset.hk] = el.type === 'checkbox' ? el.checked : el.value;
      re = ev.type === 'change';
    } else if (el.dataset.est !== undefined) {
      const e = hc.estudios[Number(el.dataset.est)];
      const cat = K.ESTUDIOS.find((x) => x[0] === e.tipo);
      e.valores ||= cat[2].map(([analito, unidad]) => ({ analito, unidad, valor: '', alterado: false }));
      e.valores[Number(el.dataset.j)][el.dataset.ek] = el.type === 'checkbox' ? el.checked : el.value;
    } else if (el.dataset.extra !== undefined) {
      hc.analisis.medidas.extra[Number(el.dataset.extra)] = el.value;
    } else if (el.id === 'agregar-est' && el.value) {
      hc.analisis.medidas.estudiosLista = [...estado.M.solicitados(hc, estado.paciente), el.value];
      re = true;
    } else return;
    programarGuardado();
    if (re && ev.type === 'change') dibujar();
  };
  form.addEventListener('input', alCambiar);
  form.addEventListener('change', alCambiar);
  form.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.fill) {
      const v = get(hc, d.fill) || '';
      set(hc, d.fill, v.includes(H.VACIO) ? v.replace(H.VACIO, d.v) : `${v}${v && !v.endsWith(' ') ? ' ' : ''}${d.v}`);
    } else if (d.plantilla) {
      const pl = plantillaDe(d.plantilla);
      if (pl != null) set(hc, d.plantilla, pl);
    } else if (d.vaciar) set(hc, d.vaciar, '');
    else if (d.add) get(hc, d.add).push(JSON.parse(d.nuevo));
    else if (d.del) get(hc, d.del).splice(Number(d.i), 1);
    else if (d.quick) get(hc, d.quick).push({ texto: d.v, cuando: '' });
    else if (d.estudio) {
      const cat = K.ESTUDIOS.find((x) => x[0] === d.estudio);
      hc.estudios.push({ tipo: d.estudio, fecha: hc.consulta.fecha, otro: '', texto: '', alterado: false, valores: cat[2] ? cat[2].map(([analito, unidad]) => ({ analito, unidad, valor: '', alterado: false })) : null });
    } else if (d.escalaNueva) hc.escalas.push({ escala: d.escalaNueva, fecha: hc.consulta.fecha, puntaje: '', interpretacion: '' });
    else if (d.quitarEst) hc.analisis.medidas.estudiosLista = estado.M.solicitados(hc, estado.paciente).filter((x) => x !== d.quitarEst);
    else if (d.medida !== undefined) hc.analisis.medidas.extra.push(d.medida);
    else if (d.delExtra !== undefined) hc.analisis.medidas.extra.splice(Number(d.delExtra), 1);
    else if (d.irExp) { guardarYa().then(() => ctx.ir('expediente', estado.paciente.id)); return; }
    else if (d.ia) { prepararIA(d.ia, d.etq); dibujar(); return; }
    else if (d.iaCopiar) { copiarIA(b); return; }
    else if (d.iaCerrar) { estado.ia = null; dibujar(); return; }
    else if (d.iaLeer) {
      estado.ia.respuesta = $('#ia-resp').value;
      estado.ia.sugerencia = estado.ia.respuesta.trim() ? IA.leerRespuesta(estado.ia.respuesta, estado.ia.mapa) : null;
      dibujar(); return;
    } else if (d.iaDescartar) { estado.ia.sugerencia = null; dibujar(); return; }
    else if (d.iaAceptar) {
      const { campo, sugerencia, funcion, etiqueta } = estado.ia;
      set(hc, campo, sugerencia.texto);
      ctx.boveda.registrar('IA: sugerencia aceptada', refNota(), `${IA.FUNCIONES[funcion]} · ${etiqueta}`).catch(() => {});
      estado.ia = null;
    }
    else if (b.id === 'borrador') {
      if (hc.analisis.texto.trim() && !b.dataset.confirmar) { b.dataset.confirmar = '1'; b.textContent = 'Pulse otra vez para reemplazar el texto actual'; return; }
      hc.analisis.texto = estado.M.borrador(hc, estado.paciente);
    } else return;
    programarGuardado();
    dibujar();
  });
  $('#volver').onclick = async () => { await guardarYa(); ctx.ir('expediente', estado.paciente.id); };
  const ver = async () => { await guardarYa(); estado.modo = 'vista'; dibujar(); };
  $('#ver').onclick = ver;
  $('#ver2').onclick = ver;
  $('#abrir-todo').onclick = () => { estado.M.secciones.forEach(([id]) => estado.abiertas.add(id)); dibujar(); };
  $('#cerrar-todo').onclick = () => { estado.abiertas.clear(); dibujar(); };
  $('#descartar').onclick = async (ev) => {
    const b = ev.target;
    if (!b.dataset.confirmar) { b.dataset.confirmar = '1'; b.textContent = 'Pulse otra vez para descartar este borrador'; return; }
    clearTimeout(estado.timer);
    await ctx.notas.descartar(estado.nota);
    ctx.ir('expediente', estado.paciente.id);
  };
}

function plantillaDe(p) {
  const [a, b, c] = p.split('.');
  if (a === 'noPatologicos') return K.NO_PATOLOGICOS.find(([k]) => k === b)[2];
  if (a === 'saludMental') return K.SALUD_MENTAL.find(([k]) => k === b)[2];
  if (a === 'perinatales') return K.PERINATALES_PLANTILLA;
  if (a === 'padecimiento') return K.PADECIMIENTO.find(([k]) => k === b)[2];
  if (a === 'ef') return K.plantillaEF(estado.hc.consulta.modalidad);
  return c ?? null;
}

// ---------- vista previa y firma ----------
function dibujarVista() {
  const { paciente, hc } = estado;
  const B = estado.M.generar(hc, paciente, ctx.consultorio);
  const { errores, avisos } = estado.M.revisar(hc);
  pintar(`
    <p><button type="button" id="editar">← Seguir editando</button></p>
    <h1>Vista previa</h1>
    ${errores.length ? `<div class="aviso"><strong>Para firmar falta:</strong><ul>${errores.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
    ${avisos.length ? `<div class="caja"><strong>Revise:</strong><ul>${avisos.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
    <article class="nota-clinica">${H.aHTML(B, { esc, firma: ctx.consultorio.profesional.firma })}</article>
    <div class="fila barra-nota">
      <button type="button" id="firmar" class="principal" ${errores.length ? 'disabled' : ''}>Firmar nota</button>
      <button type="button" id="editar2">Seguir editando</button>
    </div>
    <p class="nota">Al firmar, la nota ya no se puede editar. Las correcciones se hacen con una adenda.</p>
    <p id="err" class="error" role="alert"></p>`);
  const volver = () => { estado.modo = 'editar'; dibujar(); };
  $('#editar').onclick = volver;
  $('#editar2').onclick = volver;
  $('#firmar').onclick = async (ev) => {
    const b = ev.target;
    if (!b.dataset.confirmar) { b.dataset.confirmar = '1'; b.textContent = 'Confirmar firma (ya no se podrá editar)'; return; }
    const listo = ocupado(b, 'Firmando…');
    try {
      const r = await ctx.notas.firmar(estado.nota, paciente, ctx.consultorio, { reglas: ctx.prefs.vigilancia, catalogo: catalogoMeds() });
      if (!r.ok) { listo(); $('#err').textContent = r.errores.join(' '); return; }
      pantallaNotaFirmada(estado.nota, await ctx.pacientes.obtener(paciente.id));
    } catch (e) {
      listo();
      $('#err').textContent = e.message;
    }
  };
}

// ---------- nota firmada ----------
export function pantallaNotaFirmada(nota, paciente) {
  const html = H.aHTML(nota.bloques, { esc, firma: nota.firmaImagen });
  const adendas = nota.adendas.map((a) => `<section class="bloque"><h3>ADENDA · ${esc(new Date(a.fecha).toLocaleString('es-MX'))}</h3><p>Motivo: ${esc(a.motivo)}</p><p>${esc(a.texto)}</p></section>`).join('');
  pintar(`
    <p><button type="button" id="volver">← Expediente</button></p>
    <h1>${esc(nota.tipo)} · firmada</h1>
    <p>Expediente ${paciente.expediente} · ${esc(nombreCompleto(paciente))} · Firmada el ${esc(new Date(nota.firmada).toLocaleString('es-MX'))}</p>
    <div class="fila barra-nota">
      <button type="button" id="copiar" class="principal">Copiar nota</button>
      <button type="button" id="imprimir">Imprimir</button>
    </div>
    <article class="nota-clinica" id="nota-html">${html}${adendas}</article>
    <h2>Agregar adenda</h2>
    <p class="nota">Corrige o agrega información con fecha y motivo. Lo original se conserva.</p>
    <form id="fa">
      <label for="am">Motivo</label><input id="am" type="text">
      <label for="at">Texto de la adenda</label><textarea id="at" rows="3"></textarea>
      <p id="err" class="error" role="alert"></p>
      <button class="principal">Agregar adenda</button>
    </form>`);
  $('#volver').onclick = () => ctx.ir('expediente', paciente.id);
  const textoCompleto = () => nota.texto + nota.adendas.map((a) => `\n\nADENDA · ${new Date(a.fecha).toLocaleString('es-MX')}\nMotivo: ${a.motivo}\n${a.texto}`).join('');
  $('#copiar').onclick = async (ev) => {
    try {
      const htmlCompleto = $('#nota-html').innerHTML;
      if (window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([htmlCompleto], { type: 'text/html' }), 'text/plain': new Blob([textoCompleto()], { type: 'text/plain' }) })]);
      } else await navigator.clipboard.writeText(textoCompleto());
      ev.target.textContent = 'Copiada';
    } catch {
      ev.target.textContent = 'No se pudo copiar';
    }
  };
  $('#imprimir').onclick = () => {
    $('#hoja-impresion').innerHTML = `<article class="nota-clinica">${$('#nota-html').innerHTML}</article>`;
    try { window.print(); } catch { /* sin impresión */ }
  };
  $('#fa').onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      await ctx.notas.adenda(nota, $('#am').value, $('#at').value);
      pantallaNotaFirmada(nota, paciente);
    } catch (e) {
      $('#err').textContent = e.message;
    }
  };
}

// Abre el borrador de una cita, o crea la historia clínica.
export async function iniciarHC(pacienteId, cita = null) {
  const existente = cita && ctx.notas.borradorDeCita(cita.id);
  if (existente) return ctx.ir('nota', existente.id);
  const paciente = await ctx.pacientes.obtener(pacienteId);
  const nota = await ctx.notas.crearHC(paciente, { cita, fecha: hoyISO() });
  ctx.ir('nota', nota.id);
}

// Abre el borrador de una cita, o crea la nota subsecuente precargada (M04).
export async function iniciarSub(pacienteId, cita = null) {
  const existente = (cita && ctx.notas.borradorDeCita(cita.id)) || ctx.notas.dePaciente(pacienteId).find((x) => x.estado === 'Borrador' && x.tipo === 'Nota subsecuente');
  if (existente) return ctx.ir('nota', existente.id);
  const paciente = await ctx.pacientes.obtener(pacienteId);
  const nota = await ctx.notas.crearSub(paciente, { cita, fecha: hoyISO() });
  ctx.ir('nota', nota.id);
}

export async function iniciarAlta(pacienteId) {
  const existente = ctx.notas.dePaciente(pacienteId).find((x) => x.estado === 'Borrador' && x.tipo === 'Nota de alta');
  if (existente) return ctx.ir('nota', existente.id);
  const paciente = await ctx.pacientes.obtener(pacienteId);
  const nota = await ctx.notas.crearAlta(paciente, { fecha: hoyISO() });
  ctx.ir('nota', nota.id);
}
