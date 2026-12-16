// PSIQUE · Utilidades de pantalla compartidas.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Estado compartido de la sesión abierta.
export const ctx = { boveda: null, consultorio: null, prefs: null, pacientes: null, agenda: null, notas: null, historial: null, ir: () => {} };

export function pintar(html) {
  const app = $('#app');
  app.innerHTML = html;
  app.focus();
  window.scrollTo(0, 0);
}

export function ocupado(boton, texto) {
  boton.disabled = true;
  boton.dataset.t = boton.textContent;
  boton.textContent = texto;
  return () => { boton.disabled = false; boton.textContent = boton.dataset.t; };
}

export const opciones = (lista, actual, vacio = 'Elija…') =>
  `<option value="">${esc(vacio)}</option>` + lista.map((o) => `<option ${o === actual ? 'selected' : ''}>${esc(o)}</option>`).join('');

export function aviso(id, texto, ok) {
  const p = $(id);
  if (!p) return;
  p.textContent = texto;
  p.className = ok ? 'nota' : 'error';
}

export const avisoGuardado = (id, ok) =>
  aviso(id, ok ? 'Guardado.' : 'Sin conexión: se guardará en cuanto vuelva internet.', ok);
