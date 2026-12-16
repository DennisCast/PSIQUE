// PSIQUE · M11.15 Nota de alta o finalización de la atención (tipo de nota M10.01).
import { MOTIVOS_FIN } from './pacientes.js';
import { fechaCorta } from './fechas.js';
import * as H from './nota-hc.js';

const copia = (x) => JSON.parse(JSON.stringify(x));
export const RECOMENDACIONES_ALTA = 'Continuar con las recomendaciones indicadas. Datos de alarma: ideas de muerte o suicidas, recaída de los síntomas, efectos adversos de los medicamentos; en caso necesario, acudir a urgencias.';

export function altaVacia(paciente, h, { fecha, numero, consultas } = {}) {
  const u = h.ultima || {};
  return {
    tipo: 'Nota de alta',
    consulta: { fecha, numero, modalidad: 'Presencial', tutor: u.tutor || '' },
    motivo: 'Alta clínica', motivoOtro: '',
    periodo: { desde: h.inicio || fecha, consultas: consultas ?? 0 },
    diagnosticos: u.diagnosticos ? copia(u.diagnosticos) : { psiquiatricos: [], personalidad: '', otraCondicion: '', estresores: '', efg: '' },
    evolucion: '',
    analisis: { meds: (u.meds || []).map((m) => ({ ...copia(m), estado: 'continúa' })), medidas: { estudios: false, estudiosLista: [], extra: [] }, texto: '' },
    recomendaciones: RECOMENDACIONES_ALTA,
    fallecimiento: { fecha: '', causa: '' },
  };
}

export function generarAlta(d, paciente, consultorio) {
  const B = [];
  const add = (titulo, lineas) => { lineas = lineas.filter((l) => l && l.trim()); if (lineas.length) B.push({ titulo, lineas }); };
  const motivo = d.motivo === 'Otro' ? d.motivoOtro || 'otro motivo' : d.motivo;
  add('NOTA DE ALTA O FINALIZACIÓN DE LA ATENCIÓN', [`Expediente: ${paciente.expediente} · Fecha: ${fechaCorta(d.consulta.fecha)}`, `Motivo: ${H.minus(H.sinPunto(motivo))}.`]);
  if (d.motivo === 'Fallecimiento') {
    add('', [d.fallecimiento.fecha && `Fecha de fallecimiento: ${fechaCorta(d.fallecimiento.fecha)}.`, d.fallecimiento.causa.trim() && `Causa: ${H.sinPunto(d.fallecimiento.causa)}.`]);
  } else {
    add('PERIODO DE ATENCIÓN', [`Del ${fechaCorta(d.periodo.desde)} al ${fechaCorta(d.consulta.fecha)}, ${d.periodo.consultas} consulta(s).`]);
    add('DIAGNÓSTICOS FINALES', H.lineasDiagnosticos(d.diagnosticos));
    add('EVOLUCIÓN', [H.sinVacios(d.evolucion).replace(/\n/g, ' ')]);
    const meds = d.analisis.meds.filter((m) => m.generico);
    add('TRATAMIENTO AL EGRESO', meds.length ? meds.map((m) => `• ${H.textoMedicamento(m)}`) : ['Sin tratamiento farmacológico.']);
    add('RECOMENDACIONES Y DATOS DE ALARMA', [H.punto(d.recomendaciones), 'Puede regresar a consulta cuando lo necesite.']);
  }
  const pro = consultorio.profesional;
  B.push({ titulo: (pro.nombre || '').toUpperCase(), firma: true, lineas: [
    [`Cédula profesional ${pro.cedula}`, pro.institucion, pro.cedulaEspecialidad && `Cédula de especialidad ${pro.cedulaEspecialidad}`].filter(Boolean).join(' · '),
  ] });
  return B;
}

export function revisarAlta(d) {
  const errores = [], avisos = [];
  if (!MOTIVOS_FIN.includes(d.motivo)) errores.push('Falta el motivo de la finalización.');
  if (d.motivo === 'Otro' && !d.motivoOtro.trim()) errores.push('Escriba cuál es el otro motivo.');
  if (d.motivo !== 'Fallecimiento' && !H.sinVacios(d.evolucion)) avisos.push('La evolución está vacía.');
  return { errores, avisos };
}
