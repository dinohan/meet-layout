import { describe, expect, it } from "vitest";

import { totalConstraintViolations, validateLayout } from "../internal/layout-metrics.js";
import type { LayoutTrack } from "../common.type.js";
import { renderTileLayout } from "../tile-layout/renderTileLayout.js";
import type { GroupNode, LayoutNode } from "../tile-layout/tile-layout.type.js";
import { renderImprovedTileLayout } from "./renderImprovedTileLayout.js";

const VIEWPORT = { width: 1280, height: 720 };
const ASPECT_RATIO = 16 / 9;

function tracks(prefix: string, count: number): LayoutTrack[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}${index + 1}`,
  }));
}

function fixedGroup(prefix: string, count: number): GroupNode<LayoutTrack> {
  return {
    type: "group",
    tracks: tracks(prefix, count),
    minRatio: ASPECT_RATIO,
    maxRatio: ASPECT_RATIO,
    minHeight: 0,
    gap: 0,
  };
}

function threeBigSixSmall(): LayoutNode<LayoutTrack> {
  return {
    type: "flex",
    ratio: 0.72,
    gap: 0,
    children: [fixedGroup("b", 3), fixedGroup("s", 6)],
  };
}

function totalArea(boxes: readonly { width: number; height: number }[]): number {
  return boxes.reduce((sum, box) => sum + box.width * box.height, 0);
}

describe("renderImprovedTileLayout", () => {
  it("reallocates unused split space without shrinking either group", () => {
    const node = threeBigSixSmall();
    const ratioOnly = renderImprovedTileLayout(node, VIEWPORT, {
      splitSearch: false,
    });
    const improved = renderImprovedTileLayout(node, VIEWPORT);
    const original = renderTileLayout(node, VIEWPORT);

    expect(improved.boxes).toHaveLength(9);
    expect(improved.area).toBeGreaterThan(ratioOnly.area * 1.2);
    expect(improved.area).toBeGreaterThan(totalArea(original) * 1.2);
    expect(improved.selectedSplitRatio).toBeCloseTo(5 / 6, 3);
    expect(improved.candidateCount).toBeGreaterThan(ratioOnly.candidateCount);

    const baselineBig = ratioOnly.boxes.find((box) => box.id === "b1");
    const baselineSmall = ratioOnly.boxes.find((box) => box.id === "s1");
    const improvedBig = improved.boxes.find((box) => box.id === "b1");
    const improvedSmall = improved.boxes.find((box) => box.id === "s1");
    expect(baselineBig).toBeDefined();
    expect(baselineSmall).toBeDefined();
    expect(improvedBig).toBeDefined();
    expect(improvedSmall).toBeDefined();
    expect(improvedBig!.width * improvedBig!.height).toBeGreaterThan(
      baselineBig!.width * baselineBig!.height
    );
    expect(improvedSmall!.width * improvedSmall!.height).toBeGreaterThanOrEqual(
      baselineSmall!.width * baselineSmall!.height - 1e-6
    );

    expect(
      totalConstraintViolations(
        validateLayout(improved.boxes, VIEWPORT, {
          expectedIds: tracks("b", 3)
            .concat(tracks("s", 6))
            .map((track) => track.id),
          aspectRatio: ASPECT_RATIO,
          epsilon: 1e-6,
          aspectEpsilonPx: 1e-6,
        })
      )
    ).toBe(0);
  });

  it("keeps every tile in a Group exactly the same size", () => {
    const node: GroupNode<LayoutTrack> = {
      type: "group",
      tracks: tracks("p", 5),
      minRatio: 6 / 5,
      maxRatio: 16 / 9,
      minHeight: 0,
      gap: 8,
    };
    const result = renderImprovedTileLayout(node, {
      width: 1920,
      height: 1080,
    });
    const first = result.boxes[0];

    expect(first).toBeDefined();
    expect(result.boxes).toHaveLength(5);
    for (const box of result.boxes) {
      expect(box.width).toBe(first!.width);
      expect(box.height).toBe(first!.height);
    }
  });

  it("does not starve a full-width sibling merely to increase total area", () => {
    const node: LayoutNode<LayoutTrack> = {
      type: "flex",
      ratio: 0.72,
      gap: 0,
      children: [fixedGroup("featured", 1), fixedGroup("regular", 1)],
    };
    const ratioOnly = renderImprovedTileLayout(node, VIEWPORT, {
      splitSearch: false,
    });
    const improved = renderImprovedTileLayout(node, VIEWPORT);
    const baselineRegular = ratioOnly.boxes.find(
      (box) => box.id === "regular1"
    );
    const improvedRegular = improved.boxes.find(
      (box) => box.id === "regular1"
    );

    expect(baselineRegular).toBeDefined();
    expect(improvedRegular).toBeDefined();
    expect(improvedRegular!.width * improvedRegular!.height).toBeGreaterThanOrEqual(
      baselineRegular!.width * baselineRegular!.height - 1e-6
    );
    expect(improved.selectedSplitRatio).toBeCloseTo(0.72, 6);
  });

  it("supports an exact finite ratio set for reproducible ablations", () => {
    const result = renderImprovedTileLayout(threeBigSixSmall(), VIEWPORT, {
      ratioCandidates: [0.8],
      refinementSteps: 8,
    });

    // Only the explicit 80% candidate and the always-included 72% baseline
    // are eligible at each orientation; refinementSteps is intentionally ignored.
    expect(result.selectedSplitRatio).toBe(0.8);
    expect(result.strategy).toContain("@80%");
  });

  it("keeps the original vertical tie-break when both directions have equal area", () => {
    const squareGroup = (prefix: string): GroupNode<LayoutTrack> => ({
      type: "group",
      tracks: tracks(prefix, 1),
      minRatio: 1,
      maxRatio: 1,
      minHeight: 0,
      gap: 0,
    });
    const result = renderImprovedTileLayout(
      {
        type: "flex",
        ratio: 0.5,
        gap: 0,
        children: [squareGroup("a"), squareGroup("b")],
      },
      { width: 100, height: 100 },
      { splitSearch: false }
    );

    expect(result.orientation).toBe("vertical");
  });

  it("keeps the configured split when equal-area candidates only move whitespace", () => {
    const squareGroup = (prefix: string): GroupNode<LayoutTrack> => ({
      type: "group",
      tracks: tracks(prefix, 1),
      minRatio: 1,
      maxRatio: 1,
      minHeight: 0,
      gap: 0,
    });
    const result = renderImprovedTileLayout(
      {
        type: "flex",
        ratio: 0.55,
        gap: 0,
        children: [squareGroup("a"), squareGroup("b")],
      },
      { width: 300, height: 100 },
      { ratioCandidates: [0.4, 0.6] }
    );

    expect(result.orientation).toBe("horizontal");
    expect(result.selectedSplitRatio).toBeCloseTo(0.55, 12);
  });
});
