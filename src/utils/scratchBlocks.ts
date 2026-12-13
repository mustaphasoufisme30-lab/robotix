export type ScratchCategory =
  | 'events'
  | 'motion'
  | 'looks'
  | 'sound'
  | 'control'
  | 'sensing'
  | 'operators'
  | 'variables'
  | 'list';

export type ScratchBlockShape = 'hat' | 'stack' | 'c_block' | 'c_else' | 'cap';

export type ScratchSegment =
  | { kind: 'text'; value: string }
  | { kind: 'flag' }
  | { kind: 'number'; value: string }
  | { kind: 'string'; value: string }
  | { kind: 'dropdown'; value: string }
  | { kind: 'color'; hex: string }
  | { kind: 'boolean'; category: ScratchCategory; segments: ScratchSegment[] }
  | { kind: 'reporter'; category: ScratchCategory; segments: ScratchSegment[] };

export interface ScratchBlockNode {
  id?: string;
  category: ScratchCategory;
  shape: ScratchBlockShape;
  segments: ScratchSegment[];
  children?: ScratchBlockNode[];
  elseChildren?: ScratchBlockNode[];
}

export interface ScratchCategoryPalette {
  id: ScratchCategory;
  label: string;
  fill: string;
  stroke: string;
  dropdownFill: string;
  textColor: string;
}

export const SCRATCH_PALETTE: Record<ScratchCategory, ScratchCategoryPalette> = {
  motion: {
    id: 'motion',
    label: 'Mouvement',
    fill: '#4C97FF',
    stroke: '#3373CC',
    dropdownFill: '#3B7FE6',
    textColor: '#FFFFFF',
  },
  looks: {
    id: 'looks',
    label: 'Apparence',
    fill: '#9966FF',
    stroke: '#774DCB',
    dropdownFill: '#814CEB',
    textColor: '#FFFFFF',
  },
  sound: {
    id: 'sound',
    label: 'Son',
    fill: '#CF63CF',
    stroke: '#A63FA6',
    dropdownFill: '#B94CB9',
    textColor: '#FFFFFF',
  },
  events: {
    id: 'events',
    label: 'Événements',
    fill: '#FFBF00',
    stroke: '#CC9900',
    dropdownFill: '#E6AC00',
    textColor: '#FFFFFF',
  },
  control: {
    id: 'control',
    label: 'Contrôle',
    fill: '#FFAB19',
    stroke: '#CF8B17',
    dropdownFill: '#E69812',
    textColor: '#FFFFFF',
  },
  sensing: {
    id: 'sensing',
    label: 'Capteurs',
    fill: '#5CB1D6',
    stroke: '#2E8EB8',
    dropdownFill: '#429EC6',
    textColor: '#FFFFFF',
  },
  operators: {
    id: 'operators',
    label: 'Opérateurs',
    fill: '#59C059',
    stroke: '#389438',
    dropdownFill: '#45A945',
    textColor: '#FFFFFF',
  },
  variables: {
    id: 'variables',
    label: 'Variables',
    fill: '#FF8C1A',
    stroke: '#DB6E00',
    dropdownFill: '#EB7B0A',
    textColor: '#FFFFFF',
  },
  list: {
    id: 'list',
    label: 'Listes',
    fill: '#FF661A',
    stroke: '#D94D00',
    dropdownFill: '#EB570D',
    textColor: '#FFFFFF',
  },
};

// Constructeurs concis pour décrire des scripts Scratch 3.0 structurés
export const txt = (value: string): ScratchSegment => ({ kind: 'text', value });
export const flag = (): ScratchSegment => ({ kind: 'flag' });
export const num = (value: string | number): ScratchSegment => ({
  kind: 'number',
  value: String(value),
});
export const str = (value: string): ScratchSegment => ({ kind: 'string', value });
export const drop = (value: string): ScratchSegment => ({ kind: 'dropdown', value });
export const clr = (hex: string): ScratchSegment => ({ kind: 'color', hex });
export const bool = (
  category: ScratchCategory,
  ...segments: ScratchSegment[]
): ScratchSegment => ({
  kind: 'boolean',
  category,
  segments,
});
export const rep = (
  category: ScratchCategory,
  ...segments: ScratchSegment[]
): ScratchSegment => ({
  kind: 'reporter',
  category,
  segments,
});

export const hat = (
  category: ScratchCategory,
  ...segments: ScratchSegment[]
): ScratchBlockNode => ({
  category,
  shape: 'hat',
  segments,
});

export const stack = (
  category: ScratchCategory,
  ...segments: ScratchSegment[]
): ScratchBlockNode => ({
  category,
  shape: 'stack',
  segments,
});

export const cap = (
  category: ScratchCategory,
  ...segments: ScratchSegment[]
): ScratchBlockNode => ({
  category,
  shape: 'cap',
  segments,
});

export const cBlock = (
  category: ScratchCategory,
  segments: ScratchSegment[],
  children: ScratchBlockNode[]
): ScratchBlockNode => ({
  category,
  shape: 'c_block',
  segments,
  children,
});

export const cElse = (
  category: ScratchCategory,
  segments: ScratchSegment[],
  children: ScratchBlockNode[],
  elseChildren: ScratchBlockNode[]
): ScratchBlockNode => ({
  category,
  shape: 'c_else',
  segments,
  children,
  elseChildren,
});

export function collectScriptCategories(scripts: ScratchBlockNode[][]): ScratchCategory[] {
  const found = new Set<ScratchCategory>();

  const visitSegments = (segs: ScratchSegment[]) => {
    for (const seg of segs) {
      if (seg.kind === 'boolean' || seg.kind === 'reporter') {
        found.add(seg.category);
        visitSegments(seg.segments);
      }
    }
  };

  const visitBlock = (block: ScratchBlockNode) => {
    found.add(block.category);
    visitSegments(block.segments);
    block.children?.forEach(visitBlock);
    block.elseChildren?.forEach(visitBlock);
  };

  for (const script of scripts) {
    script.forEach(visitBlock);
  }
  return Array.from(found);
}
