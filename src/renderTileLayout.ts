import type {
  ContainerSize,
  LayoutBox,
  LayoutTrack,
} from "./common.type.js";
import { renderImprovedTileLayout } from "./improved/renderImprovedTileLayout.js";
import type { LayoutNode } from "./tile-layout/tile-layout.type.js";
import { renderTileLayout as renderLegacyTileLayout } from "./tile-layout/renderTileLayout.js";

/**
 * Calculates the default meet-layout geometry.
 *
 * The public function keeps the original array-returning API, while the
 * implementation uses the adaptive static search: both orientations are
 * evaluated, split ratios are refined, and every tile in one Group is kept at
 * the same size. The legacy result remains an internal safety candidate; the
 * function falls back to it if the searched result would shrink any tile that
 * legacy meet-layout displays.
 */
export function renderTileLayout<T extends LayoutTrack>(
  node: LayoutNode<T>,
  containerSize: ContainerSize
): LayoutBox<T>[] {
  const searched = renderImprovedTileLayout(node, containerSize).boxes;
  const legacy = renderLegacyTileLayout(node, containerSize);
  return preservesEveryLegacyTile(legacy, searched) ? searched : legacy;
}

function preservesEveryLegacyTile(
  legacyBoxes: readonly { id: string; width: number; height: number }[],
  searchedBoxes: readonly { id: string; width: number; height: number }[]
): boolean {
  const searchedById = new Map(searchedBoxes.map((box) => [box.id, box]));
  const epsilon = 1e-7;
  return legacyBoxes.every((legacy) => {
    const searched = searchedById.get(legacy.id);
    return (
      searched !== undefined &&
      searched.width * searched.height + epsilon >=
        legacy.width * legacy.height
    );
  });
}
