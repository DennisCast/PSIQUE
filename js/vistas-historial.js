// PSIQUE · Pendientes clínicos en el expediente (M09.12) y resumen longitudinal (M04.06).
import { $, esc, ctx, pintar } from './ui.js';
import { pendientes, resumenLongitudinal, textoClinimetria } from './historial.js';
import { nombreCompleto } from './pacientes.js';
import { fechaCorta, hoyISO } from './fechas.js';
import { catalogoMeds } from './vistas-hc.js';

const opcionesPend = () => ({ reglas: ctx.prefs.vigilancia, catalogo: catalogoMeds() });

// Dibuja los pendientes dentro de un contenedor del expediente.
export async function panelPendientes(contenedor, paciente) {
  const h = await ctx.historial.obtener(paciente.id, paciente);
  const { lista } = pendientes(h, { paciente, ...opcionesPend() });
  await ctx.pacientes.ponerPendientes(paciente.id, lista.length, pendientes(h, { paciente, ...opcionesPend() }).proxVence);
  contenedor.innerHTML = `
    ${lista.length ? `<ul>${lista.map((x) => `<li>${esc(x.texto)} <button type="button" class="chico" data-cerrar="${esc(x.clave)}">Marcar resuelto</button></li>`).join('')}</ul>` : '<p class="nota">Sin pendientes clínicos.</p>'}
    <form id="f-pend" class="fila"><label class="corto crece">Otro pendiente <input id="pend-txt" type="text" placeholder="Ejemplo: pedir resumen de hospitalización"></label><button class="chico">Agregar</button></form>`;
  const guardar = async () => { await ctx.historial.guardar(paciente.id, h, { paciente, ...opcionesPend() }); panelPendientes(contenedor, paciente); };
  contenedor.querySelectorAll('[data-cerrar]').forEach((b) => (b.onclick = async () => {
    const k = b.dataset.cerrar;
    if (k.startsWith('man:')) h.manuales.find((x) => `man:${x.id}` === k).cerrado = hoyISO();
    else h.cerrados.push(k);
    await ctx.boveda.registrar('Pendiente clínico resuelto', `expediente ${paciente.expediente}`);
    guardar();
  }));
  $('#f-pend', contenedor).onsubmit = async (ev) => {
    ev.preventDefault();
    const t = $('#pend-txt', contenedor).value.trim();
    if (!t) return;
    h.manuales.push({ id: globalThis.crypto.randomUUID(), texto: t, fecha: hoyISO(), cerrado: '' });
    guardar();
  };
}

export async function pantallaResumenLongitudinal(id) {
  pintar('<p>Cargando…</p>');
  const p = await ctx.pacientes.obtener(id);
  const h = await ctx.historial.obtener(id, p);
  const r = resumenLongitudinal(h);
  const fmtDosis = (x) => `${x.max} ${x.unidad}/día`;
  pintar(`
    <p><button type="button" id="volver">← Expediente</button></p>
    <h1>Resumen longitudinal</h1>
    <p>Expediente ${p.expediente} · ${esc(nombreCompleto(p))} · <span class="nota">Solo para usted; no aparece en ninguna nota.</span></p>
    <h2>Tratamientos</h2>
    ${r.tratamientos.length ? `<table class="stack"><thead><tr><th>Medicamento</th><th>Inicio</th><th>Suspensión</th><th>Dosis máxima</th><th>Cambios</th></tr></thead><tbody>
      ${r.tratamientos.map((x) => `<tr><td>${esc(x.fin ? x.generico : x.actual)}</td><td>${esc(fechaCorta(x.inicio))}</td><td>${x.fin ? esc(fechaCorta(x.fin)) : 'actual'}</td><td>${esc(fmtDosis(x))}</td><td>${esc(x.motivos.join(' · ') || '—')}</td></tr>`).join('')}
      </tbody></table>` : '<p class="nota">Sin tratamientos registrados.</p>'}
    <h2>Diagnósticos</h2>
    ${r.diagnosticos.length ? `<ul>${r.diagnosticos.map((d) => `<li><strong>${esc(fechaCorta(d.fecha))}${d.cambio ? ' (cambio)' : ''}:</strong> ${esc(d.texto)}</li>`).join('')}</ul>` : '<p class="nota">Sin diagnósticos.</p>'}
    <h2>Riesgo suicida</h2>
    <p>${r.riesgos.length ? esc(r.riesgos.map((x) => `${x.nivel} (${fechaCorta(x.fecha)})`).join(' · ')) : 'Sin registros.'}</p>
    <h2>Estudios</h2>
    ${r.estudios.length ? r.estudios.map((l) => `<p>${esc(l).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`).join('') : '<p class="nota">Sin estudios.</p>'}
    <h2>Clinimetría</h2>
    <p>${esc(textoClinimetria(h.escalas)) || 'Sin escalas.'}</p>
    <h2>Peso</h2>
    <p>${r.pesos.length ? esc(r.pesos.map((x) => `${x.peso} kg (${fechaCorta(x.fecha)})`).join(' · ')) : 'Sin registros.'}</p>`);
  $('#volver').onclick = () => ctx.ir('expediente', id);
}
