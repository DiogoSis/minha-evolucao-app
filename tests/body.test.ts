/// <reference types="node" />
process.env.TZ = 'America/Sao_Paulo';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ageAt,
  bmi,
  bmiCategory,
  bmiLabel,
  bmiScalePosition,
  bmrMifflin,
  bodyFatDeurenberg,
  bodySeries,
  bodyValue,
  bsaMosteller,
  classifyBmi,
  formatBirthDate,
  healthyWeightRange,
  idealWeightDevine,
  isAdult,
  leanMassBoer,
  maskBirthDate,
  maxHrTanaka,
  missingFor,
  missingText,
  parseBirthDate,
  parseHeightCm,
  stepsToKm,
  strideM,
  validateBirthDate,
  validateHeight,
} from '../src/domain/body/index.ts';
import { EMPTY_PROFILE, type Profile } from '../src/domain/types.ts';

const close = (actual: number | null, expected: number, eps = 1e-6) =>
  assert.ok(actual != null && Math.abs(actual - expected) < eps, `${actual} ≉ ${expected}`);
const now = new Date('2026-10-16T13:00:00-03:00');
const man: Profile = { heightCm: 175, birthDate: '1996-10-17', sex: 'male' };

test('age is computed at each date, including birthdays and leap days', () => {
  assert.equal(ageAt('1990-03-12', '2026-03-11'), 35);
  assert.equal(ageAt('1990-03-12', '2026-03-12'), 36);
  assert.equal(ageAt('1990-03-12', '2026-03-12T02:00:00Z'), 35, '23:00 local on the 11th');
  assert.equal(ageAt('2000-02-29', '2025-02-28'), 24);
  assert.equal(ageAt('2000-02-29', '2025-03-01'), 25);
  assert.equal(ageAt('2030-01-01', now), null);
  assert.equal(ageAt('oops', now), null);
  assert.equal(isAdult(man, now), true);
  assert.equal(isAdult({ ...man, birthDate: '2010-01-01' }, now), false);
  assert.equal(isAdult(EMPTY_PROFILE, now), null);
});

test('birth date mask, parsing and validation', () => {
  assert.equal(maskBirthDate('1'), '1');
  assert.equal(maskBirthDate('12'), '12');
  assert.equal(maskBirthDate('123'), '12/3');
  assert.equal(maskBirthDate('1203'), '12/03');
  assert.equal(maskBirthDate('12031990'), '12/03/1990');
  assert.equal(maskBirthDate('12/0a3/19901'), '12/03/1990');
  assert.equal(parseBirthDate('12/03/1990'), '1990-03-12');
  assert.equal(parseBirthDate('31/02/1990'), null);
  assert.equal(parseBirthDate('1/3/1990'), null);
  assert.equal(formatBirthDate('1990-03-12'), '12/03/1990');
  assert.equal(validateBirthDate(null, now), null, 'optional');
  assert.equal(validateBirthDate('', now), null);
  assert.equal(validateBirthDate('12/03/1990', now), null);
  assert.equal(validateBirthDate('1990-03-12', now), null);
  assert.equal(validateBirthDate('12/13/1990', now), 'Data inválida. Use DD/MM/AAAA.');
  assert.equal(validateBirthDate('12/03', now), 'Data inválida. Use DD/MM/AAAA.');
  assert.equal(validateBirthDate('01/01/1899', now), 'Use um ano a partir de 1900.');
  assert.equal(validateBirthDate('01/01/2030', now), 'A data não pode estar no futuro.');
  assert.match(validateBirthDate('01/01/2020', now)!, /entre 10 e 120 anos/);
});

test('height parsing accepts cm or meters; range 100–250 cm', () => {
  assert.equal(parseHeightCm('175'), 175);
  assert.equal(parseHeightCm('175,5'), 175.5);
  assert.equal(parseHeightCm('1,75'), 175);
  assert.equal(parseHeightCm('1.80'), 180);
  assert.equal(parseHeightCm('175 cm'), 175);
  assert.equal(parseHeightCm('abc'), null);
  assert.equal(parseHeightCm(''), null);
  assert.equal(validateHeight(null), null);
  assert.equal(validateHeight(100), null);
  assert.equal(validateHeight(250), null);
  assert.equal(validateHeight(99), 'Use uma altura entre 100 e 250 cm.');
  assert.equal(validateHeight(251), 'Use uma altura entre 100 e 250 cm.');
});

test('BMI value, WHO categories on half-open intervals and healthy range', () => {
  assert.equal(bmi(70, 175), 22.9);
  assert.equal(bmi(70, null), null);
  const cases: [number, string][] = [
    [18.4, 'underweight'],
    [18.5, 'normal'],
    [24.9, 'normal'],
    [24.95, 'overweight'],
    [25, 'overweight'],
    [29.9, 'overweight'],
    [30, 'obesity1'],
    [34.9, 'obesity1'],
    [35, 'obesity2'],
    [39.9, 'obesity2'],
    [40, 'obesity3'],
    [55, 'obesity3'],
    [12, 'underweight'],
  ];
  for (const [v, c] of cases) assert.equal(bmiCategory(v), c, String(v));
  assert.equal(bmiLabel('obesity2'), 'Obesidade grau II');
  assert.deepEqual(classifyBmi(70, man, now), { value: 22.9, category: 'normal', label: 'Peso normal', adult: true });
  assert.equal(classifyBmi(70, { ...man, birthDate: '2012-01-01' }, now)!.adult, false);
  assert.equal(classifyBmi(70, { ...man, birthDate: null }, now)!.adult, true, 'unknown age is treated as adult');
  assert.equal(classifyBmi(70, EMPTY_PROFILE, now), null);
  assert.deepEqual(healthyWeightRange(175), { min: 56.7, max: 76.3 });
  assert.equal(bmiScalePosition(15), 0);
  assert.equal(bmiScalePosition(28.5), 0.5);
  assert.equal(bmiScalePosition(50), 1);
});

test('formulas with known values (70 kg, 175 cm, 30 years)', () => {
  assert.equal(bmrMifflin(70, 175, 30, 'male'), 1648.75);
  assert.equal(bmrMifflin(70, 175, 30, 'female'), 1482.75);
  close(bodyFatDeurenberg(70 / 1.75 ** 2, 30, 'male'), 18.128571, 1e-5);
  close(bodyFatDeurenberg(70 / 1.75 ** 2, 30, 'female'), 28.928571, 1e-5);
  close(leanMassBoer(70, 175, 'male'), 56.015);
  close(leanMassBoer(70, 175, 'female'), 52.115);
  close(idealWeightDevine(175, 'male'), 70.4643);
  close(idealWeightDevine(175, 'female'), 65.9643);
  close(bsaMosteller(70, 175), 1.844662, 1e-5);
  close(maxHrTanaka(30), 187);
  close(strideM(175, 'male'), 0.72625);
  close(strideM(175, 'female'), 0.72275);
  close(strideM(175, null), 0.7245);
  assert.equal(strideM(null, 'male'), null);
  close(stepsToKm(10_000, 0.72625), 7.2625);
});

test('derived series use the age at each date and need the right profile fields', () => {
  const points = [
    { date: '2026-10-16', value: 70 },
    { date: '2026-10-17', value: 70 },
  ];
  assert.deepEqual(bodySeries(points, man, 'bmr'), [
    { date: '2026-10-16', value: 1653.75 },
    { date: '2026-10-17', value: 1648.75 },
  ]);
  assert.deepEqual(
    bodySeries(points, { ...man, sex: null, birthDate: null }, 'bmi').map(p => p.value),
    [22.9, 22.9],
  );
  assert.deepEqual(bodySeries(points, { ...man, sex: null }, 'bmr'), []);
  assert.deepEqual(bodySeries(points, { ...man, heightCm: null }, 'lean_mass'), []);
  close(bodyValue('lean_mass', 70, man, '2026-10-16'), 56.015);
  close(bodyValue('body_fat', 70, man, '2026-10-17'), 18.128571, 1e-5);
  assert.equal(
    bodyValue('body_fat', 70, { ...man, birthDate: '2012-01-01' }, '2026-10-16'),
    null,
    'adult equation only',
  );
  assert.deepEqual(missingFor('bmr', EMPTY_PROFILE), ['height', 'birthDate', 'sex']);
  assert.deepEqual(missingFor('lean_mass', { ...EMPTY_PROFILE, birthDate: '1990-01-01' }), ['height', 'sex']);
  assert.deepEqual(missingFor('distance', { ...EMPTY_PROFILE, heightCm: 170 }), []);
  assert.deepEqual(missingFor('max_hr', man), []);
  assert.equal(missingText(['height', 'sex']), 'Informe altura e sexo em Ajustes › Perfil para ver.');
  assert.equal(
    missingText(['height', 'birthDate', 'sex']),
    'Informe altura, data de nascimento e sexo em Ajustes › Perfil para ver.',
  );
  assert.equal(missingText(['sex']), 'Informe sexo em Ajustes › Perfil para ver.');
  assert.equal(missingText([]), '');
});
