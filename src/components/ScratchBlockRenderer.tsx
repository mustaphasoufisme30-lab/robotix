import { CornerDownLeft, Flag, RotateCcw } from 'lucide-react';
import {
  SCRATCH_PALETTE,
  collectScriptCategories,
  type ScratchBlockNode,
  type ScratchCategory,
  type ScratchSegment,
} from '../utils/scratchBlocks';

interface ScratchBlockRendererProps {
  scripts: ScratchBlockNode[][];
  showLegend?: boolean;
  compact?: boolean;
}

function renderSegment(seg: ScratchSegment, index: number, parentCat: ScratchCategory) {
  const palette = SCRATCH_PALETTE[parentCat];

  switch (seg.kind) {
    case 'text':
      return (
        <span key={index} className="font-bold tracking-[0.01em] whitespace-nowrap">
          {seg.value}
        </span>
      );

    case 'flag':
      return (
        <span
          key={index}
          aria-label="drapeau vert"
          className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-white/95 shadow-2xs"
        >
          <Flag className="w-3.5 h-3.5 text-[#389438] fill-[#4CBF56]" aria-hidden="true" />
        </span>
      );

    case 'number':
      return (
        <span
          key={index}
          className="inline-flex items-center justify-center min-w-[26px] px-2 py-0.5 rounded-full bg-white text-slate-900 font-mono text-[11px] font-extrabold shadow-inner border border-black/15 whitespace-nowrap"
        >
          {seg.value}
        </span>
      );

    case 'string':
      return (
        <span
          key={index}
          className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white text-slate-900 text-[11px] font-bold shadow-inner border border-black/15 max-w-[220px] truncate"
        >
          {seg.value}
        </span>
      );

    case 'dropdown':
      return (
        <span
          key={index}
          style={{ backgroundColor: palette.dropdownFill, borderColor: palette.stroke }}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold text-white shadow-2xs whitespace-nowrap"
        >
          <span>{seg.value}</span>
          <span aria-hidden="true" className="text-[9px] opacity-90">
            ▾
          </span>
        </span>
      );

    case 'color':
      return (
        <span
          key={index}
          aria-label={`couleur ${seg.hex}`}
          style={{ backgroundColor: seg.hex }}
          className="inline-block w-5 h-4 rounded-sm border-2 border-white shadow-2xs shrink-0"
        />
      );

    case 'boolean': {
      const bPalette = SCRATCH_PALETTE[seg.category];
      return (
        <span
          key={index}
          style={{
            backgroundColor: bPalette.fill,
            borderColor: bPalette.stroke,
          }}
          className="inline-flex flex-wrap items-center gap-1 px-2.5 py-0.5 rounded-full border-2 text-[11px] font-bold text-white shadow-2xs [clip-path:polygon(8px_0%,calc(100%-8px)_0%,100%_50%,calc(100%-8px)_100%,8px_100%,0%_50%)]"
        >
          {seg.segments.map((childSeg, childIdx) =>
            renderSegment(childSeg, childIdx, seg.category)
          )}
        </span>
      );
    }

    case 'reporter': {
      const rPalette = SCRATCH_PALETTE[seg.category];
      return (
        <span
          key={index}
          style={{
            backgroundColor: rPalette.fill,
            borderColor: rPalette.stroke,
          }}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold text-white shadow-2xs whitespace-nowrap"
        >
          {seg.segments.map((childSeg, childIdx) =>
            renderSegment(childSeg, childIdx, seg.category)
          )}
        </span>
      );
    }
  }
}

function ScratchBlockItem({
  block,
  compact = false,
}: {
  block: ScratchBlockNode;
  compact?: boolean;
}) {
  const palette = SCRATCH_PALETTE[block.category];
  const padClass = compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs';

  if (block.shape === 'c_block' || block.shape === 'c_else') {
    const isForever =
      block.segments.length === 1 &&
      block.segments[0].kind === 'text' &&
      block.segments[0].value.toLowerCase().includes('indéfiniment');

    return (
      <div className="inline-flex flex-col items-start max-w-full">
        {/* En-tête du bloc C */}
        <div
          style={{ backgroundColor: palette.fill, borderColor: palette.stroke }}
          className={`relative rounded-t-lg rounded-br-lg border text-white flex flex-wrap items-center gap-1.5 shadow-2xs ${padClass}`}
        >
          {block.segments.map((seg, i) => renderSegment(seg, i, block.category))}
        </div>

        {/* Corps imbriqué avec barre verticale gauche Scratch */}
        <div className="flex items-stretch w-full">
          <div
            aria-hidden="true"
            style={{ backgroundColor: palette.fill, borderColor: palette.stroke }}
            className="w-3.5 border-x shrink-0"
          />
          <div className="flex flex-col items-start py-1 ps-0.5 gap-0.5 min-w-[160px] flex-1">
            {(block.children ?? []).map((child, idx) => (
              <ScratchBlockItem key={idx} block={child} compact={compact} />
            ))}
          </div>
        </div>

        {/* Branche Sinon optionnelle */}
        {block.shape === 'c_else' && (
          <>
            <div
              style={{ backgroundColor: palette.fill, borderColor: palette.stroke }}
              className="w-full min-w-[140px] border-y border-e rounded-r-md px-3 py-1 text-[11px] font-extrabold text-white"
            >
              sinon
            </div>
            <div className="flex items-stretch w-full">
              <div
                aria-hidden="true"
                style={{ backgroundColor: palette.fill, borderColor: palette.stroke }}
                className="w-3.5 border-x shrink-0"
              />
              <div className="flex flex-col items-start py-1 ps-0.5 gap-0.5 min-w-[160px] flex-1">
                {(block.elseChildren ?? []).map((child, idx) => (
                  <ScratchBlockItem key={idx} block={child} compact={compact} />
                ))}
              </div>
            </div>
          </>
        )}

        {/* Pied du bloc C */}
        <div
          style={{ backgroundColor: palette.fill, borderColor: palette.stroke }}
          className="w-full min-w-[140px] h-5 rounded-b-lg rounded-tr-md border flex items-center justify-end px-2.5 text-white/95 shadow-2xs"
        >
          {isForever && <RotateCcw className="w-3 h-3" aria-hidden="true" />}
          {!isForever && block.shape === 'c_block' && block.category === 'control' && (
            <CornerDownLeft className="w-3 h-3 opacity-80" aria-hidden="true" />
          )}
        </div>
      </div>
    );
  }

  const isHat = block.shape === 'hat';
  const isCap = block.shape === 'cap';

  return (
    <div className="inline-flex flex-col items-start max-w-full">
      {isHat && (
        <div
          aria-hidden="true"
          style={{ backgroundColor: palette.fill, borderColor: palette.stroke }}
          className="h-2.5 w-24 rounded-t-full border-t border-x ms-1 -mb-px"
        />
      )}
      <div
        style={{ backgroundColor: palette.fill, borderColor: palette.stroke }}
        className={`relative border text-white flex flex-wrap items-center gap-1.5 shadow-2xs ${padClass} ${
          isHat
            ? 'rounded-tr-xl rounded-b-lg rounded-tl-sm'
            : isCap
              ? 'rounded-lg'
              : 'rounded-lg'
        }`}
      >
        {block.segments.map((seg, i) => renderSegment(seg, i, block.category))}
      </div>
    </div>
  );
}

export function ScratchBlockRenderer({
  scripts,
  showLegend = true,
  compact = false,
}: ScratchBlockRendererProps) {
  const usedCategories = collectScriptCategories(scripts);

  return (
    <div
      dir="ltr"
      data-testid="scratch-visual-blocks"
      className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-4 overflow-x-auto"
    >
      <div className="flex flex-wrap items-start gap-6">
        {scripts.map((script, sIdx) => (
          <div
            key={sIdx}
            className="inline-flex flex-col items-start gap-0.5 bg-white/80 rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs min-w-[210px]"
          >
            {script.map((block, bIdx) => (
              <ScratchBlockItem key={bIdx} block={block} compact={compact} />
            ))}
          </div>
        ))}
      </div>

      {showLegend && usedCategories.length > 0 && (
        <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-bold text-slate-600">
          {usedCategories.map((cat) => {
            const p = SCRATCH_PALETTE[cat];
            return (
              <span key={cat} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: p.fill, borderColor: p.stroke }}
                  className="w-3 h-3 rounded-sm border inline-block shrink-0"
                />
                <span>{p.label}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
