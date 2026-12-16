// PSIQUE · Fechas en hora local (nunca toISOString para fechas de calendario).
const dos = (n) => String(n).padStart(2, '0');
export const hoyISO = (d = new Date()) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const aFecha = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
export const sumarDias = (iso, n) => { const f = aFecha(iso); f.setDate(f.getDate() + n); return hoyISO(f); };
export const aMinutos = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const deMinutos = (min) => `${dos(Math.floor(min / 60))}:${dos(min % 60)}`;
export const diaSemana = (iso) => (aFecha(iso).getDay() + 6) % 7; // 0 = lunes
export const fechaLarga = (iso) => aFecha(iso).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fechaCorta = (iso) => { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };
export const lunesDe = (iso) => sumarDias(iso, -diaSemana(iso));

// Años cumplidos a una fecha.
export function edad(nacimiento, aLa = hoyISO()) {
  const [a1, m1, d1] = nacimiento.split('-').map(Number);
  const [a2, m2, d2] = aLa.split('-').map(Number);
  return a2 - a1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}

// Meses completos entre dos fechas.
export function mesesEntre(desde, hasta) {
  const [a1, m1, d1] = desde.split('-').map(Number);
  const [a2, m2, d2] = hasta.split('-').map(Number);
  return (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}
