import { useState } from 'react';
import { Check, Copy, Play, RotateCcw, Save, Square, Upload } from 'lucide-react';
import type { AsebaProgramSpec } from '../data/roboticsCurriculum';
import { tokenizeAsebaLine, type AsebaTokenKind } from '../utils/asebaSyntax';

function tokenColorClass(kind: AsebaTokenKind): string {
  switch (kind) {
    case 'comment':
      return 'text-emerald-700 italic';
    case 'keyword':
      return 'text-blue-700 font-bold';
    case 'builtin':
      return 'text-violet-700 font-semibold';
    case 'number':
      return 'text-amber-700 font-semibold';
    case 'operator':
      return 'text-slate-600';
    default:
      return 'text-slate-900';
  }
}

export function AsebaStudioWindow({ program }: { program: AsebaProgramSpec }) {
  const [copied, setCopied] = useState(false);
  const lines = program.code.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(program.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-4">
      {/* Fenêtre réaliste du logiciel Aseba Studio */}
      <div
        dir="ltr"
        data-testid="aseba-studio-capture"
        className="rounded-2xl border border-slate-300 bg-white overflow-hidden shadow-[0_12px_30px_rgba(15,23,42,0.08)]"
      >
        {/* Barre de titre OS / Aseba Studio */}
        <div className="bg-[#1E293B] text-white px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            </span>
            <span className="text-xs font-extrabold tracking-tight truncate">
              Aseba Studio — thymio-II ({program.fileName})
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                <span>Copié</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copier le code</span>
              </>
            )}
          </button>
        </div>

        {/* Barre d'outils Aseba Studio */}
        <div className="bg-slate-100 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white">
              <Upload className="w-3 h-3" aria-hidden="true" />
              <span>Charger</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1665E8] text-white">
              <Play className="w-3 h-3" aria-hidden="true" />
              <span>Exécuter</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-700">
              <Square className="w-3 h-3 text-rose-600" aria-hidden="true" />
              <span>Arrêter</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-700">
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Réinitialiser</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-700">
              <Save className="w-3 h-3" aria-hidden="true" />
              <span>Enregistrer</span>
            </span>
          </div>

          <span className="text-[11px] font-semibold text-emerald-700">
            Nœud actif : thymio-II · USB connecté
          </span>
        </div>

        {/* Éditeur de code Aseba + Panneau Variables Thymio */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Colonne Code source Aseba */}
          <div className="lg:col-span-8 bg-[#FFFFFF] border-b lg:border-b-0 lg:border-r border-slate-200 overflow-x-auto">
            <div className="p-3 sm:p-4 font-mono text-xs sm:text-[13px] leading-6">
              {lines.map((line, idx) => {
                const tokens = tokenizeAsebaLine(line);
                return (
                  <div key={idx} className="flex items-start gap-3 hover:bg-blue-50/40 rounded px-1">
                    <span className="w-6 text-right select-none text-slate-400 tabular-nums shrink-0">
                      {idx + 1}
                    </span>
                    <pre className="whitespace-pre font-mono m-0">
                      {tokens.length === 0 ? (
                        <span> </span>
                      ) : (
                        tokens.map((tok, tIdx) => (
                          <span key={tIdx} className={tokenColorClass(tok.kind)}>
                            {tok.value}
                          </span>
                        ))
                      )}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Colonne Inspecteur de variables Aseba Studio */}
          <aside className="lg:col-span-4 bg-slate-50/90 p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <span className="text-xs font-extrabold text-slate-800">
                Variables (thymio-II)
              </span>
              {program.thymioLedColor && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                  <span
                    style={{ backgroundColor: program.thymioLedColor }}
                    className="w-3 h-3 rounded-full border border-slate-300"
                    aria-hidden="true"
                  />
                  <span>LED Thymio</span>
                </span>
              )}
            </div>

            <div className="space-y-2">
              {program.watchVars.map((v, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-white border border-slate-200 p-2.5 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className="font-bold text-violet-700 truncate">{v.name}</span>
                    <span className="font-extrabold text-[#1665E8] tabular-nums shrink-0">
                      {v.value}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{v.note}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>

        {/* Barre de statut en bas de la fenêtre Aseba Studio */}
        <div className="bg-slate-100 border-t border-slate-200 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 font-semibold">
          <span>Compilation réussie (0 erreur) · {lines.length} lignes</span>
          <span>Langage : Aseba AESL · Cible : Thymio II</span>
        </div>
      </div>

      {/* Décomposition pédagogique : Événements / Conditions / Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-blue-200/80 bg-[#EFF6FF] p-3.5 space-y-1.5">
          <p className="text-xs font-extrabold text-[#1E3A8A]">Événements (Déclencheurs)</p>
          <ul className="space-y-1 text-xs text-slate-700">
            {program.events.map((ev, i) => (
              <li key={i} className="font-mono text-[11px]">
                • {ev}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-[#FFF7ED] p-3.5 space-y-1.5">
          <p className="text-xs font-extrabold text-amber-900">Conditions (Tests)</p>
          <ul className="space-y-1 text-xs text-slate-700">
            {program.conditions.map((cond, i) => (
              <li key={i} className="font-mono text-[11px]">
                • {cond}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-emerald-200/80 bg-[#ECFDF5] p-3.5 space-y-1.5">
          <p className="text-xs font-extrabold text-emerald-900">Actions sur le robot</p>
          <ul className="space-y-1 text-xs text-slate-700">
            {program.actions.map((act, i) => (
              <li key={i}>• {act}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
