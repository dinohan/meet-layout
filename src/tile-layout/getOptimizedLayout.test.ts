import { describe, it, expect } from "vitest";

import { LayoutTrack } from "../common.type.js";
import { getGroupLayout } from "./getOptimizedLayout.js";

function newTrack(item: { id?: string; identity?: string }): LayoutTrack {
  if (!item.id && !item.identity) {
    throw new Error("id or identity is required");
  }

  return {
    id: item.id ?? item.identity!,
  };
}

describe("getGroupLayout", () => {
  it("1 track", () => {
    const result = getGroupLayout(
      {
        type: "group",
        tracks: [newTrack({ id: "1" })],
        minRatio: 6 / 5,
        maxRatio: 16 / 9,
        minHeight: 100,
        gap: 0,
      },
      {
        width: 2000,
        height: 900,
      }
    );

    expect(result).toEqual({
      width: 1600,
      height: 900,
      column: 1,
      row: 1,
      xOffset: 200,
      yOffset: 0,
      lastRowBoxWidth: 1600,
      lastRowXOffset: 0,
      optWidth: 1600,
      optHeight: 900,
      maxCount: 1,
      area: 1440000,
    });
  });

  it("2 tracks", () => {
    const result1 = getGroupLayout(
      {
        type: "group",
        tracks: [newTrack({ id: "1" }), newTrack({ id: "2" })],
        minRatio: 6 / 5,
        maxRatio: 16 / 9,
        minHeight: 100,
        gap: 0,
      },
      {
        width: 3200,
        height: 900,
      }
    );

    expect(result1).toEqual({
      width: 1600,
      height: 900,
      column: 2,
      row: 1,
      xOffset: 0,
      yOffset: 0,
      lastRowBoxWidth: 1600,
      lastRowXOffset: 0,
      optWidth: 3200,
      optHeight: 900,
      maxCount: 2,
      area: 2880000,
    });

    const result2 = getGroupLayout(
      {
        type: "group",
        tracks: [newTrack({ id: "1" }), newTrack({ id: "2" })],
        minRatio: 5 / 6,
        maxRatio: 16 / 9,
        minHeight: 100,
        gap: 0,
      },
      {
        width: 900,
        height: 3200,
      }
    );

    expect(result2).toEqual({
      width: 900,
      height: 1080,
      column: 1,
      row: 2,
      lastRowBoxWidth: 900,
      lastRowXOffset: 0,
      optWidth: 900,
      optHeight: 2160,
      xOffset: 0,
      yOffset: 520,
      maxCount: 2,
      area: 1944000,
    });
  });

  it("3 tracks", () => {
    const result1 = getGroupLayout(
      {
        type: "group",
        tracks: [
          newTrack({ id: "1" }),
          newTrack({ id: "2" }),
          newTrack({ id: "3" }),
        ],
        minRatio: 6 / 5,
        maxRatio: 16 / 9,
        minHeight: 100,
        gap: 0,
      },
      {
        width: 1920,
        height: 1080,
      }
    );

    expect(result1).toEqual({
      width: 960,
      height: 540,
      maxCount: 3,
      column: 2,
      row: 2,
      xOffset: 0,
      yOffset: 0,
      lastRowBoxWidth: 960,
      lastRowXOffset: 480,
      optWidth: 1920,
      optHeight: 1080,
      area: 1555200,
    });

    const result2 = getGroupLayout(
      {
        type: "group",
        tracks: [
          newTrack({ id: "1" }),
          newTrack({ id: "2" }),
          newTrack({ id: "3" }),
        ],
        minRatio: 5 / 6,
        maxRatio: 16 / 9,
        minHeight: 100,
        gap: 0,
      },
      {
        width: 1080,
        height: 1920,
      }
    );

    expect(result2).toEqual({
      column: 1,
      row: 3,
      maxCount: 3,
      width: 1080,
      height: 640,
      lastRowBoxWidth: 1080,
      lastRowXOffset: 0,
      optWidth: 1080,
      optHeight: 1920,
      xOffset: 0,
      yOffset: 0,
      area: 2073600,
    });
  });

  it("4 tracks", () => {
    const result1 = getGroupLayout(
      {
        type: "group",
        tracks: [
          newTrack({ id: "1" }),
          newTrack({ id: "2" }),
          newTrack({ id: "3" }),
          newTrack({ id: "4" }),
        ],
        minRatio: 6 / 5,
        maxRatio: 16 / 9,
        minHeight: 100,
        gap: 0,
      },
      {
        width: 300,
        height: 100,
      }
    );

    expect(result1).toEqual({
      area: 30000,
      column: 2,
      height: 100,
      lastRowBoxWidth: 150,
      lastRowXOffset: 0,
      maxCount: 2,
      optHeight: 100,
      optWidth: 300,
      row: 1,
      width: 150,
      xOffset: 0,
      yOffset: 0,
    });

    const result2 = getGroupLayout(
      {
        type: "group",
        tracks: [
          newTrack({ id: "1" }),
          newTrack({ id: "2" }),
          newTrack({ id: "3" }),
          newTrack({ id: "4" }),
        ],
        minRatio: 5 / 6,
        maxRatio: 16 / 9,
        minHeight: 100,
        gap: 30,
      },
      {
        width: 2000,
        height: 1000,
      }
    );

    expect(result2).toEqual({
      maxCount: 4,
      column: 2,
      row: 2,
      width: 862,
      height: 485,
      lastRowBoxWidth: 862,
      lastRowXOffset: 0,
      optWidth: 1754,
      optHeight: 1000,
      xOffset: 122,
      yOffset: 0,
      area: 1672711,
    });
  });

  it("containerHeight < minHeight", () => {
    const result = getGroupLayout(
      {
        type: "group",
        tracks: [newTrack({ id: "1" }), newTrack({ id: "2" })],
        minRatio: 1 / 1,
        maxRatio: 2 / 1,
        minHeight: 100,
        gap: 0,
      },
      {
        width: 400,
        height: 50,
      }
    );

    expect(result).toEqual({
      width: 100,
      height: 50,
      column: 2,
      row: 1,
      xOffset: 100,
      yOffset: 0,
      lastRowBoxWidth: 100,
      lastRowXOffset: 0,
      optWidth: 200,
      optHeight: 50,
      maxCount: 2,
      area: 10000,
    });
  });

  it("containerWidth < minWidth (=minHeight*minRatio)", () => {
    const result = getGroupLayout(
      {
        type: "group",
        tracks: [newTrack({ id: "1" }), newTrack({ id: "2" })],
        minRatio: 1 / 1,
        maxRatio: 2 / 1,
        minHeight: 100,
        gap: 0,
      },
      {
        width: 50,
        height: 400,
      }
    );

    expect(result).toEqual({
      width: 50,
      height: 50,
      column: 1,
      row: 2,
      xOffset: 0,
      yOffset: 150,
      lastRowBoxWidth: 50,
      lastRowXOffset: 0,
      optWidth: 50,
      optHeight: 100,
      maxCount: 2,
      area: 5000,
    });
  });
});
