// PSIQUE · Catálogos aprobados en EMC-1.0 (M03, M05, M06). Listas orientativas.

// M03.04.C01 con el género explícito para redactar bien ("Abuela materna con antecedente de…").
export const FAMILIARES = ['Madre', 'Padre', 'Hermano', 'Hermana', 'Hijo', 'Hija', 'Abuelo materno', 'Abuela materna', 'Abuelo paterno', 'Abuela paterna', 'Tío materno', 'Tía materna', 'Tío paterno', 'Tía paterna', 'Primo', 'Prima', 'Otro'];

// M03.06.C01 y C02: etiqueta abreviada → nombre completo en la nota (DEC-072, DEC-075).
export const CRONICOS = [
  ['HAS', 'hipertensión arterial sistémica'], ['Dislip', 'dislipidemia'], ['Obes', 'obesidad'], ['ERC', 'enfermedad renal crónica'],
  ['DM2', 'diabetes mellitus tipo 2'], ['Cardiopatía', 'cardiopatía'], ['HipoT', 'hipotiroidismo'], ['Asma', 'asma'],
  ['IAM', 'infarto agudo de miocardio'], ['SOP', 'síndrome de ovario poliquístico'], ['HiperT', 'hipertiroidismo'],
  ['Cáncer', 'cáncer de ___'], ['AR', 'artritis reumatoide'], ['LES', 'lupus eritematoso sistémico'], ['Otro', '___'],
];
export const NEUROLOGICOS = [
  ['Migraña', 'migraña'], ['Neuropatía', 'neuropatía'], ['EVC', 'enfermedad vascular cerebral'], ['Demencia', 'demencia'],
  ['Epi', 'epilepsia'], ['Alzheimer', 'enfermedad de Alzheimer'], ['Enf.Park', 'enfermedad de Parkinson'], ['EM', 'esclerosis múltiple'], ['Otro', '___'],
];
export const REACCIONES = ['Exantema', 'Angioedema', 'Anafilaxia', 'Otro'];

// Rubros de antecedentes personales patológicos, en el orden de la nota (DEC-070).
export const RUBROS_APP = [
  ['cronicos', 'Crónicos'], ['alergias', 'Alergias'], ['quirurgicos', 'Quirúrgicos'], ['traumatologicos', 'Traumatológicos'],
  ['tce', 'TCE con PEA'], ['hospitalizaciones', 'Hospitalizaciones previas'], ['transfusionales', 'Transfusionales'],
  ['neurologicos', 'Neurológicos'], ['infecciosos', 'Infecciosos'], ['medicamentos', 'Medicamentos actuales no psiquiátricos'],
];

export const SUSTANCIAS = ['Alcohol', 'Tabaco/vapeador', 'Cannabis', 'Cocaína', 'Cristal (metanfetamina)', 'Inhalantes', 'Benzodiacepinas sin receta', 'Opioides', 'Alucinógenos', 'Otro'];
export const RIESGOS_CONSUMO = ['manejar bajo efecto', 'relaciones sexuales sin protección', 'peleas o violencia', 'problemas legales', 'consumo inyectado'];
export const TRATAMIENTO_CONSUMO = ['centro de rehabilitación', 'grupo de ayuda mutua', 'tratamiento médico', 'ninguno'];

// M03.05.G01 plantillas (tipo A: frase con espacio vacío no aparece).
export const NO_PATOLOGICOS = [
  ['familiar', 'Situación familiar', 'Vive con ___ en casa ___. Refiere ___ dinámica familiar, ___.', []],
  ['escolar', 'Situación escolar', 'Estudió hasta ___. Dejó ___ en ___ por motivos ___. Refiere ___ en ___.', ['económicos', 'personales', 'familiares', 'de salud']],
  ['laboral', 'Situación laboral', 'Trabaja como ___. En el pasado ha tenido otros empleos como ___.', []],
  ['social', 'Situación social', 'Ha tenido ___ relaciones significativas: con ___ a los ___ años. Actualmente ___. Amistades: refiere ___.', ['no tiene pareja', 'tiene pareja, ___, desde hace ___; describe la relación como ___']],
  ['economica', 'Situación económica', 'Depende económicamente de ___. Recibe apoyo de ___, quien ___.', []],
  ['habitos', 'Hábitos y recreación', '___. Pasatiempos: ___.', ['Realiza ___', 'No realiza actividad física', 'ninguno']],
];

// M03.09 plantillas y botones.
export const SALUD_MENTAL = [
  ['psicologica', 'Atención psicológica previa', '1. Primera atención en ___, inició terapia ___, enfoque ___, de manera ___. Suspendió hace ___ por ___. Refiere percibió ___ mejoría.',
    ['individual', 'pareja', 'familiar', 'desconoce enfoque', 'semanal', 'quincenal', 'mensual', 'motivos económicos', 'disposición', 'mejoría', 'nula', 'poca', 'parcial', 'importante']],
  ['psiquiatrica', 'Atención psiquiátrica previa', '1. Primera atención psiquiátrica en ___ en ___, recibió diagnóstico de "___" y manejo con ___, con ___ apego al tratamiento por ___. Refiere efectos adversos: ___. Periodo máximo de adherencia: ___. Suspendió ___ en ___. Actualmente ___.',
    ['institución pública', 'privado', 'buen', 'regular', 'mal', 'sin tratamiento']],
  ['hospitalizaciones', 'Hospitalizaciones psiquiátricas', '1. Hospitalización en ___ en ___ por ___, con duración de ___.', []],
  ['intentos', 'Antecedente de intentos suicidas', '1. Primer intento hace ___, mediante ___, en contexto de ___.', []],
  ['autolesiones', 'Antecedentes de conductas autolesivas', 'A su decir ___ ocasión(es), la última hace ___, en contexto de ___, mediante ___.', []],
  ['violencia', 'Antecedentes de violencia', '___ hacia ___, en contexto de ___, hace ___.', []],
  ['legales', 'Antecedentes legales', '___ en ___ por ___.', []],
];

export const PERINATALES_PLANTILLA = 'Producto de la ___ gesta de madre de ___ años. Refiere que llevó adecuado control prenatal, niega haber tenido alguna complicación durante la gesta. Nació en medio hospitalario vía ___ a los ___ meses de gestación, desconoce peso y talla al nacimiento así como APGAR, refiere que lloró y respiró al nacer, egresó binomio sin presentar aparentes complicaciones. Recibió lactancia materna hasta ___.';
export const PERINATALES_BOTONES = ['primera', 'segunda', 'tercera', 'vaginal', 'cesárea', 'desconoce'];
// [clave, nombre en la nota, edad máxima esperada en meses] (referencia orientativa, M03.10.R03)
export const HITOS = [
  ['cefalico', 'sostén cefálico', 3], ['sedestacion', 'sedestación', 6], ['gateo', 'gateo', 10], ['marcha', 'marcha independiente', 15],
  ['palabras', 'primeras palabras', 12], ['frases', 'frases de dos palabras', 24], ['diurno', 'control de esfínteres diurno', 36], ['nocturno', 'control de esfínteres nocturno', 60],
];

export const PADECIMIENTO = [
  ['antecedente', 'Antecedente', 'Como antecedente, ___ refiere ___ desde hace ___.'],
  ['inicio', 'Inicio y evolución', 'Identifica inicio de padecimiento actual desde ___, posterior a ___. Desde entonces presenta ___.'],
  ['evento', 'Evento reciente', '___, posterior a ___, presentó ___. Motivo por el que acude a valoración el día de hoy en compañía de ___.'],
  ['actual', 'Al momento de la valoración', 'Al momento de la valoración ___.'],
];
export const ESTRESORES = ['familiares', 'socioeconómicos', 'laborales', 'académicos', 'interpersonales'];
export const NEGATIVOS = ['psicóticos', 'maniatiformes', 'ictales', 'ansiosos', 'obsesivo-compulsivos', 'postraumáticos', 'de conducta alimentaria', 'de inatención e hiperactividad'];

export const SISTEMAS = ['Neurológico', 'Cardiovascular', 'Respiratorio', 'Digestivo', 'Genitourinario', 'Endocrino', 'Musculoesquelético', 'Piel'];

export const BIOTIPOS = ['ectomórfico', 'mesomórfico', 'endomórfico'];

// M03.17 plantillas (la primera frase se toma de la ficha).
export function plantillaEF(modalidad) {
  if (modalidad === 'Videollamada') {
    return 'Cráneo: normocéfalo, sin alteraciones aparentes. Cara: simétrica. Oídos: implantación auricular normal. Nariz: central. Boca: labios simétricos, bien hidratados. Cavidad oral: paladar sin alteraciones, úvula central. Cuello: cilíndrico, simétrico, sin tumoraciones aparentes. Tórax y abdomen: no valorados por modalidad a distancia. Extremidades: simétricas, eutróficas, movimientos conservados.';
  }
  return 'Cráneo: normocéfalo, sin alteraciones aparentes. Cara: simétrica. Oídos: implantación auricular normal, conducto auditivo externo permeable. Nariz: central, narinas permeables. Boca: labios simétricos, bien hidratados. Cavidad oral: paladar sin alteraciones, úvula central. Cuello: cilíndrico, simétrico, sin tumoraciones. Tórax: murmullo vesicular presente, ruidos cardiacos rítmicos. Abdomen: no valorado debido a falta de mesa de exploración. Extremidades: simétricas, eutróficas, movimientos conservados.';
}

// M03.18 botones (valor por defecto primero).
export const EM = {
  expresion: ['tranquilidad', 'tristeza', 'ansiedad', 'enojo', 'perplejidad'],
  psicomotriz: ['sin alteraciones', 'inquietud', 'enlentecimiento', 'agitación', 'temblor'],
  contenido: ['contenido acorde a la temática abordada, sin ideas delirantes', 'ideas de culpa', 'ideas de minusvalía', 'ideas de desesperanza', 'ideas de muerte', 'ideas de persecución', 'ideas de referencia'],
  afecto: ['eutímico', 'hipotímico', 'ansioso', 'irritable', 'aplanado', 'lábil', 'expansivo'],
  senso: ['Sin alteraciones sensoperceptivas.', 'alucinaciones auditivas', 'alucinaciones visuales'],
  conciencia: ['adecuada', 'parcial', 'nula'],
  curso: ['lineal', 'circunstancial', 'tangencial', 'fuga de ideas', 'disgregado', 'bloqueo'],
  juicio: ['dentro del marco de la realidad', 'desviado', 'fuera del marco de la realidad'],
};

export const RIESGOS_ACTUALES = ['desesperanza', 'acceso a medios', 'aislamiento', 'pérdida reciente', 'impulsividad'];
export const NIVELES_RIESGO = ['bajo', 'moderado', 'alto'];

// M03.20: [botón, abreviatura en la nota, analitos [abrev, unidad]] (DEC-131, DEC-132)
export const ESTUDIOS = [
  ['BH', 'BH', [['Hb', 'g/dL'], ['Hto', '%'], ['Leu', 'miles/µL'], ['Neu', '%'], ['Linf', '%'], ['Plaq', 'miles/µL']]],
  ['QS', 'QS', [['Glu', 'mg/dL'], ['Urea', 'mg/dL'], ['BUN', 'mg/dL'], ['Cr', 'mg/dL'], ['AU', 'mg/dL']]],
  ['PFH', 'PFH', [['AST', 'U/L'], ['ALT', 'U/L'], ['GGT', 'U/L'], ['FA', 'U/L'], ['BT', 'mg/dL'], ['BD', 'mg/dL'], ['BI', 'mg/dL'], ['Alb', 'g/dL']]],
  ['Perfil de lípidos', 'PL', [['Col', 'mg/dL'], ['TG', 'mg/dL'], ['HDL', 'mg/dL'], ['LDL', 'mg/dL']]],
  ['Perfil tiroideo', 'PFT', [['TSH', 'mUI/L'], ['T4L', 'ng/dL'], ['T3', 'ng/dL']]],
  ['Electrolitos', 'ES', [['Na', 'mEq/L'], ['K', 'mEq/L'], ['Cl', 'mEq/L'], ['Ca', 'mg/dL'], ['Mg', 'mg/dL']]],
  ['HbA1c', 'HbA1c', [['HbA1c', '%']]],
  ['PRL', 'PRL', [['PRL', 'ng/mL']]],
  ['Vit D', 'Vit D', [['Vit D', 'ng/mL']]],
  ['EGO', 'EGO', null],
  ['Niveles séricos', 'Niveles séricos', [['Litio', 'mEq/L'], ['Valproato', 'µg/mL']]],
  ['Prueba de embarazo', 'PIE', null],
  ['Toxicológico en orina', 'Toxicológico en orina', null],
  ['ECG', 'ECG', null], ['EEG', 'EEG', null], ['TAC', 'TAC', null], ['RM', 'RM', null], ['Otro', '', null],
];
export const ESTUDIOS_PRIMERA_VEZ = ['QS', 'BH', 'PFT', 'PL', 'HbA1c', 'PRL', 'Vit D']; // + PIE si aplica (DEC-117)

// M03.21 rangos orientativos (PEN-060: verificar). [escala, máx, cortes [hasta, texto]]
export const ESCALAS = [
  ['PHQ-9', 27, [[4, 'mínimo'], [9, 'leve'], [14, 'moderado'], [19, 'moderadamente severo'], [27, 'severo']]],
  ['GAD-7', 21, [[4, 'mínimo'], [9, 'leve'], [14, 'moderado'], [21, 'severo']]],
  ['HAM-D', 52, [[7, 'sin depresión'], [13, 'leve'], [18, 'moderada'], [22, 'severa'], [52, 'muy severa']]],
  ['HAM-A', 56, [[17, 'leve'], [24, 'leve a moderada'], [30, 'moderada a severa'], [56, 'severa']]],
  ['BDI-II', 63, [[13, 'mínima'], [19, 'leve'], [28, 'moderada'], [63, 'severa']]],
  ['C-SSRS', 5, []],
  ['YMRS', 60, [[12, 'remisión'], [19, 'síntomas leves'], [60, 'manía']]],
  ['Y-BOCS', 40, [[7, 'subclínico'], [15, 'leve'], [23, 'moderado'], [31, 'severo'], [40, 'extremo']]],
  ['ASRS v1.1', 6, [[3, 'cribado negativo'], [6, 'cribado positivo']]],
  ['AUDIT', 40, [[7, 'bajo riesgo'], [15, 'riesgo'], [19, 'consumo perjudicial'], [40, 'probable dependencia']]],
  ['MoCA', 30, [[25, 'por debajo del punto de corte'], [30, 'normal']]],
];

export const CLASIFICACIONES = ['DSM-5-TR', 'CIE-10', 'CIE-11'];
// Sugerencias de redacción (no es catálogo oficial; Dennis escribe el diagnóstico).
export const DIAGNOSTICOS_FRECUENTES = [
  'trastorno depresivo mayor, episodio único, leve', 'trastorno depresivo mayor, episodio único, moderado', 'trastorno depresivo mayor, episodio único, grave',
  'trastorno depresivo mayor, recurrente, moderado', 'trastorno depresivo persistente', 'trastorno de ansiedad generalizada', 'trastorno de pánico',
  'trastorno de ansiedad social', 'trastorno obsesivo-compulsivo', 'trastorno de estrés postraumático', 'trastorno de adaptación con ansiedad y estado de ánimo deprimido',
  'trastorno bipolar tipo I', 'trastorno bipolar tipo II', 'esquizofrenia', 'trastorno por déficit de atención con hiperactividad',
  'trastorno del espectro autista', 'trastorno por consumo de alcohol', 'trastorno por consumo de cannabis', 'insomnio',
  'trastorno de la conducta alimentaria', 'trastorno límite de la personalidad',
];
export const GAF = [
  ['91–100', 'actividad satisfactoria, sin síntomas'], ['81–90', 'síntomas ausentes o mínimos, buen funcionamiento'],
  ['71–80', 'síntomas transitorios ante estresores, ligera alteración'], ['61–70', 'síntomas leves o alguna dificultad, funciona bastante bien'],
  ['51–60', 'síntomas moderados o dificultades moderadas'], ['41–50', 'síntomas graves o alteración grave del funcionamiento'],
  ['31–40', 'alteración en la prueba de realidad o comunicación, o alteración importante en varias áreas'],
  ['21–30', 'conducta influida por ideas delirantes o alucinaciones, o incapacidad para funcionar en casi todas las áreas'],
  ['11–20', 'algún peligro de daño a sí o a otros, o incapacidad ocasional para mantener higiene mínima'],
  ['1–10', 'peligro persistente de daño grave, o acto suicida grave'], ['0', 'información inadecuada'],
];

// M05.01 catálogo inicial (Dennis agrega los suyos). [genérico, mg, forma, vía, grupo, controlado]
export const MEDICAMENTOS = [
  ['Fluoxetina', '20', 'tabletas', 'oral', 'antidepresivo', false], ['Sertralina', '50', 'tabletas', 'oral', 'antidepresivo', false],
  ['Escitalopram', '10', 'tabletas', 'oral', 'antidepresivo', false], ['Paroxetina', '20', 'tabletas', 'oral', 'antidepresivo', false],
  ['Venlafaxina', '75', 'cápsulas', 'oral', 'antidepresivo', false], ['Duloxetina', '60', 'cápsulas', 'oral', 'antidepresivo', false],
  ['Mirtazapina', '15', 'tabletas', 'oral', 'antidepresivo', false], ['Bupropión', '150', 'tabletas', 'oral', 'antidepresivo', false],
  ['Quetiapina', '25', 'tabletas', 'oral', 'antipsicótico', false], ['Olanzapina', '10', 'tabletas', 'oral', 'antipsicótico', false],
  ['Risperidona', '2', 'tabletas', 'oral', 'antipsicótico', false], ['Aripiprazol', '15', 'tabletas', 'oral', 'antipsicótico', false],
  ['Carbonato de litio', '300', 'tabletas', 'oral', 'estabilizador del ánimo', false], ['Valproato de magnesio', '500', 'tabletas', 'oral', 'estabilizador del ánimo', false],
  ['Lamotrigina', '100', 'tabletas', 'oral', 'estabilizador del ánimo', false],
  ['Clonazepam', '2', 'tabletas', 'oral', 'ansiolítico o hipnótico', true], ['Alprazolam', '0.5', 'tabletas', 'oral', 'ansiolítico o hipnótico', true],
  ['Lorazepam', '1', 'tabletas', 'oral', 'ansiolítico o hipnótico', true],
  ['Metilfenidato', '10', 'tabletas', 'oral', 'estimulante', true],
];
export const FORMAS = ['tabletas', 'cápsulas', 'gotas', 'solución', 'inyectable', 'parche'];
export const VIAS = ['oral', 'sublingual', 'intramuscular', 'transdérmica'];
export const TOMAS = ['0', '¼', '½', '1', '1½', '2'];
export const ESTADOS_MED = ['inicia', 'continúa', 'aumenta', 'disminuye', 'suspende'];

// M03.23.C08 y M06.01
export const MEDIDAS_DEFECTO = [
  ['educacion', 'Amplia educación para la salud.'],
  ['efectos', 'Se explican efectos terapéuticos y posibles efectos adversos de los medicamentos.'],
  ['alarma', 'Se explican detalladamente datos de alarma. En caso necesario, acudir a urgencias.'],
];
export const MEDIDAS_CATALOGO = [
  'Se envía a psicoterapia individual.', 'Se envía a psicoterapia de pareja.', 'Se envía a psicoterapia familiar.',
  'Psicoeducación sobre el diagnóstico.', 'Higiene del sueño.', 'Actividad física.', 'Medidas de autocuidado.', 'Intervención con la familia.', 'Se elabora plan de seguridad con el paciente; se entrega copia.',
  'Se refiere a psicología.', 'Se refiere a neurología.', 'Se refiere a medicina interna.', 'Se refiere a endocrinología.', 'Se refiere a nutrición.',
];
export const PRONOSTICOS = ['bueno', 'reservado', 'malo'];

// M11.03: en la solicitud no se abrevia (DEC-150).
export const ESTUDIOS_NOMBRE = {
  QS: 'química sanguínea', BH: 'biometría hemática', PFH: 'pruebas de función hepática', PL: 'perfil de lípidos', PFT: 'perfil tiroideo',
  ES: 'electrolitos séricos', EGO: 'examen general de orina', HbA1c: 'hemoglobina glucosilada', PRL: 'prolactina', 'Vit D': 'vitamina D',
  PIE: 'prueba inmunológica de embarazo', ECG: 'electrocardiograma', EEG: 'electroencefalograma', TAC: 'tomografía axial computarizada',
  RM: 'resonancia magnética', 'Niveles séricos': 'niveles séricos del medicamento', 'Toxicológico en orina': 'examen toxicológico en orina',
};
