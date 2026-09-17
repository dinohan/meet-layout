import type { LayoutBox, LayoutTrack } from "../common.type.js";

export type ImprovedLayoutOrientation = "group" | "horizontal" | "vertical";

/**
 * Controls the deterministic one-dimensional split search at every Flex node.
 * The defaults search the whole interval coarsely and then refine the best
 * feasible boundaries. They are exposed mainly for reproducible experiments.
 */
export interface ImprovedLayoutSearchOptions {
  /** `false` is the ratio-only ablation: still compare H/V, but do not reallocate. */
  splitSearch?: boolean;
  splitSamples?: number;
  refinementSteps?: number;
  /**
   * Exact deterministic ratio set for ablations; the node ratio is always
   * included and automatic coarse/refinement samples are replaced.
   */
  ratioCandidates?: readonly number[];
}

export interface ImprovedLayoutResult<T extends LayoutTrack> {
  boxes: LayoutBox<T>[];
  hiddenIds: string[];
  area: number;
  visibleCount: number;
  /** Number of Group grid and Flex split candidates actually evaluated. */
  candidateCount: number;
  searchMode: "adaptive" | "ratio-only";
  orientation: ImprovedLayoutOrientation;
  /** Selected first-child share at the root Flex node. */
  selectedSplitRatio?: number;
  strategy: string;
}
