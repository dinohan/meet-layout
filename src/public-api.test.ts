import { describe, expect, it } from "vitest";

import type { LayoutTrack } from "./common.type.js";
import { ImprovedMeetLayoutEngine } from "./engines/improved-meet-layout-engine.js";
import { renderImprovedTileLayout } from "./improved/renderImprovedTileLayout.js";
import * as publicApi from "./index.js";
import { renderTileLayout as renderLegacyTileLayout } from "./tile-layout/renderTileLayout.js";
import type { GroupNode, LayoutNode } from "./tile-layout/tile-layout.type.js";

const ASPECT_RATIO = 16 / 9;

function group(prefix: string, count: number): GroupNode<LayoutTrack> {
  return {
    type: "group",
    tracks: Array.from({ length: count }, (_, index) => ({
      id: `${prefix}${index + 1}`,
    })),
    minRatio: ASPECT_RATIO,
    maxRatio: ASPECT_RATIO,
    minHeight: 0,
    gap: 0,
  };
}

describe("public package API", () => {
  it("keeps renderTileLayout's array API while using the adaptive renderer", () => {
    const node: LayoutNode<LayoutTrack> = {
      type: "flex",
      ratio: 0.72,
      gap: 0,
      children: [group("featured", 3), group("regular", 6)],
    };
    const viewport = { width: 1280, height: 720 };

    const result = publicApi.renderTileLayout(node, viewport);
    const searched = renderImprovedTileLayout(node, viewport);
    const legacy = renderLegacyTileLayout(node, viewport);

    expect(Array.isArray(result)).toBe(true);
    expect(result).toEqual(searched.boxes);
    expect(result).toHaveLength(9);
    expect(totalArea(result)).toBeGreaterThan(totalArea(legacy) * 1.2);
    for (const prefix of ["featured", "regular"]) {
      const role = result.filter((box) => box.id.startsWith(prefix));
      expect(
        new Set(role.map((box) => `${box.width}x${box.height}`)).size
      ).toBe(1);
    }
  });

  it("publishes the improved engine under the canonical engine name", () => {
    expect(publicApi.MeetLayoutEngine).toBe(ImprovedMeetLayoutEngine);
    expect(publicApi.meetLayoutEngine).toBeInstanceOf(ImprovedMeetLayoutEngine);
  });

  it("keeps the legacy result only as an internal per-tile safety candidate", () => {
    const node: LayoutNode<LayoutTrack> = {
      type: "flex",
      ratio: 0.72,
      gap: 0,
      children: [group("featured", 2), group("regular", 2)],
    };
    const viewport = { width: 450, height: 1000 };

    const result = publicApi.renderTileLayout(node, viewport);
    const rawSearch = renderImprovedTileLayout(node, viewport).boxes;
    const legacy = renderLegacyTileLayout(node, viewport);

    expect(totalArea(rawSearch)).toBeGreaterThan(totalArea(legacy));
    expect(result).toEqual(legacy);
    expect(
      rawSearch
        .filter((box) => box.id.startsWith("regular"))
        .every((box) =>
          legacy.some(
            (legacyBox) =>
              legacyBox.id === box.id &&
              legacyBox.width * legacyBox.height > box.width * box.height
          )
        )
    ).toBe(true);
  });

  it("keeps baseline and raw-search APIs off the normal entrypoint", () => {
    expect(publicApi).not.toHaveProperty("ImprovedMeetLayoutEngine");
    expect(publicApi).not.toHaveProperty("LegacyMeetLayoutEngine");
    expect(publicApi).not.toHaveProperty("StableLayoutEngine");
    expect(publicApi).not.toHaveProperty("renderImprovedTileLayout");
    expect(publicApi).not.toHaveProperty("getOptimizedLayout");
    expect(publicApi).not.toHaveProperty("runStaticComparison");

    expect(publicApi).not.toHaveProperty("OpenTokLayoutEngine");
  });
});

function totalArea(
  boxes: readonly { width: number; height: number }[]
): number {
  return boxes.reduce((sum, box) => sum + box.width * box.height, 0);
}
