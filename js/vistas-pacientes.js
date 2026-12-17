// PSIQUE · Pantallas de Pacientes y Expediente (M02).
import { $, $$, esc, ctx, pintar, ocupado, opciones, aviso } from './ui.js';
import {
  SEXOS, GENEROS, ESCOLARIDAD, ESCOLARIDAD_ESTADO, ESTADO_CIVIL, DERECHOHABIENCIA, MOTIVOS_FIN,
  pacienteVacio, nombreCompleto, faltantes, fraseIdentificacion, esMenor, errores,
} from './pacientes.js';
import { edad, fechaCorta, hoyISO, mesesEntre } from './fechas.js';
import { iniciarSub, iniciarAlta } from './vistas-hc.js';
import { panelPendientes } from './vistas-historial.js';

// ---------- Lista y búsqueda ----------
export function pantallaPacientes(arg = {}) {
  const soloAlerta = arg.filtro === 'sin-consulta';
  const soloPend = arg.filtro === 'pendientes';
  pintar(`
    <h1>Pacientes</h1>
    <div class="fila">
      <button class="principal" id="nuevo" type="button">Registrar paciente</button>
    </div>
    <label for="buscar">Buscar por nombre, apellidos o número de expediente</label>
    <input id="buscar" type="text" autocomplete="off" placeholder="Ejemplo: rivera o 100">
    ${soloAlerta || soloPend ? `<p class="nota">Mostrando solo pacientes ${soloPend ? 'con pendientes clínicos' : 'con 6 meses o más sin consulta'}. <button type="button" id="quitar">Ver todos</button></p>` : ''}
    <div id="lista"></div>`);
  const pintarLista = () => {
    const alerta = new Set(ctx.pacientes.sinConsultaReciente().map((r) => r.id));
    let lista = ctx.pacientes.buscar($('#buscar').value);
    if (soloAlerta) lista = lista.filter((r) => alerta.has(r.id));
    const pend = new Set(ctx.pacientes.conPendientes().map((r) => r.id));
    if (soloPend) lista = lista.filter((r) => pend.has(r.id));
    $('#lista').innerHTML = lista.length
      ? `<table class="stack"><thead><tr><th>Exp.</th><th>Nombre</th><th>Edad</th><th>Estado</th><th>Última consulta</th></tr></thead><tbody>
        ${lista.map((r) => `<tr><td>${r.expediente}</td>
          <td><button type="button" class="enlace" data-id="${esc(r.id)}">${esc(nombreCompleto(r))}</button></td>
          <td>${edad(r.nacimiento)} años</td>
          <td>${esc(r.estado)}${alerta.has(r.id) ? ' · <strong>6 meses sin consulta</strong>' : ''}${pend.has(r.id) ? ' · <strong>pendientes</strong>' : ''}</td>
          <td>${r.ultimaConsulta ? esc(fechaCorta(r.ultimaConsulta)) : '—'}</td></tr>`).join('')}
        </tbody></table>`
      : `<p class="nota">${ctx.pacientes.indice.lista.length ? 'Sin resultados.' : 'Aún no hay pacientes registrados.'}</p>`;
  };
  pintarLista();
  $('#buscar').oninput = pintarLista;
  $('#buscar').focus();
  $('#lista').onclick = (e) => e.target.dataset.id && ctx.ir('expediente', e.target.dataset.id);
  $('#nuevo').onclick = () => ctx.ir('paciente-form');
  if (soloAlerta || soloPend) $('#quitar').onclick = () => pantallaPacientes();
}

// ---------- Expediente ----------
export async function pantallaExpediente(id) {
  pintar('<p>Cargando…</p>');
  const p = await ctx.pacientes.obtener(id);
  if (!p) return pintar('<p class="error">No se encontró el expediente.</p>');
  const r = ctx.pacientes.resumen(id);
  const citas = ctx.agenda.dePaciente(id);
  const notas = ctx.notas.dePaciente(id);
  const tieneHC = notas.some((x) => x.tipo === 'Historia clínica');
  const hcFirmada = notas.some((x) => x.tipo === 'Historia clínica' && x.estado === 'Firmada');
  const subBorrador = notas.some((x) => x.tipo === 'Nota subsecuente' && x.estado === 'Borrador');
  const falta = faltantes(p);
  const c = p.contacto, s = p.socio;
  const genero = p.genero === 'Otro' ? p.generoOtro : p.genero;
  const sinConsulta = p.estado === 'Activo' && mesesEntre(r.ultimaConsulta || r.incorporacion, hoyISO()) >= 6;
  const dato = (et, v) => (v ? `<tr><th>${et}</th><td>${esc(v)}</td></tr>` : '');
  pintar(`
    <p><button type="button" id="volver">← Pacientes</button></p>
    <h1>Expediente ${p.expediente} · ${esc(nombreCompleto(p))}${p.preferido ? ` (${esc(p.preferido)})` : ''}</h1>
    <p>${esc(fraseIdentificacion(p))}. ${esMenor(p) ? '<strong>Menor de edad:</strong> en cada consulta se registran acompañante, parentesco y tutor legal.' : ''}</p>
    <p>Estado: <strong>${esc(p.estado)}</strong>${p.estado !== 'Activo' ? ` · ${esc(p.motivoFin === 'Otro' ? p.motivoFinOtro : p.motivoFin)}` : ''}
      ${sinConsulta ? ' · <strong>Alerta: 6 meses o más sin consulta</strong>' : ''}</p>
    ${falta.length ? `<p class="aviso">Datos por completar: ${esc(falta.join(', '))}.</p>` : ''}
    <div class="fila">
      <button class="principal" id="cita" type="button">Agendar cita</button>
      <button id="editar" type="button">Editar datos</button>
    </div>

    <h2>Identificación</h2>
    <table><tbody>
      ${dato('Fecha de nacimiento', fechaCorta(p.nacimiento))}
      ${dato('Edad', `${edad(p.nacimiento)} años`)}
      ${dato('Sexo', p.sexo)}
      ${dato('Identidad de género', genero)}
      ${dato('CURP', p.curp)}
      ${dato('Incorporación al consultorio', fechaCorta(p.incorporacion))}
    </tbody></table>

    <h2>Contacto</h2>
    <table><tbody>
      ${dato('Teléfono principal', c.tel1)}
      ${dato('Teléfono alternativo', c.tel2)}
      ${dato('Correo electrónico', c.correo)}
      ${dato('Residencia', c.residencia)}
      ${dato('Lugar de origen', c.origen)}
      ${c.emergencia.map((e) => dato('Contacto de emergencia', `${e.nombre}, ${e.parentesco}, ${e.telefono}`)).join('')}
    </tbody></table>

    <h2>Datos sociodemográficos</h2>
    <table><tbody>
      ${dato('Escolaridad', [s.escolaridad, s.escolaridad !== 'Sin escolaridad' ? s.escolaridadEstado?.toLowerCase() : ''].filter(Boolean).join(', '))}
      ${dato('Ocupación', s.ocupacion)}
      ${dato('Estado civil', s.estadoCivil)}
      ${dato('Religión', s.religion)}
      ${dato('Derechohabiencia', s.derechohabiencia === 'Otra' ? s.derechohabienciaOtra : s.derechohabiencia)}
    </tbody></table>

    <h2>Citas</h2>
    ${citas.length
      ? `<table class="stack"><thead><tr><th>Fecha</th><th>Hora</th><th>Tipo</th><th>Modalidad</th><th>Estado</th></tr></thead><tbody>
        ${citas.map((x) => `<tr><td>${esc(fechaCorta(x.fecha))}</td><td>${esc(x.hora)}</td><td>${esc(x.tipo)}</td><td>${esc(x.modalidad)}</td>
        <td>${esc(x.estado)}${x.estado === 'Cancelada' ? ` (${esc(x.cancelaPor.toLowerCase())})` : ''}${x.reprogramaciones ? ` · reprogramada ${x.reprogramaciones}×` : ''}</td></tr>`).join('')}
        </tbody></table>`
      : '<p class="nota">Sin citas.</p>'}

    <h2>Notas</h2>
    ${notas.length ? `<table class="stack"><thead><tr><th>Fecha</th><th>N.º</th><th>Tipo</th><th>Estado</th></tr></thead><tbody>
      ${notas.map((x) => `<tr><td>${esc(fechaCorta(x.fecha))}</td><td>${x.numero}</td><td><button type="button" class="enlace" data-nota="${esc(x.id)}">${esc(x.tipo)}</button></td><td>${esc(x.estado)}</td></tr>`).join('')}
      </tbody></table>` : '<p class="nota">Sin notas.</p>'}
    <div class="fila">${!hcFirmada
      ? `<button type="button" id="nueva-hc" class="principal">${tieneHC ? 'Continuar historia clínica' : 'Nueva historia clínica de primera vez'}</button>`
      : `<button type="button" id="nueva-sub" class="principal">${subBorrador ? 'Continuar nota subsecuente' : 'Nueva nota subsecuente'}</button>
        <button type="button" id="resumen-long">Resumen longitudinal</button>
        <button type="button" id="documentos">Documentos</button>
        ${p.estado === 'Activo' ? '<button type="button" id="nota-alta">Nota de alta o finalización</button>' : ''}`}</div>
    ${hcFirmada ? '<h2>Pendientes clínicos</h2><div id="pendientes"><p class="nota">Cargando…</p></div>' : ''}`);
  if (hcFirmada) panelPendientes($('#pendientes'), p);
  enlazarNotas(id);
  $('#volver').onclick = () => ctx.ir('pacientes');
  $('#editar').onclick = () => ctx.ir('paciente-form', id);
  $('#cita').onclick = () => ctx.ir('nueva-cita', { pacienteId: id });
}

function enlazarNotas(id) {
  $$('[data-nota]').forEach((b) => (b.onclick = () => ctx.ir('nota', b.dataset.nota)));
  const on = (sel, fn) => { const b = $(sel); if (b) b.onclick = fn; };
  on('#nueva-sub', () => {
    const cita = ctx.agenda.dePaciente(id).find((c) => c.tipo === 'Subsecuente' && ['Programada', 'Confirmada'].includes(c.estado) && c.fecha <= hoyISO());
    iniciarSub(id, cita);
  });
  on('#nota-alta', () => iniciarAlta(id));
  on('#resumen-long', () => ctx.ir('resumen-long', id));
  on('#documentos', () => ctx.ir('documentos', id));
  const n = $('#nueva-hc');
  if (n) n.onclick = async () => {
    const borrador = ctx.notas.dePaciente(id).find((x) => x.estado === 'Borrador' && x.tipo === 'Historia clínica');
    if (borrador) return ctx.ir('nota', borrador.id);
    const cita = ctx.agenda.dePaciente(id).find((c) => c.tipo === 'Primera vez' && ['Programada', 'Confirmada'].includes(c.estado) && c.fecha <= hoyISO());
    const p = await ctx.pacientes.obtener(id);
    const nota = await ctx.notas.crearHC(p, { cita });
    ctx.ir('nota', nota.id);
  };
}

// ---------- Registro y edición ----------
export async function pantallaFormPaciente(id) {
  const p = id ? await ctx.pacientes.obtener(id) : pacienteVacio();
  const c = p.contacto, s = p.socio;
  const txt = (k, et, v, extra = '') => `<label for="${k}">${et}</label><input id="${k}" type="text" value="${esc(v)}" ${extra}>`;
  pintar(`
    <p><button type="button" id="volver">← ${id ? 'Expediente' : 'Pacientes'}</button></p>
    <h1>${id ? `Editar expediente ${p.expediente}` : 'Registrar paciente'}</h1>
    <form id="f" novalidate>
      <h2>Identificación</h2>
      ${txt('nombre', 'Nombre(s) *', p.nombre, 'autocomplete="off"')}
      ${txt('apellido1', 'Primer apellido *', p.apellido1, 'autocomplete="off"')}
      ${txt('apellido2', 'Segundo apellido', p.apellido2, 'autocomplete="off"')}
      ${txt('preferido', 'Nombre con el que prefiere ser llamado', p.preferido, 'autocomplete="off"')}
      <label for="nacimiento">Fecha de nacimiento *</label><input id="nacimiento" type="date" value="${esc(p.nacimiento)}" max="${hoyISO()}">
      <p class="nota" id="edad"></p>
      <label for="sexo">Sexo *</label><select id="sexo">${opciones(SEXOS, p.sexo)}</select>
      <label for="genero">Identidad de género (solo si es pertinente)</label><select id="genero">${opciones(GENEROS, p.genero, 'No registrar')}</select>
      <div id="caja-genero-otro">${txt('generoOtro', 'Otra identidad de género', p.generoOtro)}</div>
      ${txt('curp', 'CURP', p.curp, 'maxlength="18" autocomplete="off" style="text-transform:uppercase"')}
      <label for="incorporacion">Fecha de incorporación al consultorio</label>
      <input id="incorporacion" type="date" value="${esc(p.incorporacion || hoyISO())}">
      <p class="nota">Por defecto, hoy. Cámbiela para pacientes que ya atendía antes.</p>

      <h2>Contacto</h2>
      <label for="tel1">Teléfono principal</label><input id="tel1" type="tel" value="${esc(c.tel1)}">
      <label for="tel2">Teléfono alternativo</label><input id="tel2" type="tel" value="${esc(c.tel2)}">
      <label for="correo">Correo electrónico</label><input id="correo" type="email" value="${esc(c.correo)}">
      ${txt('residencia', 'Lugar de residencia (municipio o alcaldía y estado)', c.residencia)}
      ${txt('origen', 'Lugar de origen (municipio y estado, o país)', c.origen)}
      <label>Contacto de emergencia (recomendado)</label>
      <div id="emergencias"></div>
      <button type="button" id="mas-emergencia">Agregar contacto de emergencia</button>

      <h2>Datos sociodemográficos</h2>
      <label for="escolaridad">Escolaridad (máximo grado)</label><select id="escolaridad">${opciones(ESCOLARIDAD, s.escolaridad)}</select>
      <div id="caja-esc-estado"><label for="escolaridadEstado">Estado de la escolaridad</label><select id="escolaridadEstado">${opciones(ESCOLARIDAD_ESTADO, s.escolaridadEstado)}</select></div>
      ${txt('ocupacion', 'Ocupación actual', s.ocupacion)}
      <label for="estadoCivil">Estado civil</label><select id="estadoCivil">${opciones(ESTADO_CIVIL, s.estadoCivil)}</select>
      ${txt('religion', 'Religión (si es pertinente)', s.religion)}
      <label for="derechohabiencia">Derechohabiencia</label><select id="derechohabiencia">${opciones(DERECHOHABIENCIA, s.derechohabiencia, 'No registrar')}</select>
      <div id="caja-dh-otra">${txt('derechohabienciaOtra', 'Otra derechohabiencia', s.derechohabienciaOtra)}</div>

      ${id ? `
      <h2>Estado del expediente</h2>
      <label for="estado">Estado</label><select id="estado">${opciones(['Activo', 'Atención finalizada'], p.estado, 'Elija…')}</select>
      <p class="nota">Más adelante cambiará solo al firmar la nota de alta o finalización. Si un paciente con atención finalizada regresa, vuelve a Activo y conserva su historial.</p>
      <div id="caja-motivo"><label for="motivoFin">Motivo de finalización</label><select id="motivoFin">${opciones(MOTIVOS_FIN, p.motivoFin)}</select>
      <div id="caja-motivo-otro">${txt('motivoFinOtro', 'Otro motivo', p.motivoFinOtro)}</div></div>` : ''}

      <p class="nota">* Necesarios para crear el registro. Lo demás se puede completar después.</p>
      <p id="err" class="error" role="alert"></p>
      <div class="fila"><button class="principal">Guardar</button><span id="guardado" role="status"></span></div>
    </form>`);

  let emergencias = c.emergencia.map((e) => ({ ...e }));
  const pintarEmergencias = () => {
    $('#emergencias').innerHTML = emergencias.map((e, i) => `
      <div class="caja fila" data-i="${i}">
        <input type="text" data-k="nombre" value="${esc(e.nombre)}" placeholder="Nombre" aria-label="Nombre del contacto ${i + 1}" style="flex:2">
        <input type="text" data-k="parentesco" value="${esc(e.parentesco)}" placeholder="Parentesco" aria-label="Parentesco del contacto ${i + 1}" style="flex:1">
        <input type="tel" data-k="telefono" value="${esc(e.telefono)}" placeholder="Teléfono" aria-label="Teléfono del contacto ${i + 1}" style="flex:1">
        <button type="button" data-quitar="${i}">Quitar</button>
      </div>`).join('');
  };
  const leerEmergencias = () => {
    $$('#emergencias [data-i]').forEach((fila) => {
      const e = emergencias[fila.dataset.i];
      $$('input', fila).forEach((inp) => (e[inp.dataset.k] = inp.value.trim()));
    });
  };
  pintarEmergencias();
  $('#mas-emergencia').onclick = () => { leerEmergencias(); emergencias.push({ nombre: '', parentesco: '', telefono: '' }); pintarEmergencias(); };
  $('#emergencias').onclick = (e) => {
    if (e.target.dataset.quitar === undefined) return;
    leerEmergencias();
    emergencias.splice(Number(e.target.dataset.quitar), 1);
    pintarEmergencias();
  };

  const condicionales = () => {
    $('#caja-genero-otro').hidden = $('#genero').value !== 'Otro';
    $('#caja-esc-estado').hidden = !$('#escolaridad').value || $('#escolaridad').value === 'Sin escolaridad';
    $('#caja-dh-otra').hidden = $('#derechohabiencia').value !== 'Otra';
    if (id) {
      $('#caja-motivo').hidden = $('#estado').value !== 'Atención finalizada';
      $('#caja-motivo-otro').hidden = $('#motivoFin').value !== 'Otro';
    }
    const n = $('#nacimiento').value;
    $('#edad').textContent = n ? `Edad: ${edad(n)} años${edad(n) < 18 ? ' (menor de edad)' : ''}` : '';
  };
  $('#f').oninput = condicionales;
  condicionales();
  $('#volver').onclick = () => (id ? ctx.ir('expediente', id) : ctx.ir('pacientes'));

  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    leerEmergencias();
    const v = (k) => $('#' + k).value.trim();
    const datos = {
      nombre: v('nombre'), apellido1: v('apellido1'), apellido2: v('apellido2'), preferido: v('preferido'),
      nacimiento: v('nacimiento'), sexo: v('sexo'), genero: v('genero'), generoOtro: v('genero') === 'Otro' ? v('generoOtro') : '',
      curp: v('curp').toUpperCase(), incorporacion: v('incorporacion') || hoyISO(),
      contacto: {
        tel1: v('tel1'), tel2: v('tel2'), correo: v('correo'), residencia: v('residencia'), origen: v('origen'),
        emergencia: emergencias.filter((e) => e.nombre || e.telefono),
      },
      socio: {
        escolaridad: v('escolaridad'), escolaridadEstado: v('escolaridad') === 'Sin escolaridad' ? '' : v('escolaridadEstado'),
        ocupacion: v('ocupacion'), estadoCivil: v('estadoCivil'), religion: v('religion'),
        derechohabiencia: v('derechohabiencia'), derechohabienciaOtra: v('derechohabiencia') === 'Otra' ? v('derechohabienciaOtra') : '',
      },
    };
    if (id) {
      datos.estado = v('estado') || 'Activo';
      datos.motivoFin = datos.estado === 'Atención finalizada' ? v('motivoFin') : '';
      datos.motivoFinOtro = datos.motivoFin === 'Otro' ? v('motivoFinOtro') : '';
      if (datos.estado === 'Atención finalizada' && !datos.motivoFin) return aviso('#err', 'Elija el motivo de finalización.', false);
    }
    const e = errores(datos);
    if (e.length) return aviso('#err', e.join(' '), false);
    const listo = ocupado(ev.submitter || $('#f button.principal'), 'Guardando…');
    try {
      const accion = id && p.estado !== datos.estado ? `Estado del expediente: ${datos.estado.toLowerCase()}` : undefined;
      const r = id ? await ctx.pacientes.actualizar(id, datos, accion) : await ctx.pacientes.registrar(datos);
      ctx.ir('expediente', r.paciente.id);
    } catch (err) {
      listo();
      aviso('#err', err.message, false);
    }
  };
}
