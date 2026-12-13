import type { ScratchIllustrationId } from '../data/scratchCurriculum';

export function ScratchModuleIllustration({
  illustrationId,
}: {
  illustrationId: ScratchIllustrationId;
}) {
  switch (illustrationId) {
    case 'interface':
      return (
        <svg viewBox="0 0 640 240" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Schéma des 4 zones de l'interface Scratch">
          <rect width="640" height="240" fill="#F8FAFC" rx="14" />
          {/* Barre du haut */}
          <rect x="0" y="0" width="640" height="32" fill="#4D97FF" />
          <text x="18" y="21" fill="#FFFFFF" fontSize="13" fontWeight="800" fontFamily="sans-serif">SCRATCH · Interface de programmation</text>
          {/* Zone 1 : Palette */}
          <rect x="14" y="44" width="142" height="182" rx="10" fill="#FFFFFF" stroke="#CBD5E1" />
          <text x="26" y="64" fill="#0F172A" fontSize="11" fontWeight="800" fontFamily="sans-serif">1. Palette des blocs</text>
          <rect x="26" y="76" width="118" height="20" rx="6" fill="#4C97FF" />
          <rect x="26" y="102" width="118" height="20" rx="6" fill="#9966FF" />
          <rect x="26" y="128" width="118" height="20" rx="6" fill="#FFBF00" />
          <rect x="26" y="154" width="118" height="20" rx="6" fill="#FFAB19" />
          <rect x="26" y="180" width="118" height="20" rx="6" fill="#5CB1D6" />
          {/* Zone 2 : Scripts */}
          <rect x="168" y="44" width="234" height="182" rx="10" fill="#FFFFFF" stroke="#CBD5E1" />
          <text x="182" y="64" fill="#0F172A" fontSize="11" fontWeight="800" fontFamily="sans-serif">2. Zone des scripts (code)</text>
          <rect x="188" y="84" width="160" height="24" rx="7" fill="#FFBF00" />
          <text x="198" y="100" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">quand drapeau cliqué</text>
          <rect x="188" y="110" width="150" height="24" rx="7" fill="#9966FF" />
          <text x="198" y="126" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">dire Bonjour !</text>
          <rect x="188" y="136" width="138" height="24" rx="7" fill="#4C97FF" />
          <text x="198" y="152" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">avancer de 50 pas</text>
          {/* Zone 3 : Scène */}
          <rect x="414" y="44" width="212" height="118" rx="10" fill="#EFF6FF" stroke="#93C5FD" />
          <text x="426" y="62" fill="#1E3A8A" fontSize="11" fontWeight="800" fontFamily="sans-serif">3. Scène (résultat)</text>
          <circle cx="520" cy="112" r="24" fill="#FF9F1C" stroke="#C25E00" strokeWidth="2" />
          <polygon points="502,94 508,78 518,90" fill="#FF8C1A" stroke="#C25E00" strokeWidth="1.5" />
          <polygon points="538,94 532,78 522,90" fill="#FF8C1A" stroke="#C25E00" strokeWidth="1.5" />
          <circle cx="513" cy="108" r="3" fill="#0F172A" />
          <circle cx="527" cy="108" r="3" fill="#0F172A" />
          {/* Zone 4 : Lutins */}
          <rect x="414" y="170" width="212" height="56" rx="10" fill="#FFFFFF" stroke="#CBD5E1" />
          <text x="426" y="190" fill="#0F172A" fontSize="11" fontWeight="800" fontFamily="sans-serif">4. Lutins & Arrière-plans</text>
          <rect x="426" y="198" width="60" height="20" rx="5" fill="#DBEAFE" />
          <text x="436" y="212" fill="#1D4ED8" fontSize="10" fontWeight="700" fontFamily="sans-serif">Lutin 1</text>
          <rect x="494" y="198" width="76" height="20" rx="5" fill="#EDE9FE" />
          <text x="502" y="212" fill="#6D28D9" fontSize="10" fontWeight="700" fontFamily="sans-serif">Décor</text>
        </svg>
      );

    case 'coordinates':
      return (
        <svg viewBox="0 0 640 240" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Repère des coordonnées X et Y de la scène Scratch">
          <rect width="640" height="240" fill="#F8FAFC" rx="14" />
          <rect x="130" y="20" width="380" height="200" rx="12" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
          {/* Axes */}
          <line x1="145" y1="120" x2="495" y2="120" stroke="#2563EB" strokeWidth="2.5" />
          <line x1="320" y1="30" x2="320" y2="210" stroke="#EF4444" strokeWidth="2.5" />
          {/* Labels */}
          <rect x="284" y="24" width="72" height="20" rx="6" fill="#FEE2E2" />
          <text x="320" y="38" textAnchor="middle" fill="#B91C1C" fontSize="11" fontWeight="800" fontFamily="sans-serif">Y = +180</text>
          <rect x="284" y="194" width="72" height="20" rx="6" fill="#FEE2E2" />
          <text x="320" y="208" textAnchor="middle" fill="#B91C1C" fontSize="11" fontWeight="800" fontFamily="sans-serif">Y = -180</text>
          <rect x="142" y="109" width="66" height="22" rx="6" fill="#DBEAFE" />
          <text x="175" y="124" textAnchor="middle" fill="#1D4ED8" fontSize="11" fontWeight="800" fontFamily="sans-serif">X = -240</text>
          <rect x="432" y="109" width="66" height="22" rx="6" fill="#DBEAFE" />
          <text x="465" y="124" textAnchor="middle" fill="#1D4ED8" fontSize="11" fontWeight="800" fontFamily="sans-serif">X = +240</text>
          {/* Point centre */}
          <circle cx="320" cy="120" r="6" fill="#0F172A" />
          <rect x="330" y="96" width="90" height="20" rx="6" fill="#FEF3C7" stroke="#F59E0B" />
          <text x="375" y="110" textAnchor="middle" fill="#92400E" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">Centre (0, 0)</text>
        </svg>
      );

    case 'costumes':
      return (
        <svg viewBox="0 0 640 220" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Costumes successifs, arrière-plan et bulle de dialogue">
          <rect width="640" height="220" fill="#F5F3FF" rx="14" />
          <rect x="26" y="34" width="160" height="152" rx="14" fill="#FFFFFF" stroke="#C4B5FD" strokeWidth="2" />
          <text x="106" y="58" textAnchor="middle" fill="#6D28D9" fontSize="12" fontWeight="800" fontFamily="sans-serif">Costume 1 (jambe A)</text>
          <circle cx="106" cy="112" r="24" fill="#FF9F1C" />
          <line x1="98" y1="136" x2="88" y2="164" stroke="#C25E00" strokeWidth="4" strokeLinecap="round" />
          <line x1="114" y1="136" x2="122" y2="164" stroke="#C25E00" strokeWidth="4" strokeLinecap="round" />

          <path d="M200 110 H246" stroke="#7C3AED" strokeWidth="3" strokeDasharray="5 4" />
          <polygon points="244,104 256,110 244,116" fill="#7C3AED" />

          <rect x="270" y="34" width="160" height="152" rx="14" fill="#FFFFFF" stroke="#C4B5FD" strokeWidth="2" />
          <text x="350" y="58" textAnchor="middle" fill="#6D28D9" fontSize="12" fontWeight="800" fontFamily="sans-serif">Costume 2 (jambe B)</text>
          <circle cx="350" cy="112" r="24" fill="#FF9F1C" />
          <line x1="342" y1="136" x2="354" y2="164" stroke="#C25E00" strokeWidth="4" strokeLinecap="round" />
          <line x1="358" y1="136" x2="342" y2="164" stroke="#C25E00" strokeWidth="4" strokeLinecap="round" />

          <rect x="458" y="34" width="156" height="152" rx="14" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
          <rect x="476" y="52" width="120" height="44" rx="12" fill="#FFFFFF" stroke="#6D28D9" strokeWidth="2" />
          <text x="536" y="79" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800" fontFamily="sans-serif">« Bonjour ! »</text>
          <text x="536" y="138" textAnchor="middle" fill="#1E3A8A" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">Arrière-plan : École</text>
        </svg>
      );

    case 'events':
      return (
        <svg viewBox="0 0 640 220" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Déclencheurs d'événements et synchronisation audio">
          <rect width="640" height="220" fill="#FFFBEB" rx="14" />
          <rect x="24" y="36" width="180" height="148" rx="14" fill="#FFFFFF" stroke="#FDE68A" strokeWidth="2" />
          <rect x="40" y="56" width="148" height="30" rx="8" fill="#FFBF00" />
          <text x="114" y="76" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800" fontFamily="sans-serif">Drapeau vert cliqué</text>
          <text x="114" y="122" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="700" fontFamily="sans-serif">Lance tout le projet</text>

          <rect x="230" y="36" width="180" height="148" rx="14" fill="#FFFFFF" stroke="#FDE68A" strokeWidth="2" />
          <rect x="246" y="56" width="148" height="30" rx="8" fill="#FFBF00" />
          <text x="320" y="76" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800" fontFamily="sans-serif">Touche [espace] pressée</text>
          <rect x="260" y="102" width="120" height="26" rx="7" fill="#CF63CF" />
          <text x="320" y="119" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="sans-serif">jouer le son Pop</text>

          <rect x="436" y="36" width="180" height="148" rx="14" fill="#FFFFFF" stroke="#FDE68A" strokeWidth="2" />
          <rect x="452" y="56" width="148" height="30" rx="8" fill="#FFBF00" />
          <text x="526" y="76" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800" fontFamily="sans-serif">Quand lutin cliqué</text>
          <rect x="466" y="102" width="120" height="26" rx="7" fill="#4C97FF" />
          <text x="526" y="119" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="sans-serif">Sauter + Miaou</text>
        </svg>
      );

    case 'loops':
      return (
        <svg viewBox="0 0 640 220" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Boucle finie répéter N fois et boucle infinie">
          <rect width="640" height="220" fill="#FFF7ED" rx="14" />
          <rect x="30" y="28" width="272" height="164" rx="14" fill="#FFFFFF" stroke="#FDBA74" strokeWidth="2" />
          <text x="166" y="54" textAnchor="middle" fill="#9A3412" fontSize="13" fontWeight="800" fontFamily="sans-serif">Boucle finie : répéter (4) fois</text>
          <rect x="64" y="72" width="204" height="26" rx="7" fill="#FFAB19" />
          <text x="78" y="89" fill="#FFFFFF" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">répéter 4 fois</text>
          <rect x="86" y="102" width="170" height="24" rx="6" fill="#4C97FF" />
          <text x="98" y="118" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="sans-serif">avancer + tourner 90°</text>
          <text x="166" y="164" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="700" fontFamily="sans-serif">S’arrête après 4 tours</text>

          <rect x="338" y="28" width="272" height="164" rx="14" fill="#FFFFFF" stroke="#FDBA74" strokeWidth="2" />
          <text x="474" y="54" textAnchor="middle" fill="#9A3412" fontSize="13" fontWeight="800" fontFamily="sans-serif">Boucle infinie</text>
          <rect x="372" y="72" width="204" height="26" rx="7" fill="#FFAB19" />
          <text x="386" y="89" fill="#FFFFFF" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">répéter indéfiniment</text>
          <rect x="394" y="102" width="170" height="24" rx="6" fill="#9966FF" />
          <text x="406" y="118" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="sans-serif">costume suivant + marcher</text>
          <text x="474" y="164" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="700" fontFamily="sans-serif">Continue tout le jeu</text>
        </svg>
      );

    case 'conditions':
      return (
        <svg viewBox="0 0 640 230" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Organigramme Si alors sinon">
          <rect width="640" height="230" fill="#F0FDF4" rx="14" />
          <polygon points="320,24 440,68 320,112 200,68" fill="#59C059" stroke="#389438" strokeWidth="2" />
          <text x="320" y="72" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="800" fontFamily="sans-serif">Score &gt; 10 ?</text>
          <line x1="200" y1="68" x2="130" y2="128" stroke="#16A34A" strokeWidth="3" />
          <line x1="440" y1="68" x2="510" y2="128" stroke="#DC2626" strokeWidth="3" />
          <rect x="44" y="132" width="180" height="62" rx="12" fill="#FFFFFF" stroke="#16A34A" strokeWidth="2" />
          <text x="134" y="156" textAnchor="middle" fill="#15803D" fontSize="12" fontWeight="800" fontFamily="sans-serif">OUI (ALORS)</text>
          <text x="134" y="177" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Dire « Bravo ! »</text>
          <rect x="416" y="132" width="180" height="62" rx="12" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2" />
          <text x="506" y="156" textAnchor="middle" fill="#B91C1C" fontSize="12" fontWeight="800" fontFamily="sans-serif">NON (SINON)</text>
          <text x="506" y="177" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Dire « Continue ! »</text>
        </svg>
      );

    case 'variables':
      return (
        <svg viewBox="0 0 640 220" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Compteurs Score et Vies en Scratch">
          <rect width="640" height="220" fill="#FFF7ED" rx="14" />
          <rect x="48" y="42" width="240" height="58" rx="12" fill="#E2E8F0" stroke="#CBD5E1" />
          <text x="72" y="76" fill="#0F172A" fontSize="15" fontWeight="800" fontFamily="sans-serif">score</text>
          <rect x="190" y="54" width="80" height="34" rx="10" fill="#FF8C1A" />
          <text x="230" y="76" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="800" fontFamily="monospace">12</text>

          <rect x="352" y="42" width="240" height="58" rx="12" fill="#E2E8F0" stroke="#CBD5E1" />
          <text x="376" y="76" fill="#0F172A" fontSize="15" fontWeight="800" fontFamily="sans-serif">vies</text>
          <rect x="494" y="54" width="80" height="34" rx="10" fill="#FF8C1A" />
          <text x="534" y="76" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="800" fontFamily="monospace">3</text>

          <rect x="48" y="126" width="240" height="54" rx="12" fill="#FFFFFF" stroke="#FDBA74" />
          <text x="168" y="150" textAnchor="middle" fill="#C2410C" fontSize="12" fontWeight="800" fontFamily="sans-serif">mettre score à 0</text>
          <text x="168" y="168" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600" fontFamily="sans-serif">Réinitialise en début de jeu</text>

          <rect x="352" y="126" width="240" height="54" rx="12" fill="#FFFFFF" stroke="#FDBA74" />
          <text x="472" y="150" textAnchor="middle" fill="#C2410C" fontSize="12" fontWeight="800" fontFamily="sans-serif">ajouter 1 / -1 à variable</text>
          <text x="472" y="168" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600" fontFamily="sans-serif">Modifie pendant la partie</text>
        </svg>
      );

    case 'sensors':
      return (
        <svg viewBox="0 0 640 220" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Les 4 capteurs principaux en Scratch">
          <rect width="640" height="220" fill="#ECFEFF" rx="14" />
          <rect x="28" y="32" width="136" height="156" rx="12" fill="#FFFFFF" stroke="#67E8F9" strokeWidth="2" />
          <rect x="42" y="50" width="108" height="28" rx="14" fill="#5CB1D6" />
          <text x="96" y="68" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">touche Lutin ?</text>
          <text x="96" y="120" textAnchor="middle" fill="#0E7490" fontSize="11" fontWeight="700" fontFamily="sans-serif">Collision entre</text>
          <text x="96" y="136" textAnchor="middle" fill="#0E7490" fontSize="11" fontWeight="700" fontFamily="sans-serif">personnages</text>

          <rect x="178" y="32" width="136" height="156" rx="12" fill="#FFFFFF" stroke="#67E8F9" strokeWidth="2" />
          <rect x="192" y="50" width="108" height="28" rx="14" fill="#5CB1D6" />
          <text x="246" y="68" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">couleur touchée ?</text>
          <rect x="224" y="102" width="44" height="24" rx="6" fill="#EF4444" />
          <text x="246" y="148" textAnchor="middle" fill="#0E7490" fontSize="11" fontWeight="700" fontFamily="sans-serif">Murs & zones</text>

          <rect x="328" y="32" width="136" height="156" rx="12" fill="#FFFFFF" stroke="#67E8F9" strokeWidth="2" />
          <rect x="342" y="50" width="108" height="28" rx="14" fill="#5CB1D6" />
          <text x="396" y="68" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">touche pressée ?</text>
          <text x="396" y="120" textAnchor="middle" fill="#0E7490" fontSize="11" fontWeight="700" fontFamily="sans-serif">Flèches clavier</text>
          <text x="396" y="136" textAnchor="middle" fill="#0E7490" fontSize="11" fontWeight="700" fontFamily="sans-serif">ultra fluides</text>

          <rect x="478" y="32" width="136" height="156" rx="12" fill="#FFFFFF" stroke="#67E8F9" strokeWidth="2" />
          <rect x="492" y="50" width="108" height="28" rx="14" fill="#5CB1D6" />
          <text x="546" y="68" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">souris x / y</text>
          <text x="546" y="120" textAnchor="middle" fill="#0E7490" fontSize="11" fontWeight="700" fontFamily="sans-serif">Suivre le curseur</text>
          <text x="546" y="136" textAnchor="middle" fill="#0E7490" fontSize="11" fontWeight="700" fontFamily="sans-serif">sur la scène</text>
        </svg>
      );

    case 'lists_messages':
      return (
        <svg viewBox="0 0 640 220" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Listes d'objets et envoi de messages entre lutins">
          <rect width="640" height="220" fill="#FFF7ED" rx="14" />
          <rect x="28" y="30" width="180" height="160" rx="14" fill="#FFFFFF" stroke="#FDBA74" strokeWidth="2" />
          <text x="118" y="56" textAnchor="middle" fill="#C2410C" fontSize="12.5" fontWeight="800" fontFamily="sans-serif">Liste : sac</text>
          <rect x="48" y="72" width="140" height="28" rx="6" fill="#FF661A" />
          <text x="64" y="90" fill="#FFFFFF" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">1. Étoile d’or</text>
          <rect x="48" y="108" width="140" height="28" rx="6" fill="#FF661A" />
          <text x="64" y="126" fill="#FFFFFF" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">2. Clé bleue</text>
          <rect x="48" y="144" width="140" height="28" rx="6" fill="#FF661A" />
          <text x="64" y="162" fill="#FFFFFF" fontSize="11.5" fontWeight="700" fontFamily="sans-serif">3. Bouclier</text>

          <rect x="242" y="48" width="160" height="124" rx="14" fill="#FFFFFF" stroke="#FDE68A" strokeWidth="2" />
          <text x="322" y="76" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800" fontFamily="sans-serif">Lutin A (Émetteur)</text>
          <rect x="256" y="96" width="132" height="30" rx="8" fill="#FFBF00" />
          <text x="322" y="115" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800" fontFamily="sans-serif">envoyer [go]</text>

          <path d="M406 111 H446" stroke="#D97706" strokeWidth="3" />
          <polygon points="444,105 456,111 444,117" fill="#D97706" />

          <rect x="458" y="48" width="156" height="124" rx="14" fill="#FFFFFF" stroke="#FDE68A" strokeWidth="2" />
          <text x="536" y="76" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="800" fontFamily="sans-serif">Lutin B (Récepteur)</text>
          <rect x="470" y="96" width="132" height="30" rx="8" fill="#FFBF00" />
          <text x="536" y="115" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800" fontFamily="sans-serif">quand je reçois [go]</text>
        </svg>
      );

    case 'projects':
      return (
        <svg viewBox="0 0 640 220" className="w-full h-auto rounded-2xl border border-slate-200 bg-white" role="img" aria-label="Architecture d'un jeu Scratch complet">
          <rect width="640" height="220" fill="#EFF6FF" rx="14" />
          <rect x="26" y="44" width="176" height="132" rx="14" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
          <text x="114" y="72" textAnchor="middle" fill="#1D4ED8" fontSize="12.5" fontWeight="800" fontFamily="sans-serif">1. Initialisation</text>
          <text x="114" y="98" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Score = 0, Vies = 3</text>
          <text x="114" y="118" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Position de départ</text>
          <text x="114" y="138" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Décor du niveau 1</text>

          <path d="M208 110 H232" stroke="#2563EB" strokeWidth="3" />

          <rect x="234" y="44" width="176" height="132" rx="14" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
          <text x="322" y="72" textAnchor="middle" fill="#1D4ED8" fontSize="12.5" fontWeight="800" fontFamily="sans-serif">2. Boucle de jeu</text>
          <text x="322" y="98" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Déplacements clavier</text>
          <text x="322" y="118" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Capteurs & collisions</text>
          <text x="322" y="138" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Points & sons</text>

          <path d="M416 110 H440" stroke="#2563EB" strokeWidth="3" />

          <rect x="442" y="44" width="172" height="132" rx="14" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
          <text x="528" y="72" textAnchor="middle" fill="#1D4ED8" fontSize="12.5" fontWeight="800" fontFamily="sans-serif">3. Fin de partie</text>
          <text x="528" y="98" textAnchor="middle" fill="#15803D" fontSize="11" fontWeight="700" fontFamily="sans-serif">Victoire si objectif OK</text>
          <text x="528" y="118" textAnchor="middle" fill="#DC2626" fontSize="11" fontWeight="700" fontFamily="sans-serif">Game Over si vies = 0</text>
          <text x="528" y="138" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="600" fontFamily="sans-serif">Stopper tout</text>
        </svg>
      );
  }
}
