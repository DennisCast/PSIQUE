// PSIQUE · Valores por defecto de Mi consultorio (M01) y Mis preferencias (M17.01).
export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export function consultorioInicial() {
  return {
    profesional: {
      nombre: 'Dra. Dennis Castillo Cenovio',
      titulo: 'Médica psiquiatra',
      cedula: '12965206',
      cedulaEspecialidad: '', // PEN-067 pendiente
      institucion: 'UAEMex',
      firma: '', // imagen
      telefono: '',
      correo: '',
    },
    consultorio: {
      nombre: 'PSIQUE · Consultorio médico',
      modalidades: { presencial: true, videollamada: true },
      horario: DIAS.map((dia, i) => ({ dia, activo: i < 5, de: '09:00', a: '18:00' })),
    },
  };
}

export const ABREVIATURAS = {
  Gineco: 'FUM, G P C A',
  Medicamentos: 'mg, gr, mcg, esquema M-T-N (1-0-0)',
  Estudios: 'BH, QS, PFH, PL, PFT, ES, EGO, HbA1c, PRL, Vit D, PIE, ECG, EEG, TAC, RM; analitos de M03.20.R06 y sus unidades',
  Exploración: 'TA, FC, FR, Temp, IMC, TCE con PEA',
  Diagnóstico: 'DSM-5-TR, CIE-10, CIE-11, EFG',
  Tratamiento: 'ISRS, ISRN, TCC, DBT, TFP',
};

export function preferenciasIniciales() {
  return {
    servicios: {
      primeraVez: { presencial: true, videollamada: true },
      subsecuente: { presencial: true, videollamada: true },
    },
    duraciones: { primeraVez: 90, subsecuente: 50 },
    politicas: '',
    abreviaturas: { ...ABREVIATURAS },
    bloqueoMinutos: 10,
  };
}

// Se integran a Mis preferencias en etapas siguientes (M17.01).
export const PROXIMAS = [
  ['Plantillas por defecto de historia clínica y subsecuente (M03/M04)', 'E3–E4'],
  ['Opciones rápidas de antecedentes (M03.06)', 'E3'],
  ['Escalas (M03.21)', 'E3'],
  ['Catálogo de medicamentos (M05.01)', 'E4'],
  ['Estudios por defecto (M03.23)', 'E3'],
  ['Recordatorios de vigilancia por medicamento (M07.04)', 'E4'],
  ['Documentos (M11)', 'E5'],
];
