import { describe, expect, it } from "vitest";
import { renderTileLayout } from "./renderTileLayout";
import { LayoutBox } from "../common.type";

const initialBox = {
  x: 0,
  y: 0,
  width: 0,
  height: 0,
};

function newBox(item: { id?: string; identity?: string }): LayoutBox {
  if (!item.id && !item.identity) {
    throw new Error("id or identity is required");
  }

  return {
    id: item.id ?? item.identity!,
    ...initialBox,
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
                boxes: [newBox({ id: "1" })],
              },
              {
                // 2 pinned boxes (secondary)
                type: "group",
                gap: 10,
                minHeight: 100,
                minRatio: 6 / 5,
                maxRatio: 16 / 9,
                boxes: [newBox({ id: "2" }), newBox({ id: "3" })],
              },
            ],
          },
          {
            // 4 boxes (tertiary)
            type: "group",
            gap: 10,
            minHeight: 100,
            minRatio: 6 / 5,
            maxRatio: 16 / 9,
            boxes: [
              newBox({ id: "4" }),
              newBox({ id: "5" }),
              newBox({ id: "6" }),
              newBox({ id: "7" }),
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
        width: 1431,
        x: 0,
        y: 0,
      },
      {
        height: 390,
        id: "2",
        width: 469,
        x: 1451,
        y: 6,
      },
      {
        height: 390,
        id: "3",
        width: 469,
        x: 1451,
        y: 406,
      },
      {
        height: 255,
        id: "4",
        width: 453,
        x: 38,
        y: 825,
      },
      {
        height: 255,
        id: "5",
        width: 453,
        x: 501,
        y: 825,
      },
      {
        height: 255,
        id: "6",
        width: 453,
        x: 964,
        y: 825,
      },
      {
        height: 255,
        id: "7",
        width: 453,
        x: 1427,
        y: 825,
      },
    ]);
  });
});
