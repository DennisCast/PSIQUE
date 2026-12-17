import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as IA from '../js/ia.js';
import * as H from '../js/nota-hc.js';
import { consultorioInicial, ABREVIATURAS } from '../js/preferencias.js';
import { casoCompleto } from './e3.test.mjs';

test('desidentifica nombres, apodo, familiares, lugar, teléfono, correo y CURP', () => {
  const { p, hc } = casoCompleto();
  hc.consulta.acompanante = 'Laura Rivera';
  const texto = 'Ana Lucía Rivera Soto, a quien llaman Lucy, acude con Laura Rivera. Ana refiere que Laura la llama al 55 1234 5678 y escribe a ana@ejemplo.com. Vive en Coyoacán. CURP RISA920514MPLVTN09. Reflejo a la luz conservado.';
  const { texto: t, mapa } = IA.desidentificar(texto, p, hc);
  for (const x of ['Ana', 'Lucía', 'Rivera', 'Soto', 'Lucy', 'Laura', 'Coyoacán', '5678', 'ana@', 'RISA920514']) assert.ok(!t.includes(x), `quedó "${x}" en: ${t}`);
  assert.ok(t.includes('luz'), 'una palabra común con minúscula no se toca');
  assert.ok(t.includes('[PACIENTE]') && t.includes('[FAMILIAR'), t);
  assert.deepEqual(IA.restosIdentificables(t, p, hc), []);
  assert.equal(IA.reidentificar(t, mapa).startsWith('Ana Lucía Rivera Soto, a quien llaman Lucy, acude con Laura Rivera.'), true);
  assert.ok(!JSON.stringify(mapa).includes('5678'), 'teléfono no se repone');
});

test('las instrucciones incluyen los límites de M16.03 y las abreviaturas permitidas', () => {
  for (const f of Object.keys(IA.FUNCIONES)) {
    const i = IA.instrucciones(f, { abreviaturas: ABREVIATURAS, etiqueta: 'Inicio y evolución' });
    assert.match(i, /No inventes datos/);
    assert.match(i, /No diagnostiques, no estimes nivel de riesgo y no propongas tratamiento/);
    assert.match(i, /\(paciente\) o \(familiar\)/);
    assert.match(i, /ISRS/);
  }
  assert.deepEqual(IA.funcionesDe('analisis.texto'), ['analisis', 'revisar']);
  assert.deepEqual(IA.funcionesDe('padecimiento.inicio'), ['revisar', 'ordenar']);
  assert.equal(IA.campoPermitido('riesgo.nivel'), false);
  assert.equal(IA.campoPermitido('diagnosticos.psiquiatricos'), false);
  assert.equal(IA.campoPermitido('s.evolucion'), true);
});

test('prellenar análisis: contexto sin ficha ni firma y totalmente desidentificado', () => {
  const { p, hc } = casoCompleto();
  const B = H.generarHC(hc, p, consultorioInicial());
  const { texto, mapa } = IA.preparar('analisis', { texto: hc.analisis.texto, bloques: B, estructura: H.borradorAnalisis(hc, p), paciente: p, hc });
  assert.ok(!texto.includes('FICHA DE IDENTIFICACIÓN'));
  assert.ok(!texto.includes('CASTILLO') && !texto.includes('12965206'), 'sin datos de la firma');
  assert.ok(texto.includes('PADECIMIENTO ACTUAL') && texto.includes('DIAGNÓSTICOS') && texto.includes('Fluoxetina'));
  assert.ok(texto.includes('ESTRUCTURA DEL ANÁLISIS') && texto.includes('___'));
  assert.ok(!texto.includes('Se trata de Ana, paciente mujer de la cuarta década de la vida.\nTratamiento'), 'el análisis actual no se envía como dato');
  assert.deepEqual(IA.restosIdentificables(texto, p, hc), []);
  assert.ok(mapa.some((m) => m.original === 'Ana' || m.original === 'Lucy'));
  const copia = IA.armarCopia('analisis', texto, { abreviaturas: ABREVIATURAS });
  assert.ok(copia.startsWith('Eres un asistente') && copia.includes('DATOS CAPTURADOS Y ESTRUCTURA:'));
  assert.ok(!copia.includes('Rivera'));
});

test('lee la respuesta: separa observaciones, repone nombres y avisa marcas desconocidas', () => {
  const mapa = [{ marca: '[PACIENTE]', original: 'Ana' }, { marca: '[FAMILIAR]', original: 'Laura' }];
  const r = IA.leerRespuesta('```\n[PACIENTE] refiere insomnio desde hace 3 semanas; su hermana [FAMILIAR] la acompaña. Tel. [TELÉFONO].\n\n---\nObservaciones:\n- No se especifica la fecha de inicio.\n```', mapa);
  assert.equal(r.texto, 'Ana refiere insomnio desde hace 3 semanas; su hermana Laura la acompaña. Tel. [TELÉFONO].');
  assert.equal(r.observaciones, '- No se especifica la fecha de inicio.');
  assert.deepEqual(r.desconocidas, []);
  assert.deepEqual(IA.leerRespuesta('[PACIENTE 3] refiere…', mapa).desconocidas, ['[PACIENTE 3]']);
});
