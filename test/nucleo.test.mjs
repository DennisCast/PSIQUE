import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as cr from '../js/cripto.js';
import { Boveda } from '../js/boveda.js';
import { AlmacenMemoria } from '../js/almacen.js';

const IT = 2000; // iteraciones reducidas solo para pruebas rápidas
const FRASE = 'girasol azul de martes lluvioso';

test('la clave de recuperación tiene 8 grupos legibles y se valida', () => {
  const c = cr.generarClaveRecuperacion();
  assert.match(c, /^([A-HJ-NP-Z2-9]{4}-){7}[A-HJ-NP-Z2-9]{4}$/);
  assert.ok(cr.claveValida(c.toLowerCase().replace(/-/g, ' ')));
  assert.ok(!cr.claveValida('ABCD'));
});

test('frase corta se rechaza', () => {
  assert.ok(cr.validarFrase('corta').length > 0);
  assert.equal(cr.validarFrase(FRASE).length, 0);
});

test('crear, cifrar y abrir con frase o con clave', async () => {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  const clave = await b.crear(FRASE, IT);
  await b.guardar('paciente', 'p1', { nombre: 'Paciente Ficticio Uno' });
  // Lo guardado no contiene texto legible
  for (const t of al.archivos.values()) assert.ok(!t.includes('Ficticio'));
  assert.ok(!al.archivos.get('boveda.json').includes(FRASE));

  const b2 = new Boveda(al);
  await b2.abrirConFrase(FRASE);
  assert.equal((await b2.cargar('paciente', 'p1')).nombre, 'Paciente Ficticio Uno');

  const b3 = new Boveda(al);
  await b3.abrirConClave(clave.toLowerCase());
  assert.equal((await b3.cargar('paciente', 'p1')).nombre, 'Paciente Ficticio Uno');

  await assert.rejects(new Boveda(al).abrirConFrase('otra frase cualquiera larga'), /no es correcta/);
  await assert.rejects(new Boveda(al).abrirConClave(cr.generarClaveRecuperacion()), /no es correcta/);
});

test('cambiar frase conserva datos y la clave de recuperación', async () => {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  const clave = await b.crear(FRASE, IT);
  await b.guardar('x', '1', { a: 1 });
  await b.cambiarFrase({ fraseActual: FRASE }, 'nueva frase de prueba larga');
  await assert.rejects(new Boveda(al).abrirConFrase(FRASE));
  const b2 = new Boveda(al);
  await b2.abrirConFrase('nueva frase de prueba larga');
  assert.equal((await b2.cargar('x', '1')).a, 1);
  const b3 = new Boveda(al);
  await b3.abrirConClave(clave);
  // Recuperación: con la clave se puede poner una frase nueva
  await b3.cambiarFrase({ clave }, 'tercera frase olvidada nunca');
  await new Boveda(al).abrirConFrase('tercera frase olvidada nunca');
});

test('sin conexión: se encola, no se pierde y se guarda al volver', async () => {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  await b.crear(FRASE, IT);
  al.falla = true;
  assert.equal(await b.guardar('nota', 'n1', { texto: 'borrador ficticio' }), false);
  assert.equal(b.cola.size, 1);
  assert.equal((await b.cargar('nota', 'n1')).texto, 'borrador ficticio');
  assert.equal(await b.reintentar(), false);
  al.falla = false;
  assert.equal(await b.reintentar(), true);
  assert.equal(b.cola.size, 0);
  assert.ok(al.archivos.has('nota-n1.psq'));
});

test('bitácora encadenada detecta alteraciones', async () => {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  await b.crear(FRASE, IT);
  b.usuario = 'Dra. Ficticia';
  await Promise.all([b.registrar('Nota creada', 'nota n1'), b.registrar('Nota firmada', 'nota n1')]);
  const v = await b.verificarBitacora();
  assert.deepEqual(v, { integra: true, total: 3 });

  // Alterar una entrada (alguien con la llave reescribe el texto)
  const mes = (await b.ids('bitacora'))[0];
  const d = await b.cargar('bitacora', mes);
  d.entradas[1].accion = 'Nota borrada';
  await b.guardar('bitacora', mes, d);
  assert.equal((await b.verificarBitacora()).integra, false);

  // Borrar una entrada
  d.entradas[1].accion = 'Nota creada';
  d.entradas.splice(1, 1);
  await b.guardar('bitacora', mes, d);
  assert.equal((await b.verificarBitacora()).integra, false);
});

test('bitácora continúa al reabrir', async () => {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  await b.crear(FRASE, IT);
  const b2 = new Boveda(al);
  await b2.abrirConFrase(FRASE);
  const t = await b2.leerBitacora();
  assert.equal(t.length, 2);
  assert.equal(t[1].accion, 'Expedientes abiertos con frase maestra');
  assert.equal((await b2.verificarBitacora()).integra, true);
});
