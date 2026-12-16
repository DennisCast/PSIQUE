// PSIQUE · Pantallas de Estadísticas (M15) y Notas (M10: borradores y firmadas).
import { $, $$, esc, ctx, pintar } from './ui.js';
import { estadisticas } from './estadisticas.js';
import { nombreCompleto } from './pacientes.js';
import { hoyISO, fechaCorta } from './fechas.js';

const primeroDeMes = (iso) => `${iso.slice(0, 7)}-01`;

export async function pantallaEstadisticas(arg = {}) {
  pintar('<p>Cargando…</p>');
  await ctx.notas.completarIndice(); // notas firmadas antes de E6
  const hoy = hoyISO();
  const desde = arg.desde || primeroDeMes(hoy), hasta = arg.hasta || hoy;
  const e = estadisticas({ notas: ctx.notas.indice.lista, citas: ctx.agenda.todas(), pacientes: ctx.pacientes.indice.lista, desde, hasta });
  const fila = (t, v) => `<tr><th>${t}</th><td>${v}</td></tr>`;
  pintar(`
    <h1>Estadísticas</h1>
    <p class="nota">Solo para usted. Se calculan con las notas firmadas y la agenda del periodo.</p>
    <form id="fp" class="fila">
      <label class="corto">Desde <input type="date" id="desde" value="${desde}"></label>
      <label class="corto">Hasta <input type="date" id="hasta" value="${hasta}"></label>
      <button class="principal">Ver periodo</button>
      <button type="button" id="mes">Este mes</button><button type="button" id="anio">Este año</button>
    </form>
    <h2>Actividad</h2>
    <table><tbody>
      ${fila('Consultas atendidas', e.actividad.consultas)}
      ${fila('Primera vez', e.actividad.primeraVez)}
      ${fila('Subsecuentes', e.actividad.subsecuentes)}
      ${fila('Pacientes nuevos', e.actividad.nuevos)}
      ${fila('Pacientes activos (hoy)', e.actividad.activos)}
    </tbody></table>
    <h2>Agenda</h2>
    <table><tbody>
      ${fila('Citas en el periodo', e.agenda.citas)}
      ${fila('Cancelaciones', `${e.agenda.canceladas} (${e.agenda.canceladasPct} %)`)}
      ${fila('Inasistencias', `${e.agenda.inasistencias} (${e.agenda.inasistenciasPct} %)`)}
      ${fila('Reprogramadas', `${e.agenda.reprogramadas} (${e.agenda.reprogramadasPct} %)`)}
    </tbody></table>
    <h2>Clínicos</h2>
    <table><tbody>
      ${fila('Pacientes con riesgo suicida moderado o alto', e.clinicos.riesgoModeradoAlto)}
      ${fila('Consultas presenciales', `${e.clinicos.presencial} (${e.clinicos.presencialPct} %)`)}
      ${fila('Consultas por videollamada', `${e.clinicos.videollamada} (${e.clinicos.videollamadaPct} %)`)}
    </tbody></table>
    <h3>Diagnósticos más frecuentes (pacientes)</h3>
    ${e.clinicos.diagnosticos.length ? `<table><tbody>${e.clinicos.diagnosticos.map(([d, n]) => fila(esc(d), n)).join('')}</tbody></table>` : '<p class="nota">Sin diagnósticos en el periodo.</p>'}`);
  $('#fp').onsubmit = (ev) => { ev.preventDefault(); pantallaEstadisticas({ desde: $('#desde').value || desde, hasta: $('#hasta').value || hasta }); };
  $('#mes').onclick = () => pantallaEstadisticas({});
  $('#anio').onclick = () => pantallaEstadisticas({ desde: `${hoy.slice(0, 4)}-01-01`, hasta: hoy });
}

// M10.05: notas en orden cronológico, más reciente primero; borradores arriba.
export function pantallaNotas(arg = {}) {
  const filtro = arg.filtro || 'borradores';
  const todas = ctx.notas.indice.lista.filter((n) => n.estado !== 'Descartada');
  const lista = (filtro === 'borradores' ? todas.filter((n) => n.estado === 'Borrador') : todas)
    .sort((a, b) => (b.fecha + (b.firmada || '')).localeCompare(a.fecha + (a.firmada || '')));
  const nombre = (id) => { const r = ctx.pacientes.resumen(id); return r ? `${r.expediente} · ${nombreCompleto(r)}` : '—'; };
  pintar(`
    <h1>Notas</h1>
    <div class="fila">
      <button type="button" data-f="borradores" ${filtro === 'borradores' ? 'class="principal"' : ''}>Borradores sin firmar (${todas.filter((n) => n.estado === 'Borrador').length})</button>
      <button type="button" data-f="todas" ${filtro === 'todas' ? 'class="principal"' : ''}>Todas (${todas.length})</button>
    </div>
    <p class="nota">Una nota firmada no se edita; se corrige con una adenda desde la nota.</p>
    ${lista.length ? `<table class="stack"><thead><tr><th>Fecha</th><th>Expediente</th><th>Tipo</th><th>Estado</th></tr></thead><tbody>
      ${lista.map((n) => `<tr><td>${esc(fechaCorta(n.fecha))}</td><td>${esc(nombre(n.pacienteId))}</td>
        <td><button type="button" class="enlace" data-nota="${esc(n.id)}">${esc(n.tipo)} n.º ${n.numero}</button></td><td>${esc(n.estado)}</td></tr>`).join('')}
      </tbody></table>` : '<p class="nota">No hay notas en esta vista.</p>'}`);
  $$('[data-f]').forEach((b) => (b.onclick = () => pantallaNotas({ filtro: b.dataset.f })));
  $$('[data-nota]').forEach((b) => (b.onclick = () => ctx.ir('nota', b.dataset.nota)));
}
