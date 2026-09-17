import { describe, expect, it } from "vitest";

import type { LayoutBox, LayoutTrack } from "../common.type.js";
import {
  calculateTransition,
  calculateUtilization,
  totalConstraintViolations,
  validateLayout,
} from "./layout-metrics.js";

const box = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number
): LayoutBox<LayoutTrack> => ({
  id,
  x,
  y,
  width,
  height,
  track: { id },
});

describe("layout metrics", () => {
  it("measures area and normalized transition targets", () => {
    const previous = [box("p1", 0, 0, 100, 100)];
    const next = [box("p1", 100, 0, 200, 100), box("p2", 0, 100, 100, 100)];
    const viewport = { width: 400, height: 200 };

    expect(calculateUtilization(next, viewport)).toBe(0.375);
    const transition = calculateTransition(previous, next, viewport);
    expect(transition.sharedCount).toBe(1);
    expect(transition.enteredIds).toEqual(["p2"]);
    expect(transition.exitedIds).toEqual([]);
    expect(transition.movement).toBeCloseTo(0.265165, 5);
    expect(transition.resize).toBe(0.125);
  });

  it("reports overlap, bounds, duplicate, and membership failures", () => {
    const violations = validateLayout(
      [box("p1", -2, 0, 100, 100), box("p1", 20, 20, 100, 100)],
      { width: 100, height: 100 },
      { expectedIds: ["p1", "p2"] }
    );

    expect(violations.outOfBounds).toBe(2);
    expect(violations.duplicateIds).toBe(1);
    expect(violations.overlaps).toBe(1);
    expect(violations.missingIds).toBe(1);
    expect(totalConstraintViolations(violations)).toBe(5);
  });

  it("does not mistake proportional viewport scaling for movement or resize", () => {
    const transition = calculateTransition(
      [box("p1", 0, 0, 50, 50)],
      [box("p1", 0, 0, 100, 100)],
      { width: 200, height: 200 },
      { width: 100, height: 100 }
    );

    expect(transition.movement).toBe(0);
    expect(transition.resize).toBe(0);
  });
});
