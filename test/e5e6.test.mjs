import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/documentos.js';
import { aTexto } from '../js/nota-hc.js';
import * as K from '../js/catalogos.js';
import { estadisticas } from '../js/estadisticas.js';
import { consultorioInicial } from '../js/preferencias.js';
import { ana } from './e3.test.mjs';

const p = { ...ana(), expediente: 104 };
const c = consultorioInicial();
const flu = { generico: 'Fluoxetina', concentracion: '20', unidad: 'mg', forma: 'tabletas', via: 'oral', m: '1', t: '0', n: '0', estado: 'continúa' };
const clo = { generico: 'Clonazepam', concentracion: '2', unidad: 'mg', forma: 'tabletas', via: 'oral', m: '0', t: '0', n: '¼', estado: 'inicia', prn: true, prnMotivo: 'insomnio' };
const dx = { psiquiatricos: [{ texto: 'trastorno depresivo mayor, episodio único, moderado' }], personalidad: 'aplazado', otraCondicion: 'en estudio', estresores: '', efg: '' };

test('receta: texto completo, confidencial y controlados aparte con diagnóstico', () => {
  assert.equal(D.indicacionCompleta(flu), 'Fluoxetina 20 mg tabletas. Tomar 1 tableta en la mañana vía oral.');
  assert.equal(D.indicacionCompleta(clo), 'Clonazepam 2 mg tabletas. Tomar ¼ tableta en la noche vía oral, solo en caso de insomnio.');
  const rs = D.recetas({ paciente: p, consultorio: c, fecha: '2026-12-15', meds: [flu, clo, { ...flu, generico: 'Sertralina', estado: 'suspende' }], alergias: 'penicilina (exantema)', proximaCita: '2027-01-12', diagnosticos: dx, catalogo: K.MEDICAMENTOS });
  assert.equal(rs.length, 2);
  const t1 = aTexto(rs[0].bloques), t2 = aTexto(rs[1].bloques);
  assert.match(t1, /Diagnóstico: confidencial/);
  assert.match(t1, /Paciente: Ana Lucía Rivera Soto · Edad: 34 años · Expediente: 104/);
  assert.match(t1, /Alergias: penicilina \(exantema\)/);
  assert.match(t1, /1\. Fluoxetina/);
  assert.ok(!/Sertralina|Clonazepam/.test(t1));
  assert.match(t2, /MEDICAMENTO CONTROLADO/);
  assert.match(t2, /Diagnóstico: trastorno depresivo mayor, episodio único, moderado/);
  assert.match(t2, /Próxima cita: 12\/01\/2027/);
  assert.deepEqual(D.encabezado(c).slice(0, 3), ['DRA. DENNIS CASTILLO CENOVIO', 'Médica psiquiatra', 'Cédula profesional 12965206 · UAEMex']);
});

test('solicitud con nombres completos; referencia con diagnósticos reales y sin contacto del paciente', () => {
  const s = aTexto(D.solicitud({ paciente: p, consultorio: c, fecha: '2026-12-15', estudios: ['QS', 'BH', 'PFT', 'PL', 'HbA1c', 'PRL', 'Vit D', 'PIE'] }).bloques);
  assert.match(s, /Se solicita: química sanguínea, biometría hemática, perfil tiroideo, perfil de lípidos, hemoglobina glucosilada, prolactina, vitamina D y prueba inmunológica de embarazo\./);
  assert.match(s, /Diagnóstico: confidencial/);
  const r = aTexto(D.referencia({ paciente: p, consultorio: c, fecha: '2026-12-15', a: 'Neurología', motivo: 'cefalea de reciente inicio', solicita: 'valoración', diagnosticos: dx, meds: [flu] }).bloques);
  assert.match(r, /A: Neurología/);
  assert.match(r, /• Psiquiátrico: trastorno depresivo mayor/);
  assert.match(r, /• Fluoxetina 20 mg tabletas vía oral 1-0-0\n/);
  assert.ok(!r.includes(p.contacto.tel1) && !r.includes(p.contacto.correo));
});

test('resumen, consentimiento (con sección de menor) y plan de seguridad', () => {
  const r = aTexto(D.resumenClinico({ paciente: p, consultorio: c, fecha: '2026-12-15', inicio: '2026-01-10', consultas: 5, motivo: '"No logro dormir" (paciente).', diagnosticos: dx, meds: [flu], evolucion: 'mejoría', recomendaciones: 'continuar', antecedentes: 'intento suicida en 2022', conAntecedentes: false }).bloques);
  assert.match(r, /Paciente mujer de 34 años, en atención en este consultorio desde el 10\/01\/2026, con 5 consulta\(s\)\./);
  assert.ok(!/intento suicida/.test(r));
  const adulto = aTexto(D.consentimiento({ paciente: p, consultorio: c, fecha: '2026-12-15' }).bloques);
  for (let i = 1; i <= 6; i++) assert.match(adulto, new RegExp(`\\n?${i}\\. `));
  assert.ok(!/menor de 18/.test(adulto));
  const menor = aTexto(D.consentimiento({ paciente: { ...p, nacimiento: '2011-02-01' }, consultorio: c, fecha: '2026-12-15' }).bloques);
  assert.match(menor, /7\. Paciente menor de 18 años/);
  const ps = aTexto(D.planSeguridad({ paciente: p, consultorio: c, fecha: '2026-12-15', pasos: { alerta: 'no dormir\naislarme', profesionales: D.profesionalesPorDefecto(c) } }).bloques);
  assert.match(ps, /1\. SEÑALES DE ALERTA\nno dormir\naislarme/);
  assert.match(ps, /Línea de la Vida/);
  assert.match(ps, /7\. MIS RAZONES PARA VIVIR\n_+/);
});

test('estadísticas del periodo: actividad, agenda y clínicos', () => {
  const notas = [
    { pacienteId: 'a', tipo: 'Historia clínica', estado: 'Firmada', fecha: '2026-12-02', modalidad: 'Presencial', riesgo: 'moderado', dx: ['trastorno de pánico'] },
    { pacienteId: 'a', tipo: 'Nota subsecuente', estado: 'Firmada', fecha: '2026-12-20', modalidad: 'Videollamada', riesgo: 'bajo', dx: ['trastorno de pánico'] },
    { pacienteId: 'b', tipo: 'Historia clínica', estado: 'Firmada', fecha: '2026-12-05', modalidad: 'Videollamada', riesgo: 'bajo', dx: ['insomnio', 'trastorno de pánico'] },
    { pacienteId: 'b', tipo: 'Nota subsecuente', estado: 'Borrador', fecha: '2026-12-21' },
    { pacienteId: 'c', tipo: 'Historia clínica', estado: 'Firmada', fecha: '2026-11-05', modalidad: 'Presencial', riesgo: 'alto', dx: ['esquizofrenia'] },
  ];
  const citas = [
    { fecha: '2026-12-02', estado: 'Atendida', reprogramaciones: 1 }, { fecha: '2026-12-03', estado: 'Cancelada' },
    { fecha: '2026-12-04', estado: 'Inasistencia' }, { fecha: '2026-12-05', estado: 'Atendida' }, { fecha: '2026-11-01', estado: 'Cancelada' },
  ];
  const pacientes = [{ incorporacion: '2026-12-02', estado: 'Activo' }, { incorporacion: '2026-12-05', estado: 'Activo' }, { incorporacion: '2026-11-05', estado: 'Atención finalizada' }];
  const e = estadisticas({ notas, citas, pacientes, desde: '2026-12-01', hasta: '2026-12-31' });
  assert.deepEqual(e.actividad, { consultas: 3, primeraVez: 2, subsecuentes: 1, nuevos: 2, activos: 2 });
  assert.equal(e.agenda.citas, 4);
  assert.equal(e.agenda.canceladasPct, 25);
  assert.equal(e.agenda.reprogramadas, 1);
  assert.deepEqual(e.clinicos.diagnosticos[0], ['trastorno de pánico', 2]);
  assert.equal(e.clinicos.riesgoModeradoAlto, 1);
  assert.equal(e.clinicos.videollamadaPct, 67);
});
