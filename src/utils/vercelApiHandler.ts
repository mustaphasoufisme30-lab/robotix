import type { ServerResponse } from 'node:http';
import {
  createGeminiRateLimiter,
  handleGeminiGenerate,
  type GeminiHandlerOptions,
  type VercelNodeRequest,
} from '../../api/gemini/generate';
import {
  createAssistantRateLimiter,
  handleAssistantChat,
  type AssistantHandlerOptions,
} from '../../api/assistant/chat';
import { createCsrfRateLimiter, handleAuthCsrf } from '../../api/auth/csrf';
import { createContactRateLimiter, handleContact } from '../../api/contact';
import {
  createPublicClassementRateLimiter,
  handlePublicClassement,
  type PublicClassementOptions,
} from '../../api/public/classement';
import {
  createStudentAuthRateLimiter,
  handleAdminRobotixResetCode,
  handleEleveLogin,
  handleEleveMesNotes,
  handleEleveSetCodeSecret,
  handleProfNotes,
  handleProfResetCode,
  type StudentGradesHandlerOptions,
} from './studentApiHandlers';

export type {
  AssistantHandlerOptions,
  GeminiHandlerOptions as ApiHandlerOptions,
  StudentGradesHandlerOptions,
  VercelNodeRequest,
};

export interface ApiRateLimiters {
  geminiProf: ReturnType<typeof createGeminiRateLimiter>;
  assistant: ReturnType<typeof createAssistantRateLimiter>;
  csrf: ReturnType<typeof createCsrfRateLimiter>;
  contact: ReturnType<typeof createContactRateLimiter>;
  publicClassement: ReturnType<typeof createPublicClassementRateLimiter>;
  studentAuth: ReturnType<typeof createStudentAuthRateLimiter>;
}

export function createIsolatedRateLimiters(): ApiRateLimiters {
  return {
    geminiProf: createGeminiRateLimiter(),
    assistant: createAssistantRateLimiter(),
    csrf: createCsrfRateLimiter(),
    contact: createContactRateLimiter(),
    publicClassement: createPublicClassementRateLimiter(),
    studentAuth: createStudentAuthRateLimiter(),
  };
}

export async function handleVercelApiRoute(
  canonicalPath: string,
  req: VercelNodeRequest,
  res: ServerResponse,
  options: GeminiHandlerOptions & {
    assistantOptions?: AssistantHandlerOptions;
    studentGradesOptions?: StudentGradesHandlerOptions;
    publicClassementOptions?: PublicClassementOptions;
  } = {},
  limiters: ApiRateLimiters = createIsolatedRateLimiters()
): Promise<void> {
  const rawUrl = String(req.url ?? '');
  const qIndex = rawUrl.indexOf('?');
  const querySuffix = qIndex !== -1 ? rawUrl.slice(qIndex) : '';
  req.url = `${canonicalPath}${querySuffix}`;

  const gradesOpts: StudentGradesHandlerOptions = {
    verifyTokenOptions: options.verifyTokenOptions,
    ...(options.studentGradesOptions ?? {}),
  };

  switch (canonicalPath) {
    case '/api/gemini/generate':
      await handleGeminiGenerate(req, res, options, limiters.geminiProf);
      return;
    case '/api/assistant/chat':
      await handleAssistantChat(req, res, limiters.assistant, options.assistantOptions);
      return;
    case '/api/auth/csrf':
      await handleAuthCsrf(req, res, limiters.csrf);
      return;
    case '/api/contact':
      await handleContact(req, res, limiters.contact);
      return;
    case '/api/public/classement':
      await handlePublicClassement(req, res, options.publicClassementOptions, limiters.publicClassement);
      return;
    case '/api/auth/eleve/login':
      await handleEleveLogin(req, res, gradesOpts, limiters.studentAuth);
      return;
    case '/api/auth/eleve/set-code-secret':
      await handleEleveSetCodeSecret(req, res, gradesOpts, limiters.studentAuth);
      return;
    case '/api/eleve/mes-notes':
      await handleEleveMesNotes(req, res, gradesOpts);
      return;
    case '/api/prof/notes':
      await handleProfNotes(req, res, gradesOpts);
      return;
    case '/api/prof/eleve/reset-code':
      await handleProfResetCode(req, res, gradesOpts);
      return;
    case '/api/admin/robotix/reset-code':
      await handleAdminRobotixResetCode(req, res, gradesOpts);
      return;
    default:
      if (!res.headersSent) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify({ ok: false, errorCode: 'ROUTE_NOT_FOUND', error: 'Route API introuvable.' }));
  }
}
