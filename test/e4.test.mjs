import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Boveda } from '../js/boveda.js';
import { AlmacenMemoria } from '../js/almacen.js';
import { Pacientes } from '../js/pacientes.js';
import { Agenda } from '../js/agenda.js';
import { Notas } from '../js/notas.js';
import { Historial, pendientes, resumenLongitudinal, historialVacio, registrarNota, dosisDiaria } from '../js/historial.js';
import * as S from '../js/nota-sub.js';
import { aTexto } from '../js/nota-hc.js';
import { consultorioInicial, preferenciasIniciales } from '../js/preferencias.js';
import { ana, casoCompleto } from './e3.test.mjs';

async function entorno() {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  await b.crear('frase de prueba suficientemente larga', 2000);
  const pac = new Pacientes(b); await pac.cargar();
  const ag = new Agenda(b, pac); await ag.cargar();
  const no = new Notas(b, pac, ag); await no.cargar();
  const hi = new Historial(b, pac, no);
  no.historial = hi;
  return { al, b, pac, ag, no, hi };
}

async function conHC(e) {
  const { paciente } = await e.pac.registrar({ ...ana() });
  const nota = await e.no.crearHC(paciente);
  const { hc } = casoCompleto();
  hc.escalas = [{ escala: 'PHQ-9', fecha: '2026-12-15', puntaje: '16', interpretacion: 'moderadamente severo' }];
  hc.estudios = [{ tipo: 'Perfil tiroideo', fecha: '2026-11-10', valores: [{ analito: 'TSH', unidad: 'mUI/L', valor: '6.2', alterado: true }, { analito: 'T4L', unidad: 'ng/dL', valor: '', alterado: false }, { analito: 'T3', unidad: 'ng/dL', valor: '', alterado: false }] }];
  nota.datos = hc;
  await e.no.guardarBorrador(nota);
  const r = await e.no.firmar(nota, paciente, consultorioInicial(), { reglas: preferenciasIniciales().vigilancia });
  assert.equal(r.ok, true);
  return { paciente: await e.pac.obtener(paciente.id), hcNota: nota };
}

test('subsecuente: P, S, O y A&P precargados y redactados según M04', async () => {
  const e = await entorno();
  const { paciente } = await conHC(e);
  const h = await e.hi.obtener(paciente.id);
  assert.equal(h.ultima.alergias, 'penicilina (exantema)');
  assert.equal(h.tratamientos.length, 1);
  const nota = await e.no.crearSub(paciente, { fecha: '2027-01-12' });
  const d = nota.datos;
  assert.equal(d.consulta.numero, 2);
  assert.equal(d.previo.fecha, '2026-12-15');
  assert.ok(d.analisis.meds.length >= 1);
  assert.ok(d.analisis.meds.every((m) => m.estado === 'continúa'));
  assert.equal(d.riesgo.nivel, ''); // nunca precargado
  assert.deepEqual(S.revisarSub(d).errores, ['Falta el nivel de riesgo suicida (bajo, moderado o alto).']);
  d.presentacion.cohabita = 'madre y padre';
  d.s.evolucion = 'Refiere mejoría parcial del estado de ánimo "ya me levanto con más ganas" (paciente); persiste insomnio de conciliación.';
  d.padecimiento.protectores = 'a su sobrina';
  d.padecimiento.negativos = ['psicóticos', 'maniatiformes', 'ictales'];
  d.em.afecto = 'hipotímico'; d.emRevisado = true;
  d.escalas.push({ escala: 'PHQ-9', fecha: '', puntaje: '9', interpretacion: 'leve' });
  d.analisis.texto = 'Paciente con mejoría parcial de la sintomatología depresiva respecto a la consulta previa. Se decide ___.';
  d.riesgo.nivel = 'bajo';
  d.analisis.meds.push({ generico: 'Trazodona', concentracion: '50', unidad: 'mg', forma: 'tabletas', via: 'oral', m: '0', t: '0', n: '1', estado: 'inicia' });
  d.analisis.medidas.estudios = true; d.analisis.medidas.estudiosLista = ['PFT'];
  const t = aTexto(S.generarSub(d, paciente, consultorioInicial()));
  assert.match(t, /^CONSULTA SUBSECUENTE\nExpediente: 100\. Fecha de consulta: 12\/01\/2027\. Fecha de última consulta: 15\/12\/2026\./);
  assert.match(t, /Nombre: Ana Lucía Rivera Soto\. Fecha de nacimiento: 14\/05\/1992\. Edad: 34 años\. Sexo: mujer\. Identidad de género: femenino\./);
  assert.match(t, /Cohabita con: madre y padre\. Estado civil: unión libre\./);
  assert.match(t, /\n\nAlergias: penicilina \(exantema\)\n\nCuenta con los siguientes diagnósticos según DSM-5-TR, CIE-10, CIE-11:\n• Psiquiátrico/);
  assert.match(t, /Tratamiento actual indicado en última consulta: [a-z]/);
  assert.match(t, /Contacto: teléfono 55 0000 0000, correo ana@ejemplo\.com/);
  assert.match(t, /SUBJETIVO\nAcude sola\. Refiere mejoría parcial .*Refiere apego adecuado al tratamiento; niega efectos adversos\. Niega fantasías de muerte, ideación, intención y plan suicida\. Identifica como factores protectores a su sobrina\. Niega otros síntomas psicóticos, maniatiformes e ictales\./);
  assert.match(t, /OBJETIVO\nExamen mental: Paciente mujer.*afecto impresiona hipotímico|OBJETIVO\nExamen mental: Paciente mujer.*Afecto impresiona hipotímico/);
  assert.match(t, /Exploración física diferida por modalidad a distancia\.|Exploración física sin alteraciones\./);
  assert.match(t, /Estudios: 10\/11\/2026: PFT TSH 6\.2 mUI\/L\./);
  assert.match(t, /Clinimetría: PHQ-9: 16 \(15\/12\/2026\) · 9 \(12\/01\/2027\)\./);
  assert.match(t, /ANÁLISIS Y PLAN\nPaciente con mejoría parcial de la sintomatología depresiva respecto a la consulta previa\. Factores de riesgo: intento suicida previo\. Riesgo suicida: bajo\.\nTratamiento farmacológico:\n• .*\(continúa\)/);
  assert.match(t, /• Trazodona 50 mg tabletas vía oral 0-0-1 \(inicia\)/);
  assert.match(t, /Medidas adicionales:\n• Se solicitan estudios de laboratorio \(PFT\)\.\n• Amplia educación para la salud\./);
  assert.match(t, /Antecedentes de relevancia: antecedente de intentos suicidas \(1\): Primer intento hace/);
  assert.ok(!t.includes('___'));
  nota.datos = d;
  const r = await e.no.firmar(nota, paciente, consultorioInicial());
  assert.equal(r.ok, true);
  const h2 = await e.hi.obtener(paciente.id);
  assert.equal(h2.riesgos.length, 2);
  assert.equal(h2.escalas.length, 2);
  const pend = pendientes(h2, { paciente, hoy: '2027-01-13' }).lista.map((x) => x.texto);
  assert.ok(pend.some((x) => /12\/01\/2027 sin resultado: PFT/.test(x)), pend.join('|'));
  for (const x of e.al.archivos.values()) assert.ok(!/penicilina|Rivera|Trazodona/.test(x));
});

test('pendientes: estudios se cierran con su resultado; vigilancia por medicamento o grupo; tutor; manuales', () => {
  const h = historialVacio();
  const nota = (id, fecha, extra) => ({ id, tipo: 'Nota subsecuente', datos: {
    consulta: { fecha, tutor: 'No' }, estudios: [], escalas: [], ef: { peso: '' },
    analisis: { meds: [], medidas: { estudios: false, estudiosLista: [] } }, diagnosticos: { psiquiatricos: [] }, riesgo: { nivel: 'bajo' }, ...extra } });
  const litio = { generico: 'Carbonato de litio', concentracion: '300', unidad: 'mg', forma: 'tabletas', via: 'oral', m: '1', t: '0', n: '1', estado: 'inicia' };
  const quet = { generico: 'Quetiapina', concentracion: '25', unidad: 'mg', forma: 'tabletas', via: 'oral', m: '0', t: '0', n: '1', estado: 'inicia' };
  registrarNota(h, nota('n1', '2026-01-10', { analisis: { meds: [litio, quet], medidas: { estudios: true, estudiosLista: ['QS', 'BH'] } } }));
  const reglas = preferenciasIniciales().vigilancia;
  const menor = { nacimiento: '2012-01-01', sexo: 'Mujer' };
  let p = pendientes(h, { paciente: menor, reglas, hoy: '2026-02-01' });
  assert.deepEqual(p.lista.map((x) => x.tipo), ['estudios', 'tutor']);
  assert.equal(p.proxVence, '2026-04-10'); // antipsicóticos cada 3 meses
  registrarNota(h, nota('n2', '2026-02-05', {
    estudios: [{ tipo: 'QS', fecha: '2026-02-01', valores: [{ analito: 'Glu', unidad: 'mg/dL', valor: '90' }] }, { tipo: 'BH', fecha: '2026-02-01', valores: [{ analito: 'Hb', unidad: 'g/dL', valor: '13' }] }],
    analisis: { meds: [{ ...litio, estado: 'continúa' }, { ...quet, estado: 'continúa' }], medidas: { estudios: false } },
  }));
  p = pendientes(h, { paciente: { nacimiento: '1990-01-01' }, reglas, hoy: '2026-05-01' });
  const textos = p.lista.map((x) => x.texto);
  assert.ok(!textos.some((x) => /sin resultado/.test(x)));
  assert.ok(textos.some((x) => /vigilancia de PL por quetiapina/.test(x)), textos.join('|'));
  assert.ok(textos.some((x) => /vigilancia de peso por quetiapina/.test(x)));
  assert.ok(!textos.some((x) => /litio/.test(x))); // litio cada 6 meses: aún no
  const vig = p.lista.find((x) => /PL por/.test(x.texto));
  h.cerrados.push(vig.clave);
  h.manuales.push({ id: 'm1', texto: 'Pedir resumen al hospital', fecha: '2026-05-01', cerrado: '' });
  p = pendientes(h, { paciente: { nacimiento: '1990-01-01' }, reglas, hoy: '2026-05-01' });
  assert.ok(!p.lista.some((x) => x.clave === vig.clave));
  assert.ok(p.lista.some((x) => x.tipo === 'manual'));
  assert.equal(dosisDiaria(litio), 600);
  const rl = resumenLongitudinal(h);
  assert.equal(rl.tratamientos.find((x) => x.generico === 'Carbonato de litio').max, 600);
  assert.equal(rl.riesgos.length, 2);
});

test('resumen longitudinal: inicio, suspensión con motivo, dosis máxima y cambios de diagnóstico', () => {
  const h = historialVacio();
  const n = (id, fecha, meds, dx) => ({ id, tipo: 'Nota subsecuente', datos: { consulta: { fecha }, analisis: { meds, medidas: {} }, diagnosticos: { psiquiatricos: dx.map((texto) => ({ texto })) }, riesgo: { nivel: 'bajo' } } });
  const ser = (m, estado, motivoCambio = '') => ({ generico: 'Sertralina', concentracion: '50', unidad: 'mg', forma: 'tabletas', via: 'oral', m, t: '0', n: '0', estado, motivoCambio });
  registrarNota(h, n('a', '2026-01-01', [ser('1', 'inicia')], ['trastorno de ansiedad generalizada']));
  registrarNota(h, n('b', '2026-02-01', [ser('2', 'aumenta', 'respuesta parcial')], ['trastorno de ansiedad generalizada']));
  registrarNota(h, n('c', '2026-03-01', [ser('2', 'suspende', 'efectos adversos')], ['trastorno de ansiedad generalizada', 'insomnio']));
  const r = resumenLongitudinal(h);
  const s = r.tratamientos[0];
  assert.equal(s.inicio, '2026-01-01');
  assert.equal(s.fin, '2026-03-01');
  assert.equal(s.max, 100);
  assert.deepEqual(s.motivos, ['01/02/2026: aumenta, respuesta parcial', '01/03/2026: suspende, efectos adversos']);
  assert.equal(r.diagnosticos.length, 2);
  assert.equal(r.diagnosticos[1].cambio, true);
  assert.equal(h.ultima.meds.length, 0);
});

test('nota de alta: finaliza la atención con su motivo y cierra seguimientos', async () => {
  const e = await entorno();
  const { paciente } = await conHC(e);
  assert.equal(e.no.seguimientosPendientes().length, 1);
  const nota = await e.no.crearAlta(paciente, { fecha: '2027-03-01' });
  assert.equal(nota.datos.periodo.consultas, 1);
  assert.equal(nota.datos.periodo.desde, '2026-12-15');
  nota.datos.evolucion = 'Remisión de la sintomatología depresiva.';
  const r = await e.no.firmar(nota, paciente, consultorioInicial());
  assert.equal(r.ok, true);
  assert.match(nota.texto, /^NOTA DE ALTA O FINALIZACIÓN DE LA ATENCIÓN\nExpediente: 100 · Fecha: 01\/03\/2027\nMotivo: alta clínica\./);
  assert.match(nota.texto, /PERIODO DE ATENCIÓN\nDel 15\/12\/2026 al 01\/03\/2027, 1 consulta\(s\)\./);
  assert.match(nota.texto, /Puede regresar a consulta cuando lo necesite\./);
  const p = await e.pac.obtener(paciente.id);
  assert.equal(p.estado, 'Atención finalizada');
  assert.equal(p.motivoFin, 'Alta clínica');
  assert.equal(e.no.seguimientosPendientes().length, 0);
});

test('historial: se reconstruye con notas firmadas si no existe (expedientes de E3)', async () => {
  const e = await entorno();
  const { paciente } = await conHC(e);
  for (const k of [...e.al.archivos.keys()]) if (k.startsWith('historial-')) e.al.archivos.delete(k);
  e.no.historial = null;
  const hi2 = new Historial(e.b, e.pac, e.no);
  const h = await hi2.obtener(paciente.id);
  assert.equal(h.tratamientos.length, 1);
  assert.equal(h.ultima.tipo, 'Historia clínica');
});
