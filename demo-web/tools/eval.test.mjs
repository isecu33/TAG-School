// Tests unitarios de las primitivas de src/eval.js (sin navegador ni dependencias).
// Uso: node --test demo-web/tools/eval.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'src', 'eval.js'), 'utf8');
// eval.js declara `const Evaluation` como script global; lo evaluamos en un contexto aislado.
const E = vm.runInNewContext(`${src}\nEvaluation;`, {});

const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const line = [[0, 0], [1, 0]];

test('length suma segmentos', () => {
  near(E.length([[0, 0], [3, 4]]), 5);
  near(E.length([[0, 0]]), 0);
});

test('resample incluye extremos y respeta el paso', () => {
  const out = E.resample(line, 0.25);
  same(out[0], [0, 0]);
  same(out[out.length - 1], [1, 0]);
  assert.equal(out.length, 5);
});

test('bbox evita ancho/alto cero', () => {
  const b = E.bbox([[1, 1], [1, 1]]);
  assert.ok(b.w > 0 && b.h > 0);
});

test('precision: trazo sobre la plantilla = 1; lejos = 0; vacío = 0', () => {
  near(E.precision([[0.2, 0], [0.5, 0]], line, 0.1), 1);
  near(E.precision([[0.5, 1]], line, 0.1), 0);
  assert.equal(E.precision([], line, 0.1), 0);
  assert.equal(E.precision([[0, 0]], line, 0), 0);
});

test('smoothness: recta = 1; zigzag < recta', () => {
  near(E.smoothness([[0, 0], [1, 0], [2, 0]]), 1);
  assert.ok(E.smoothness([[0, 0], [1, 1], [2, 0], [3, 1]]) < 1);
});

test('speedConsistency: velocidad constante = 1; longitudes desiguales = 1', () => {
  near(E.speedConsistency([[0, 0], [1, 0], [2, 0]], [0, 1, 2]), 1);
  assert.equal(E.speedConsistency([[0, 0], [1, 0], [2, 0]], [0, 1]), 1);
  assert.ok(E.speedConsistency([[0, 0], [1, 0], [5, 0]], [0, 1, 2]) < 1);
});

test('lineWeight: presión constante = 1; variable < 1', () => {
  near(E.lineWeight([0.5, 0.5, 0.5]), 1);
  assert.ok(E.lineWeight([0.1, 0.9, 0.1]) < 1);
});

test('coverage: trazo completo = 1; un punto no cubre la plantilla', () => {
  near(E.coverage([[0, 0], [1, 0]], line, 0.05), 1);
  assert.ok(E.coverage([[0.5, 0]], line, 0.05) < 0.3);
  assert.equal(E.coverage([], line, 0.05), 0);
});

test('alignToTemplate encaja la caja del trazo en la de la plantilla sin mutar la entrada', () => {
  const input = [[10, 10], [20, 30]];
  const copy = JSON.parse(JSON.stringify(input));
  const out = E.alignToTemplate(input, [[0, 0], [1, 1]]);
  same(out, [[0, 0], [1, 1]]);
  same(input, copy);
});
