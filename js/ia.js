// PSIQUE · E7 · IA de redacción (M16) por copiar y pegar con la suscripción de Claude.
// Todo ocurre en el dispositivo: PSIQUE desidentifica el texto, arma las
// instrucciones, el médico lo pega en Claude y pega la respuesta de vuelta;
// PSIQUE vuelve a poner los nombres reales. La tabla de nombres nunca se copia.
// Lógica sin pantallas (se prueba en test/e7.test.mjs).

export const URL_CLAUDE = 'https://claude.ai/new';

// M16.01: funciones permitidas. 'analisis' solo en el campo del análisis.
export const FUNCIONES = {
  revisar: 'Revisar redacción',
  ordenar: 'Ordenar cronológicamente',
  analisis: 'Prellenar análisis con lo capturado',
};
export const funcionesDe = (campo) => (campo === 'analisis.texto' ? ['analisis', 'revisar'] : ['revisar', 'ordenar']);

// M16.03: campos que la IA nunca recibe para redactar.
const PROHIBIDOS = /^(diagnosticos|riesgo|analisis\.meds|tratamiento)/;
export const campoPermitido = (campo) => !PROHIBIDOS.test(campo);

// ---------- desidentificación ----------
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Coincide la palabra completa, respetando mayúsculas (así "Luz" no toca "luz").
const palabra = (s) => new RegExp(`(?<![\\p{L}\\p{N}])${escRe(s)}(?![\\p{L}\\p{N}])`, 'gu');

// Datos con patrón fijo que se quitan sin reponerse.
const PATRONES = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[CORREO]'],
  [/\b[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d\b/gi, '[CURP]'],
  [/(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,3}\)?[\s-]?)\d{3,4}[\s-]?\d{4}\b/g, '[TELÉFONO]'],
  [/(Expediente:?\s*)(n\.?º\s*)?\d+/gi, '$1[EXPEDIENTE]'],
];

// Lista [original, marca] ordenada de la más larga a la más corta, para que
// "Ana Lucía Rivera Soto" se cambie antes que "Ana".
export function tablaNombres(paciente, hc = {}) {
  const p = paciente || {};
  const filas = [];
  const vistos = new Set();
  const agregar = (texto, base) => {
    const t = String(texto || '').trim();
    if (t.length < 2 || vistos.has(t.toLowerCase())) return;
    vistos.add(t.toLowerCase());
    filas.push({ original: t, base });
  };
  const completo = [p.nombre, p.apellido1, p.apellido2].filter(Boolean).join(' ');
  agregar(completo, 'PACIENTE');
  agregar([p.nombre, p.apellido1].filter(Boolean).join(' '), 'PACIENTE');
  agregar(p.nombre, 'PACIENTE');
  agregar(p.preferido, 'PACIENTE');
  for (const w of String(p.nombre || '').split(/\s+/)) agregar(w, 'PACIENTE');
  agregar(p.apellido1, 'APELLIDO');
  agregar(p.apellido2, 'APELLIDO');
  const otros = [hc?.consulta?.acompanante, ...((p.contacto?.emergencia) || []).map((e) => e.nombre)];
  for (const o of otros) {
    agregar(o, 'FAMILIAR');
    for (const w of String(o || '').split(/\s+/)) if (w.length > 2) agregar(w, 'FAMILIAR');
  }
  for (const lugar of [p.contacto?.residencia]) {
    agregar(lugar, 'LUGAR');
    for (const parte of String(lugar || '').split(',')) agregar(parte, 'LUGAR');
  }
  return filas.sort((a, b) => b.original.length - a.original.length);
}
const marcaDe = (base, n) => `[${base}${n > 1 ? ` ${n}` : ''}]`;

export function desidentificar(texto, paciente, hc) {
  const tabla = tablaNombres(paciente, hc);
  let t = String(texto || '');
  for (const [re, rep] of PATRONES) t = t.replace(re, rep);
  // Las marcas se numeran según aparecen: [PACIENTE], [PACIENTE 2]…
  const mapa = [];
  for (const f of tabla) {
    if (!palabra(f.original).test(t)) continue;
    const marca = marcaDe(f.base, mapa.filter((m) => m.base === f.base).length + 1);
    mapa.push({ marca, original: f.original, base: f.base });
    t = t.replace(palabra(f.original), marca);
  }
  return { texto: t, mapa: mapa.map(({ marca, original }) => ({ marca, original })) };
}

// Revisión final antes de copiar: ¿queda algún nombre conocido?
export function restosIdentificables(texto, paciente, hc) {
  return tablaNombres(paciente, hc).filter((f) => palabra(f.original).test(texto)).map((f) => f.original);
}

export function reidentificar(texto, mapa) {
  let t = String(texto || '');
  for (const { marca, original } of mapa) t = t.split(marca).join(original);
  return t;
}

// ---------- instrucciones para Claude ----------
export function instrucciones(funcion, { abreviaturas = {}, etiqueta = '' } = {}) {
  const abrev = Object.values(abreviaturas).filter(Boolean).join('; ');
  const tarea = {
    revisar: `Revisa la redacción del texto clínico de abajo (campo: ${etiqueta}). Escríbelo en tercera persona, en español médico formal de México, claro y conciso. Conserva el sentido y todos los datos.`,
    ordenar: `Ordena cronológicamente el relato clínico de abajo (campo: ${etiqueta}), del dato más antiguo al más reciente, en tercera persona y en prosa clínica. Conserva todos los datos.`,
    analisis: 'Redacta el párrafo de ANÁLISIS de esta nota psiquiátrica usando solo los datos capturados que van abajo. Sigue la ESTRUCTURA indicada y deja "___" donde falte información.',
  }[funcion];
  return [
    'Eres un asistente de redacción clínica para un médico psiquiatra en México. Tu texto es un borrador: el médico lo revisa, corrige y firma.',
    '',
    `TAREA: ${tarea}`,
    '',
    'REGLAS OBLIGATORIAS:',
    '1. No inventes datos. Usa solo lo que está en el texto; no agregues síntomas, fechas, cantidades ni antecedentes.',
    '2. No diagnostiques, no estimes nivel de riesgo y no propongas tratamiento ni cambios de tratamiento.',
    '3. Los marcadores entre corchetes, como [PACIENTE], [PACIENTE 2], [FAMILIAR] o [LUGAR], sustituyen datos personales (cada número es una forma distinta del nombre): cópialos exactamente igual, sin cambiarlos ni intercambiarlos.',
    '4. Las citas textuales van entre comillas seguidas de (paciente) o (familiar). No conviertas citas en paráfrasis.',
    `5. Usa solo estas abreviaturas: ${abrev || 'las de uso médico común'}. No uses otras.`,
    '6. Responde únicamente con el texto redactado, sin títulos, saludos ni comentarios.',
    '7. Si notas datos faltantes o contradictorios, no los completes: después del texto escribe una línea con solo --- y debajo "Observaciones:" con una lista breve.',
  ].join('\n');
}

// Contexto para "prellenar análisis": la nota generada sin ficha ni firma,
// y sin el párrafo de análisis actual.
export function contextoAnalisis(bloques) {
  const fuera = /^(FICHA DE IDENTIFICACIÓN|PRONÓSTICO|PRÓXIMA CITA)$/;
  return bloques.filter((b) => !b.firma && !fuera.test(b.titulo)).map((b) => {
    let lineas = b.lineas || [];
    if (b.titulo === 'ANÁLISIS Y PLAN') {
      const i = lineas.findIndex((l) => /:\s*$/.test(l));
      lineas = i < 0 ? [] : lineas.slice(i);
    }
    return lineas.length ? `${b.titulo}\n${lineas.join('\n').replace(/\*\*/g, '')}` : '';
  }).filter(Boolean).join('\n\n');
}

// Arma lo que se copia: instrucciones + texto (ya desidentificado y revisado por el médico).
export function armarCopia(funcion, textoRevisado, opciones = {}) {
  const titulo = funcion === 'analisis' ? 'DATOS CAPTURADOS Y ESTRUCTURA' : 'TEXTO';
  return `${instrucciones(funcion, opciones)}\n\n${titulo}:\n${textoRevisado.trim()}\n`;
}

// Prepara la vista previa a partir del campo y, para el análisis, de la nota.
export function preparar(funcion, { texto, bloques, estructura, paciente, hc }) {
  let base = texto;
  if (funcion === 'analisis') base = `${contextoAnalisis(bloques || [])}\n\nESTRUCTURA DEL ANÁLISIS (llena los ___ solo con los datos de arriba):\n${estructura || texto}`;
  return desidentificar(base, paciente, hc);
}

// ---------- respuesta ----------
export function leerRespuesta(pegado, mapa) {
  let t = String(pegado || '').trim().replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/, '').trim();
  let obs = '';
  const m = t.match(/\n\s*-{3,}\s*\n/);
  if (m) { obs = t.slice(m.index + m[0].length).trim(); t = t.slice(0, m.index).trim(); }
  obs = obs.replace(/^Observaciones:\s*/i, '').trim();
  const conocidas = new Set([...mapa.map((x) => x.marca), '[CORREO]', '[CURP]', '[TELÉFONO]', '[EXPEDIENTE]']);
  const marcas = [...`${t}\n${obs}`.matchAll(/\[[A-ZÁÉÍÓÚÑ ]+(?: \d+)?\]/g)].map((x) => x[0]);
  const desconocidas = [...new Set(marcas.filter((x) => !conocidas.has(x)))];
  return { texto: reidentificar(t, mapa), observaciones: reidentificar(obs, mapa), desconocidas };
}
