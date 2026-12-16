// PSIQUE · M10.01 Tipos de nota: cómo se redacta y se revisa cada uno.
import { generarHC, revisarHC } from './nota-hc.js';
import { generarSub, revisarSub } from './nota-sub.js';
import { generarAlta, revisarAlta } from './nota-alta.js';

export const MODELOS = {
  'Historia clínica': { generar: generarHC, revisar: revisarHC },
  'Nota subsecuente': { generar: generarSub, revisar: revisarSub },
  'Nota de alta': { generar: generarAlta, revisar: revisarAlta },
};
