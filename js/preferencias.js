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
    // E7 (M16): botones "Redactar con Claude" por copiar y pegar.
    ia: { activa: true },
    // M05.01: medicamentos propios además del catálogo inicial. [genérico, mg, forma, vía, grupo, controlado]
    medicamentos: [],
    // M07.04.E01 (propuestos; Dennis ajusta). med = genérico o grupo del catálogo.
    vigilancia: [
      { med: 'Carbonato de litio', vigilar: ['Niveles séricos', 'PFT', 'QS'], meses: 6 },
      { med: 'Valproato de magnesio', vigilar: ['PFH', 'BH'], meses: 6 },
      { med: 'antipsicótico', vigilar: ['QS', 'PL', 'Peso'], meses: 3 },
    ],
  };
}

// Configurables según M17 que en esta versión quedan con los valores aprobados.
export const PROXIMAS = [
  ['Plantillas por defecto de historia clínica y subsecuente (M03/M04)', 'E3–E4'],
  ['Opciones rápidas de antecedentes (M03.06)', 'E3'],
  ['Escalas (M03.21)', 'E3'],
  ['Estudios por defecto (M03.23)', 'E3'],
];
