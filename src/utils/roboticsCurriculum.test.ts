import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROBOTICS_CORRECTED_EXERCISES,
  ROBOTICS_COURSE_MODULES,
} from '../data/roboticsCurriculum';
import { tokenizeAsebaLine, validateThymioAsebaCode } from './asebaSyntax';
import {
  computeRoboticsProgressStats,
  loadRoboticsCourseProgress,
  saveRoboticsCourseProgress,
  toggleRoboticsModuleCompleted,
} from './roboticsCourseProgress';
import {
  buildRoboticsCoursePdfDoc,
  buildRoboticsExercisePdfDoc,
} from './roboticsPdf';

test('Robotics curriculum defines all 12 required Thymio/Aseba modules with real Aseba syntax', () => {
  assert.equal(ROBOTICS_COURSE_MODULES.length, 12);

  ROBOTICS_COURSE_MODULES.forEach((mod, idx) => {
    assert.equal(mod.number, idx + 1);
    assert.ok(mod.title.length > 5);
    assert.ok(mod.objectives.length >= 2);
    assert.ok(mod.keyNotions.length >= 2);
    assert.ok(mod.stepByStep.length >= 3);
    assert.ok(mod.summary.length > 20);

    const validation = validateThymioAsebaCode(mod.asebaProgram.code);
    assert.equal(
      validation.valid,
      true,
      `Module ${mod.number} has invalid Aseba code: ${validation.errors.join('; ')}`
    );
  });
});

test('Robotics corrected exercises cover all 3 difficulty levels with valid Thymio Aseba code', () => {
  assert.equal(ROBOTICS_CORRECTED_EXERCISES.length, 9);

  const levels = new Set(ROBOTICS_CORRECTED_EXERCISES.map((e) => e.level));
  assert.equal(levels.has('debutant'), true);
  assert.equal(levels.has('intermediaire'), true);
  assert.equal(levels.has('avance'), true);

  ROBOTICS_CORRECTED_EXERCISES.forEach((ex, idx) => {
    assert.equal(ex.number, idx + 1);
    assert.ok(ex.objective.length > 10);
    assert.ok(ex.statement.length > 15);
    assert.ok(ex.instructions.length >= 2);
    assert.ok(ex.lineExplanations.length >= 2);
    assert.ok(ex.expectedResult.length > 15);
    assert.ok(ex.asebaProgram.events.length >= 1);
    assert.ok(ex.asebaProgram.actions.length >= 1);

    const validation = validateThymioAsebaCode(ex.asebaProgram.code);
    assert.equal(
      validation.valid,
      true,
      `Exercise ${ex.number} has invalid Aseba code: ${validation.errors.join('; ')}`
    );
  });
});

test('validateThymioAsebaCode rejects fake C braces, LED intensity > 32, and unclosed blocks', () => {
  const badBraces = validateThymioAsebaCode('if prox.horizontal[2] > 1000 { motor.left.target = 0; }');
  assert.equal(badBraces.valid, false);

  const badLed = validateThymioAsebaCode('call leds.top(255, 0, 0)');
  assert.equal(badLed.valid, false);

  const unclosed = validateThymioAsebaCode('onevent prox\n  if prox.horizontal[2] > 1500 then\n    call leds.top(32, 0, 0)');
  assert.equal(unclosed.valid, false);

  const tokens = tokenizeAsebaLine('  if prox.horizontal[2] > 1500 then # obstacle');
  assert.equal(tokens.some((t) => t.kind === 'keyword' && t.value === 'if'), true);
  assert.equal(tokens.some((t) => t.kind === 'builtin' && t.value.startsWith('prox.')), true);
  assert.equal(tokens.some((t) => t.kind === 'comment'), true);
});

test('Robotics course progress persists per student/guest in storage', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  let state = loadRoboticsCourseProgress('eleve-thymio', mockStorage);
  assert.deepEqual(state.completedModuleIds, []);

  state = toggleRoboticsModuleCompleted(state, 'rob-mod-1', true);
  state = toggleRoboticsModuleCompleted(state, 'rob-mod-4', true);
  saveRoboticsCourseProgress(state, 'eleve-thymio', mockStorage);

  const reloaded = loadRoboticsCourseProgress('eleve-thymio', mockStorage);
  assert.deepEqual(reloaded.completedModuleIds, ['rob-mod-1', 'rob-mod-4']);

  const stats = computeRoboticsProgressStats(reloaded.completedModuleIds, 12);
  assert.equal(stats.completedCount, 2);
  assert.equal(stats.totalCount, 12);
  assert.equal(stats.percent, 17);
});

test('Course and Exercise A4 PDF generators include mandatory header, teacher signature, and ROBOTIX page footer', () => {
  const courseDoc = buildRoboticsCoursePdfDoc(ROBOTICS_COURSE_MODULES[3], {
    schoolName: 'École Jall Al Amal',
  });
  assert.ok(courseDoc.getNumberOfPages() >= 1);
  const courseDump = Buffer.from(courseDoc.output('arraybuffer')).toString('latin1');
  assert.ok(courseDump.includes('Prof : MAHFOUD Mustapha'));
  assert.ok(courseDump.includes('ROBOTIX'));
  assert.ok(courseDump.includes('Page 1 /'));

  const exerciseDoc = buildRoboticsExercisePdfDoc(ROBOTICS_CORRECTED_EXERCISES[4], {
    schoolName: 'École Jall Al Amal',
  });
  assert.ok(exerciseDoc.getNumberOfPages() >= 1);
  const exDump = Buffer.from(exerciseDoc.output('arraybuffer')).toString('latin1');
  assert.ok(exDump.includes('Prof : MAHFOUD Mustapha'));
  assert.ok(exDump.includes('ROBOTIX'));
  assert.ok(exDump.includes('Page 1 /'));
});
