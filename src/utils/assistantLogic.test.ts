import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLessonsContextSummary,
  buildTutorSystemInstruction,
  parseInlineTokens,
  parseMessageSegments,
  parseTextBlocks,
  sanitizeChatMessages,
} from './assistantLogic';

test('sanitizeChatMessages filters invalid entries, trims content, and limits history', () => {
  const raw = [
    { role: 'system', content: 'should drop' },
    { role: 'user', content: '   ' },
    { role: 'user', content: '  Bonjour, c est quoi HTML ?  ' },
    { role: 'assistant', content: 'HTML sert à structurer une page web.' },
    null,
    42,
  ];
  const result = sanitizeChatMessages(raw);
  assert.deepEqual(result, [
    { role: 'user', content: 'Bonjour, c est quoi HTML ?' },
    { role: 'assistant', content: 'HTML sert à structurer une page web.' },
  ]);

  const longList = Array.from({ length: 24 }, (_, i) => ({
    role: i % 2 === 0 ? 'user' : 'assistant',
    content: `msg-${i}`,
  }));
  const trimmedList = sanitizeChatMessages(longList);
  assert.equal(trimmedList.length, 16);
  assert.equal(trimmedList[0].content, 'msg-8');
  assert.equal(trimmedList[15].content, 'msg-23');
});

test('buildLessonsContextSummary and buildTutorSystemInstruction target primary level pedagogy', () => {
  const summary = buildLessonsContextSummary([
    {
      titre: 'La souris',
      classe: 'CP',
      resume: 'Découverte du clic gauche et de la molette.',
    },
    {
      titre: 'Les boucles Scratch',
      classe: 'CM2',
    },
  ]);

  assert.ok(summary.includes('[CP] La souris'));
  assert.ok(summary.includes('clic gauche'));
  assert.ok(summary.includes('[CM2] Les boucles Scratch'));

  const instruction = buildTutorSystemInstruction({
    lang: 'fr',
    studentLevel: 'CM1',
    lessonsContext: summary,
  });

  assert.ok(instruction.includes('Informatique Primaire'));
  assert.ok(instruction.includes('niveau primaire'));
  assert.ok(!instruction.toLowerCase().includes('collège'));
  assert.ok(instruction.includes('HTML, CSS, Python'));
  assert.ok(instruction.includes('réfléchir avant de donner directement'));
  assert.ok(instruction.includes('[CP] La souris'));
});

test('parseMessageSegments splits markdown fenced code blocks cleanly from prose', () => {
  const sample = `Voici un exemple simple :\n\`\`\`python\nprint("Bonjour")\n\`\`\`\nEssaie de deviner ce qui s'affiche !`;
  const parts = parseMessageSegments(sample);
  assert.equal(parts.length, 3);
  assert.equal(parts[0].type, 'text');
  assert.ok(parts[0].content.includes('Voici un exemple'));
  assert.equal(parts[1].type, 'code');
  assert.equal(parts[1].lang, 'python');
  assert.equal(parts[1].content, 'print("Bonjour")');
  assert.equal(parts[2].type, 'text');
  assert.ok(parts[2].content.includes('Essaie de deviner'));
});

test('parseTextBlocks and parseInlineTokens parse headings, bullets, bold, code, and hr cleanly', () => {
  const blocks = parseTextBlocks(
    '### À quoi ça sert ?\n* Utilise **`répéter`** ici\n---\nBravo !'
  );
  assert.deepEqual(blocks, [
    { type: 'heading', content: 'À quoi ça sert ?' },
    { type: 'bullet', content: 'Utilise **`répéter`** ici' },
    { type: 'hr' },
    { type: 'paragraph', content: 'Bravo !' },
  ]);

  const tokens = parseInlineTokens('Utilise **boucle** et `print("ok")`');
  assert.deepEqual(tokens, [
    { type: 'text', content: 'Utilise ' },
    { type: 'bold', content: 'boucle' },
    { type: 'text', content: ' et ' },
    { type: 'code', content: 'print("ok")' },
  ]);
});

