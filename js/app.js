// PSIQUE · Inicio, cifrado, bitácora, Mi consultorio (M01), Mis preferencias (M17.01),
// Pacientes y expediente (M02) y Agenda (M12).
import { AlmacenDrive, AlmacenLocal } from './almacen.js';
import { Boveda } from './boveda.js';
import { validarFrase, claveValida } from './cripto.js';
import { GOOGLE_CLIENT_ID, VERSION } from './config.js';
import { consultorioInicial, preferenciasIniciales, PROXIMAS, DIAS } from './preferencias.js';
import { $, esc, ctx, pintar, ocupado } from './ui.js';
import { Pacientes } from './pacientes.js';
import { Agenda } from './agenda.js';
import { pantallaPacientes, pantallaExpediente, pantallaFormPaciente } from './vistas-pacientes.js';
import { pantallaAgenda, pantallaNuevaCita } from './vistas-agenda.js';
import { pantallaHC } from './vistas-hc.js';
import { Notas } from './notas.js';
import { Historial } from './historial.js';
import * as K from './catalogos.js';
import { pantallaResumenLongitudinal } from './vistas-historial.js';
import { pantallaDocumentos } from './vistas-documentos.js';
import { pantallaEstadisticas, pantallaNotas } from './vistas-estadisticas.js';
import { hoyISO, fechaLarga } from './fechas.js';

const app = $('#app');

let boveda = null;
let consultorio = null;
let prefs = null;
let temporizador = null;


function estado() {
  const e = $('#estado');
  if (!boveda) return;
  const n = boveda.cola.size;
  e.className = n ? 'alerta' : '';
  e.textContent = n
    ? `Sin conexión: ${n} cambio(s) sin guardar. No cierre la app; se guardarán al volver internet.`
    : `Guardado en ${boveda.almacen.descripcion}`;
}

// ---------- Inicio ----------
function pantallaInicio(error = '') {
  $('#barra').hidden = true;
  const sinCliente = !GOOGLE_CLIENT_ID;
  pintar(`
    <h1>PSIQUE · Consultorio médico</h1>
    <p>¿Dónde están sus expedientes?</p>
    ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
    <div class="caja">
      <button class="principal" id="ir-drive" ${sinCliente ? 'disabled' : ''}>Google Drive de la cuenta médica</button>
      <p class="nota">${sinCliente
        ? 'Aún no está configurado el acceso de Google (paso pendiente de instalación).'
        : 'Se le pedirá entrar con su cuenta de Google. PSIQUE solo ve la carpeta "PSIQUE" que ella misma crea.'}</p>
    </div>
    <div class="caja">
      <button id="ir-prueba">Modo de prueba</button>
      <p class="nota">Guarda en este navegador. Úselo solo con datos ficticios.</p>
    </div>
    <p class="nota">Versión ${esc(VERSION)}</p>`);
  $('#ir-drive').onclick = (ev) => conectar(new AlmacenDrive(GOOGLE_CLIENT_ID), ev.target);
  $('#ir-prueba').onclick = (ev) => conectar(new AlmacenLocal(), ev.target);
}

async function conectar(almacen, boton) {
  const listo = ocupado(boton, 'Conectando…');
  try {
    await almacen.conectar();
    boveda = new Boveda(almacen);
    boveda.alCambiarCola = estado;
    boveda.usuario = consultorioInicial().profesional.nombre;
    if (!(await boveda.existe())) return pantallaCrear();
    if (await boveda.abrirConDispositivo()) return entrar();
    pantallaAbrir();
  } catch (e) {
    listo();
    pantallaInicio(e.message);
  }
}

// Casilla "Recordar en este dispositivo" (marcada por omisión).
const CASILLA_RECORDAR = `
      <div class="fila"><input type="checkbox" id="recordar" checked><label for="recordar" style="margin:0;font-weight:400">Recordar en este dispositivo (no volver a pedir la frase aquí)</label></div>
      <p class="nota">Márquelo solo en su Mac y su celular, nunca en una computadora ajena. Se puede quitar en Seguridad.</p>`;
let recordarAlCrear = true;

async function quizaRecordar(marcada) {
  if (marcada) await boveda.recordarAqui();
}

// ---------- Crear bóveda ----------
function pantallaCrear() {
  pintar(`
    <h1>Crear su frase maestra</h1>
    <p>La frase maestra cifra sus expedientes en este dispositivo antes de guardarlos. Google guarda archivos que no puede leer.</p>
    <p class="aviso">Nadie puede recuperar su frase: ni Google ni PSIQUE. En el siguiente paso recibirá una clave de recuperación para imprimir.</p>
    <form id="f">
      <label for="f1">Frase maestra (al menos 16 caracteres; p. ej. cuatro palabras que solo usted relacione)</label>
      <input id="f1" type="password" autocomplete="new-password" required>
      <label for="f2">Escríbala otra vez</label>
      <input id="f2" type="password" autocomplete="new-password" required>
      <div class="fila"><input type="checkbox" id="ver"><label for="ver" style="margin:0;font-weight:400">Mostrar lo que escribo</label></div>
      ${CASILLA_RECORDAR}
      <p id="err" class="error" role="alert"></p>
      <button class="principal">Crear</button>
    </form>`);
  $('#ver').onchange = (e) => ['#f1', '#f2'].forEach((s) => ($(s).type = e.target.checked ? 'text' : 'password'));
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    const f1 = $('#f1').value, f2 = $('#f2').value;
    const errores = validarFrase(f1);
    if (f1 !== f2) errores.push('Las dos frases no coinciden.');
    if (errores.length) return ($('#err').textContent = errores.join(' '));
    recordarAlCrear = $('#recordar').checked;
    const listo = ocupado(ev.submitter || $('#f button.principal'), 'Creando… (unos segundos)');
    try {
      const clave = await boveda.crear(f1);
      pantallaClave(clave);
    } catch (e) {
      listo();
      $('#err').textContent = e.message;
    }
  };
}

function hojaClave(clave) {
  $('#hoja-impresion').innerHTML = `
    <h1>PSIQUE · Clave de recuperación</h1>
    <p>Creada el ${esc(new Date().toLocaleString('es-MX'))}</p>
    <p class="clave">${esc(clave)}</p>
    <p>Sirve para abrir sus expedientes si olvida la frase maestra y para crear una nueva.</p>
    <p>Guárdela en un lugar seguro y fuera del consultorio (p. ej. caja fuerte). No la fotografíe ni la guarde en el celular o en Drive.</p>
    <p>Si pierde la frase maestra y también esta clave, los expedientes no se pueden recuperar.</p>`;
}

function pantallaClave(clave) {
  hojaClave(clave);
  const final = clave.slice(-4);
  pintar(`
    <h1>Su clave de recuperación</h1>
    <p class="clave">${esc(clave)}</p>
    <p class="aviso">Imprímala y guárdela en un lugar seguro. No volverá a mostrarse.</p>
    <div class="fila"><button id="imprimir" class="principal">Imprimir</button></div>
    <form id="f">
      <label for="conf">Para confirmar, escriba los últimos 4 caracteres de la clave</label>
      <input id="conf" type="text" autocomplete="off" maxlength="4" style="width:8rem">
      <p id="err" class="error" role="alert"></p>
      <button>Ya la guardé, continuar</button>
    </form>`);
  $('#imprimir').onclick = () => {
    try { window.print(); } catch { /* vista previa: impresión no disponible */ }
  };
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    if ($('#conf').value.trim().toUpperCase() !== final) return ($('#err').textContent = 'No coincide. Revise la clave impresa.');
    $('#hoja-impresion').innerHTML = '';
    await quizaRecordar(recordarAlCrear);
    await entrar();
  };
}

// ---------- Abrir ----------
function pantallaAbrir(error = '') {
  pintar(`
    <h1>Abrir expedientes</h1>
    <form id="f">
      <label for="fr">Frase maestra</label>
      <input id="fr" type="password" autocomplete="current-password" required>
      ${CASILLA_RECORDAR}
      <p id="err" class="error" role="alert">${esc(error)}</p>
      <button class="principal">Abrir</button>
    </form>
    <p><button id="olvide" type="button">Olvidé mi frase maestra</button></p>`);
  $('#fr').focus();
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    const listo = ocupado($('#f button.principal'), 'Abriendo…');
    try {
      await boveda.abrirConFrase($('#fr').value);
      await quizaRecordar($('#recordar').checked);
      await entrar();
    } catch (e) {
      listo();
      $('#err').textContent = e.message;
    }
  };
  $('#olvide').onclick = pantallaRecuperar;
}

function pantallaRecuperar() {
  pintar(`
    <h1>Recuperar acceso</h1>
    <p>Escriba la clave de recuperación impresa y elija una frase maestra nueva. Sus expedientes se conservan.</p>
    <form id="f">
      <label for="cl">Clave de recuperación</label>
      <input id="cl" type="text" autocomplete="off" required placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX">
      <label for="n1">Frase maestra nueva</label>
      <input id="n1" type="password" autocomplete="new-password" required>
      <label for="n2">Escríbala otra vez</label>
      <input id="n2" type="password" autocomplete="new-password" required>
      ${CASILLA_RECORDAR}
      <p id="err" class="error" role="alert"></p>
      <div class="fila"><button class="principal">Recuperar</button><button type="button" id="volver">Volver</button></div>
    </form>`);
  $('#volver').onclick = () => pantallaAbrir();
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    const clave = $('#cl').value, n1 = $('#n1').value;
    const errores = claveValida(clave) ? [] : ['La clave debe tener 32 letras y números.'];
    errores.push(...validarFrase(n1));
    if (n1 !== $('#n2').value) errores.push('Las dos frases no coinciden.');
    if (errores.length) return ($('#err').textContent = errores.join(' '));
    const listo = ocupado($('#f button.principal'), 'Recuperando…');
    try {
      await boveda.abrirConClave(clave);
      await boveda.cambiarFrase({ clave }, n1);
      await quizaRecordar($('#recordar').checked);
      await entrar();
    } catch (e) {
      listo();
      $('#err').textContent = e.message;
    }
  };
}

// ---------- Sesión abierta ----------
const SECCIONES = [
  ['inicio', 'Inicio', pantallaResumen],
  ['agenda', 'Agenda', pantallaAgenda],
  ['pacientes', 'Pacientes', pantallaPacientes],
  ['notas', 'Notas', pantallaNotas],
  ['estadisticas', 'Estadísticas', pantallaEstadisticas],
  ['consultorio', 'Mi consultorio', pantallaConsultorio],
  ['preferencias', 'Mis preferencias', pantallaPreferencias],
  ['bitacora', 'Bitácora', pantallaBitacora],
  ['seguridad', 'Seguridad', pantallaSeguridad],
];

async function entrar() {
  consultorio = (await boveda.cargar('config', 'consultorio')) || consultorioInicial();
  prefs = { ...preferenciasIniciales(), ...((await boveda.cargar('config', 'preferencias')) || {}) };
  boveda.usuario = consultorio.profesional.nombre || 'Titular';
  const pacientes = new Pacientes(boveda);
  await pacientes.cargar();
  const agenda = new Agenda(boveda, pacientes);
  await agenda.cargar();
  const notas = new Notas(boveda, pacientes, agenda);
  await notas.cargar();
  const historial = new Historial(boveda, pacientes, notas);
  notas.historial = historial;
  Object.assign(ctx, { boveda, consultorio, prefs, pacientes, agenda, notas, historial, ir });
  $('#barra').hidden = false;
  $('#menu').innerHTML = SECCIONES.map(([id, t]) => `<button type="button" data-ir="${id}">${t}</button>`).join('');
  $('#menu').onclick = (e) => e.target.dataset.ir && ir(e.target.dataset.ir);
  $('#btn-cerrar').onclick = () => cerrar();
  vigilarInactividad();
  estado();
  ir('inicio');
}

// Pantallas internas: se marcan en el menú bajo su sección.
const INTERNAS = {
  expediente: ['pacientes', pantallaExpediente],
  'paciente-form': ['pacientes', pantallaFormPaciente],
  'nueva-cita': ['agenda', pantallaNuevaCita],
  nota: ['pacientes', pantallaHC],
  'resumen-long': ['pacientes', pantallaResumenLongitudinal],
  documentos: ['pacientes', pantallaDocumentos],
};

function ir(id, arg) {
  const [menu, fn] = INTERNAS[id] || [id, SECCIONES.find((s) => s[0] === id)[2]];
  for (const b of $('#menu').children) b.removeAttribute('aria-current');
  $(`#menu [data-ir="${menu}"]`).setAttribute('aria-current', 'page');
  fn(arg);
}

function cerrar(motivo = '') {
  if (boveda.cola.size && !motivo && !confirmarSalida()) return;
  boveda.bloquear();
  consultorio = prefs = null;
  Object.assign(ctx, { boveda: null, consultorio: null, prefs: null, pacientes: null, agenda: null, notas: null, historial: null });
  clearTimeout(temporizador);
  $('#barra').hidden = true;
  boveda.recordadaAqui().then((si) => (si ? pantallaCerrada(motivo) : pantallaAbrir(motivo)), () => pantallaAbrir(motivo));
}

// Expedientes cerrados en un dispositivo que recuerda la frase: un botón para volver.
function pantallaCerrada(motivo = '') {
  pintar(`
    <h1>Expedientes cerrados</h1>
    ${motivo ? `<p class="nota">${esc(motivo)}</p>` : ''}
    <p id="err" class="error" role="alert"></p>
    <div class="fila"><button class="principal" id="reabrir">Abrir</button><button type="button" id="con-frase">Usar frase maestra</button></div>`);
  $('#reabrir').focus();
  $('#reabrir').onclick = async (ev) => {
    const listo = ocupado(ev.target, 'Abriendo…');
    try {
      if (await boveda.abrirConDispositivo()) return entrar();
      pantallaAbrir('Este dispositivo ya no recuerda la frase. Escríbala de nuevo.');
    } catch (e) {
      listo();
      $('#err').textContent = e.message;
    }
  };
  $('#con-frase').onclick = () => pantallaAbrir();
}

function confirmarSalida() {
  // Sin diálogo del navegador: se avisa en la barra y se pide pulsar de nuevo.
  const b = $('#btn-cerrar');
  if (b.dataset.confirmar) return true;
  b.dataset.confirmar = '1';
  b.textContent = 'Hay cambios sin guardar. Pulse otra vez para cerrar y perderlos';
  setTimeout(() => { delete b.dataset.confirmar; b.textContent = 'Cerrar expedientes'; }, 6000);
  return false;
}

function vigilarInactividad() {
  clearTimeout(temporizador);
  if (!boveda?.abierta || !prefs) return;
  temporizador = setTimeout(() => {
    if (!boveda?.abierta) return;
    if (boveda.cola.size) return vigilarInactividad(); // no cerrar con cambios sin guardar
    cerrar(`Se cerró por ${prefs.bloqueoMinutos} minutos sin uso.`);
  }, prefs.bloqueoMinutos * 60000);
}
['pointerdown', 'keydown', 'scroll'].forEach((t) => document.addEventListener(t, vigilarInactividad, { passive: true }));

addEventListener('online', async () => { if (boveda?.cola.size) await boveda.reintentar(); });
setInterval(() => boveda?.cola.size && boveda.reintentar(), 30000);
addEventListener('beforeunload', (e) => { if (boveda?.cola.size) e.preventDefault(); });

async function guardarConfig(id, datos, accion) {
  const ok = await boveda.guardar('config', id, datos);
  await boveda.registrar(accion, id);
  return ok;
}

function avisoGuardado(ok) {
  const p = $('#guardado');
  p.textContent = ok ? 'Guardado.' : 'Sin conexión: se guardará en cuanto vuelva internet.';
  p.className = ok ? 'nota' : 'error';
}

// M01.03 Resumen del día (sin nombres de pacientes visibles)
function pantallaResumen() {
  const hoy = hoyISO();
  const citas = ctx.agenda.delDia(hoy).filter((c) => ['Programada', 'Confirmada'].includes(c.estado));
  const alertas = ctx.pacientes.sinConsultaReciente(hoy);
  const pend = ctx.pacientes.conPendientes(hoy);
  const borradores = ctx.notas.borradores();
  const prox = citas[0];
  pintar(`
    <h1>${esc(consultorio.consultorio.nombre)}</h1>
    <p>${esc(consultorio.profesional.nombre)} · ${esc(fechaLarga(hoy))}</p>
    <div class="rejilla">
      <div class="caja"><div class="contador">${citas.length}</div>Citas pendientes hoy
        <p class="nota">${prox ? `Próxima a las ${esc(prox.hora)} · ${esc(prox.tipo.toLowerCase())} · ${esc(prox.modalidad.toLowerCase())}` : 'Sin citas pendientes.'}</p>
        <button type="button" data-ir2="agenda">Ver agenda</button></div>
      <div class="caja"><div class="contador">${pend.length}</div>Pacientes con pendientes clínicos
        <p class="nota">Estudios sin resultado, vigilancia de medicamentos, tutor legal o pendientes manuales.</p>
        ${pend.length ? '<button type="button" data-ir2="pacientes" data-filtro="pendientes">Ver cuáles</button>' : ''}</div>
      <div class="caja"><div class="contador">${borradores.length}</div>Notas en borrador
        <p class="nota">Notas iniciadas que aún no se firman.</p>
        ${borradores.length ? '<button type="button" data-ir2="notas">Ver notas</button>' : ''}</div>
      <div class="caja"><div class="contador">${alertas.length}</div>Pacientes con 6 meses o más sin consulta
        <p class="nota">Activos, sin finalización.</p>
        ${alertas.length ? '<button type="button" data-ir2="pacientes" data-filtro="sin-consulta">Ver cuáles</button>' : ''}</div>
    </div>`);
  app.querySelectorAll('[data-ir2]').forEach((b) => (b.onclick = () => ir(b.dataset.ir2, b.dataset.filtro ? { filtro: b.dataset.filtro } : undefined)));
}

// M01.01 y M01.02
function pantallaConsultorio() {
  const p = consultorio.profesional, c = consultorio.consultorio;
  const campo = (id, et, tipo = 'text', extra = '') =>
    `<label for="${id}">${et}</label><input id="${id}" type="${tipo}" value="${esc(p[id])}" ${extra}>`;
  pintar(`
    <h1>Mi consultorio</h1>
    <form id="f">
      <h2>Información del profesional</h2>
      ${campo('nombre', 'Nombre')}
      ${campo('titulo', 'Título')}
      ${campo('cedula', 'Cédula profesional', 'text', 'inputmode="numeric"')}
      ${campo('cedulaEspecialidad', 'Cédula de especialidad (pendiente)', 'text', 'inputmode="numeric"')}
      ${campo('institucion', 'Institución')}
      ${campo('telefono', 'Teléfono profesional', 'tel')}
      ${campo('correo', 'Correo profesional', 'email')}
      <label for="firma">Firma (imagen)</label>
      ${p.firma ? `<img class="firma" src="${esc(p.firma)}" alt="Firma guardada">` : '<p class="nota">Sin firma cargada.</p>'}
      <input id="firma" type="file" accept="image/png,image/jpeg">
      <p class="nota">Se usa en notas y documentos.</p>

      <h2>Información del consultorio</h2>
      <label for="cnombre">Nombre</label><input id="cnombre" type="text" value="${esc(c.nombre)}">
      <label>Modalidades</label>
      <div class="fila">
        <label style="margin:0;font-weight:400"><input type="checkbox" id="m-pres" ${c.modalidades.presencial ? 'checked' : ''}> Presencial</label>
        <label style="margin:0;font-weight:400"><input type="checkbox" id="m-video" ${c.modalidades.videollamada ? 'checked' : ''}> Videollamada</label>
      </div>
      <label>Horario de atención</label>
      <table><tbody>${c.horario.map((h, i) => `
        <tr><td><label style="margin:0;font-weight:400"><input type="checkbox" data-h="${i}" data-k="activo" ${h.activo ? 'checked' : ''}> ${DIAS[i]}</label></td>
        <td><input type="time" data-h="${i}" data-k="de" value="${esc(h.de)}" aria-label="${DIAS[i]} de"> a
        <input type="time" data-h="${i}" data-k="a" value="${esc(h.a)}" aria-label="${DIAS[i]} a"></td></tr>`).join('')}
      </tbody></table>
      <div class="fila"><button class="principal">Guardar</button><span id="guardado" role="status"></span></div>
    </form>`);
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    for (const k of ['nombre', 'titulo', 'cedula', 'cedulaEspecialidad', 'institucion', 'telefono', 'correo']) p[k] = $('#' + k).value.trim();
    const archivo = $('#firma').files[0];
    if (archivo) {
      if (archivo.size > 500000) return avisoError('La imagen de la firma debe pesar menos de 500 KB.');
      p.firma = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(archivo); });
    }
    c.nombre = $('#cnombre').value.trim();
    c.modalidades = { presencial: $('#m-pres').checked, videollamada: $('#m-video').checked };
    app.querySelectorAll('[data-h]').forEach((el) => {
      c.horario[el.dataset.h][el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value;
    });
    boveda.usuario = p.nombre || 'Titular';
    const ok = await guardarConfig('consultorio', consultorio, 'Mi consultorio actualizado');
    pantallaConsultorio();
    avisoGuardado(ok);
  };
}

function avisoError(t) {
  const p = $('#guardado');
  p.textContent = t;
  p.className = 'error';
}

// M17.01 Mis preferencias
function pantallaPreferencias() {
  const s = prefs.servicios;
  const chk = (id, v, t) => `<label style="margin:0;font-weight:400"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${t}</label>`;
  pintar(`
    <h1>Mis preferencias</h1>
    <form id="f">
      <h2>Datos profesionales</h2>
      <p class="nota">Se editan en <button type="button" data-ir2="consultorio">Mi consultorio</button>.</p>

      <h2>Servicios ofrecidos</h2>
      <p>Consulta de primera vez:</p>
      <div class="fila">${chk('s-pv-p', s.primeraVez.presencial, 'Presencial')} ${chk('s-pv-v', s.primeraVez.videollamada, 'Videollamada')}</div>
      <p>Consulta subsecuente:</p>
      <div class="fila">${chk('s-sub-p', s.subsecuente.presencial, 'Presencial')} ${chk('s-sub-v', s.subsecuente.videollamada, 'Videollamada')}</div>

      <h2>Duración por defecto de las citas (minutos)</h2>
      <div class="fila">
        <label for="d-pv" style="margin:0">Primera vez</label><input id="d-pv" type="number" min="10" max="240" step="5" value="${prefs.duraciones.primeraVez}">
        <label for="d-sub" style="margin:0">Subsecuente</label><input id="d-sub" type="number" min="10" max="240" step="5" value="${prefs.duraciones.subsecuente}">
      </div>

      <h2>Políticas de atención y cancelación</h2>
      <label for="pol">Texto que se puede mostrar al paciente</label>
      <textarea id="pol" placeholder="Ejemplo: tolerancia de 15 minutos; cancelar con 24 horas de anticipación.">${esc(prefs.politicas)}</textarea>

      <h2>Abreviaturas permitidas en la nota</h2>
      <p class="nota">Todo lo no listado se escribe completo.</p>
      ${Object.entries(prefs.abreviaturas).map(([g, v], i) => `<label for="ab${i}">${esc(g)}</label><input id="ab${i}" data-ab="${esc(g)}" type="text" value="${esc(v)}">`).join('')}

      <h2>Mis medicamentos</h2>
      <p class="nota">Se suman al catálogo inicial (${K.MEDICAMENTOS.length} psicofármacos comunes). Marque "Controlado" para que su receta salga aparte y con diagnóstico.</p>
      <div id="meds-propios">${(prefs.medicamentos || []).map(filaMed).join('')}</div>
      <button type="button" class="chico" id="add-med">Agregar medicamento</button>
      <details><summary>Ver catálogo inicial</summary><p class="nota">${esc(K.MEDICAMENTOS.map(([g, mg, , , gr, c]) => `${g} ${mg} mg (${gr}${c ? ', controlado' : ''})`).join(' · '))}</p></details>

      <h2>Recordatorios de vigilancia por medicamento</h2>
      <p class="nota">Usted define qué vigilar y cada cuánto; PSIQUE avisa en la nota subsecuente y en Pendientes cuando toca. Medicamento = nombre genérico o grupo (${esc(GRUPOS.join(', '))}). Qué vigilar = abreviaturas de estudios (${esc(K.ESTUDIOS.filter(([, a]) => a).map(([, a]) => a).join(', '))}) o Peso. Sin valor normativo.</p>
      <datalist id="vig-med">${[...GRUPOS, ...K.MEDICAMENTOS.map(([g]) => g), ...(prefs.medicamentos || []).map(([g]) => g)].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
      <div id="vigilancia">${(prefs.vigilancia || []).map(filaVig).join('')}</div>
      <button type="button" class="chico" id="add-vig">Agregar recordatorio</button>

      <h2>IA de redacción (Claude)</h2>
      ${chk('ia-act', prefs.ia?.activa, 'Mostrar el botón "Redactar con Claude" en los campos de texto de las notas')}
      <p class="nota">Funciona copiando y pegando con su suscripción de Claude. PSIQUE cambia los nombres por marcas antes de copiar y los repone al pegar la respuesta. Lo que Claude propone es un borrador: solo cuenta lo que usted acepta y firma. En Claude, desactive Ajustes → Privacidad → "Ayudar a mejorar Claude".</p>

      <h2>Seguridad</h2>
      <label for="bloq">Cerrar expedientes tras minutos sin uso</label>
      <input id="bloq" type="number" min="1" max="60" value="${prefs.bloqueoMinutos}">

      <div class="fila"><button class="principal">Guardar</button><span id="guardado" role="status"></span></div>
    </form>
    <h2>Todavía fijos en esta versión</h2>
    <p class="nota">Ya funcionan con los valores aprobados en la especificación; editarlos desde aquí queda para una versión posterior.</p>
    <ul>${PROXIMAS.map(([t]) => `<li>${esc(t)}</li>`).join('')}</ul>`);
  app.querySelector('[data-ir2]').onclick = () => ir('consultorio');
  $('#add-med').onclick = () => $('#meds-propios').insertAdjacentHTML('beforeend', filaMed(['', '', 'tabletas', 'oral', 'otro', false]));
  $('#add-vig').onclick = () => $('#vigilancia').insertAdjacentHTML('beforeend', filaVig({ med: '', vigilar: [], meses: 6 }));
  $('#f').addEventListener('click', (e) => { if (e.target.dataset.quitarFila) e.target.closest('.item').remove(); });
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    const num = (id, def) => { const n = parseInt($(id).value, 10); return Number.isFinite(n) && n > 0 ? n : def; };
    prefs.servicios = {
      primeraVez: { presencial: $('#s-pv-p').checked, videollamada: $('#s-pv-v').checked },
      subsecuente: { presencial: $('#s-sub-p').checked, videollamada: $('#s-sub-v').checked },
    };
    prefs.duraciones = { primeraVez: num('#d-pv', 90), subsecuente: num('#d-sub', 50) };
    prefs.politicas = $('#pol').value.trim();
    app.querySelectorAll('[data-ab]').forEach((el) => (prefs.abreviaturas[el.dataset.ab] = el.value.trim()));
    prefs.bloqueoMinutos = Math.min(60, num('#bloq', 10));
    prefs.ia = { activa: $('#ia-act').checked };
    prefs.medicamentos = [...app.querySelectorAll('#meds-propios .item')].map((f) => {
      const v = (k) => f.querySelector(`[data-m="${k}"]`);
      return [v('g').value.trim(), v('mg').value.trim(), v('forma').value, v('via').value, v('grupo').value, v('ctl').checked];
    }).filter(([g]) => g);
    prefs.vigilancia = [...app.querySelectorAll('#vigilancia .item')].map((f) => {
      const v = (k) => f.querySelector(`[data-v="${k}"]`).value.trim();
      return { med: v('med'), vigilar: v('vigilar').split(/\s*,\s*/).filter(Boolean), meses: parseInt(v('meses'), 10) || 0 };
    }).filter((r) => r.med && r.vigilar.length && r.meses > 0);
    const ok = await guardarConfig('preferencias', prefs, 'Mis preferencias actualizadas');
    vigilarInactividad();
    pantallaPreferencias();
    avisoGuardado(ok);
  };
}

const GRUPOS = ['antidepresivo', 'antipsicótico', 'estabilizador del ánimo', 'ansiolítico o hipnótico', 'estimulante', 'otro'];
const sel2 = (k, ops, v) => `<select data-m="${k}">${ops.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
function filaMed([g, mg, forma, via, grupo, ctl]) {
  return `<div class="item fila"><label class="corto crece">Genérico <input type="text" data-m="g" value="${esc(g)}"></label>
    <label class="corto">mg <input type="text" data-m="mg" value="${esc(mg)}" style="width:5rem"></label>
    <label class="corto">Forma ${sel2('forma', K.FORMAS, forma)}</label><label class="corto">Vía ${sel2('via', K.VIAS, via)}</label>
    <label class="corto">Grupo ${sel2('grupo', GRUPOS, grupo)}</label>
    <label class="chk"><input type="checkbox" data-m="ctl" ${ctl ? 'checked' : ''}> Controlado</label>
    <button type="button" class="chico" data-quitar-fila="1">Quitar</button></div>`;
}
function filaVig(r) {
  return `<div class="item fila"><label class="corto crece">Medicamento o grupo <input type="text" list="vig-med" data-v="med" value="${esc(r.med)}"></label>
    <label class="corto crece">Qué vigilar (separado por comas) <input type="text" data-v="vigilar" value="${esc(r.vigilar.join(', '))}"></label>
    <label class="corto">Cada (meses) <input type="number" min="1" max="36" data-v="meses" value="${esc(r.meses)}"></label>
    <button type="button" class="chico" data-quitar-fila="1">Quitar</button></div>`;
}

// M18.05 Bitácora
async function pantallaBitacora() {
  pintar('<h1>Bitácora</h1><p>Cargando…</p>');
  const entradas = (await boveda.leerBitacora()).reverse();
  const v = await boveda.verificarBitacora();
  pintar(`
    <h1>Bitácora</h1>
    <p class="${v.integra ? 'nota' : 'error'}">${v.integra
      ? `Integridad verificada: ${v.total} registros sin alteraciones.`
      : `Atención: ${esc(v.problema)}`}</p>
    <table><thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Acción</th><th>Sobre</th></tr></thead><tbody>
    ${entradas.map((e) => `<tr><td>${esc(new Date(e.fecha).toLocaleString('es-MX'))}</td><td>${esc(e.usuario)}</td><td>${esc(e.accion)}</td><td>${esc(e.objeto)}</td></tr>`).join('')}
    </tbody></table>`);
}

// Cambiar frase y respaldo cifrado
function pantallaSeguridad() {
  pintar(`
    <h1>Seguridad</h1>
    <h2>Este dispositivo</h2>
    <p id="disp-estado">Revisando…</p>
    <div class="fila"><button type="button" id="disp-btn" hidden></button><span id="disp-aviso" role="status"></span></div>
    <h2>Cambiar frase maestra</h2>
    <form id="f">
      <label for="a">Frase actual</label><input id="a" type="password" autocomplete="current-password" required>
      <label for="n1">Frase nueva</label><input id="n1" type="password" autocomplete="new-password" required>
      <label for="n2">Escríbala otra vez</label><input id="n2" type="password" autocomplete="new-password" required>
      <p class="nota">Su clave de recuperación impresa sigue siendo válida.</p>
      <div class="fila"><button class="principal">Cambiar</button><span id="guardado" role="status"></span></div>
    </form>
    <h2>Respaldo</h2>
    <p>Descarga una copia cifrada de todos sus expedientes. Solo se abre con su frase maestra o su clave de recuperación.</p>
    <button id="respaldo" type="button">Descargar respaldo cifrado</button>`);
  const pintarDispositivo = async () => {
    const si = await boveda.recordadaAqui();
    $('#disp-estado').textContent = si
      ? 'Este dispositivo recuerda su frase maestra: PSIQUE abre sin pedirla.'
      : 'Este dispositivo pide la frase maestra cada vez que abre PSIQUE.';
    const b = $('#disp-btn');
    b.hidden = false;
    b.textContent = si ? 'Olvidar este dispositivo' : 'Recordar en este dispositivo';
    b.onclick = async () => {
      if (si) await boveda.olvidarAqui(); else await boveda.recordarAqui();
      await boveda.registrar(si ? 'Dispositivo olvidado' : 'Dispositivo recordado', 'sistema');
      $('#disp-aviso').textContent = 'Listo.';
      pintarDispositivo();
    };
  };
  pintarDispositivo();
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    const n1 = $('#n1').value;
    const errores = validarFrase(n1);
    if (n1 !== $('#n2').value) errores.push('Las dos frases no coinciden.');
    if (errores.length) return avisoError(errores.join(' '));
    const listo = ocupado($('#f button'), 'Cambiando…');
    try {
      await boveda.cambiarFrase({ fraseActual: $('#a').value }, n1);
      $('#f').reset();
      avisoGuardado(true);
    } catch (e) {
      avisoError(e.message);
    }
    listo();
  };
  $('#respaldo').onclick = async (ev) => {
    const listo = ocupado(ev.target, 'Preparando…');
    try {
      const al = boveda.almacen;
      const archivos = {};
      for (const n of await al.listar('')) archivos[n] = await al.leer(n);
      for (const [n, t] of boveda.cola) archivos[n] = t;
      const blob = new Blob([JSON.stringify({ formato: 'psique-respaldo', version: 1, fecha: new Date().toISOString(), archivos })], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `psique-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      await boveda.registrar('Respaldo cifrado descargado', 'sistema');
    } finally {
      listo();
    }
  };
}

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
pantallaInicio();
