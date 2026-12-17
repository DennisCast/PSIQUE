// Fase 3: reglas visuales con efecto clínico (alergias positivas en rojo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alergiaPositiva, aHTML } from '../js/nota-hc.js';

const esc = (t) => String(t);

test('alergias positivas se marcan; negadas o vacías no', () => {
  assert.equal(alergiaPositiva('• Alergias: penicilina (exantema).'), true);
  assert.equal(alergiaPositiva('**Alergias:** sulfas'), true);
  assert.equal(alergiaPositiva('Alergias: AINE'), true);
  assert.equal(alergiaPositiva('• Alergias: negadas.'), false);
  assert.equal(alergiaPositiva('**Alergias:** negadas'), false);
  assert.equal(alergiaPositiva('Alergias:'), false);
  assert.equal(alergiaPositiva('Negados. Alergias: negadas.'), false);
  assert.equal(alergiaPositiva('Tratamiento actual: fluoxetina'), false);
});

test('aHTML pone la clase solo en el renglón de alergias positivas', () => {
  const html = aHTML([{ titulo: 'P', lineas: ['**Alergias:** penicilina', '**Nombre:** Ana'] }], { esc });
  assert.match(html, /<p class="alergia-positiva"><strong>Alergias:<\/strong> penicilina<\/p>/);
  assert.match(html, /<p><strong>Nombre:<\/strong> Ana<\/p>/);
});
