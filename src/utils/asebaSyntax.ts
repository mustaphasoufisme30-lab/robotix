export type AsebaTokenKind =
  | 'comment'
  | 'keyword'
  | 'builtin'
  | 'number'
  | 'operator'
  | 'text';

export interface AsebaToken {
  kind: AsebaTokenKind;
  value: string;
}

const ASEBA_KEYWORDS = new Set([
  'var',
  'onevent',
  'if',
  'then',
  'elseif',
  'else',
  'end',
  'when',
  'do',
  'for',
  'in',
  'step',
  'while',
  'sub',
  'call',
  'callsub',
  'and',
  'or',
  'not',
  'abs',
  'return',
]);

const ASEBA_BUILTINS_PREFIXES = [
  'motor.',
  'prox.',
  'leds.',
  'button.',
  'sound.',
  'timer.',
  'acc',
  'temperature',
  'mic.',
  'rc5.',
  'math.',
  'event.',
];

const TOKEN_SPLIT_RE = /(#.*$|\b[a-zA-Z_][a-zA-Z0-9_.]*\b|-?\b\d+\b|[=<>!+\-*/%:[\](),]+|\s+)/;

export function tokenizeAsebaLine(line: string): AsebaToken[] {
  const commentIdx = line.indexOf('#');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens: AsebaToken[] = [];
  if (codePart.length > 0) {
    const parts = codePart.split(TOKEN_SPLIT_RE).filter((p) => p.length > 0);
    for (const part of parts) {
      if (/^\s+$/.test(part)) {
        tokens.push({ kind: 'text', value: part });
      } else if (/^-?\d+$/.test(part)) {
        tokens.push({ kind: 'number', value: part });
      } else if (ASEBA_KEYWORDS.has(part)) {
        tokens.push({ kind: 'keyword', value: part });
      } else if (
        ASEBA_BUILTINS_PREFIXES.some((prefix) =>
          prefix.endsWith('.') ? part.startsWith(prefix) : part === prefix
        )
      ) {
        tokens.push({ kind: 'builtin', value: part });
      } else if (/^[=<>!+\-*/%:[\](),]+$/.test(part)) {
        tokens.push({ kind: 'operator', value: part });
      } else {
        tokens.push({ kind: 'text', value: part });
      }
    }
  }

  if (commentPart.length > 0) {
    tokens.push({ kind: 'comment', value: commentPart });
  }

  return tokens;
}

export interface AsebaValidationResult {
  valid: boolean;
  errors: string[];
  events: string[];
}

const VALID_THYMIO_ONEVENTS = new Set([
  'buttons',
  'button.forward',
  'button.backward',
  'button.left',
  'button.right',
  'button.center',
  'prox',
  'prox.comm',
  'tap',
  'acc',
  'mic',
  'sound.finished',
  'temperature',
  'rc5',
  'motor',
  'timer0',
  'timer1',
]);

/**
 * Vérifie localement qu'un programme Aseba pour Thymio II respecte les règles réelles :
 * - pas d'accolades C/JS ni de point-virgule
 * - blocs `if/when/for/while` fermés par `end`
 * - `onevent` reconnus par le micrologiciel Thymio II
 * - valeurs `leds.top` / `leds.circle` / `leds.bottom.*` dans 0..32
 */
export function validateThymioAsebaCode(code: string): AsebaValidationResult {
  const errors: string[] = [];
  const events: string[] = [];
  const lines = code.split('\n');
  let blockDepth = 0;

  lines.forEach((rawLine, index) => {
    const lineNo = index + 1;
    const commentIdx = rawLine.indexOf('#');
    const stripped = (commentIdx >= 0 ? rawLine.slice(0, commentIdx) : rawLine).trim();
    if (!stripped) return;

    if (/[{}]/.test(stripped)) {
      errors.push(`Ligne ${lineNo}: les accolades ne font pas partie de la syntaxe Aseba.`);
    }
    if (stripped.endsWith(';')) {
      errors.push(`Ligne ${lineNo}: pas de point-virgule en fin de ligne en Aseba.`);
    }

    const oneventMatch = stripped.match(/^onevent\s+([a-zA-Z0-9_.]+)$/);
    if (oneventMatch) {
      const ev = oneventMatch[1];
      events.push(ev);
      if (!VALID_THYMIO_ONEVENTS.has(ev)) {
        errors.push(`Ligne ${lineNo}: événement Thymio inconnu « ${ev} ».`);
      }
    }

    if (/^(if|when|for|while)\b/.test(stripped)) {
      blockDepth += 1;
    }
    if (/^end\b/.test(stripped)) {
      blockDepth -= 1;
      if (blockDepth < 0) {
        errors.push(`Ligne ${lineNo}: mot-clé 'end' sans bloc ouvert correspondant.`);
      }
    }

    const ledMatch = stripped.match(
      /^call\s+leds\.(?:top|bottom\.left|bottom\.right)\(\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*\)$/
    );
    if (ledMatch) {
      for (const valStr of [ledMatch[1], ledMatch[2], ledMatch[3]]) {
        const val = Number(valStr);
        if (val < 0 || val > 32) {
          errors.push(`Ligne ${lineNo}: intensité LED Thymio (${val}) doit être entre 0 et 32.`);
        }
      }
    }
  });

  if (blockDepth !== 0) {
    errors.push(`Bloc(s) if/when/for/while non fermé(s) par 'end' (solde=${blockDepth}).`);
  }

  return {
    valid: errors.length === 0,
    errors,
    events,
  };
}
