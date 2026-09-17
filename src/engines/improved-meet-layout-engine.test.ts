import { describe, expect, it } from "vitest";

import {
  totalConstraintViolations,
  validateLayout,
} from "../internal/layout-metrics.js";
import type { LayoutParticipant } from "./layout-engine.type.js";
import { ImprovedMeetLayoutEngine } from "./improved-meet-layout-engine.js";
import { MeetLayoutEngine } from "./meet-layout-engine.js";

const VIEWPORT = { width: 1280, height: 720 };
const ASPECT_RATIO = 16 / 9;

function participants(kind: "pinned" | "regular", count: number): LayoutParticipant[] {
  const prefix = kind === "pinned" ? "b" : "s";
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}${index + 1}`,
    kind,
  }));
}

describe("ImprovedMeetLayoutEngine", () => {
  it("exposes a static candidate-space optimum and ratio-only ablation", () => {
    const input = {
      viewport: VIEWPORT,
      participants: [
        ...participants("pinned", 3),
        ...participants("regular", 6),
      ],
      aspectRatio: ASPECT_RATIO,
      gap: 0,
      minTileHeight: 0,
    };
    const adaptive = new ImprovedMeetLayoutEngine().layout(input);
    const ratioOnly = new ImprovedMeetLayoutEngine({
      splitSearch: false,
    }).layout(input);

    expect(adaptive.engineId).toBe("meet-layout");
    expect(adaptive.boxes).toHaveLength(9);
    expect(adaptive.diagnostics.selectedUtilization).toBeGreaterThan(
      ratioOnly.diagnostics.selectedUtilization * 1.2
    );
    expect(adaptive.diagnostics.candidateCount).toBeGreaterThan(
      ratioOnly.diagnostics.candidateCount
    );
    expect(adaptive.diagnostics.strategy).toMatch(
      /^adaptive-static\/adaptive\/(horizontal|vertical)@/
    );
    expect(ratioOnly.diagnostics.strategy).toContain("/ratio-only/");
    expect(adaptive.diagnostics.movement).toBe(0);
    expect(adaptive.diagnostics.resize).toBe(0);

    for (const prefix of ["b", "s"]) {
      const group = adaptive.boxes.filter((box) => box.id.startsWith(prefix));
      const first = group[0];
      expect(first).toBeDefined();
      for (const box of group) {
        expect(box.width).toBe(first!.width);
        expect(box.height).toBe(first!.height);
      }
    }

    expect(
      totalConstraintViolations(
        validateLayout(adaptive.boxes, VIEWPORT, {
          expectedIds: input.participants.map((participant) => participant.id),
          aspectRatio: ASPECT_RATIO,
          epsilon: 1e-6,
          aspectEpsilonPx: 1e-6,
        })
      )
    ).toBe(0);
  });

  it("is independent of previous-frame geometry", () => {
    const engine = new ImprovedMeetLayoutEngine();
    const participantsInput = [
      ...participants("pinned", 2),
      ...participants("regular", 4),
    ];
    const withoutHistory = engine.layout({
      viewport: VIEWPORT,
      participants: participantsInput,
      aspectRatio: ASPECT_RATIO,
      gap: 0,
    });
    const withHistory = engine.layout({
      viewport: VIEWPORT,
      participants: participantsInput,
      aspectRatio: ASPECT_RATIO,
      gap: 0,
      previous: participantsInput.map((track, index) => ({
        id: track.id,
        track,
        x: 1000 - index * 100,
        y: 700 - index * 50,
        width: 10,
        height: 10,
      })),
    });

    expect(withHistory.boxes).toEqual(withoutHistory.boxes);
    expect(withHistory.diagnostics.strategy).toBe(
      withoutHistory.diagnostics.strategy
    );
    expect(withHistory.diagnostics.movement).toBeGreaterThan(0);
    expect(withHistory.diagnostics.resize).toBeGreaterThan(0);
  });

  it("keeps geometry valid and each role uniform in a nested three-role tree", () => {
    const engine = new ImprovedMeetLayoutEngine();
    const nestedParticipants: LayoutParticipant[] = [
      ...Array.from({ length: 2 }, (_, index) => ({
        id: `screen-${index + 1}`,
        kind: "screen" as const,
      })),
      ...Array.from({ length: 3 }, (_, index) => ({
        id: `pinned-${index + 1}`,
        kind: "pinned" as const,
      })),
      ...Array.from({ length: 8 }, (_, index) => ({
        id: `regular-${index + 1}`,
        kind: "regular" as const,
      })),
    ];
    const viewports = [
      { width: 1280, height: 720 },
      { width: 720, height: 1280 },
      { width: 2560, height: 1080 },
    ];

    for (const viewport of viewports) {
      const result = engine.layout({
        viewport,
        participants: nestedParticipants,
        aspectRatio: ASPECT_RATIO,
        gap: 8,
        minTileHeight: 0,
      });

      expect(result.boxes).toHaveLength(nestedParticipants.length);
      expect(result.hiddenIds).toEqual([]);
      expect(result.diagnostics.candidateCount).toBeGreaterThan(0);
      expect(result.diagnostics.strategy).toMatch(
        /^adaptive-static\/(adaptive\/(horizontal|vertical)@|legacy-safe-fallback)/
      );

      for (const kind of ["screen", "pinned", "regular"] as const) {
        const roleBoxes = result.boxes.filter(
          (box) => box.track.kind === kind
        );
        const first = roleBoxes[0];
        expect(first).toBeDefined();
        for (const box of roleBoxes) {
          expect(box.width).toBe(first!.width);
          expect(box.height).toBe(first!.height);
        }
      }

      expect(
        totalConstraintViolations(
          validateLayout(result.boxes, viewport, {
            expectedIds: nestedParticipants.map((participant) => participant.id),
            aspectRatio: ASPECT_RATIO,
            epsilon: 1e-6,
            // The internal legacy safety candidate rounds to integer CSS pixels.
            aspectEpsilonPx: 2,
          })
        )
      ).toBe(0);
    }
  });

  it("uses legacy v0 as a per-participant tile-area safety candidate", () => {
    const input = {
      viewport: { width: 1300, height: 1000 },
      participants: [
        ...participants("pinned", 2),
        ...participants("regular", 8),
      ],
      aspectRatio: ASPECT_RATIO,
      gap: 0,
      minTileHeight: 0,
    };
    const original = new MeetLayoutEngine().layout(input);
    const protectedResult = new ImprovedMeetLayoutEngine().layout(input);
    const rawSearch = new ImprovedMeetLayoutEngine({
      preserveOriginalTileAreas: false,
    }).layout(input);

    expect(protectedResult.boxes).toEqual(original.boxes);
    expect(protectedResult.diagnostics.strategy).toContain(
      "legacy-safe-fallback"
    );
    const originalRegular = original.boxes.find((box) => box.id === "s1");
    const rawRegular = rawSearch.boxes.find((box) => box.id === "s1");
    expect(originalRegular).toBeDefined();
    expect(rawRegular).toBeDefined();
    expect(rawRegular!.width * rawRegular!.height).toBeLessThan(
      originalRegular!.width * originalRegular!.height
    );
  });
});
