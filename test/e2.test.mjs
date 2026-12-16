import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Boveda } from '../js/boveda.js';
import { AlmacenMemoria } from '../js/almacen.js';
import { Pacientes, fraseIdentificacion, faltantes, esMenor, pacienteVacio } from '../js/pacientes.js';
import { Agenda, avisosCita, enlaceWhatsApp, textoRecordatorio } from '../js/agenda.js';
import { edad, mesesEntre, sumarDias, hoyISO } from '../js/fechas.js';
import { consultorioInicial, preferenciasIniciales } from '../js/preferencias.js';

async function nueva() {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  await b.crear('frase de prueba suficientemente larga', 2000);
  const p = new Pacientes(b);
  await p.cargar();
  const a = new Agenda(b, p);
  await a.cargar();
  return { al, b, p, a };
}
const ana = () => ({ ...pacienteVacio(), nombre: 'Ana Lucía', apellido1: 'Rivera', apellido2: 'Soto', nacimiento: '1992-05-14', sexo: 'Mujer', genero: 'Femenino' });

test('edad y meses', () => {
  assert.equal(edad('1992-05-14', '2026-12-15'), 34);
  assert.equal(edad('1992-12-16', '2026-12-15'), 33);
  assert.equal(mesesEntre('2026-06-15', '2026-12-15'), 6);
  assert.equal(mesesEntre('2026-06-16', '2026-12-15'), 5);
});

test('frase de identificación (M02.01.R03)', () => {
  assert.equal(fraseIdentificacion(ana(), '2026-12-15'), 'Paciente mujer, género femenino, de 34 años');
  assert.equal(fraseIdentificacion({ ...ana(), genero: '' }, '2026-12-15'), 'Paciente mujer de 34 años');
  assert.ok(esMenor({ ...ana(), nacimiento: '2011-01-01' }, '2026-12-15'));
});

test('registro: expediente desde 100, consecutivo y no reutilizable; cifrado', async () => {
  const { al, p } = await nueva();
  await assert.rejects(p.registrar({ ...ana(), sexo: '' }), /sexo/);
  const r1 = await p.registrar(ana());
  const r2 = await p.registrar({ ...ana(), nombre: 'Jorge', apellido1: 'Méndez', sexo: 'Hombre', genero: '' });
  assert.equal(r1.paciente.expediente, 100);
  assert.equal(r2.paciente.expediente, 101);
  await p.actualizar(r1.paciente.id, { estado: 'Atención finalizada', motivoFin: 'Alta clínica' });
  const r3 = await p.registrar({ ...ana(), nombre: 'Elena' });
  assert.equal(r3.paciente.expediente, 102);
  for (const t of al.archivos.values()) assert.ok(!/Rivera|Méndez/.test(t));
  assert.ok(faltantes(r1.paciente).includes('Teléfono principal'));
});

test('búsqueda por nombre sin acentos y por expediente', async () => {
  const { p } = await nueva();
  await p.registrar(ana());
  await p.registrar({ ...ana(), nombre: 'Jorge', apellido1: 'Méndez', apellido2: '', sexo: 'Hombre' });
  assert.equal(p.buscar('mendez')[0].nombre, 'Jorge');
  assert.equal(p.buscar('ana rivera').length, 1);
  assert.equal(p.buscar('101')[0].nombre, 'Jorge');
  assert.equal(p.buscar('10').length, 0);
  assert.equal(p.buscar('').length, 2);
});

test('regreso tras finalización vuelve a Activo (M02.05.R01)', async () => {
  const { p } = await nueva();
  const { paciente } = await p.registrar(ana());
  await p.actualizar(paciente.id, { estado: 'Atención finalizada', motivoFin: 'Alta clínica' });
  const { paciente: x } = await p.actualizar(paciente.id, { estado: 'Activo' });
  assert.equal(x.estado, 'Activo');
  assert.equal(x.motivoFin, '');
  assert.equal(x.expediente, 100);
});

test('alerta de 6 meses sin consulta', async () => {
  const { p, a } = await nueva();
  const { paciente } = await p.registrar({ ...ana(), incorporacion: '2026-01-10' });
  assert.equal(p.sinConsultaReciente('2026-12-15').length, 1);
  const { cita } = await a.crear({ pacienteId: paciente.id, fecha: '2026-11-02', hora: '10:00', duracion: 50, modalidad: 'Presencial', tipo: 'Subsecuente' });
  await a.cambiarEstado(cita.id, 'Atendida');
  assert.equal(p.sinConsultaReciente('2026-12-15').length, 0);
  assert.equal(p.sinConsultaReciente('2027-05-03').length, 1);
});

test('agenda: crear, estados, cancelar, reprogramar entre meses, persistencia', async () => {
  const { b, p, a } = await nueva();
  const { paciente } = await p.registrar(ana());
  const prefs = preferenciasIniciales();
  const { cita } = await a.crear({ pacienteId: paciente.id, fecha: '2027-01-30', hora: '09:00', duracion: prefs.duraciones.primeraVez, modalidad: 'Videollamada', tipo: 'Primera vez' });
  assert.equal(cita.duracion, 90);
  await a.cambiarEstado(cita.id, 'Confirmada');
  await a.reprogramar(cita.id, '2027-02-02', '11:00', 'pidió cambio');
  assert.equal(a.delDia('2027-01-30').length, 0);
  assert.equal(a.delDia('2027-02-02')[0].estado, 'Programada');
  assert.equal(a.delDia('2027-02-02')[0].historial.length, 2);
  await assert.rejects(a.cambiarEstado(cita.id, 'Cancelada'), /quién cancela/);
  await a.cambiarEstado(cita.id, 'Cancelada', { cancelaPor: 'Paciente', motivo: 'viaje' });
  await assert.rejects(a.reprogramar(cita.id, '2027-02-03', '10:00'), /Solo se reprograman/);
  // Reabrir desde el almacenamiento
  const a2 = new Agenda(b, p);
  await a2.cargar();
  const c = a2.buscar(cita.id);
  assert.equal(c.estado, 'Cancelada');
  assert.equal(c.cancelaPor, 'Paciente');
  assert.equal(c.reprogramaciones, 1);
  assert.equal(a2.dePaciente(paciente.id).length, 1);
  const bit = await b.leerBitacora();
  assert.ok(bit.some((e) => e.accion === 'Cita reprogramada'));
  assert.equal((await b.verificarBitacora()).integra, true);
});

test('avisos: traslape y fuera de horario', () => {
  const horario = consultorioInicial().consultorio.horario; // L-V 9 a 18
  const otras = [{ id: 'x', fecha: '2027-02-01', hora: '10:00', duracion: 50, estado: 'Programada' }];
  const lunes = { id: 'n', fecha: '2027-02-01', hora: '10:30', duracion: 50 };
  assert.ok(avisosCita(lunes, horario, otras).some((t) => t.includes('empalma')));
  assert.equal(avisosCita({ ...lunes, hora: '10:50' }, horario, otras).length, 0);
  assert.ok(avisosCita({ ...lunes, fecha: '2027-02-06' }, horario, []).some((t) => t.includes('fuera')));
  assert.ok(avisosCita({ ...lunes, hora: '17:30' }, horario, []).some((t) => t.includes('fuera')));
  assert.equal(avisosCita(lunes, horario, [{ ...otras[0], estado: 'Cancelada' }]).length, 0);
});

test('recordatorio por WhatsApp', () => {
  const t = textoRecordatorio({ fecha: '2027-02-01', hora: '10:00', modalidad: 'Videollamada' }, { nombre: 'Ana Lucía', preferido: 'Lucy' }, consultorioInicial());
  assert.match(t, /Hola, Lucy\. .*a las 10:00, por videollamada/);
  assert.equal(enlaceWhatsApp('55 0000 0000', 'hola'), 'https://wa.me/525500000000?text=hola');
  assert.equal(enlaceWhatsApp('', 'x'), '');
});
