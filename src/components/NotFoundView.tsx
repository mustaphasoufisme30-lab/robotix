import { ArrowLeft, Compass } from 'lucide-react';
import type { PublicRouteId } from '../utils/seoConfig';

interface NotFoundViewProps {
  onNavigateRoute: (routeId: PublicRouteId) => void;
}

export function NotFoundView({ onNavigateRoute }: NotFoundViewProps) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EAF2FF] via-[#F5F8FF] to-[#EAF2FF] flex items-center justify-center p-6">
      <main className="max-w-xl w-full bg-white rounded-[28px] border border-blue-100 shadow-[0_18px_40px_rgba(15,43,98,0.08)] p-8 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1665E8] mx-auto flex items-center justify-center">
          <Compass className="w-8 h-8" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#1665E8]">
            Erreur 404
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D2D6B]">
            Page introuvable sur ROBOTIX
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            L’adresse demandée n’existe pas ou a été déplacée. Retrouve nos cours Scratch, exercices corrigés et cours de robotique Thymio depuis les liens ci-dessous.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => onNavigateRoute('home')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1A73F8] to-[#0D56D9] text-white text-sm font-extrabold shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Accueil ROBOTIX</span>
          </button>
          <a
            href="/formation-scratch"
            onClick={(e) => {
              e.preventDefault();
              onNavigateRoute('formation_scratch');
            }}
            className="px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-xs font-bold text-[#0D2D6B]"
          >
            Formation Scratch
          </a>
          <a
            href="/robotique-thymio"
            onClick={(e) => {
              e.preventDefault();
              onNavigateRoute('robotique_thymio');
            }}
            className="px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-xs font-bold text-[#0D2D6B]"
          >
            Robotique Thymio
          </a>
        </div>
      </main>
    </div>
  );
}
