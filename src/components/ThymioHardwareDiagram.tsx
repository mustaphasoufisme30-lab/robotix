import type { ThymioDiagramKind } from '../data/roboticsCurriculum';

export function ThymioHardwareDiagram({ kind }: { kind: ThymioDiagramKind }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox="0 0 640 220"
          role="img"
          aria-label={`Schéma explicatif Thymio : ${kind}`}
          className="w-full max-w-[640px] mx-auto h-auto block"
        >
          <rect x="2" y="2" width="636" height="216" rx="16" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />

          {kind === 'hardware_overview' && (
            <g>
              {/* Vue de dessus schématique du Thymio II */}
              <rect x="210" y="34" width="220" height="152" rx="34" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.5" />
              {/* Capteurs avant 0..4 */}
              {[245, 282, 320, 358, 395].map((cx, i) => (
                <g key={i}>
                  <circle cx={cx} cy="38" r="7" fill="#0F172A" />
                  <text x={cx} y="24" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1D4ED8">
                    [{i}]
                  </text>
                </g>
              ))}
              {/* Roues gauche et droite */}
              <rect x="198" y="80" width="12" height="62" rx="4" fill="#334155" />
              <rect x="430" y="80" width="12" height="62" rx="4" fill="#334155" />
              {/* Cercle LED & 5 boutons */}
              <circle cx="320" cy="110" r="46" fill="none" stroke="#38BDF8" strokeWidth="5" opacity="0.85" />
              <circle cx="320" cy="110" r="14" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
              <polygon points="320,76 312,88 328,88" fill="#0284C7" />
              <polygon points="320,144 312,132 328,132" fill="#0284C7" />
              <polygon points="286,110 298,102 298,118" fill="#0284C7" />
              <polygon points="354,110 342,102 342,118" fill="#0284C7" />
              {/* Labels */}
              <line x1="198" y1="110" x2="145" y2="110" stroke="#64748B" strokeWidth="1.5" strokeDasharray="3 3" />
              <text x="138" y="106" textAnchor="end" fontSize="12" fontWeight="700" fill="#0F172A">Moteur gauche</text>
              <text x="138" y="122" textAnchor="end" fontSize="10" fill="#64748B">motor.left.target</text>

              <line x1="442" y1="110" x2="495" y2="110" stroke="#64748B" strokeWidth="1.5" strokeDasharray="3 3" />
              <text x="502" y="106" textAnchor="start" fontSize="12" fontWeight="700" fill="#0F172A">Moteur droit</text>
              <text x="502" y="122" textAnchor="start" fontSize="10" fill="#64748B">motor.right.target</text>

              <text x="320" y="203" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">
                Capteurs arrière [5], [6] + 2 capteurs de sol dessous
              </text>
            </g>
          )}

          {kind === 'aseba_ide' && (
            <g>
              <rect x="30" y="22" width="580" height="176" rx="10" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
              <rect x="30" y="22" width="580" height="28" rx="10" fill="#1E293B" />
              <text x="48" y="40" fontSize="12" fontWeight="700" fill="#FFFFFF">Aseba Studio — thymio-II</text>
              <rect x="44" y="58" width="90" height="22" rx="6" fill="#16A34A" />
              <text x="89" y="73" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">Charger</text>
              <rect x="142" y="58" width="90" height="22" rx="6" fill="#2563EB" />
              <text x="187" y="73" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">Exécuter</text>
              <rect x="240" y="58" width="90" height="22" rx="6" fill="#DC2626" />
              <text x="285" y="73" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">Arrêter</text>
              <rect x="44" y="90" width="350" height="96" rx="8" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="58" y="112" fontSize="11" fontWeight="700" fill="#0F172A">1. Zone d’écriture du code Aseba</text>
              <text x="58" y="132" fontSize="11" fill="#2563EB" fontFamily="monospace">call leds.top(0, 32, 12)</text>
              <rect x="404" y="90" width="192" height="96" rx="8" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="416" y="112" fontSize="11" fontWeight="700" fill="#0F172A">2. Variables Thymio</text>
              <text x="416" y="132" fontSize="10" fill="#475569" fontFamily="monospace">prox.horizontal[2] = 0</text>
              <text x="416" y="150" fontSize="10" fill="#475569" fontFamily="monospace">motor.left.target = 0</text>
            </g>
          )}

          {kind === 'events_loop' && (
            <g>
              <rect x="40" y="34" width="170" height="150" rx="14" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="2" />
              <text x="125" y="60" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1E3A8A">1. Événement</text>
              <text x="125" y="92" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#1D4ED8">onevent button.center</text>
              <text x="125" y="114" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#1D4ED8">onevent prox</text>
              <text x="125" y="136" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#1D4ED8">onevent timer0</text>

              <polygon points="224,108 248,108 242,102 256,110 242,118 248,112 224,112" fill="#3B82F6" />

              <rect x="264" y="34" width="150" height="150" rx="14" fill="#FFF7ED" stroke="#F97316" strokeWidth="2" />
              <text x="339" y="60" textAnchor="middle" fontSize="13" fontWeight="800" fill="#9A3412">2. Condition</text>
              <text x="339" y="102" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#C2410C">if ... then</text>
              <text x="339" y="128" textAnchor="middle" fontSize="11" fill="#7C2D12">Vérifie la valeur</text>
              <text x="339" y="144" textAnchor="middle" fontSize="11" fill="#7C2D12">du capteur</text>

              <polygon points="424,108 448,108 442,102 456,110 442,118 448,112 424,112" fill="#10B981" />

              <rect x="464" y="34" width="136" height="150" rx="14" fill="#ECFDF5" stroke="#10B981" strokeWidth="2" />
              <text x="532" y="60" textAnchor="middle" fontSize="13" fontWeight="800" fill="#065F46">3. Action</text>
              <text x="532" y="100" textAnchor="middle" fontSize="11" fill="#047857">Allumer LED</text>
              <text x="532" y="122" textAnchor="middle" fontSize="11" fill="#047857">Piloter moteurs</text>
              <text x="532" y="144" textAnchor="middle" fontSize="11" fill="#047857">Jouer un son</text>
            </g>
          )}

          {kind === 'leds_rgb' && (
            <g>
              {[
                { x: 60, c: '#EF4444', label: 'Rouge', code: '(32, 0, 0)' },
                { x: 170, c: '#22C55E', label: 'Vert', code: '(0, 32, 0)' },
                { x: 280, c: '#3B82F6', label: 'Bleu', code: '(0, 0, 32)' },
                { x: 390, c: '#F97316', label: 'Orange', code: '(32, 16, 0)' },
                { x: 500, c: '#8B5CF6', label: 'Violet', code: '(24, 0, 32)' },
              ].map((item) => (
                <g key={item.label}>
                  <circle cx={item.x + 40} cy="88" r="34" fill={item.c} opacity="0.9" stroke="#0F172A" strokeWidth="1.5" />
                  <text x={item.x + 40} y="146" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0F172A">
                    {item.label}
                  </text>
                  <text x={item.x + 40} y="166" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#475569">
                    {item.code}
                  </text>
                </g>
              ))}
              <text x="320" y="198" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">
                call leds.top(Rouge, Vert, Bleu) — chaque canal varie de 0 à 32
              </text>
            </g>
          )}

          {kind === 'buttons_5' && (
            <g>
              <circle cx="320" cy="110" r="78" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
              <circle cx="320" cy="110" r="20" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2" />
              <text x="320" y="114" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1E3A8A">center</text>

              <polygon points="320,44 306,66 334,66" fill="#2563EB" />
              <text x="320" y="25" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1E3A8A">button.forward</text>

              <polygon points="320,176 306,154 334,154" fill="#2563EB" />
              <text x="320" y="204" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1E3A8A">button.backward</text>

              <polygon points="254,110 276,96 276,124" fill="#2563EB" />
              <text x="165" y="114" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1E3A8A">button.left</text>

              <polygon points="386,110 364,96 364,124" fill="#2563EB" />
              <text x="478" y="114" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1E3A8A">button.right</text>
            </g>
          )}

          {kind === 'prox_sensors' && (
            <g>
              <rect x="210" y="88" width="220" height="96" rx="28" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
              {[245, 282, 320, 358, 395].map((cx, i) => (
                <g key={i}>
                  <line x1={cx} y1="88" x2={cx + (i - 2) * 18} y2="34" stroke="#EF4444" strokeWidth="2" strokeDasharray="4 3" />
                  <circle cx={cx} cy="88" r="6" fill="#DC2626" />
                  <text x={cx + (i - 2) * 18} y="25" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991B1B">
                    [{i}]
                  </text>
                </g>
              ))}
              <text x="320" y="142" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0F172A">
                prox.horizontal[0..6]
              </text>
              <text x="320" y="162" textAnchor="middle" fontSize="11" fill="#475569">
                0 = voie libre  |  &gt; 1500 = obstacle détecté
              </text>
              <text x="120" y="142" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">Arrière [5]</text>
              <text x="520" y="142" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">Arrière [6]</text>
            </g>
          )}

          {(kind === 'motors_wheels' || kind === 'stop_front') && (
            <g>
              <rect x="65" y="42" width="150" height="136" rx="14" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.5" />
              <text x="140" y="68" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1E3A8A">Avancer droit</text>
              <text x="140" y="102" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#0F172A">left = 250</text>
              <text x="140" y="122" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#0F172A">right = 250</text>
              <text x="140" y="152" textAnchor="middle" fontSize="18" fill="#16A34A">↑ ↑</text>

              <rect x="245" y="42" width="150" height="136" rx="14" fill="#FFF7ED" stroke="#EA580C" strokeWidth="1.5" />
              <text x="320" y="68" textAnchor="middle" fontSize="13" fontWeight="800" fill="#9A3412">Pivoter droite</text>
              <text x="320" y="102" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#0F172A">left = 200</text>
              <text x="320" y="122" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#0F172A">right = -200</text>
              <text x="320" y="152" textAnchor="middle" fontSize="18" fill="#EA580C">↑ ↓</text>

              <rect x="425" y="42" width="150" height="136" rx="14" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.5" />
              <text x="500" y="68" textAnchor="middle" fontSize="13" fontWeight="800" fill="#991B1B">Arrêt / Timer</text>
              <text x="500" y="102" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#0F172A">left = 0</text>
              <text x="500" y="122" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#0F172A">right = 0</text>
              <text x="500" y="152" textAnchor="middle" fontSize="14" fontWeight="700" fill="#DC2626">STOP</text>
            </g>
          )}

          {(kind === 'obstacle_avoidance' || kind === 'behaviors') && (
            <g>
              <rect x="380" y="54" width="76" height="110" rx="8" fill="#FEE2E2" stroke="#DC2626" strokeWidth="2" />
              <text x="418" y="114" textAnchor="middle" fontSize="12" fontWeight="800" fill="#991B1B">Obstacle</text>
              <rect x="110" y="76" width="90" height="68" rx="16" fill="#DCFCE7" stroke="#16A34A" strokeWidth="2" />
              <text x="155" y="114" textAnchor="middle" fontSize="12" fontWeight="800" fill="#166534">Thymio</text>
              <path d="M206 110 L290 110 L290 54 L520 54" fill="none" stroke="#EA580C" strokeWidth="3" strokeDasharray="6 4" />
              <polygon points="520,54 508,48 508,60" fill="#EA580C" />
              <text x="340" y="38" textAnchor="middle" fontSize="12" fontWeight="700" fill="#C2410C">
                Détection &gt; 1500 → Esquive automatique à gauche ou droite
              </text>
            </g>
          )}

          {kind === 'if_else_flow' && (
            <g>
              <rect x="44" y="76" width="164" height="68" rx="12" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2" />
              <text x="126" y="106" textAnchor="middle" fontSize="12" fontWeight="800" fill="#1E3A8A">if condition then</text>
              <text x="126" y="126" textAnchor="middle" fontSize="11" fill="#3B82F6">Test vrai ou faux ?</text>

              <line x1="208" y1="95" x2="290" y2="62" stroke="#16A34A" strokeWidth="2" />
              <rect x="290" y="32" width="290" height="58" rx="12" fill="#ECFDF5" stroke="#16A34A" strokeWidth="2" />
              <text x="435" y="56" textAnchor="middle" fontSize="12" fontWeight="800" fill="#166534">OUI → Exécute bloc THEN</text>
              <text x="435" y="74" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#15803D">call leds.top(32, 0, 0)</text>

              <line x1="208" y1="125" x2="290" y2="158" stroke="#EA580C" strokeWidth="2" />
              <rect x="290" y="128" width="290" height="58" rx="12" fill="#FFF7ED" stroke="#EA580C" strokeWidth="2" />
              <text x="435" y="152" textAnchor="middle" fontSize="12" fontWeight="800" fill="#9A3412">NON → Exécute bloc ELSE ... end</text>
              <text x="435" y="170" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#C2410C">call leds.top(0, 32, 0)</text>
            </g>
          )}

          {kind === 'line_follower' && (
            <g>
              <path d="M70 155 Q 210 35, 340 120 T 575 75" fill="none" stroke="#0F172A" strokeWidth="18" strokeLinecap="round" />
              <rect x="258" y="84" width="84" height="62" rx="14" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.5" />
              <circle cx="284" cy="115" r="7" fill="#0F172A" />
              <circle cx="316" cy="115" r="7" fill="#0F172A" />
              <text x="320" y="196" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A">
                prox.ground.delta[0] (gauche) et [1] (droite) &lt; 350 sur la ligne noire
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
