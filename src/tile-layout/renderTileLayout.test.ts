import { describe, expect, it } from "vitest";
import { renderTileLayout } from "./renderTileLayout.js";
import { LayoutTrack } from "../common.type.js";

function newTrack(item: { id?: string; identity?: string }): LayoutTrack {
  if (!item.id && !item.identity) {
    throw new Error("id or identity is required");
  }

  return {
    id: item.id ?? item.identity!,
  };
}

describe("renderTileLayout", () => {
  it("Common case", () => {
    const result = renderTileLayout(
      {
        type: "flex",
        gap: 20,
        ratio: 3 / 4,
        children: [
          {
            type: "flex",
            gap: 20,
            ratio: 3 / 4,
            children: [
              {
                // 1 fixed ratio pinned box (primary)
                type: "group",
                gap: 10,
                minHeight: 100,
                minRatio: 16 / 9,
                maxRatio: 16 / 9,
                tracks: [newTrack({ id: "1" })],
              },
              {
                // 2 pinned tracks (secondary)
                type: "group",
                gap: 10,
                minHeight: 100,
                minRatio: 6 / 5,
                maxRatio: 16 / 9,
                tracks: [newTrack({ id: "2" }), newTrack({ id: "3" })],
              },
            ],
          },
          {
            // 4 tracks (tertiary)
            type: "group",
            gap: 10,
            minHeight: 100,
            minRatio: 6 / 5,
            maxRatio: 16 / 9,
            tracks: [
              newTrack({ id: "4" }),
              newTrack({ id: "5" }),
              newTrack({ id: "6" }),
              newTrack({ id: "7" }),
            ],
          },
        ],
      },
      { width: 1920, height: 1080 }
    );

    expect(result).toEqual([
      {
        height: 804,
        id: "1",
        track: { id: "1" },
        width: 1431,
        x: 0,
        y: 0,
      },
      {
        height: 390,
        id: "2",
        track: { id: "2" },
        width: 469,
        x: 1451,
        y: 6,
      },
      {
        height: 390,
        id: "3",
        track: { id: "3" },
        width: 469,
        x: 1451,
        y: 406,
      },
      {
        height: 255,
        id: "4",
        track: { id: "4" },
        width: 453,
        x: 38,
        y: 825,
      },
      {
        height: 255,
        id: "5",
        track: { id: "5" },
        width: 453,
        x: 501,
        y: 825,
      },
      {
        height: 255,
        id: "6",
        track: { id: "6" },
        width: 453,
        x: 964,
        y: 825,
      },
      {
        height: 255,
        id: "7",
        track: { id: "7" },
        width: 453,
        x: 1427,
        y: 825,
      },
    ]);
  });
});
