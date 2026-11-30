import { ChartPalette } from './chart-theme';
import { Domain } from './lrrk2';

/**
 * A 3D structure of LRRK2 the structure explorer can show. `url` holds LRRK2 alone; `complex` is
 * the whole entry with its binding partners, which can be shown on request. `chain` names the
 * LRRK2 chain, and `resolved` lists the residue ranges present in the model when it does not cover
 * the whole protein.
 */
export interface StructureModel {
  id: string;
  name: string;
  url: string;
  source: string;
  license: string;
  chain?: string;
  complex?: { url: string; partners: string };
  resolved?: readonly (readonly [number, number])[];
}

export const ALPHAFOLD_MODEL: StructureModel = {
  id: 'AF-Q5S007-F1',
  name: 'AlphaFold model of LRRK2 (AF-Q5S007-F1 v6)',
  url: 'structures/AF-Q5S007-F1-model_v6.bcif',
  source: 'https://alphafold.ebi.ac.uk/entry/Q5S007',
  license: 'CC-BY 4.0',
};

export const RAB12_LRRK2_MODEL: StructureModel = {
  id: '8VH4',
  name: 'cryo-EM structure of the Rab12–LRRK2 complex (PDB 8VH4)',
  url: 'structures/8VH4-A.bcif',
  source: 'https://www.rcsb.org/structure/8VH4',
  license: 'CC0 1.0',
  chain: 'A',
  complex: { url: 'structures/8VH4.bcif', partners: 'Rab12' },
  resolved: [
    [12, 72],
    [75, 101],
    [113, 326],
    [344, 512],
    [525, 824],
    [833, 851],
    [982, 1357],
    [1365, 1381],
    [1384, 1457],
    [1463, 1612],
    [1622, 1630],
    [1642, 1659],
    [1668, 1714],
    [1729, 1798],
    [1805, 2022],
    [2031, 2251],
    [2260, 2396],
    [2410, 2477],
    [2488, 2527],
  ],
};

export const STRUCTURES: readonly StructureModel[] = [ALPHAFOLD_MODEL, RAB12_LRRK2_MODEL];

/**
 * The structure a data package names in `index.json`, or the AlphaFold model when it names none
 * or one this build does not bundle.
 */
export function structureFor(id: string | null | undefined): StructureModel {
  return STRUCTURES.find((model) => model.id === id) ?? ALPHAFOLD_MODEL;
}

/**
 * True when the residue is present in the structure's model.
 */
export function isResolved(model: StructureModel, residue: number): boolean {
  return (
    !model.resolved || model.resolved.some(([start, end]) => residue >= start && residue <= end)
  );
}

/**
 * Restricts selection items to the structure's LRRK2 chain, so residue numbers do not also select
 * other molecules in the file.
 */
export function onChain(
  items: MolstarSelectionItem[],
  model: StructureModel,
): MolstarSelectionItem[] {
  return model.chain ? items.map((item) => ({ ...item, auth_asym_id: model.chain })) : items;
}

/**
 * A residue drawn as spacefill on top of the domain surface, with the colour it is shown in.
 */
export interface MarkedResidue {
  residue: number;
  color: string;
}

/**
 * One item of a PDBe Mol* `visual.select` call.
 */
export interface MolstarSelectionItem {
  auth_asym_id?: string;
  auth_seq_id?: number;
  beg_auth_seq_id?: number;
  end_auth_seq_id?: number;
  color?: string;
  opacity?: number;
  representation?: string;
  representationColor?: string;
}

/**
 * Parameters of a PDBe Mol* `visual.select` call.
 */
export interface MolstarSelection {
  data: MolstarSelectionItem[];
  nonSelectedColor?: string;
}

/**
 * The subset of the PDBe Mol* plugin API used by the structure viewer.
 */
export interface PdbeMolstarViewer {
  events: { loadComplete: { subscribe(next: (loaded: boolean) => void): { unsubscribe(): void } } };
  visual: {
    select(params: MolstarSelection): Promise<void>;
    focus(selection: MolstarSelectionItem[]): Promise<void>;
    highlight(params: { data: MolstarSelectionItem[]; color?: string }): Promise<void>;
    clearHighlight(): Promise<void>;
    reset(params: { camera?: boolean }): Promise<void>;
  };
  canvas: { setBgColor(color: string): Promise<void> };
  plugin?: { dispose(): void };
}

/**
 * The `<pdbe-molstar>` custom element once its plugin instance has been created.
 */
export type PdbeMolstarElement = HTMLElement & { viewerInstance?: PdbeMolstarViewer };

/**
 * Detail carried by the `PDB.molstar.click` event dispatched on the `<pdbe-molstar>` element.
 */
export interface MolstarClickEvent extends Event {
  eventData?: { residueNumber?: number; auth_seq_id?: number; auth_asym_id?: string };
}

export const HIDDEN_DOMAIN_OPACITY = 0.04;
export const FADED_DOMAIN_OPACITY = 0.12;
export const FOCUS_FLANK = 15;

/**
 * Returns the residue range the camera frames for a residue: the residue with `FOCUS_FLANK` residues
 * either side, so the surrounding fold stays in view.
 */
export function focusWindow(residue: number): MolstarSelectionItem {
  return {
    beg_auth_seq_id: Math.max(1, residue - FOCUS_FLANK),
    end_auth_seq_id: residue + FOCUS_FLANK,
  };
}

/**
 * Builds the selection colouring each domain's residue range in its palette colour at the given
 * surface opacity, with the marked residues added as spacefill. Hidden domains are nearly invisible;
 * when a domain is focused, the other domains are faded.
 */
export function buildStructureSelection(
  domains: Domain[],
  hidden: ReadonlySet<string>,
  marked: MarkedResidue[],
  palette: ChartPalette,
  opacity: number,
  focused?: string,
): MolstarSelection {
  return {
    nonSelectedColor: palette.muted,
    data: [
      ...domains.map((domain) => ({
        beg_auth_seq_id: domain.start,
        end_auth_seq_id: domain.end,
        color: palette.domain[domain.name],
        opacity: hidden.has(domain.name)
          ? HIDDEN_DOMAIN_OPACITY
          : focused && focused !== domain.name
            ? FADED_DOMAIN_OPACITY
            : opacity,
      })),
      ...marked.map((mark) => ({
        auth_seq_id: mark.residue,
        color: mark.color,
        representation: 'spacefill',
        representationColor: mark.color,
      })),
    ],
  };
}
