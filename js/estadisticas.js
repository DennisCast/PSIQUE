// PSIQUE · M15 Estadísticas del consultorio (solo para Dennis; sin dinero).
// Funciones puras sobre los índices: no abren expedientes.

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

export function estadisticas({ notas, citas, pacientes, desde, hasta }) {
  const enPeriodo = (f) => f && f >= desde && f <= hasta;
  const consultas = notas.filter((n) => n.estado === 'Firmada' && n.tipo !== 'Nota de alta' && enPeriodo(n.fecha));
  const primera = consultas.filter((n) => n.tipo === 'Historia clínica').length;
  const cs = citas.filter((c) => enPeriodo(c.fecha));
  const canceladas = cs.filter((c) => c.estado === 'Cancelada').length;
  const inasistencias = cs.filter((c) => c.estado === 'Inasistencia').length;
  const reprogramadas = cs.filter((c) => c.reprogramaciones > 0).length;
  // Diagnósticos: pacientes distintos con cada diagnóstico en el periodo.
  const dx = new Map();
  for (const n of consultas) for (const d of n.dx || []) {
    if (!dx.has(d)) dx.set(d, new Set());
    dx.get(d).add(n.pacienteId);
  }
  const riesgoAlto = new Set(consultas.filter((n) => ['moderado', 'alto'].includes(n.riesgo)).map((n) => n.pacienteId));
  const presencial = consultas.filter((n) => n.modalidad === 'Presencial').length;
  const video = consultas.filter((n) => n.modalidad === 'Videollamada').length;
  return {
    actividad: {
      consultas: consultas.length, primeraVez: primera, subsecuentes: consultas.length - primera,
      nuevos: pacientes.filter((p) => enPeriodo(p.incorporacion)).length,
      activos: pacientes.filter((p) => p.estado === 'Activo').length,
    },
    agenda: {
      citas: cs.length,
      canceladas, canceladasPct: pct(canceladas, cs.length),
      inasistencias, inasistenciasPct: pct(inasistencias, cs.length),
      reprogramadas, reprogramadasPct: pct(reprogramadas, cs.length),
    },
    clinicos: {
      diagnosticos: [...dx.entries()].map(([d, s]) => [d, s.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10),
      riesgoModeradoAlto: riesgoAlto.size,
      presencial, videollamada: video, presencialPct: pct(presencial, presencial + video), videollamadaPct: pct(video, presencial + video),
    },
  };
}
