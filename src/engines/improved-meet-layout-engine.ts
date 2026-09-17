import {
  calculateTransition,
  calculateUtilization,
} from "../internal/layout-metrics.js";
import { renderImprovedTileLayout } from "../improved/renderImprovedTileLayout.js";
import type { ImprovedLayoutSearchOptions } from "../improved/improved-layout.type.js";
import { renderTileLayout } from "../tile-layout/renderTileLayout.js";
import type {
  LayoutEngine,
  LayoutEngineInput,
  LayoutEngineResult,
  LayoutParticipant,
} from "./layout-engine.type.js";
import { buildMeetLayoutNode } from "./meet-layout-engine.js";

/**
 * History-free extension of the original Group/Flex layout.
 *
 * The engine keeps the original semantic tree, but replaces fixed-ratio box
 * packing with a finite candidate search over both Flex orientations, refined
 * split ratios, and equal-size Group grids. `areaOptimalUtilization` therefore
 * means the best result in that explicitly evaluated candidate space, not a
 * proof of the continuous global optimum. The renderer's per-Group Pareto
 * filter is local to each orientation. This engine additionally treats the
 * internal legacy v0 render as a safety candidate and falls back to it
 * whenever the searched result would make any already-visible participant
 * tile smaller.
 */
export interface ImprovedMeetLayoutEngineOptions
  extends ImprovedLayoutSearchOptions {
  /**
   * Keep every tile that legacy v0 displays at least as large as legacy v0.
   * Disable only for controlled ablations of the raw finite search.
   */
  preserveOriginalTileAreas?: boolean;
}

export class ImprovedMeetLayoutEngine<
  T extends LayoutParticipant = LayoutParticipant,
> implements LayoutEngine<T>
{
  readonly id = "meet-layout";
  readonly label = "meet-layout (public)";
  readonly capabilities = {
    pin: "native",
    screenShare: "native",
    customGap: "native",
    historyAware: "unsupported",
    areaStabilityControl: "unsupported",
  } as const;

  readonly searchOptions: ImprovedLayoutSearchOptions;
  readonly preserveOriginalTileAreas: boolean;

  constructor(options: ImprovedMeetLayoutEngineOptions = {}) {
    const { preserveOriginalTileAreas = true, ...searchOptions } = options;
    this.searchOptions = searchOptions;
    this.preserveOriginalTileAreas = preserveOriginalTileAreas;
  }

  layout(input: LayoutEngineInput<T>): LayoutEngineResult<T> {
    assertValidInput(input);
    if (
      input.participants.length === 0 ||
      input.viewport.width === 0 ||
      input.viewport.height === 0
    ) {
      return emptyResult(this.id, input.participants);
    }

    const aspectRatio = input.aspectRatio ?? 16 / 9;
    if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) {
      throw new Error("aspectRatio must be finite and positive");
    }

    const node = buildMeetLayoutNode(input.participants, {
      aspectRatio,
      gap: Math.max(0, input.gap ?? 8),
      minTileHeight: Math.max(0, input.minTileHeight ?? 0),
    });
    if (!node) return emptyResult(this.id, input.participants);

    const searched = renderImprovedTileLayout(
      node,
      input.viewport,
      this.searchOptions
    );
    const originalBoxes = this.preserveOriginalTileAreas
      ? renderTileLayout(node, input.viewport)
      : undefined;
    const useOriginal =
      originalBoxes !== undefined &&
      !preservesEveryOriginalTile(originalBoxes, searched.boxes);
    const boxes = useOriginal ? originalBoxes : searched.boxes;
    const visibleIds = new Set(boxes.map((box) => box.id));
    const hiddenIds = input.participants
      .filter((participant) => !visibleIds.has(participant.id))
      .map((participant) => participant.id);
    const utilization = calculateUtilization(boxes, input.viewport);
    const transition = calculateTransition(
      input.previous,
      boxes,
      input.viewport,
      input.previousViewport
    );
    const split =
      searched.selectedSplitRatio === undefined
        ? ""
        : `@${(searched.selectedSplitRatio * 100).toFixed(3).replace(/\.?0+$/, "")}%`;
    const searchedStrategy =
      `${searched.searchMode}/${searched.orientation}${split}; ` +
      searched.strategy;

    return {
      engineId: this.id,
      boxes,
      hiddenIds,
      diagnostics: {
        candidateCount:
          searched.candidateCount + (originalBoxes === undefined ? 0 : 1),
        areaOptimalUtilization: utilization,
        selectedUtilization: utilization,
        areaLossRatio: 0,
        // Report transition metrics for diagnostics, but never use them to
        // generate, filter, or select a static candidate.
        movement: transition.movement,
        resize: transition.resize,
        strategy: useOriginal
          ? `adaptive-static/legacy-safe-fallback; searched ${searchedStrategy}`
          : `adaptive-static/${searchedStrategy}`,
      },
    };
  }
}

function preservesEveryOriginalTile(
  originalBoxes: readonly { id: string; width: number; height: number }[],
  searchedBoxes: readonly { id: string; width: number; height: number }[]
): boolean {
  const searchedById = new Map(searchedBoxes.map((box) => [box.id, box]));
  const epsilon = 1e-7;
  return originalBoxes.every((original) => {
    const searched = searchedById.get(original.id);
    return (
      searched !== undefined &&
      searched.width * searched.height + epsilon >=
        original.width * original.height
    );
  });
}

function assertValidInput<T extends LayoutParticipant>(
  input: LayoutEngineInput<T>
): void {
  if (
    !Number.isFinite(input.viewport.width) ||
    !Number.isFinite(input.viewport.height) ||
    input.viewport.width < 0 ||
    input.viewport.height < 0
  ) {
    throw new Error("viewport dimensions must be finite and non-negative");
  }

  const ids = new Set<string>();
  for (const participant of input.participants) {
    if (ids.has(participant.id)) {
      throw new Error(`participant ids must be unique: ${participant.id}`);
    }
    ids.add(participant.id);
  }
}

function emptyResult<T extends LayoutParticipant>(
  engineId: string,
  participants: readonly T[]
): LayoutEngineResult<T> {
  return {
    engineId,
    boxes: [],
    hiddenIds: participants.map((participant) => participant.id),
    diagnostics: {
      candidateCount: 0,
      areaOptimalUtilization: 0,
      selectedUtilization: 0,
      areaLossRatio: 0,
      movement: 0,
      resize: 0,
      strategy: "no-feasible-candidate",
    },
  };
}

export const improvedMeetLayoutEngine = new ImprovedMeetLayoutEngine();
