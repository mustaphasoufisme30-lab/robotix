export type ChatRole = 'user' | 'assistant';

export interface AssistantChatMessage {
  role: ChatRole;
  content: string;
}

export interface AssistantLessonContextItem {
  titre: string;
  classe: string;
  resume?: string;
}

export interface MessageSegment {
  type: 'text' | 'code';
  lang?: string;
  content: string;
}

const MAX_HISTORY_MESSAGES = 16;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_LESSONS_IN_CONTEXT = 24;

export function sanitizeChatMessages(raw: unknown): AssistantChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: AssistantChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const roleRaw = (item as { role?: unknown }).role;
    const contentRaw = (item as { content?: unknown }).content;
    if (roleRaw !== 'user' && roleRaw !== 'assistant') continue;
    if (typeof contentRaw !== 'string') continue;
    const trimmed = contentRaw.trim();
    if (!trimmed) continue;
    cleaned.push({
      role: roleRaw,
      content: trimmed.slice(0, MAX_MESSAGE_LENGTH),
    });
  }
  return cleaned.slice(-MAX_HISTORY_MESSAGES);
}

export function buildLessonsContextSummary(
  lessons: AssistantLessonContextItem[]
): string {
  if (!Array.isArray(lessons) || lessons.length === 0) {
    return 'Aucune leçon publiée spécifique transmise pour le moment.';
  }
  return lessons
    .slice(0, MAX_LESSONS_IN_CONTEXT)
    .map((l, idx) => {
      const title = String(l.titre ?? '').trim();
      const classe = String(l.classe ?? '').trim();
      const resumeSnippet = String(l.resume ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);
      if (!title) return '';
      return resumeSnippet
        ? `${idx + 1}. [${classe || 'Primaire'}] ${title} — Résumé : ${resumeSnippet}`
        : `${idx + 1}. [${classe || 'Primaire'}] ${title}`;
    })
    .filter(Boolean)
    .join('\n');
}

export function buildTutorSystemInstruction(options: {
  lang?: string;
  studentLevel?: string;
  lessonsContext?: string;
}): string {
  const lang = options.lang === 'ar' || options.lang === 'en' ? options.lang : 'fr';
  const level = String(options.studentLevel || 'Primaire (CP à 6ème)').trim();
  const lessonsBlock = String(options.lessonsContext || '').trim();

  const languageDirective =
    lang === 'ar'
      ? "L'élève utilise actuellement l'interface en arabe (si sa question est en français ou en arabe, réponds dans sa langue avec des phrases simples et claires)."
      : lang === 'en'
        ? "The student is viewing the interface in English; reply in clear primary-level English if they write in English, or in simple French if they write in French."
        : "Réponds toujours en français simple, chaleureux et bienveillant (sauf si l'élève te demande explicitement une traduction).";

  return [
    `Tu es l'Assistant IA éducatif de la plateforme « Informatique Primaire » (ROBOTIX).`,
    `Public cible : élèves du niveau primaire (${level}, du CP à la 6ème).`,
    languageDirective,
    ``,
    `Règles pédagogiques obligatoires :`,
    `1. Explique les notions informatiques (ordinateur, souris, clavier, fichiers, algorithmique, Scratch, robotique, HTML, CSS, Python et bases du numérique) avec des mots simples et des phrases courtes.`,
    `2. Donne toujours des exemples concrets et faciles à comprendre pour un élève du primaire.`,
    `3. Encourage l'élève à réfléchir avant de donner directement la réponse complète : pose d'abord une petite question guide ou donne un indice, puis accompagne-le vers la solution.`,
    `4. Quand l'élève demande de corriger du code (Scratch, HTML, CSS ou Python), repère l'erreur avec bienveillance et explique la correction étape par étape.`,
    `5. Quand l'élève demande un entraînement, propose un court exercice adapté à son niveau (${level}) et invite-le à proposer sa réponse.`,
    `6. Appuie-toi sur les leçons disponibles sur la plateforme ci-dessous lorsque la question porte sur le cours.`,
    `7. Reste strictement dans un cadre scolaire éducatif bienveillant et adapté aux enfants.`,
    ``,
    `Leçons disponibles sur la plateforme :`,
    lessonsBlock || 'Aucune leçon spécifique fournie.',
  ].join('\n');
}

export function parseMessageSegments(content: string): MessageSegment[] {
  const text = String(content ?? '');
  if (!text) return [];
  const segments: MessageSegment[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const before = text.slice(lastIndex, match.index);
      if (before.trim()) {
        segments.push({ type: 'text', content: before.trim() });
      }
    }
    segments.push({
      type: 'code',
      lang: (match[1] || '').trim() || undefined,
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    const rest = text.slice(lastIndex);
    if (rest.trim()) {
      segments.push({ type: 'text', content: rest.trim() });
    }
  }

  return segments.length > 0 ? segments : [{ type: 'text', content: text }];
}

export interface InlineToken {
  type: 'text' | 'bold' | 'code';
  content: string;
}

export function parseInlineTokens(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', content: line.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'bold', content: raw.slice(2, -2) });
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', content: raw.slice(1, -1) });
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'text', content: line.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ type: 'text', content: line }];
}

export type AssistantTextBlock =
  | { type: 'heading'; content: string }
  | { type: 'bullet'; content: string }
  | { type: 'hr' }
  | { type: 'paragraph'; content: string };

export function parseTextBlocks(text: string): AssistantTextBlock[] {
  const lines = text.split(/\r?\n/);
  const blocks: AssistantTextBlock[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (/^-{3,}$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', content: headingMatch[1].trim() });
      continue;
    }

    const bulletMatch = trimmed.match(/^(?:[-*•]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      blocks.push({ type: 'bullet', content: bulletMatch[1].trim() });
      continue;
    }

    blocks.push({ type: 'paragraph', content: trimmed });
  }

  return blocks;
}

