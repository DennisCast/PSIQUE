import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Boveda } from '../js/boveda.js';
import { AlmacenMemoria } from '../js/almacen.js';

const FRASE = 'girasol azul de martes lluvioso';

test('recordar en este dispositivo abre sin frase y se puede olvidar', async () => {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  await b.crear(FRASE, 2000);
  await b.guardar('paciente', 'p1', { nombre: 'Paciente Ficticio Uno' });

  // Sin recordar: no abre sola
  assert.equal(await new Boveda(al).abrirConDispositivo(), false);

  await b.recordarAqui();
  const b2 = new Boveda(al);
  assert.equal(await b2.abrirConDispositivo(), true);
  assert.equal((await b2.cargar('paciente', 'p1')).nombre, 'Paciente Ficticio Uno');
  assert.ok(await b2.recordadaAqui());
  assert.ok((await b2.leerBitacora()).some((e) => e.accion === 'Expedientes abiertos en dispositivo recordado'));

  // Lo que se guarda sigue cifrado
  for (const t of al.archivos.values()) assert.ok(!t.includes('Ficticio'));

  await b2.olvidarAqui();
  assert.equal(await new Boveda(al).abrirConDispositivo(), false);
});

test('una llave recordada de otra bóveda no abre', async () => {
  const a1 = new AlmacenMemoria(), a2 = new AlmacenMemoria();
  const b1 = new Boveda(a1); await b1.crear(FRASE, 2000); await b1.recordarAqui();
  const b2 = new Boveda(a2); await b2.crear(FRASE, 2000);
  assert.equal(await new Boveda(a2).abrirConDispositivo(), false);
  assert.equal(await new Boveda(a1).abrirConDispositivo(), true);
});
