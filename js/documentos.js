// PSIQUE · M11 Documentos médicos complementarios (redacción pura).
// Cada documento: { tipo, titulo, bloques } con el mismo formato de bloques de las notas.
import * as K from './catalogos.js';
import { edad, fechaCorta, fechaLarga } from './fechas.js';
import { nombreCompleto, esMenor } from './pacientes.js';
import * as H from './nota-hc.js';

export const TIPOS_DOC = [
  ['receta', 'Receta médica'],
  ['solicitud', 'Solicitud de estudios'],
  ['referencia', 'Referencia médica'],
  ['resumen', 'Resumen clínico'],
  ['consentimiento', 'Consentimiento informado'],
  ['seguridad', 'Plan de seguridad'],
];

// Encabezado con los datos de la médica (M11.01; DEC-148).
export function encabezado(consultorio) {
  const p = consultorio.profesional;
  return [
    (p.nombre || '').toUpperCase(),
    p.titulo,
    [`Cédula profesional ${p.cedula}`, p.institucion, p.cedulaEspecialidad && `Cédula de especialidad ${p.cedulaEspecialidad}`].filter(Boolean).join(' · '),
    [p.telefono && `Tel. ${p.telefono}`, p.correo].filter(Boolean).join(' · '),
    consultorio.consultorio.nombre,
  ].filter(Boolean);
}

const firma = (consultorio) => ({ titulo: '', firma: true, lineas: ['______________________________', consultorio.profesional.nombre, `Cédula profesional ${consultorio.profesional.cedula}`] });
const datosPaciente = (p, fecha) => `Paciente: ${nombreCompleto(p)} · Edad: ${edad(p.nacimiento, fecha)} años · Expediente: ${p.expediente}`;

// M05.02.R01: en la receta el esquema M-T-N se escribe completo.
const UNIDAD = { tabletas: ['tableta', 'tabletas'], cápsulas: ['cápsula', 'cápsulas'], gotas: ['gota', 'gotas'], solución: ['dosis', 'dosis'], inyectable: ['aplicación', 'aplicaciones'], parche: ['parche', 'parches'] };
export function indicacionCompleta(m) {
  const [uno, varios] = UNIDAD[m.forma] || ['dosis', 'dosis'];
  const tomas = [['m', 'en la mañana'], ['t', 'en la tarde'], ['n', 'en la noche']].filter(([k]) => m[k] && m[k] !== '0')
    .map(([k, cuando]) => `${m[k]} ${['¼', '½', '1'].includes(m[k]) ? uno : varios} ${cuando}`);
  const verbo = m.forma === 'parche' ? 'Aplicar' : m.forma === 'inyectable' ? 'Aplicar' : 'Tomar';
  const prn = m.prn ? `, solo en caso de ${H.sinPunto(m.prnMotivo) || 'necesidad'}${m.prnMax ? ` (máximo ${H.sinPunto(m.prnMax)} al día)` : ''}` : '';
  const ind = m.indicacion?.trim() ? ` ${H.mayus(H.punto(m.indicacion))}` : '';
  return `${m.generico} ${m.concentracion} ${m.unidad || 'mg'} ${m.forma}. ${verbo} ${H.lista(tomas) || 'según indicación'} vía ${m.via}${prn}.${ind}`;
}

export const esControlado = (m, catalogo) => !!(catalogo.find(([g]) => g.toLowerCase() === (m.generico || '').toLowerCase()) || [])[5];

// M11.01: devuelve una o dos recetas (la de controlados va aparte y con diagnóstico).
export function recetas({ paciente, consultorio, fecha, meds, alergias, proximaCita, diagnosticos, catalogo }) {
  const activos = meds.filter((m) => m.generico && m.estado !== 'suspende');
  const grupos = [[activos.filter((m) => !esControlado(m, catalogo)), false], [activos.filter((m) => esControlado(m, catalogo)), true]].filter(([xs]) => xs.length);
  const dx = (diagnosticos?.psiquiatricos || []).filter((d) => d.texto?.trim()).map((d) => H.sinPunto(d.texto));
  return grupos.map(([xs, ctl]) => ({
    tipo: 'receta', titulo: ctl ? 'Receta médica · medicamento controlado' : 'Receta médica',
    bloques: [
      { titulo: ctl ? 'RECETA MÉDICA (MEDICAMENTO CONTROLADO)' : 'RECETA MÉDICA', lineas: [`Fecha: ${fechaCorta(fecha)}`, datosPaciente(paciente, fecha),
        `Alergias: ${H.sinPunto(alergias) || 'negadas'}`, ctl ? `Diagnóstico: ${dx.length ? dx.join('; ') : '___'}` : 'Diagnóstico: confidencial'] },
      { titulo: '', lineas: xs.map((m, i) => `${i + 1}. ${indicacionCompleta(m)}`) },
      { titulo: '', lineas: [proximaCita ? `Próxima cita: ${fechaCorta(proximaCita)}` : ''].filter(Boolean) },
      firma(consultorio),
    ].filter((b) => b.lineas.length),
  }));
}

// M11.03: nombre completo de cada estudio.
export function solicitud({ paciente, consultorio, fecha, estudios, otros = '' }) {
  const nombres = [...estudios.map((a) => K.ESTUDIOS_NOMBRE[a] || a), ...(otros.trim() ? [H.sinPunto(otros)] : [])];
  return { tipo: 'solicitud', titulo: 'Solicitud de estudios', bloques: [
    { titulo: 'SOLICITUD DE ESTUDIOS', lineas: [`Fecha: ${fechaCorta(fecha)}`, datosPaciente(paciente, fecha), 'Diagnóstico: confidencial'] },
    { titulo: '', lineas: [`Se solicita: ${H.lista(nombres)}.`] },
    firma(consultorio),
  ] };
}

const lineasTratamiento = (meds) => {
  const xs = meds.filter((m) => m.generico && m.estado !== 'suspende');
  return xs.length ? xs.map((m) => `• ${H.textoMedicamento(m, { conEstado: false })}`) : ['Sin tratamiento farmacológico.'];
};

// M11.04: lleva los diagnósticos reales; solo datos de contacto de la médica.
export function referencia({ paciente, consultorio, fecha, a, nombre, motivo, solicita, diagnosticos, meds }) {
  return { tipo: 'referencia', titulo: `Referencia a ${a || '___'}`, bloques: [
    { titulo: 'REFERENCIA MÉDICA', lineas: [`Fecha: ${fechaCorta(fecha)}`, `A: ${[a, nombre].filter(Boolean).join(' · ') || '___'}`, datosPaciente(paciente, fecha)] },
    { titulo: 'MOTIVO DE REFERENCIA', lineas: [H.punto(motivo)] },
    { titulo: 'RESUMEN', lineas: [...H.lineasDiagnosticos(diagnosticos), 'Tratamiento actual:', ...lineasTratamiento(meds)] },
    { titulo: 'SE SOLICITA', lineas: [H.punto(solicita)] },
    firma(consultorio),
  ].filter((b) => b.lineas.some((l) => l && l.trim())) };
}

// M11.06
export function resumenClinico({ paciente, consultorio, fecha, inicio, consultas, motivo, diagnosticos, meds, evolucion, recomendaciones, antecedentes, conAntecedentes }) {
  const sexo = paciente.sexo.toLowerCase();
  return { tipo: 'resumen', titulo: 'Resumen clínico', bloques: [
    { titulo: 'RESUMEN CLÍNICO', lineas: [`Fecha: ${fechaCorta(fecha)}`, datosPaciente(paciente, fecha)] },
    { titulo: '', lineas: [`Paciente ${sexo} de ${edad(paciente.nacimiento, fecha)} años, en atención en este consultorio desde el ${fechaCorta(inicio || fecha)}, con ${consultas} consulta(s).`] },
    { titulo: 'MOTIVO DE ATENCIÓN', lineas: [motivo] },
    conAntecedentes && antecedentes ? { titulo: 'ANTECEDENTES DE RELEVANCIA', lineas: [H.punto(H.mayus(antecedentes))] } : null,
    { titulo: 'DIAGNÓSTICOS', lineas: H.lineasDiagnosticos(diagnosticos) },
    { titulo: 'TRATAMIENTO ACTUAL', lineas: lineasTratamiento(meds) },
    { titulo: 'EVOLUCIÓN', lineas: [H.punto(evolucion)] },
    { titulo: 'RECOMENDACIONES', lineas: [H.punto(recomendaciones)] },
    firma(consultorio),
  ].filter((b) => b && b.lineas.some((l) => l && l.trim())) };
}

// M11.08: un solo consentimiento, en lenguaje sencillo. Texto por verificar (M18.01).
export function consentimiento({ paciente, consultorio, fecha, tutor = '' }) {
  const med = consultorio.profesional.nombre;
  const menor = esMenor(paciente, fecha);
  const b = [
    { titulo: 'CONSENTIMIENTO INFORMADO PARA LA ATENCIÓN PSIQUIÁTRICA', lineas: [`Fecha: ${fechaCorta(fecha)}`, datosPaciente(paciente, fecha)] },
    { titulo: '1. En qué consiste la atención', lineas: [`La atención con ${med} incluye entrevistas, valoración del estado de salud mental, diagnóstico, indicaciones de tratamiento y seguimiento en consultas posteriores. Usted puede hacer todas las preguntas que necesite en cualquier momento.`] },
    { titulo: '2. Confidencialidad y sus límites', lineas: ['Lo que se comenta en consulta es confidencial y se guarda en un expediente protegido. La confidencialidad puede romperse solo cuando existe un riesgo grave para su vida o la de otras personas, o cuando una autoridad lo ordene conforme a la ley.'] },
    { titulo: '3. Consulta por videollamada', lineas: ['Si la consulta es por videollamada, conéctese desde un lugar privado. Puede haber fallas de conexión; en ese caso se intentará restablecer la llamada o reprogramar. La videollamada no es apta para urgencias: en una urgencia acuda al servicio de urgencias más cercano o llame al 911.'] },
    { titulo: '4. Tratamiento con medicamentos', lineas: ['Cuando se indique un medicamento se le explicarán sus beneficios esperados, sus posibles efectos adversos y las alternativas disponibles, en cada caso. Usted decide si lo acepta.'] },
    { titulo: '5. Derecho a retirar el consentimiento', lineas: ['Usted puede retirar este consentimiento o dejar la atención en cualquier momento, sin que eso afecte su derecho a recibir atención en el futuro.'] },
    { titulo: '6. Aceptación', lineas: ['He leído o se me ha leído este documento, entiendo su contenido y acepto recibir la atención.', `Nombre: ${nombreCompleto(paciente)}`, 'Firma o aceptación electrónica: ______________________________', `Fecha: ${fechaCorta(fecha)}`] },
  ];
  if (menor) b.push({ titulo: '7. Paciente menor de 18 años', lineas: [
    `Nombre del tutor legal: ${tutor || '______________________________'}`, 'Firma del tutor legal: ______________________________',
    'Asentimiento del adolescente: he sido informado(a) y estoy de acuerdo con recibir la atención. Firma: ______________________________',
    'Se informa al adolescente y a su tutor que lo comentado en consulta es confidencial, salvo riesgo grave para su vida o la de otras personas.'] });
  b.push(firma(consultorio));
  return { tipo: 'consentimiento', titulo: 'Consentimiento informado', bloques: b };
}

// M11.11: se llena con el paciente, en sus palabras.
export const PASOS_SEGURIDAD = [
  ['alerta', '1. Señales de alerta', 'Pensamientos, sensaciones o situaciones que me avisan que puedo entrar en crisis'],
  ['solo', '2. Lo que puedo hacer por mi cuenta', 'Cosas que me ayudan a calmarme sin ayuda de nadie'],
  ['distraen', '3. Personas y lugares que me distraen', ''],
  ['ayuda', '4. Personas a quienes puedo pedir ayuda', 'Nombre y teléfono'],
  ['profesionales', '5. Profesionales y líneas de crisis', ''],
  ['entorno', '6. Entorno seguro', 'Qué se retira de casa y quién lo guarda'],
  ['razones', '7. Mis razones para vivir', ''],
];
export function profesionalesPorDefecto(consultorio) {
  const p = consultorio.profesional;
  return [`${p.nombre}${p.telefono ? `, tel. ${p.telefono}` : ''}`, 'Urgencias: 911 o el servicio de urgencias más cercano', 'Línea de la Vida: 800 911 2000 (verificar antes de entregar)'].join('\n');
}
export function planSeguridad({ paciente, consultorio, fecha, pasos }) {
  return { tipo: 'seguridad', titulo: 'Plan de seguridad', bloques: [
    { titulo: 'PLAN DE SEGURIDAD', lineas: [`Fecha: ${fechaCorta(fecha)}`, `Nombre: ${nombreCompleto(paciente)}`] },
    ...PASOS_SEGURIDAD.map(([k, t]) => ({ titulo: t.toUpperCase(), lineas: (pasos[k] || '').split('\n').map((x) => x.trim()).filter(Boolean) })).map((x) => (x.lineas.length ? x : { ...x, lineas: ['______________________________'] })),
    firma(consultorio),
  ] };
}

export const fechaDocumento = (fecha) => fechaLarga(fecha);
