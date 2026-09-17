import type {
  ContainerSize,
  LayoutBox,
  LayoutTrack,
} from "../common.type.js";
import type {
  GroupNode,
  LayoutNode,
} from "../tile-layout/tile-layout.type.js";
import type {
  ImprovedLayoutOrientation,
  ImprovedLayoutResult,
  ImprovedLayoutSearchOptions,
} from "./improved-layout.type.js";

type FlexOrientation = Exclude<ImprovedLayoutOrientation, "group">;

interface GroupMetric {
  visibleCount: number;
  tileArea: number;
}

interface SearchCandidate<T extends LayoutTrack> {
  boxes: LayoutBox<T>[];
  area: number;
  visibleCount: number;
  groupMetrics: Map<GroupNode<T>, GroupMetric>;
  orientation: ImprovedLayoutOrientation;
  strategy: string;
  splitRatio?: number;
}

interface SearchContext {
  splitSearch: boolean;
  splitSamples: number;
  refinementSteps: number;
  ratioCandidates: readonly number[];
  candidateCount: number;
}

const DEFAULT_SPLIT_SAMPLES = 32;
const DEFAULT_REFINEMENT_STEPS = 4;
const COMPARISON_EPSILON = 1e-7;

/**
 * Static Group/Flex optimizer used by the improved meet-layout engine.
 *
 * Invariants:
 * - every tile emitted by one Group has exactly the same width and height;
 * - every Flex evaluates horizontal and vertical placement;
 * - a changed split may only improve (never shrink) a Group relative to the
 *   improved equal-grid result at the configured base ratio for that same
 *   orientation. This is a local candidate guard: it does not compare against
 *   renderTileLayout's final result, nor does it constrain the other
 *   orientation selected by an ancestor Flex;
 * - selection is history-free and depends only on the current input.
 */
export function renderImprovedTileLayout<T extends LayoutTrack>(
  node: LayoutNode<T>,
  containerSize: ContainerSize,
  options: ImprovedLayoutSearchOptions = {}
): ImprovedLayoutResult<T> {
  assertContainerSize(containerSize);
  const context: SearchContext = {
    splitSearch: options.splitSearch ?? true,
    splitSamples: normalizeInteger(
      options.splitSamples,
      DEFAULT_SPLIT_SAMPLES,
      8,
      256
    ),
    refinementSteps: normalizeInteger(
      options.refinementSteps,
      DEFAULT_REFINEMENT_STEPS,
      0,
      8
    ),
    ratioCandidates: options.ratioCandidates ?? [],
    candidateCount: 0,
  };

  const candidate = searchNode(node, containerSize, context);
  const visibleIds = new Set(candidate.boxes.map((box) => box.id));

  return {
    boxes: candidate.boxes,
    hiddenIds: collectTracks(node)
      .filter((track) => !visibleIds.has(track.id))
      .map((track) => track.id),
    area: areaOf(candidate.boxes),
    visibleCount: candidate.boxes.length,
    candidateCount: context.candidateCount,
    searchMode: context.splitSearch ? "adaptive" : "ratio-only",
    orientation: candidate.orientation,
    ...(candidate.splitRatio === undefined
      ? {}
      : { selectedSplitRatio: candidate.splitRatio }),
    strategy: candidate.strategy,
  };
}

function searchNode<T extends LayoutTrack>(
  node: LayoutNode<T>,
  containerSize: ContainerSize,
  context: SearchContext
): SearchCandidate<T> {
  if (node.type === "group") {
    return searchGroup(node, containerSize, context);
  }

  const vertical = searchFlexOrientation(
    node.children,
    node.ratio,
    node.gap,
    containerSize,
    "vertical",
    context
  );
  const horizontal = searchFlexOrientation(
    node.children,
    node.ratio,
    node.gap,
    containerSize,
    "horizontal",
    context
  );

  // The original implementation chooses vertical on an exact area tie.
  // Compare only the quality objective here so strategy text cannot
  // accidentally override that deterministic compatibility rule.
  return compareCandidateQuality(horizontal, vertical) < 0
    ? horizontal
    : vertical;
}

function searchGroup<T extends LayoutTrack>(
  node: GroupNode<T>,
  containerSize: ContainerSize,
  context: SearchContext
): SearchCandidate<T> {
  const { width: containerWidth, height: containerHeight } = containerSize;
  const empty = emptyGroupCandidate(node);
  if (
    node.tracks.length === 0 ||
    containerWidth <= 0 ||
    containerHeight <= 0
  ) {
    return empty;
  }

  const minRatio = Math.max(Number.EPSILON, node.minRatio);
  const maxRatio = Math.max(minRatio, node.maxRatio);
  const gap = Math.max(0, node.gap);
  // Match the original library's graceful behavior in a viewport smaller than
  // minHeight: one fitting tile remains possible instead of returning NaN.
  const minHeight = Math.min(
    Math.max(0, node.minHeight),
    containerHeight,
    containerWidth / maxRatio
  );
  const minWidth = minHeight * minRatio;

  for (
    let visibleCount = node.tracks.length;
    visibleCount >= 1;
    visibleCount -= 1
  ) {
    let best: SearchCandidate<T> | undefined;

    for (let columns = 1; columns <= visibleCount; columns += 1) {
      const rows = Math.ceil(visibleCount / columns);
      const availableWidth = containerWidth - gap * (columns - 1);
      const availableHeight = containerHeight - gap * (rows - 1);
      if (availableWidth <= 0 || availableHeight <= 0) continue;

      const cellWidth = availableWidth / columns;
      const cellHeight = availableHeight / rows;
      const tile = largestTileInCell(
        cellWidth,
        cellHeight,
        minRatio,
        maxRatio
      );
      if (
        tile.width + COMPARISON_EPSILON < minWidth ||
        tile.height + COMPARISON_EPSILON < minHeight
      ) {
        continue;
      }

      const boxes = positionUniformGrid(
        node.tracks.slice(0, visibleCount),
        containerSize,
        columns,
        rows,
        tile,
        gap
      );
      const tileArea = tile.width * tile.height;
      const candidate: SearchCandidate<T> = {
        boxes,
        area: areaOf(boxes),
        visibleCount,
        groupMetrics: new Map([
          [node, { visibleCount, tileArea }],
        ]),
        orientation: "group",
        strategy: `group/${columns}col`,
      };
      context.candidateCount += 1;

      if (!best || isBetter(candidate, best)) best = candidate;
    }

    // Visible count has priority over area, just like the original Group
    // search. Once one feasible grid exists, lower counts are irrelevant.
    if (best) return best;
  }

  return empty;
}

function searchFlexOrientation<T extends LayoutTrack>(
  children: readonly [LayoutNode<T>, LayoutNode<T>],
  preferredRatio: number,
  gapValue: number,
  containerSize: ContainerSize,
  orientation: FlexOrientation,
  context: SearchContext
): SearchCandidate<T> {
  const gap = Math.max(0, gapValue);
  const splitExtent =
    (orientation === "horizontal"
      ? containerSize.width
      : containerSize.height) - gap;
  if (splitExtent <= 0) {
    return emptyFlexCandidate(orientation);
  }

  const minimumRatio = 1 / (context.splitSamples * 4);
  const maximumRatio = 1 - minimumRatio;
  const baseRatio = clamp(preferredRatio, minimumRatio, maximumRatio);
  const evaluated = new Map<number, SearchCandidate<T>>();

  const evaluate = (ratio: number): SearchCandidate<T> | undefined => {
    const normalizedRatio = clamp(ratio, minimumRatio, maximumRatio);
    const key = Number(normalizedRatio.toFixed(12));
    const cached = evaluated.get(key);
    if (cached) return cached;

    const candidate = layoutFlexAtRatio(
      children,
      gap,
      containerSize,
      orientation,
      normalizedRatio,
      context
    );
    evaluated.set(key, candidate);
    return candidate;
  };

  const baseline = evaluate(baseRatio);
  if (!baseline) return emptyFlexCandidate(orientation);
  const compareAroundPreferredRatio = (
    first: SearchCandidate<T>,
    second: SearchCandidate<T>
  ): number => {
    const quality = compareCandidateQuality(first, second);
    if (quality !== 0) return quality;

    const firstDistance = Math.abs((first.splitRatio ?? baseRatio) - baseRatio);
    const secondDistance = Math.abs(
      (second.splitRatio ?? baseRatio) - baseRatio
    );
    if (Math.abs(firstDistance - secondDistance) > COMPARISON_EPSILON) {
      return firstDistance - secondDistance;
    }
    return compareCandidates(first, second);
  };

  if (context.splitSearch) {
    if (context.ratioCandidates.length > 0) {
      for (const ratio of context.ratioCandidates) evaluate(ratio);
    } else {
      for (let index = 1; index < context.splitSamples; index += 1) {
        evaluate(index / context.splitSamples);
      }

      let step = 1 / context.splitSamples;
      for (
        let refinement = 0;
        refinement < context.refinementSteps;
        refinement += 1
      ) {
        const leaders = [...evaluated.values()]
          .filter((candidate) => isGroupWiseNonDegrading(candidate, baseline))
          // Keep the historical edge-first ordering during refinement. A flat
          // area plateau can end at a better breakpoint; preferring the base
          // ratio here would stop the local search before reaching that edge.
          .sort(compareCandidates)
          .slice(0, 3);
        step /= 4;
        for (const leader of leaders) {
          const center = leader.splitRatio ?? baseRatio;
          for (let offset = -4; offset <= 4; offset += 1) {
            evaluate(center + offset * step);
          }
        }
      }
    }
  }

  const feasible = [...evaluated.values()].filter((candidate) =>
    isGroupWiseNonDegrading(candidate, baseline)
  );
  const selected = feasible.sort(compareAroundPreferredRatio)[0] ?? baseline;
  return selected;
}

function layoutFlexAtRatio<T extends LayoutTrack>(
  children: readonly [LayoutNode<T>, LayoutNode<T>],
  gap: number,
  containerSize: ContainerSize,
  orientation: FlexOrientation,
  ratio: number,
  context: SearchContext
): SearchCandidate<T> {
  const [firstNode, secondNode] = children;
  const horizontal = orientation === "horizontal";
  const usableExtent =
    (horizontal ? containerSize.width : containerSize.height) - gap;
  const firstExtent = usableExtent * ratio;
  const secondExtent = usableExtent - firstExtent;
  const firstSize: ContainerSize = horizontal
    ? { width: firstExtent, height: containerSize.height }
    : { width: containerSize.width, height: firstExtent };
  const secondSize: ContainerSize = horizontal
    ? { width: secondExtent, height: containerSize.height }
    : { width: containerSize.width, height: secondExtent };

  const first = searchNode(firstNode, firstSize, context);
  const second = searchNode(secondNode, secondSize, context);
  const translatedSecond = translateBoxes(
    second.boxes,
    horizontal ? firstExtent + gap : 0,
    horizontal ? 0 : firstExtent + gap
  );
  const boxes = [...first.boxes, ...translatedSecond];
  const percent = (ratio * 100).toFixed(3).replace(/\.?0+$/, "");
  context.candidateCount += 1;

  return {
    boxes,
    area: areaOf(boxes),
    visibleCount: boxes.length,
    groupMetrics: mergeGroupMetrics(first.groupMetrics, second.groupMetrics),
    orientation,
    strategy:
      `${orientation}@${percent}%(` +
      `${first.strategy},${second.strategy})`,
    splitRatio: ratio,
  };
}

function largestTileInCell(
  cellWidth: number,
  cellHeight: number,
  minRatio: number,
  maxRatio: number
): ContainerSize {
  const cellRatio = cellWidth / cellHeight;
  if (cellRatio < minRatio) {
    return { width: cellWidth, height: cellWidth / minRatio };
  }
  if (cellRatio > maxRatio) {
    return { width: cellHeight * maxRatio, height: cellHeight };
  }
  return { width: cellWidth, height: cellHeight };
}

function positionUniformGrid<T extends LayoutTrack>(
  tracks: readonly T[],
  containerSize: ContainerSize,
  columns: number,
  rows: number,
  tile: ContainerSize,
  gap: number
): LayoutBox<T>[] {
  const gridHeight = rows * tile.height + (rows - 1) * gap;
  const yOffset = (containerSize.height - gridHeight) / 2;

  return tracks.map((track, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const rowStart = row * columns;
    const rowCount = Math.min(columns, tracks.length - rowStart);
    const rowWidth = rowCount * tile.width + (rowCount - 1) * gap;
    const xOffset = (containerSize.width - rowWidth) / 2;

    return {
      id: track.id,
      track,
      x: xOffset + column * (tile.width + gap),
      y: yOffset + row * (tile.height + gap),
      width: tile.width,
      height: tile.height,
    };
  });
}

function isGroupWiseNonDegrading<T extends LayoutTrack>(
  candidate: SearchCandidate<T>,
  baseline: SearchCandidate<T>
): boolean {
  // `baseline` belongs to this exact Flex orientation and uses its configured
  // ratio with the improved equal-grid renderer. Do not interpret this as a
  // Global no-regression guarantee against legacy v0: the legacy renderer may
  // compact a child before allocating its sibling, and the parent may select
  // the opposite orientation after both local searches finish.
  for (const [group, baselineMetric] of baseline.groupMetrics) {
    const metric = candidate.groupMetrics.get(group);
    if (!metric || metric.visibleCount < baselineMetric.visibleCount) {
      return false;
    }
    if (
      metric.visibleCount === baselineMetric.visibleCount &&
      metric.tileArea + COMPARISON_EPSILON < baselineMetric.tileArea
    ) {
      return false;
    }
  }
  return true;
}

function compareCandidates<T extends LayoutTrack>(
  first: SearchCandidate<T>,
  second: SearchCandidate<T>
): number {
  const quality = compareCandidateQuality(first, second);
  if (quality !== 0) return quality;

  const firstRatio = first.splitRatio ?? 0;
  const secondRatio = second.splitRatio ?? 0;
  if (Math.abs(firstRatio - secondRatio) > COMPARISON_EPSILON) {
    return firstRatio - secondRatio;
  }
  return first.strategy.localeCompare(second.strategy);
}

function compareCandidateQuality<T extends LayoutTrack>(
  first: SearchCandidate<T>,
  second: SearchCandidate<T>
): number {
  if (first.visibleCount !== second.visibleCount) {
    return second.visibleCount - first.visibleCount;
  }
  if (Math.abs(first.area - second.area) > COMPARISON_EPSILON) {
    return second.area - first.area;
  }
  return 0;
}

function isBetter<T extends LayoutTrack>(
  candidate: SearchCandidate<T>,
  incumbent: SearchCandidate<T>
): boolean {
  return compareCandidates(candidate, incumbent) < 0;
}

function mergeGroupMetrics<T extends LayoutTrack>(
  first: ReadonlyMap<GroupNode<T>, GroupMetric>,
  second: ReadonlyMap<GroupNode<T>, GroupMetric>
): Map<GroupNode<T>, GroupMetric> {
  return new Map([...first, ...second]);
}

function translateBoxes<T extends LayoutTrack>(
  boxes: readonly LayoutBox<T>[],
  xOffset: number,
  yOffset: number
): LayoutBox<T>[] {
  return boxes.map((box) => ({
    ...box,
    x: box.x + xOffset,
    y: box.y + yOffset,
  }));
}

function emptyGroupCandidate<T extends LayoutTrack>(
  node: GroupNode<T>
): SearchCandidate<T> {
  return {
    boxes: [],
    area: 0,
    visibleCount: 0,
    groupMetrics: new Map([[node, { visibleCount: 0, tileArea: 0 }]]),
    orientation: "group",
    strategy: "group/empty",
  };
}

function emptyFlexCandidate<T extends LayoutTrack>(
  orientation: FlexOrientation
): SearchCandidate<T> {
  return {
    boxes: [],
    area: 0,
    visibleCount: 0,
    groupMetrics: new Map(),
    orientation,
    strategy: `${orientation}/empty`,
  };
}

function collectTracks<T extends LayoutTrack>(node: LayoutNode<T>): T[] {
  if (node.type === "group") return [...node.tracks];
  return [...collectTracks(node.children[0]), ...collectTracks(node.children[1])];
}

function areaOf<T extends LayoutTrack>(boxes: readonly LayoutBox<T>[]): number {
  return boxes.reduce((sum, box) => sum + box.width * box.height, 0);
}

function normalizeInteger(
  value: number | undefined,
  fallback: number,
  minimum: number,
  maximum: number
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.round(value)));
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function assertContainerSize(containerSize: ContainerSize): void {
  if (
    !Number.isFinite(containerSize.width) ||
    !Number.isFinite(containerSize.height) ||
    containerSize.width < 0 ||
    containerSize.height < 0
  ) {
    throw new Error("container dimensions must be finite and non-negative");
  }
}
