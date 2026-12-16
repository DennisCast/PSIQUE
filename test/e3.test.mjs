import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../js/nota-hc.js';
import { pacienteVacio } from '../js/pacientes.js';
import { consultorioInicial } from '../js/preferencias.js';

// Caso ficticio basado en los ejemplos aprobados de EMC-1.0 (Ana Lucía Rivera Soto).
export function ana() {
  return {
    ...pacienteVacio(), expediente: 100, nombre: 'Ana Lucía', apellido1: 'Rivera', apellido2: 'Soto', preferido: 'Lucy',
    nacimiento: '1992-05-14', sexo: 'Mujer', genero: 'Femenino', curp: '',
    contacto: { tel1: '55 0000 0000', tel2: '', correo: 'ana@ejemplo.com', residencia: 'Coyoacán, Ciudad de México', origen: 'Puebla, Puebla',
      emergencia: [{ nombre: 'Laura Rivera', parentesco: 'hermana', telefono: '55 1111 1111' }] },
    socio: { escolaridad: 'Licenciatura', escolaridadEstado: 'Trunca', ocupacion: 'empleada administrativa', estadoCivil: 'Unión libre', religion: '', derechohabiencia: '', derechohabienciaOtra: '' },
  };
}

export function casoCompleto() {
  const p = ana();
  const hc = H.hcVacia(p, { fecha: '2026-12-15', numero: 1, cita: { modalidad: 'Videollamada', hora: '10:00', id: 'c1' } });
  hc.consulta.fuente = 'Directa e indirecta'; hc.consulta.fuenteQuien = 'hermana'; hc.consulta.parentesco = 'hermana';
  hc.motivo.paciente = 'Desde hace varias semanas no logro dormir bien';
  hc.motivo.informante = 'Ya no quiere salir de su cuarto';
  hc.motivo.expectativa = 'Quiero sentirme más tranquila';
  hc.heredo.medicos = [{ familiar: 'Abuela materna', enfermedad: 'diabetes mellitus tipo 2' }];
  hc.heredo.psiquiatricos = [{ familiar: 'Padre', enfermedad: 'consumo de alcohol' }, { familiar: 'Tío materno', enfermedad: 'suicidio consumado' }];
  hc.heredo.desconoce = ['Paterna'];
  hc.noPatologicos.familiar = 'Vive con su madre y su padre en casa rentada. Refiere mala dinámica familiar, con conflictos frecuentes con sus padres.';
  hc.noPatologicos.laboral = 'Trabaja como cajera en una tienda de autoservicio. En el pasado ha tenido otros empleos como ___.';
  hc.noPatologicos.habitos = 'No realiza actividad física. Pasatiempos: ninguno.';
  hc.patologicos.cronicos = [{ texto: 'hipotiroidismo', cuando: 'diagnosticado hace 5 años' }];
  hc.patologicos.alergias = [{ sustancia: 'penicilina', reaccion: 'Exantema' }];
  hc.patologicos.quirurgicos = [{ texto: 'apendicectomía', cuando: 'en 2015' }];
  hc.patologicos.medicamentos = [{ texto: 'levotiroxina 50 mcg tabletas vía oral 1-0-0' }];
  Object.assign(hc.gineco, { menarca: '12', ciclos: 'regulares', cada: '30', dias: '2', fum: 'hace 3 semanas', p: '2', c: '0', a: '2' });
  hc.sustancias.lista = [
    { sustancia: 'Alcohol', inicio: '16', cantidad: '4 a 5 cervezas cada fin de semana', ultimo: 'hace 3 días', estado: 'Consumo activo' },
    { sustancia: 'Cannabis', inicio: '18', estado: 'Sin consumo', desde: 'hace 2 años' },
  ];
  hc.saludMental.psiquiatrica = { negado: false, texto: '1. Primera atención psiquiátrica en institución pública en abril de 2026, recibió diagnóstico de "trastorno depresivo" y manejo con fluoxetina 20 mg al día, con mal apego al tratamiento por olvidos. Refiere efectos adversos: náusea. Periodo máximo de adherencia: 6 semanas. Suspendió fluoxetina en junio. Actualmente sin tratamiento.' };
  hc.saludMental.intentos = { negado: false, texto: '1. Primer intento hace aproximadamente 1 mes, mediante ingesta de medicamentos, en contexto de discusión familiar.' };
  hc.perinatales.interrogado = false;
  hc.padecimiento.antecedente = 'Como antecedente, Ana refiere dificultades económicas desde hace 2 años, posterior al cierre del negocio familiar.';
  hc.padecimiento.inicio = 'Identifica inicio de padecimiento actual desde marzo de 2026, posterior a la pérdida de su empleo. Desde entonces presenta estado de ánimo triste, llanto fácil.';
  hc.padecimiento.evento = 'Hace 1 semana, posterior a una discusión con su madre, presentó llanto intenso. Motivo por el que acude a valoración el día de hoy en compañía de su hermana.';
  hc.padecimiento.actual = 'Al momento de la valoración persiste con ánimo triste. Refiere interés en iniciar tratamiento.';
  hc.padecimiento.protectores = 'su sobrina y su hermana';
  hc.padecimiento.estresores = ['socioeconómicos', 'laborales'];
  hc.iays.Digestivo = 'estreñimiento desde hace 1 mes';
  hc.ef.peso = '68'; hc.ef.talla = '1.62';
  hc.em.psicomotriz = 'enlentecimiento'; hc.em.contenido = ['ideas de minusvalía']; hc.em.animo = 'muy triste'; hc.em.afecto = 'hipotímico'; hc.em.conciencia = 'parcial'; hc.em.expresion = 'tristeza';
  hc.riesgo.nivel = 'moderado';
  hc.estudios = [
    { tipo: 'QS', fecha: '2026-11-10', valores: [{ analito: 'Glu', valor: '135', unidad: 'mg/dL', alterado: true }, { analito: 'Cr', valor: '0.8', unidad: 'mg/dL' }] },
    { tipo: 'ECG', fecha: '2026-11-05', texto: 'sin alteraciones' },
  ];
  hc.escalas = [{ escala: 'PHQ-9', fecha: '2026-12-15', puntaje: '16', interpretacion: H.interpretarEscala('PHQ-9', 16) }];
  hc.diagnosticos.psiquiatricos = [{ texto: 'trastorno depresivo mayor, episodio único, moderado', clasificacion: 'DSM-5-TR' }];
  hc.diagnosticos.estresores = 'pérdida de empleo, conflicto de pareja';
  hc.diagnosticos.efg = '51–60';
  hc.analisis.texto = 'Se trata de Ana, paciente mujer de la cuarta década de la vida. Se decide reiniciar tratamiento con ___.';
  hc.analisis.meds = [{ generico: 'Fluoxetina', concentracion: '20', unidad: 'mg', forma: 'tabletas', via: 'oral', m: '1', t: '0', n: '0', estado: 'inicia' }];
  hc.pronostico = { vida: 'bueno', funcion: 'reservado' };
  hc.cierre.proximaCita = '2026-12-29';
  return { p, hc };
}

const bloque = (B, t) => B.find((b) => b.titulo === t);

test('frases con espacios vacíos no aparecen (tipo A)', () => {
  assert.equal(H.sinVacios('Vive con ___ en casa ___. Refiere buena dinámica.'), 'Refiere buena dinámica.');
  assert.equal(H.sinVacios('1. Primer intento hace ___. Mediante ingesta.\n2. Segundo hace 1 año.'), '1. Mediante ingesta.\n2. Segundo hace 1 año.');
  assert.equal(H.sinVacios('Todo ___.'), '');
});

test('nota completa del caso ficticio reproduce los ejemplos aprobados', () => {
  const { p, hc } = casoCompleto();
  const B = H.generarHC(hc, p, consultorioInicial());
  const txt = H.aTexto(B);
  assert.equal(bloque(B, 'CONSULTA DE PRIMERA VEZ / HISTORIA CLÍNICA').lineas[0], '15/12/2026 · Consulta n.º 1 · Modalidad: videollamada. Fuente de información: directa e indirecta (hermana).');
  assert.equal(bloque(B, 'FICHA DE IDENTIFICACIÓN').lineas[2], 'Paciente mujer, género femenino, de 34 años, originaria de Puebla, Puebla, y residente de Coyoacán, Ciudad de México; escolaridad licenciatura trunca; ocupación empleada administrativa; estado civil unión libre.');
  assert.equal(bloque(B, 'FICHA DE IDENTIFICACIÓN').lineas[3], 'Teléfono: 55 0000 0000 · Correo: ana@ejemplo.com · Contacto de emergencia: Laura Rivera (hermana), 55 1111 1111.');
  assert.deepEqual(bloque(B, 'MOTIVO DE CONSULTA').lineas, ['"Desde hace varias semanas no logro dormir bien" (paciente).', '"Ya no quiere salir de su cuarto" (hermana).']);
  assert.deepEqual(bloque(B, 'ANTECEDENTES HEREDOFAMILIARES MÉDICOS').lineas, ['• Abuela materna con antecedente de diabetes mellitus tipo 2.', 'Resto negados.', 'Desconoce antecedentes de la línea paterna.']);
  assert.ok(bloque(B, 'ANTECEDENTES PERSONALES NO PATOLÓGICOS').lineas.includes('Situación laboral: trabaja como cajera en una tienda de autoservicio.'));
  assert.deepEqual(bloque(B, 'ANTECEDENTES PERSONALES PATOLÓGICOS').lineas, [
    '• Crónicos: hipotiroidismo diagnosticado hace 5 años.', '• Alergias: penicilina (exantema).', '• Quirúrgicos: apendicectomía en 2015.',
    '• Medicamentos actuales no psiquiátricos: levotiroxina 50 mcg tabletas vía oral 1-0-0.', 'Resto negados.']);
  assert.equal(bloque(B, 'ANTECEDENTES GINECOOBSTÉTRICOS').lineas[0], 'Menarca a los 12 años, ciclos regulares 30 x 2, FUM hace 3 semanas. G4 P2 C0 A2. Método anticonceptivo: ninguno. Niega embarazo y lactancia actuales.');
  assert.deepEqual(bloque(B, 'ANTECEDENTES DE CONSUMO DE SUSTANCIAS').lineas.slice(0, 2), [
    '• Alcohol: inicio a los 16 años; en el último año 4 a 5 cervezas cada fin de semana; último consumo hace 3 días.',
    '• Cannabis: inicio a los 18 años; sin consumo desde hace 2 años.']);
  const sm = bloque(B, 'SALUD MENTAL PREVIA').lineas;
  assert.equal(sm[0], 'Atención psicológica previa: interrogados y negados.');
  assert.ok(sm.includes('Antecedente de intentos suicidas (1):'));
  const pa = bloque(B, 'PADECIMIENTO ACTUAL').lineas;
  assert.equal(pa.length, 4);
  assert.match(pa[3], /Niega fantasías de muerte, ideación, intención y plan suicida\. Considera como factores protectores: su sobrina y su hermana\. Niega otros síntomas psicóticos, .* y de inatención e hiperactividad\.$/);
  assert.equal(bloque(B, 'INTERROGATORIO POR APARATOS Y SISTEMAS').lineas[0], 'Digestivo: estreñimiento desde hace 1 mes. Resto interrogados y negados.');
  const ef = bloque(B, 'EXPLORACIÓN FÍSICA').lineas;
  assert.equal(ef[0], 'Peso referido 68 kg, talla referida 1.62 m, IMC 25.9.');
  assert.match(ef[1], /no valorados por modalidad a distancia/);
  const em = bloque(B, 'EXAMEN MENTAL').lineas[0];
  assert.match(em, /Función psicomotriz con enlentecimiento/);
  assert.match(em, /orientada en tiempo/);
  assert.match(em, /Estado de ánimo referido como "muy triste" \(paciente\), afecto impresiona hipotímico/);
  assert.match(em, /parcial conciencia de la enfermedad/);
  assert.equal(bloque(B, 'EVALUACIÓN DE RIESGOS').lineas[0], 'Factores de riesgo: intento suicida previo, consumo de alcohol y estresores socioeconómicos y laborales. Factores protectores: su sobrina y su hermana. Riesgo suicida: moderado.');
  assert.deepEqual(bloque(B, 'ESTUDIOS DE LABORATORIO Y GABINETE').lineas, ['10/11/2026: QS **Glu 135 mg/dL**, Cr 0.8 mg/dL.', '05/11/2026: ECG sin alteraciones.']);
  assert.equal(bloque(B, 'CLINIMETRÍA').lineas[0], 'PHQ-9 (15/12/2026): 16 puntos, moderadamente severo.');
  assert.deepEqual(bloque(B, 'DIAGNÓSTICOS').lineas, [
    'Cuenta con los siguientes diagnósticos según DSM-5-TR, CIE-10, CIE-11:', '• Psiquiátrico: trastorno depresivo mayor, episodio único, moderado.',
    '• Personalidad: aplazado.', '• Otra condición médica: hipotiroidismo, resto en estudio.', '• Estresores: pérdida de empleo, conflicto de pareja.', '• EFG: 51–60 puntos.']);
  const ap = bloque(B, 'ANÁLISIS Y PLAN').lineas;
  assert.equal(ap[0], 'Se trata de Ana, paciente mujer de la cuarta década de la vida.');
  assert.deepEqual(ap.slice(1), ['Tratamiento farmacológico:', '• Fluoxetina 20 mg tabletas vía oral 1-0-0 (inicia)', 'Medidas adicionales:',
    '• Se solicitan estudios de laboratorio (QS, BH, PFT, PL, HbA1c, PRL, Vit D, PIE).', '• Amplia educación para la salud.',
    '• Se explican efectos terapéuticos y posibles efectos adversos de los medicamentos.', '• Se explican detalladamente datos de alarma. En caso necesario, acudir a urgencias.']);
  assert.equal(bloque(B, 'PRONÓSTICO').lineas[0], 'Para la vida: bueno. Para la función: reservado.');
  assert.equal(bloque(B, 'PRÓXIMA CITA').lineas[0], '29/12/2026.');
  assert.deepEqual(B[B.length - 1], { titulo: 'DRA. DENNIS CASTILLO CENOVIO', firma: true, lineas: ['Cédula profesional 12965206 · UAEMex'] });
  assert.ok(!txt.includes('___'));
  assert.ok(!txt.includes('**'));
  assert.equal(bloque(B, 'ANTECEDENTES PERINATALES').lineas[0], 'No interrogados.');
});

test('nota mínima: todo negado por defecto, bloques opcionales omitidos', () => {
  const p = { ...ana(), sexo: 'Hombre', genero: '', contacto: { ...ana().contacto, emergencia: [] } };
  const hc = H.hcVacia(p, { fecha: '2026-12-15' });
  const B = H.generarHC(hc, p, consultorioInicial());
  assert.equal(bloque(B, 'ANTECEDENTES PERSONALES PATOLÓGICOS').lineas[0], 'Negados. Alergias: negadas.');
  assert.equal(bloque(B, 'ANTECEDENTES DE CONSUMO DE SUSTANCIAS').lineas[0], 'Niega consumo de sustancias.');
  assert.equal(bloque(B, 'ANTECEDENTES HEREDOFAMILIARES PSIQUIÁTRICOS').lineas[0], 'Negados.');
  for (const t of ['ANTECEDENTES GINECOOBSTÉTRICOS', 'INTERROGATORIO POR APARATOS Y SISTEMAS', 'ESTUDIOS DE LABORATORIO Y GABINETE', 'CLINIMETRÍA', 'ANTECEDENTES PERSONALES NO PATOLÓGICOS', 'MOTIVO DE CONSULTA', 'EXPECTATIVA'])
    assert.equal(bloque(B, t), undefined, t);
  assert.match(bloque(B, 'EXAMEN MENTAL').lineas[0], /orientado en tiempo/);
  assert.match(bloque(B, 'EXPLORACIÓN FÍSICA').lineas[0], /^Paciente hombre, se encuentra alerta.*narinas permeables/);
  assert.equal(bloque(B, 'ANTECEDENTES PERINATALES').lineas[0], 'Refiere que llevó adecuado control prenatal, niega haber tenido alguna complicación durante la gesta. Refiere los hitos del desarrollo concordantes con sus pares. Niega enuresis o encopresis.');
  assert.equal(H.lista(['fantasías de muerte', 'ideación']), 'fantasías de muerte e ideación');
  assert.equal(H.aTexto(B).includes('___'), false);
  const r = H.revisarHC(hc);
  assert.equal(r.errores.length, 2);
});

test('menor de edad con acompañante que no es tutor legal (M02.04.R02)', () => {
  const p = { ...ana(), nombre: 'Mateo', sexo: 'Hombre', genero: '', nacimiento: '2011-03-02' };
  const hc = H.hcVacia(p, { fecha: '2026-12-15' });
  Object.assign(hc.consulta, { parentesco: 'abuela materna', tutor: 'No', aSolas: true });
  const l = bloque(H.generarHC(hc, p, consultorioInicial()), 'CONSULTA DE PRIMERA VEZ / HISTORIA CLÍNICA').lineas[1];
  assert.equal(l, 'Acude acompañado por su abuela materna, quien no es su tutora legal. Se informa al paciente y a su acompañante sobre los límites de la confidencialidad. Se realiza parte de la entrevista a solas con el paciente.');
});

test('presencial: signos vitales e IMC; medicamento en caso necesario; embarazo alerta', () => {
  const { p, hc } = casoCompleto();
  hc.consulta.modalidad = 'Presencial';
  hc.ef.texto = 'Cráneo: normocéfalo.';
  Object.assign(hc.ef, { ta: '120/80', fc: '72', fr: '16', temp: '36.5' });
  const ef = bloque(H.generarHC(hc, p, consultorioInicial()), 'EXPLORACIÓN FÍSICA').lineas;
  assert.equal(ef[0], 'Signos vitales: TA 120/80 mmHg, FC 72 lpm, FR 16 rpm, Temp 36.5 °C. Peso 68 kg, talla 1.62 m, IMC 25.9.');
  assert.equal(H.textoMedicamento({ generico: 'Clonazepam', concentracion: '2', forma: 'tabletas', via: 'oral', m: '0', t: '0', n: '¼', prn: true, prnMotivo: 'insomnio', estado: 'inicia' }),
    'Clonazepam 2 mg tabletas vía oral 0-0-¼ en caso de insomnio (inicia)');
  assert.equal(H.textoMedicamento({ generico: 'Sertralina', concentracion: '50', forma: 'tabletas', via: 'oral', m: '½', t: '0', n: '0', estado: 'inicia', indicacion: 'aumentar a 1-0-0 en 7 días' }),
    'Sertralina 50 mg tabletas vía oral ½-0-0 (inicia), aumentar a 1-0-0 en 7 días');
  assert.equal(H.alertaEmbarazo(hc), false);
  hc.gineco.embarazo = 'Posible';
  assert.equal(H.alertaEmbarazo(hc), true);
});

test('borrador de análisis y década de la vida', () => {
  const { p, hc } = casoCompleto();
  assert.equal(H.decada(34), 'cuarta');
  assert.equal(H.decada(40), 'cuarta');
  assert.equal(H.decada(41), 'quinta');
  const b = H.borradorAnalisis(hc, p);
  assert.match(b, /^Se trata de Lucy, paciente mujer de la cuarta década de la vida, con antecedente de hipotiroidismo\./);
  assert.ok(H.sinVacios(b).startsWith('Se trata de Lucy'));
});

test('escalas: interpretación sugerida por rango', () => {
  assert.equal(H.interpretarEscala('PHQ-9', 4), 'mínimo');
  assert.equal(H.interpretarEscala('GAD-7', 11), 'moderado');
  assert.equal(H.interpretarEscala('C-SSRS', 3), '');
});

import { Boveda } from '../js/boveda.js';
import { AlmacenMemoria } from '../js/almacen.js';
import { Pacientes } from '../js/pacientes.js';
import { Agenda } from '../js/agenda.js';
import { Notas } from '../js/notas.js';

test('notas: borrador, firma con validación, inmutable, adenda, seguimiento y cita atendida', async () => {
  const al = new AlmacenMemoria();
  const b = new Boveda(al);
  await b.crear('frase de prueba suficientemente larga', 2000);
  const pac = new Pacientes(b); await pac.cargar();
  const ag = new Agenda(b, pac); await ag.cargar();
  const no = new Notas(b, pac, ag); await no.cargar();
  const { paciente } = await pac.registrar({ ...ana() });
  const { cita } = await ag.crear({ pacienteId: paciente.id, fecha: '2026-12-15', hora: '10:00', duracion: 90, modalidad: 'Videollamada', tipo: 'Primera vez' });
  const nota = await no.crearHC(paciente, { cita });
  assert.equal(nota.datos.consulta.numero, 1);
  assert.equal(nota.datos.consulta.modalidad, 'Videollamada');
  assert.equal(no.borradorDeCita(cita.id).id, nota.id);
  const r1 = await no.firmar(nota, paciente, consultorioInicial());
  assert.equal(r1.ok, false);
  assert.equal(r1.errores.length, 2);
  const { hc } = casoCompleto();
  nota.datos = { ...hc, consulta: { ...hc.consulta, citaId: cita.id } };
  await no.guardarBorrador(nota);
  const r2 = await no.firmar(nota, paciente, consultorioInicial());
  assert.equal(r2.ok, true);
  assert.match(nota.texto, /^CONSULTA DE PRIMERA VEZ/);
  await assert.rejects(no.guardarBorrador(nota), /firmada no se edita/);
  await no.adenda(nota, 'corrección de dato', 'La alergia es a amoxicilina, no a penicilina.');
  const reabierta = await no.obtener(nota.id);
  assert.equal(reabierta.estado, 'Firmada');
  assert.equal(reabierta.adendas.length, 1);
  assert.match(reabierta.texto, /penicilina/); // lo original se conserva
  assert.equal(ag.buscar(cita.id).estado, 'Atendida');
  assert.equal(pac.resumen(paciente.id).ultimaConsulta, '2026-12-15');
  assert.equal(no.seguimientosPendientes().length, 1);
  await no.alAgendar(paciente.id);
  assert.equal(no.seguimientosPendientes().length, 0);
  assert.equal(no.siguienteNumero(paciente.id), 2);
  const acciones = (await b.leerBitacora()).map((e) => e.accion);
  for (const a of ['Nota creada (borrador)', 'Nota firmada', 'Adenda agregada']) assert.ok(acciones.includes(a), a);
  assert.equal((await b.verificarBitacora()).integra, true);
  for (const t of al.archivos.values()) assert.ok(!/penicilina|Rivera/.test(t));
});
