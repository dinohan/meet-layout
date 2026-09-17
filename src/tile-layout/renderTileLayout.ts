import { ContainerSize, LayoutBox, LayoutTrack } from "../common.type.js";
import { getOptimizedLayout } from "./getOptimizedLayout.js";
import {
  GroupDimension,
  FlexDimension,
  FlexNode,
  LayoutNode,
  GroupNode,
} from "./tile-layout.type.js";

export function renderTileLayout<T extends LayoutTrack>(
  node: LayoutNode<T>,
  containerSize: ContainerSize
): LayoutBox<T>[] {
  const dimension = getOptimizedLayout(node, containerSize);

  if (node.type === "flex") {
    return renderFlexNode(node, dimension as FlexDimension);
  }

  return renderGroupNode(node, dimension as GroupDimension);
}

function renderFlexNode<T extends LayoutTrack>(
  node: FlexNode<T>,
  dimension: FlexDimension
): LayoutBox<T>[] {
  const { children } = node;
  const { xOffset, yOffset } = dimension;

  const [leftNode, rightNode] = children;

  const { firstGroupSize } = dimension;
  const leftGroupBoxes = renderTileLayout(leftNode, firstGroupSize);

  const { secondGroupSize, secondGroupPosition } = dimension;
  const rightGroupBoxes = renderTileLayout(rightNode, secondGroupSize).map(
    (box) => ({
      id: box.id,
      track: box.track,
      x: box.x + secondGroupPosition.xOffset,
      y: box.y + secondGroupPosition.yOffset,
      width: box.width,
      height: box.height,
    })
  );

  return [...leftGroupBoxes, ...rightGroupBoxes].map((box) => ({
    id: box.id,
    x: box.x + xOffset,
    y: box.y + yOffset,
    width: box.width,
    height: box.height,
    track: box.track,
  }));
}

function renderGroupNode<T extends LayoutTrack>(
  node: GroupNode<T>,
  dimension: GroupDimension
): LayoutBox<T>[] {
  const { tracks, gap } = node;
  const {
    width,
    height,
    column,
    row,
    lastRowBoxWidth,
    maxCount,
    xOffset,
    yOffset,
    lastRowXOffset,
  } = dimension;

  const result = tracks.slice(0, maxCount).map<LayoutBox<T>>((track, index) => {
    const columnIndex = index % column;
    const rowIndex = Math.floor(index / column);

    const isLastRow = rowIndex === row - 1;

    const boxWidth = isLastRow ? lastRowBoxWidth : width;
    const boxHeight = height;

    const x = columnIndex * (boxWidth + gap) + xOffset;
    const y = rowIndex * (boxHeight + gap);

    return {
      id: track.id,
      x: isLastRow && row !== 1 ? lastRowXOffset + x : x,
      y: yOffset + y,
      width: boxWidth,
      height: boxHeight,
      track,
    };
  });

  return result;
}
