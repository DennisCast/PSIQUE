# PSIQUE · Consultorio médico

Aplicación web instalable (Mac y celular) para redactar notas clínicas psiquiátricas.

- Los expedientes se cifran en el dispositivo (AES-GCM 256) con una frase maestra y se guardan en Google Drive de la cuenta médica. Este repositorio contiene solo el programa: nunca expedientes, llaves ni datos de pacientes.
- Sin compilación: módulos ES de JavaScript. Pruebas: `node --test test/*.test.mjs`.
- Estado: Fase 2, etapa E1 (base). PSIQUE no afirma cumplimiento normativo.
