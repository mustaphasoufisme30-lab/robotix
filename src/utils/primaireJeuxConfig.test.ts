import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIMAIRE_JEUX_CATEGORIES,
  PRIMAIRE_JEUX_LOCKED_BADGE,
  PRIMAIRE_JEUX_LOCKED_BUTTON,
  PRIMAIRE_JEUX_PATH,
  PRIMAIRE_JEUX_SUBTITLE,
  PRIMAIRE_JEUX_TITLE,
  formatStudentXpDisplay,
  isPrimaireJeuxPath,
} from './primaireJeuxConfig';

test('isPrimaireJeuxPath matches exact route with trailing slashes, repeated slashes, and queries', () => {
  assert.equal(isPrimaireJeuxPath(PRIMAIRE_JEUX_PATH), true);
  assert.equal(isPrimaireJeuxPath('/robotix/primaire/jeux/'), true);
  assert.equal(isPrimaireJeuxPath('/robotix//primaire/jeux?from=home'), true);
  assert.equal(isPrimaireJeuxPath('/robotix/primaire/jeux#top'), true);
  assert.equal(isPrimaireJeuxPath('/ROBOTIX/PRIMAIRE/JEUX'), true);

  assert.equal(isPrimaireJeuxPath('/'), false);
  assert.equal(isPrimaireJeuxPath('/robotix/college/jeux'), false);
  assert.equal(isPrimaireJeuxPath('/robotix/primaire/jeux/1'), false);
  assert.equal(isPrimaireJeuxPath('/concours'), false);
});

test('PRIMAIRE_JEUX_CATEGORIES defines exactly 6 locked primary cards with empty placeholders', () => {
  assert.equal(PRIMAIRE_JEUX_TITLE, 'Jeux et défis informatiques');
  assert.equal(
    PRIMAIRE_JEUX_SUBTITLE,
    "Apprends l'informatique en jouant et relève des défis !"
  );
  assert.equal(PRIMAIRE_JEUX_CATEGORIES.length, 6);

  assert.deepEqual(
    PRIMAIRE_JEUX_CATEGORIES.map((c) => ({
      order: c.order,
      title: c.title,
      subtitle: c.subtitle,
      theme: c.theme,
    })),
    [
      {
        order: 1,
        title: "1 - Découvrir l'ordinateur",
        subtitle: 'Reconnaître les composants',
        theme: 'blue',
      },
      {
        order: 2,
        title: '2 - Quiz informatique',
        subtitle: 'Réponds aux questions',
        theme: 'green',
      },
      {
        order: 3,
        title: '3 - Défis Scratch',
        subtitle: 'Programme et crée',
        theme: 'orange',
      },
      {
        order: 4,
        title: '4 - Défis de robotique',
        subtitle: 'Programmer un robot',
        theme: 'violet',
      },
      {
        order: 5,
        title: '5 - Dactylographie',
        subtitle: 'Tape plus vite',
        theme: 'turquoise',
      },
      {
        order: 6,
        title: '6 - Logique et algorithmes',
        subtitle: 'Réfléchis et résous',
        theme: 'deep_violet',
      },
    ]
  );

  for (const card of PRIMAIRE_JEUX_CATEGORIES) {
    assert.equal(card.locked, true, `Card ${card.order} must start locked`);
    assert.equal(card.badgeLabel, PRIMAIRE_JEUX_LOCKED_BADGE);
    assert.equal(card.buttonLabel, PRIMAIRE_JEUX_LOCKED_BUTTON);
    assert.equal(card.contentPlaceholder, null, `Card ${card.order} must leave content empty`);
  }
});

test('formatStudentXpDisplay formats integer, decimal, and invalid values cleanly', () => {
  assert.equal(formatStudentXpDisplay(0), '0 XP');
  assert.equal(formatStudentXpDisplay(120), '120 XP');
  assert.equal(formatStudentXpDisplay(42.5), '42,5 XP');
  assert.equal(formatStudentXpDisplay(-10), '0 XP');
  assert.equal(formatStudentXpDisplay(Number.NaN), '0 XP');
});
