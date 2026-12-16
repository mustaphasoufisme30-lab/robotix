import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Clock,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import type {
  AiQuotaConfig,
  Lesson,
  NiveauClasse,
  Student,
  StudentAiQuota,
} from '../types';
import { CLASSES } from '../utils/robotixLogic';
import { useLanguage } from '../context/LanguageContext';
import {
  parseInlineTokens,
  parseMessageSegments,
  parseTextBlocks,
  type AssistantChatMessage,
} from '../utils/assistantLogic';
import {
  buildLocalQuotaStorageKey,
  computeAiQuotaStatus,
  getCasablancaDateKey,
  getQuotaProgressPercent,
  mergeAiQuotaWithLocal,
  readLocalAiQuotaEntry,
  setLocalAiQuotaRemaining,
} from '../utils/aiQuotaLogic';

interface AiAssistantViewProps {
  student?: Student | null;
  isProfMode?: boolean;
  aiQuotaConfig?: AiQuotaConfig;
  studentAiQuotas?: StudentAiQuota[];
  onRecordAiUsage?: (student: Student, used: number, nowIso: string) => Promise<void>;
  lessons: Lesson[];
  onBackHome?: () => void;
}

function renderInlineContent(text: string, isUser: boolean) {
  const tokens = parseInlineTokens(text);
  return tokens.map((token, idx) => {
    if (token.type === 'bold') {
      return (
        <strong key={idx} className={isUser ? 'font-extrabold text-white' : 'font-extrabold text-[#102A63]'}>
          {token.content}
        </strong>
      );
    }
    if (token.type === 'code') {
      return (
        <code
          key={idx}
          dir="ltr"
          className={
            isUser
              ? 'px-1.5 py-0.5 rounded bg-white/20 font-mono text-xs text-white'
              : 'px-1.5 py-0.5 rounded bg-blue-50 border border-blue-100 font-mono text-xs text-[#155EEF]'
          }
        >
          {token.content}
        </code>
      );
    }
    return <span key={idx}>{token.content}</span>;
  });
}

export function AiAssistantView({
  student,
  isProfMode = false,
  aiQuotaConfig,
  studentAiQuotas = [],
  onRecordAiUsage,
  lessons,
  onBackHome,
}: AiAssistantViewProps) {
  const { lang, t } = useLanguage();
  const [selectedLevel, setSelectedLevel] = useState<string>(
    student?.classe ?? 'Primaire (CP - 6ème)'
  );
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quotaTick, setQuotaTick] = useState(0);
  const [headerImgErr, setHeaderImgErr] = useState(false);
  const [dateKey, setDateKey] = useState<string>(() => getCasablancaDateKey());
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const storageKey = useMemo(
    () => buildLocalQuotaStorageKey(student),
    [student?.nom, student?.prenom, dateKey]
  );

  const syncLocalQuota = () => {
    const currentDateKey = getCasablancaDateKey();
    setDateKey((prev) => (prev === currentDateKey ? prev : currentDateKey));
    setQuotaTick((n) => n + 1);
  };

  useEffect(() => {
    syncLocalQuota();
  }, [student?.id, student?.nom, student?.prenom]);

  useEffect(() => {
    const onStorageOrFocus = () => syncLocalQuota();
    window.addEventListener('focus', onStorageOrFocus);
    window.addEventListener('storage', onStorageOrFocus);
    const intervalId = window.setInterval(syncLocalQuota, 30_000);
    return () => {
      window.removeEventListener('focus', onStorageOrFocus);
      window.removeEventListener('storage', onStorageOrFocus);
      window.clearInterval(intervalId);
    };
  }, [student?.id, student?.nom, student?.prenom]);

  const firestoreQuotaRecord = useMemo(() => {
    if (!student?.id) return null;
    return (
      studentAiQuotas.find((q) => q.studentId === student.id || q.id === student.id) ?? null
    );
  }, [studentAiQuotas, student?.id]);

  const quotaStatus = useMemo(() => {
    const now = new Date();
    const firestoreStatus = computeAiQuotaStatus(firestoreQuotaRecord, aiQuotaConfig, now);
    const localEntry = readLocalAiQuotaEntry(student, now, firestoreStatus.limit);
    return mergeAiQuotaWithLocal(firestoreStatus, localEntry);
  }, [firestoreQuotaRecord, aiQuotaConfig, student?.id, student?.nom, student?.prenom, dateKey, quotaTick]);

  const progressPercent = getQuotaProgressPercent(quotaStatus);
  const isQuotaBlocked = !isProfMode && quotaStatus.isExhausted;

  useEffect(() => {
    if (student?.classe) {
      setSelectedLevel(student.classe);
    }
  }, [student?.classe]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const lessonsPayload = lessons
    .filter((l) => l.statut === 'publie' && !l.masquee)
    .slice(0, 24)
    .map((l) => ({
      titre: l.titre,
      classe: l.classe,
      resume: l.resume || l.contenu,
    }));

  const sendQuestion = async (rawText: string) => {
    const text = rawText.trim();
    const checkNow = new Date();
    const freshFirestore = computeAiQuotaStatus(firestoreQuotaRecord, aiQuotaConfig, checkNow);
    const freshLocal = readLocalAiQuotaEntry(student, checkNow, freshFirestore.limit);
    const freshStatus = mergeAiQuotaWithLocal(freshFirestore, freshLocal);
    const blockedNow = !isProfMode && freshStatus.isExhausted;
    if (!text || loading || blockedNow) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const previousMessages = messages;
    const nextMessages: AssistantChatMessage[] = [
      ...previousMessages,
      { role: 'user', content: text },
    ];
    setMessages(nextMessages);
    setInput('');
    setErrorMsg(null);
    setLoading(true);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          messages: nextMessages,
          lang,
          studentLevel: selectedLevel,
          lessons: lessonsPayload,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (controller.signal.aborted) return;

      if (!response.ok || !data.reply) {
        // Ne pas perdre la question et ne pas décrémenter le quota en cas d'erreur technique
        setMessages(previousMessages);
        setInput(text);
        setErrorMsg(
          data.error ||
            "Impossible de contacter l'assistant IA pour le moment. Aucun crédit n'a été consommé."
        );
        return;
      }

      if (!isProfMode) {
        const answerNow = new Date();
        const latestFirestore = computeAiQuotaStatus(firestoreQuotaRecord, aiQuotaConfig, answerNow);
        const latestLocal = readLocalAiQuotaEntry(student, answerNow, latestFirestore.limit);
        const latestMerged = mergeAiQuotaWithLocal(latestFirestore, latestLocal);
        const nextUsed = latestMerged.used + 1;
        const nextRemaining = Math.max(0, latestMerged.limit - nextUsed);
        setLocalAiQuotaRemaining(student, nextRemaining, answerNow, latestMerged.limit);
        setQuotaTick((n) => n + 1);
        if (student?.id && onRecordAiUsage) {
          void onRecordAiUsage(student, nextUsed, answerNow.toISOString());
        }
      }

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply!.trim() },
      ]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setMessages(previousMessages);
      setInput(text);
      setErrorMsg(
        "Erreur réseau lors de l'envoi de ta question à l'assistant IA. Aucun crédit n'a été consommé."
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(input);
    }
  };

  const handleNewConversation = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setMessages([]);
    setErrorMsg(null);
    setInput('');
  };

  const starters = [t.aiStarter1, t.aiStarter2, t.aiStarter3, t.aiStarter4];

  const barToneClass = isQuotaBlocked
    ? 'bg-rose-500'
    : quotaStatus.remaining <= 2
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const cardToneClass = isQuotaBlocked
    ? 'bg-rose-50/90 border-rose-200'
    : quotaStatus.remaining <= 2
      ? 'bg-amber-50/80 border-amber-200'
      : 'bg-white border-slate-200/90';

  return (
    <div className="max-w-5xl mx-auto w-full flex flex-col gap-4">
      {/* En-tête de l'espace Assistant IA (sans carte, avec photo et titre agrandi) */}
      <section className="px-1 pt-1 pb-1 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-[#EEF4FF] hover:border-blue-200 text-xs font-extrabold text-[#102A63] hover:text-[#155EEF] transition-colors inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.portalBackHome}</span>
            </button>
          )}
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-violet-50 border border-violet-200/90 shadow-sm flex items-center justify-center shrink-0">
            {!headerImgErr ? (
              <img
                src="/src/assets/images/ai-robot.webp"
                alt={t.aiTitle}
                referrerPolicy="no-referrer"
                onError={() => setHeaderImgErr(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <Bot className="w-8 h-8 sm:w-10 sm:h-10 text-violet-600" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-extrabold text-[#102A63] tracking-tight leading-tight">
              {t.aiTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-snug mt-1">{t.aiSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!student && (
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <span className="sr-only">{t.aiLevelLabel}</span>
              <select
                aria-label={t.aiLevelLabel}
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-bold text-[#102A63] focus:border-[#155EEF] outline-none"
              >
                <option value="Primaire (CP - 6ème)">Primaire (CP - 6ème)</option>
                {CLASSES.map((c: NiveauClasse) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={handleNewConversation}
            className="px-3.5 py-2 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-extrabold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.aiNewConversation}</span>
          </button>
        </div>
      </section>

      {/* Compteur journalier et barre de progression au-dessus de la zone de discussion */}
      <section
        data-testid="ai-quota-banner"
        data-storage-key={storageKey}
        className={`rounded-[20px] border p-4 shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition-colors ${cardToneClass}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              data-testid="ai-quota-counter-text"
              className={`font-display text-sm sm:text-base font-extrabold tabular-nums ${
                isQuotaBlocked
                  ? 'text-rose-800'
                  : quotaStatus.remaining <= 2
                    ? 'text-amber-900'
                    : 'text-[#102A63]'
              }`}
            >
              {t.aiQuotaAvailable(quotaStatus.remaining, quotaStatus.limit)}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.aiQuotaResetInfo}</span>
          </span>
        </div>

        <div
          role="progressbar"
          aria-label={t.aiQuotaAvailable(quotaStatus.remaining, quotaStatus.limit)}
          aria-valuemin={0}
          aria-valuemax={quotaStatus.limit}
          aria-valuenow={quotaStatus.remaining}
          data-testid="ai-quota-progressbar"
          className="w-full h-2.5 rounded-full bg-slate-200/80 overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${barToneClass}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {isQuotaBlocked && (
          <div
            role="alert"
            data-testid="ai-quota-exhausted-alert"
            className="mt-3 rounded-xl bg-white/90 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-rose-800 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t.aiQuotaExhausted(quotaStatus.limit)}</span>
          </div>
        )}
      </section>

      {/* Fenêtre de discussion moderne de type ChatGPT */}
      <section className="bg-white rounded-[22px] border border-slate-200/90 shadow-[0_8px_28px_rgba(15,23,42,0.05)] flex flex-col overflow-hidden">
        <div
          ref={scrollRef}
          aria-live="polite"
          className="p-4 sm:p-6 space-y-4 overflow-y-auto min-h-[360px] max-h-[60vh]"
        >
          {messages.length === 0 ? (
            <div className="py-4 sm:py-6 flex flex-col items-center text-center max-w-xl mx-auto space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#EEF4FF] to-violet-50 border border-blue-100 text-[#155EEF] flex items-center justify-center">
                <Sparkles className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-extrabold text-[#102A63]">
                  {t.aiWelcomeHeading}
                </h2>
                <p className="text-sm text-slate-500">{t.aiWelcomeHint}</p>
              </div>

              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-start">
                {starters.map((starter, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={loading || isQuotaBlocked}
                    onClick={() => void sendQuestion(starter)}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-[#F7F9FC] hover:bg-[#EEF4FF] hover:border-blue-300 disabled:opacity-50 disabled:pointer-events-none text-xs sm:text-sm font-semibold text-[#102A63] transition-colors text-start"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const segments = parseMessageSegments(msg.content);
              return (
                <div
                  key={idx}
                  className={`flex items-start gap-2.5 sm:gap-3 ${
                    isUser ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isUser
                        ? 'bg-[#155EEF] text-white'
                        : 'bg-violet-50 border border-violet-200 text-violet-600'
                    }`}
                  >
                    {isUser ? (
                      <UserIcon className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Bot className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>

                  <div
                    dir="auto"
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                      isUser
                        ? 'bg-[#155EEF] text-white'
                        : 'bg-[#F7F9FC] border border-slate-200/90 text-slate-800'
                    }`}
                  >
                    {segments.map((seg, sIdx) =>
                      seg.type === 'code' ? (
                        <pre
                          key={sIdx}
                          dir="ltr"
                          className="rounded-xl bg-slate-900 text-slate-100 p-3 overflow-x-auto font-mono text-xs leading-relaxed"
                        >
                          {seg.lang && (
                            <span className="block text-[10px] text-sky-300 mb-1 uppercase">
                              {seg.lang}
                            </span>
                          )}
                          <code>{seg.content}</code>
                        </pre>
                      ) : (
                        <div key={sIdx} className="space-y-1.5">
                          {parseTextBlocks(seg.content).map((block, bIdx) => {
                            if (block.type === 'hr') {
                              return <hr key={bIdx} className="border-slate-200 my-2" />;
                            }
                            if (block.type === 'heading') {
                              return (
                                <h4
                                  key={bIdx}
                                  className={
                                    isUser
                                      ? 'font-display font-extrabold text-sm text-white pt-1'
                                      : 'font-display font-extrabold text-sm text-[#102A63] pt-1'
                                  }
                                >
                                  {renderInlineContent(block.content, isUser)}
                                </h4>
                              );
                            }
                            if (block.type === 'bullet') {
                              return (
                                <div key={bIdx} className="flex items-start gap-2 ps-1">
                                  <span
                                    aria-hidden="true"
                                    className={isUser ? 'text-white/80' : 'text-[#155EEF] font-bold'}
                                  >
                                    •
                                  </span>
                                  <span className="flex-1 break-words">
                                    {renderInlineContent(block.content, isUser)}
                                  </span>
                                </div>
                              );
                            }
                            return (
                              <p key={bIdx} className="break-words">
                                {renderInlineContent(block.content, isUser)}
                              </p>
                            );
                          })}
                        </div>
                      )
                    )}
                  </div>
                </div>
              );
            })
          )}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="rounded-2xl bg-[#F7F9FC] border border-slate-200/90 px-4 py-3 text-sm text-slate-600 inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#155EEF]" aria-hidden="true" />
                <span>{t.aiThinking}</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs sm:text-sm font-semibold text-rose-700"
            >
              ⚠️ {errorMsg}
            </div>
          )}
        </div>

        {/* Zone de saisie + Bouton d'envoi */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-slate-200/90 bg-[#F7F9FC]/70"
        >
          <div className="flex items-end gap-2.5">
            <label htmlFor="ai-assistant-input" className="sr-only">
              {t.aiInputPlaceholder}
            </label>
            <textarea
              id="ai-assistant-input"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isQuotaBlocked ? t.aiQuotaExhausted(quotaStatus.limit) : t.aiInputPlaceholder
              }
              disabled={loading || isQuotaBlocked}
              className="flex-1 min-w-0 resize-none px-4 py-2.5 rounded-2xl border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 focus:border-[#155EEF] focus:ring-2 focus:ring-blue-100 outline-none text-sm text-slate-900"
            />
            <button
              type="submit"
              data-testid="ai-send-btn"
              disabled={loading || !input.trim() || isQuotaBlocked}
              aria-label={t.aiSendBtn}
              className="h-11 px-4 sm:px-5 rounded-2xl bg-[#155EEF] hover:bg-[#114ED2] disabled:opacity-50 disabled:pointer-events-none text-white text-sm font-extrabold transition-colors inline-flex items-center justify-center gap-2 shrink-0"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{t.aiSendBtn}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
