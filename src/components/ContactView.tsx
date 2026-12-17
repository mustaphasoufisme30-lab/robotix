import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  Mail,
  MapPin,
  MessageSquare,
  Send,
  User,
} from 'lucide-react';
import type { School } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface ContactViewProps {
  school: School | null;
  onBackHome: () => void;
}

export function ContactView({ school, onBackHome }: ContactViewProps) {
  const { lang, t } = useLanguage();
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [sujet, setSujet] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [formLoadedAtMs] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const copy =
    lang === 'ar'
      ? {
          badge: 'تواصل تربوي',
          h1: 'تواصل مع فريق روبوتيكس',
          subtitle:
            'هل لديك سؤال حول تعلم سكراتش، برمجة روبوت ثيميو، أو منصة التربية الرقمية بمدرسة جل الأمل؟ أرسل رسالتك مباشرة.',
          infoTitle: 'معلومات المؤسسة',
          schoolLabel: 'المؤسسة',
          teacherLabel: 'المشرف التربوي',
          countryLabel: 'الموقع',
          countryVal: 'المغرب — التعليم الابتدائي والإعدادي',
          formTitle: 'أرسل رسالة',
          nameLabel: 'الاسم الكامل',
          emailLabel: 'البريد الإلكتروني',
          subjectLabel: 'الموضوع',
          msgLabel: 'الرسالة',
          sendBtn: 'إرسال الرسالة',
          sending: 'جارٍ الإرسال…',
        }
      : lang === 'en'
        ? {
            badge: 'Educational Contact',
            h1: 'Contact the ROBOTIX Team',
            subtitle:
              'Questions about Scratch courses, Thymio robotics, or digital education at Jall Al Amal School? Send us a message directly.',
            infoTitle: 'School Information',
            schoolLabel: 'School',
            teacherLabel: 'Teacher & Lead',
            countryLabel: 'Location',
            countryVal: 'Morocco — Primary & Middle School Computing',
            formTitle: 'Send a Message',
            nameLabel: 'Full Name',
            emailLabel: 'Email Address',
            subjectLabel: 'Subject',
            msgLabel: 'Message',
            sendBtn: 'Send Message',
            sending: 'Sending…',
          }
        : {
            badge: 'Contact pédagogique',
            h1: 'Contacter l’équipe ROBOTIX',
            subtitle:
              "Une question sur nos cours Scratch pour débutants, les exercices Scratch corrigés, la programmation robot Thymio ou l'éducation numérique au Maroc ?",
            infoTitle: 'Informations de l’établissement',
            schoolLabel: 'Établissement',
            teacherLabel: 'Professeur responsable',
            countryLabel: 'Localisation',
            countryVal: 'Maroc — Informatique & Robotique éducative',
            formTitle: 'Envoyer un message',
            nameLabel: 'Nom complet',
            emailLabel: 'Adresse e-mail',
            subjectLabel: 'Sujet',
            msgLabel: 'Message',
            sendBtn: 'Envoyer le message',
            sending: 'Envoi en cours…',
          };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' });
      const csrfData = (await csrfRes.json().catch(() => ({}))) as { csrfToken?: string };

      const res = await fetch('/api/contact', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfData.csrfToken ? { 'x-csrf-token': csrfData.csrfToken } : {}),
        },
        body: JSON.stringify({
          nom,
          email,
          sujet,
          message,
          website: honeypot,
          formLoadedAtMs,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'Impossible d’envoyer le message pour le moment.',
        });
      } else {
        setFeedback({
          type: 'success',
          text: data.message || 'Votre message a bien été envoyé.',
        });
        setNom('');
        setEmail('');
        setSujet('');
        setMessage('');
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Erreur réseau lors de l’envoi du message.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EAF2FF] via-[#F5F8FF] to-[#EAF2FF] flex flex-col">
      <div className="pt-2.5 sm:pt-3.5 px-3 sm:px-6">
        <header className="max-w-[1220px] mx-auto bg-white/95 backdrop-blur-md rounded-2xl border border-blue-100/90 shadow-[0_8px_24px_rgba(15,43,98,0.06)]">
          <div className="px-3.5 sm:px-6 h-14 sm:h-[68px] flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] hover:bg-[#EEF4FF] hover:border-blue-200 text-xs sm:text-sm font-extrabold text-[#0D2D6B] hover:text-[#1665E8] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180 shrink-0" aria-hidden="true" />
                <span>{t.portalBackHome}</span>
              </button>

              <div className="hidden sm:flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2B85FF] to-[#0D56D9] text-white flex items-center justify-center shadow-xs shrink-0">
                  <Mail className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-display text-sm sm:text-base font-extrabold text-[#0D2D6B] whitespace-nowrap truncate">
                  {copy.badge}
                </span>
              </div>
            </div>

            <LanguageSwitcher variant="portal" order={['fr', 'en', 'ar']} />
          </div>
        </header>
      </div>

      <main className="flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 pt-5 sm:pt-7 pb-10 space-y-6">
        <section className="rounded-[26px] bg-gradient-to-r from-[#0F5CE2] via-[#1C74F4] to-[#2991FC] text-white p-6 sm:p-8 shadow-[0_18px_40px_rgba(22,101,232,0.22)]">
          <div className="max-w-3xl space-y-2.5">
            <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-blue-100">
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.badge}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
              {copy.h1}
            </h1>
            <p className="text-sm sm:text-base text-blue-50/95 leading-relaxed">{copy.subtitle}</p>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-5 bg-white rounded-[24px] border border-slate-200/90 p-6 shadow-xs space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#0D2D6B]">{copy.infoTitle}</h2>

            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F7F9FC] border border-slate-200/80">
                <GraduationCap className="w-5 h-5 text-[#1665E8] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-bold text-[#0D2D6B]">{copy.schoolLabel}</h3>
                  <p className="text-slate-600">{school?.nomEcole || t.portalFooterSchool}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F7F9FC] border border-slate-200/80">
                <User className="w-5 h-5 text-[#1665E8] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-bold text-[#0D2D6B]">{copy.teacherLabel}</h3>
                  <p className="text-slate-600">Prof. Mahfoud Mustapha</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F7F9FC] border border-slate-200/80">
                <MapPin className="w-5 h-5 text-[#1665E8] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-bold text-[#0D2D6B]">{copy.countryLabel}</h3>
                  <p className="text-slate-600">{copy.countryVal}</p>
                </div>
              </div>
            </div>
          </aside>

          <div className="lg:col-span-7 bg-white rounded-[24px] border border-slate-200/90 p-6 shadow-xs space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#0D2D6B]">{copy.formTitle}</h2>

            {feedback && (
              <div
                role="status"
                className={`rounded-2xl border p-4 text-sm font-semibold flex items-center gap-2.5 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div aria-hidden="true" className="sr-only">
                <label htmlFor="contact-website">Site web</label>
                <input
                  id="contact-website"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-nom" className="block text-sm font-bold text-slate-700 mb-1.5">
                    {copy.nameLabel}
                  </label>
                  <input
                    id="contact-nom"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-[#F7F9FC] focus:bg-white focus:border-[#1665E8] focus:ring-2 focus:ring-blue-100 outline-none text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-sm font-bold text-slate-700 mb-1.5">
                    {copy.emailLabel}
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={180}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-[#F7F9FC] focus:bg-white focus:border-[#1665E8] focus:ring-2 focus:ring-blue-100 outline-none text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-sujet" className="block text-sm font-bold text-slate-700 mb-1.5">
                  {copy.subjectLabel}
                </label>
                <input
                  id="contact-sujet"
                  type="text"
                  required
                  minLength={3}
                  maxLength={150}
                  value={sujet}
                  onChange={(e) => setSujet(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-[#F7F9FC] focus:bg-white focus:border-[#1665E8] focus:ring-2 focus:ring-blue-100 outline-none text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-sm font-bold text-slate-700 mb-1.5">
                  {copy.msgLabel}
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-[#F7F9FC] focus:bg-white focus:border-[#1665E8] focus:ring-2 focus:ring-blue-100 outline-none text-slate-900 resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#1A73F8] to-[#0D56D9] hover:from-[#1262DF] hover:to-[#0A47B8] text-white text-sm font-extrabold shadow-sm disabled:opacity-60 transition-all"
              >
                <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{submitting ? copy.sending : copy.sendBtn}</span>
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
