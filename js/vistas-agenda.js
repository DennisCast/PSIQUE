// PSIQUE · Pantallas de Agenda y citas (M12).
import { $, $$, esc, ctx, pintar, ocupado, opciones, aviso } from './ui.js';
import { MODALIDADES, TIPOS, QUIEN_CANCELA, avisosCita, duracionPorDefecto, textoRecordatorio, enlaceWhatsApp } from './agenda.js';
import { nombreCompleto } from './pacientes.js';
import { aMinutos, deMinutos, fechaLarga, fechaCorta, hoyISO, lunesDe, sumarDias, aFecha } from './fechas.js';
import { iniciarHC, iniciarSub } from './vistas-hc.js';

let vista = { fecha: hoyISO(), modo: 'dia' };

const nombre = (id) => { const r = ctx.pacientes.resumen(id); return r ? nombreCompleto(r) : 'Paciente no encontrado'; };
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const fin = (c) => deMinutos(aMinutos(c.hora) + c.duracion);

function tarjetaCita(c) {
  const r = ctx.pacientes.resumen(c.pacienteId);
  const activa = ['Programada', 'Confirmada'].includes(c.estado);
  const pasada = c.fecha <= hoyISO();
  const b = (accion, texto) => `<button type="button" data-accion="${accion}" data-id="${esc(c.id)}">${texto}</button>`;
  return `
    <div class="caja" id="cita-${esc(c.id)}">
      <strong>${esc(c.hora)}–${esc(fin(c))}</strong> ·
      <button type="button" class="enlace" data-exp="${esc(c.pacienteId)}">${esc(nombre(c.pacienteId))}</button>${r ? ` · Exp. ${r.expediente}` : ''}
      <div>${esc(c.tipo)} · ${esc(c.modalidad)} · ${c.duracion} min · <strong>${esc(c.estado)}</strong>${c.estado === 'Cancelada' ? ` por ${esc(c.cancelaPor.toLowerCase())}${c.motivo ? ` (${esc(c.motivo)})` : ''}` : ''}${c.reprogramaciones ? ` · reprogramada ${c.reprogramaciones}×` : ''}</div>
      ${activa ? `<div class="fila">
        ${c.estado === 'Programada' ? b('Confirmada', 'Confirmar') : ''}
        ${c.tipo === 'Primera vez' && c.fecha <= hoyISO() ? b('hc', ctx.notas.borradorDeCita(c.id) ? 'Continuar historia clínica' : 'Iniciar historia clínica') : ''}
        ${c.tipo === 'Subsecuente' && c.fecha <= hoyISO() ? b('sub', ctx.notas.borradorDeCita(c.id) ? 'Continuar nota subsecuente' : 'Iniciar nota subsecuente') : ''}
        ${pasada ? b('Atendida', 'Atendida') + b('Inasistencia', 'Inasistencia') : ''}
        ${b('reprogramar', 'Reprogramar')}
        ${b('cancelar', 'Cancelar')}
        ${b('recordatorio', 'Recordatorio')}
      </div>` : ''}
      <div class="panel" id="panel-${esc(c.id)}"></div>
    </div>`;
}

export function pantallaAgenda(arg) {
  if (arg?.fecha) vista.fecha = arg.fecha;
  const { fecha, modo } = vista;
  const desde = modo === 'semana' ? lunesDe(fecha) : fecha;
  const dias = modo === 'semana' ? [...Array(7)].map((_, i) => sumarDias(desde, i)) : [fecha];
  const titulo = modo === 'semana'
    ? `Semana del ${aFecha(dias[0]).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })} al ${aFecha(dias[6]).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}`
    : fechaLarga(fecha);
  pintar(`
    <h1>Agenda</h1>
    <div class="fila">
      <button type="button" id="ant" aria-label="Anterior">←</button>
      <button type="button" id="hoy">Hoy</button>
      <button type="button" id="sig" aria-label="Siguiente">→</button>
      <input type="date" id="fecha" value="${esc(fecha)}" aria-label="Ir a la fecha">
      <button type="button" id="modo">${modo === 'dia' ? 'Ver semana' : 'Ver día'}</button>
      <button type="button" class="principal" id="nueva">Nueva cita</button>
    </div>
    <h2>${esc(mayus(titulo))}</h2>
    <div id="citas">${dias.map((d) => {
      const citas = ctx.agenda.delDia(d);
      const cab = modo === 'semana' ? `<h3>${esc(mayus(aFecha(d).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric' })))}</h3>` : '';
      return cab + (citas.length ? citas.map(tarjetaCita).join('') : '<p class="nota">Sin citas.</p>');
    }).join('')}</div>
    <h2>Seguimientos pendientes de agendar</h2>
    ${seguimientos()}`);
  const mover = (n) => { vista.fecha = sumarDias(vista.fecha, n * (vista.modo === 'semana' ? 7 : 1)); pantallaAgenda(); };
  $('#ant').onclick = () => mover(-1);
  $('#sig').onclick = () => mover(1);
  $('#hoy').onclick = () => { vista.fecha = hoyISO(); pantallaAgenda(); };
  $('#fecha').onchange = (e) => { if (e.target.value) { vista.fecha = e.target.value; pantallaAgenda(); } };
  $('#modo').onclick = () => { vista.modo = vista.modo === 'dia' ? 'semana' : 'dia'; pantallaAgenda(); };
  $('#nueva').onclick = () => ctx.ir('nueva-cita', { fecha: vista.fecha });
  $('#citas').onclick = accionCita;
  $$('[data-seg]').forEach((x) => (x.onclick = () => ctx.ir('nueva-cita', { pacienteId: x.dataset.seg, fecha: x.dataset.fecha })));
}

function seguimientos() {
  const s = ctx.notas.seguimientosPendientes();
  if (!s.length) return '<p class="nota">Sin seguimientos pendientes. Aquí aparece la "próxima cita" de cada nota firmada hasta que se agende.</p>';
  return s.map((x) => `<div class="fila"><span>${esc(fechaCorta(x.fecha))} · ${esc(nombre(x.pacienteId))}</span>
    <button type="button" class="chico" data-seg="${esc(x.pacienteId)}" data-fecha="${esc(x.fecha)}">Agendar</button></div>`).join('');
}

async function accionCita(e) {
  const t = e.target;
  if (t.dataset.exp) return ctx.ir('expediente', t.dataset.exp);
  const { accion, id } = t.dataset;
  if (!accion) return;
  const c = ctx.agenda.buscar(id);
  const panel = $(`#panel-${CSS.escape(id)}`);
  if (accion === 'hc') return iniciarHC(c.pacienteId, c);
  if (accion === 'sub') {
    // Sin historia clínica firmada no hay de dónde precargar: se inicia la historia clínica.
    const hc = ctx.notas.dePaciente(c.pacienteId).some((n) => n.tipo === 'Historia clínica' && n.estado === 'Firmada');
    return hc ? iniciarSub(c.pacienteId, c) : iniciarHC(c.pacienteId, c);
  }
  if (['Confirmada', 'Atendida', 'Inasistencia'].includes(accion)) {
    ocupado(t, 'Guardando…');
    await ctx.agenda.cambiarEstado(id, accion);
    return pantallaAgenda();
  }
  if (accion === 'cancelar') {
    panel.innerHTML = `
      <form class="caja" data-form="cancelar">
        <label for="quien-${esc(id)}">¿Quién cancela?</label>
        <select id="quien-${esc(id)}" name="quien">${opciones(QUIEN_CANCELA, '')}</select>
        <label for="motivo-${esc(id)}">Motivo (opcional)</label>
        <input id="motivo-${esc(id)}" name="motivo" type="text">
        <p class="error" role="alert"></p>
        <div class="fila"><button class="principal">Cancelar la cita</button><button type="button" data-cerrar>Volver</button></div>
      </form>`;
    panel.querySelector('[data-cerrar]').onclick = () => (panel.innerHTML = '');
    panel.querySelector('form').onsubmit = async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      if (!f.quien.value) return (f.querySelector('.error').textContent = 'Indique quién cancela.');
      await ctx.agenda.cambiarEstado(id, 'Cancelada', { cancelaPor: f.quien.value, motivo: f.motivo.value.trim() });
      pantallaAgenda();
    };
  }
  if (accion === 'reprogramar') {
    panel.innerHTML = `
      <form class="caja">
        <div class="fila">
          <label style="margin:0">Nueva fecha <input name="fecha" type="date" value="${esc(c.fecha)}" required></label>
          <label style="margin:0">Hora <input name="hora" type="time" value="${esc(c.hora)}" step="300" required></label>
        </div>
        <label for="rmot-${esc(id)}">Motivo (opcional)</label><input id="rmot-${esc(id)}" name="motivo" type="text">
        <p class="nota avisos"></p>
        <p class="error" role="alert"></p>
        <div class="fila"><button class="principal">Reprogramar</button><button type="button" data-cerrar>Volver</button></div>
      </form>`;
    const f = panel.querySelector('form');
    const revisar = () => {
      const a = f.fecha.value && f.hora.value ? avisosCita({ ...c, fecha: f.fecha.value, hora: f.hora.value }, ctx.consultorio.consultorio.horario, ctx.agenda.todas()) : [];
      f.querySelector('.avisos').textContent = a.join(' ');
    };
    f.oninput = revisar;
    panel.querySelector('[data-cerrar]').onclick = () => (panel.innerHTML = '');
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      try {
        await ctx.agenda.reprogramar(id, f.fecha.value, f.hora.value, f.motivo.value.trim());
        vista.fecha = f.fecha.value;
        pantallaAgenda();
      } catch (err) {
        f.querySelector('.error').textContent = err.message;
      }
    };
  }
  if (accion === 'recordatorio') {
    const p = await ctx.pacientes.obtener(c.pacienteId);
    const texto = textoRecordatorio(c, p, ctx.consultorio);
    const wa = enlaceWhatsApp(p.contacto.tel1, texto);
    panel.innerHTML = `
      <div class="caja">
        <label for="rt-${esc(id)}">Mensaje de recordatorio</label>
        <textarea id="rt-${esc(id)}">${esc(texto)}</textarea>
        <div class="fila">
          ${wa ? `<a class="boton" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">Abrir en WhatsApp</a>` : '<span class="nota">El paciente no tiene teléfono principal registrado.</span>'}
          <button type="button" data-copiar>Copiar mensaje</button>
          <button type="button" data-cerrar>Volver</button>
        </div>
        <p class="nota">PSIQUE no envía mensajes por su cuenta: usted revisa y envía desde su WhatsApp.</p>
      </div>`;
    const area = panel.querySelector('textarea');
    const enlace = panel.querySelector('a');
    area.oninput = () => enlace && (enlace.href = enlaceWhatsApp(p.contacto.tel1, area.value));
    panel.querySelector('[data-copiar]').onclick = async (ev) => {
      try { await navigator.clipboard.writeText(area.value); ev.target.textContent = 'Copiado'; } catch { area.select(); }
    };
    panel.querySelector('[data-cerrar]').onclick = () => (panel.innerHTML = '');
  }
}

// ---------- Nueva cita ----------
export function pantallaNuevaCita(arg = {}) {
  let pacienteId = arg.pacienteId || '';
  const fecha = arg.fecha && arg.fecha >= hoyISO() ? arg.fecha : hoyISO();
  pintar(`
    <p><button type="button" id="volver">← Agenda</button></p>
    <h1>Nueva cita</h1>
    <form id="f" novalidate>
      <label for="buscar">Paciente</label>
      <div id="elegido"></div>
      <div id="caja-buscar">
        <input id="buscar" type="text" autocomplete="off" placeholder="Nombre, apellidos o número de expediente">
        <div id="resultados"></div>
        <p class="nota">¿Paciente nuevo? <button type="button" id="registrar">Registrarlo primero</button></p>
      </div>
      <div class="fila">
        <label style="margin:0">Fecha <input id="fecha" type="date" value="${esc(fecha)}"></label>
        <label style="margin:0">Hora <input id="hora" type="time" step="300"></label>
      </div>
      <label for="tipo">Tipo de consulta</label><select id="tipo">${opciones(TIPOS, '')}</select>
      <label for="duracion">Duración (minutos)</label><input id="duracion" type="number" min="10" max="240" step="5">
      <label for="modalidad">Modalidad</label><select id="modalidad">${opciones(MODALIDADES, '')}</select>
      <p id="avisos" class="aviso" hidden></p>
      <p id="err" class="error" role="alert"></p>
      <div class="fila"><button class="principal">Agendar</button></div>
    </form>`);
  let duracionManual = false;
  const pintarElegido = () => {
    $('#caja-buscar').hidden = !!pacienteId;
    $('#elegido').innerHTML = pacienteId
      ? `<p><strong>${esc(nombre(pacienteId))}</strong> · Exp. ${ctx.pacientes.resumen(pacienteId).expediente} <button type="button" id="cambiar">Cambiar</button></p>`
      : '';
    if (pacienteId) {
      $('#cambiar').onclick = () => { pacienteId = ''; pintarElegido(); };
      // Tipo sugerido: primera vez si nunca ha sido atendido.
      const atendido = ctx.agenda.dePaciente(pacienteId).some((c) => c.estado === 'Atendida') || ctx.pacientes.resumen(pacienteId).ultimaConsulta;
      $('#tipo').value = atendido ? 'Subsecuente' : 'Primera vez';
      if (!duracionManual) $('#duracion').value = duracionPorDefecto($('#tipo').value, ctx.prefs);
    }
  };
  const buscar = () => {
    const t = $('#buscar').value;
    const lista = t ? ctx.pacientes.buscar(t).slice(0, 8) : [];
    $('#resultados').innerHTML = lista.map((r) => `<button type="button" class="enlace" data-id="${esc(r.id)}">Exp. ${r.expediente} · ${esc(nombreCompleto(r))}</button>`).join('<br>');
  };
  $('#buscar').oninput = buscar;
  $('#resultados').onclick = (e) => { if (e.target.dataset.id) { pacienteId = e.target.dataset.id; pintarElegido(); revisar(); } };
  $('#registrar').onclick = () => ctx.ir('paciente-form');
  $('#volver').onclick = () => ctx.ir('agenda');
  $('#duracion').oninput = () => (duracionManual = true);
  $('#tipo').onchange = () => { if (!duracionManual && $('#tipo').value) $('#duracion').value = duracionPorDefecto($('#tipo').value, ctx.prefs); };
  const datos = () => ({ pacienteId, fecha: $('#fecha').value, hora: $('#hora').value, duracion: Number($('#duracion').value), tipo: $('#tipo').value, modalidad: $('#modalidad').value });
  const revisar = () => {
    const d = datos();
    const a = d.fecha && d.hora && d.duracion ? avisosCita(d, ctx.consultorio.consultorio.horario, ctx.agenda.todas()) : [];
    $('#avisos').hidden = !a.length;
    $('#avisos').textContent = a.join(' ') + (a.length ? ' Puede agendarla de todos modos.' : '');
  };
  $('#f').addEventListener('input', revisar);
  pintarElegido();
  if (!pacienteId) $('#buscar').focus();
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    const listo = ocupado($('#f button.principal'), 'Agendando…');
    try {
      const { cita } = await ctx.agenda.crear(datos());
      await ctx.notas.alAgendar(cita.pacienteId);
      vista = { ...vista, fecha: cita.fecha };
      ctx.ir('agenda');
    } catch (err) {
      listo();
      aviso('#err', err.message, false);
    }
  };
}
