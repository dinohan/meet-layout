import { ContainerSize, LayoutBox } from "../common.type";
import { getOptimizedLayout } from "./getOptimizedLayout";
import {
  GroupDimension,
  FlexDimension,
  FlexNode,
  LayoutNode,
  GroupNode,
} from "./tile-layout.type";

export function renderTileLayout<T extends LayoutNode>(
  node: T,
  containerSize: T extends FlexNode ? ContainerSize : never
): LayoutBox[] {
  const dimension = getOptimizedLayout(node, containerSize);

  if (node.type === "flex") {
    return renderFlexNode(node, dimension as FlexDimension);
  }

  return renderGroupNode(node, dimension as GroupDimension);
}

function renderFlexNode(node: FlexNode, dimension: FlexDimension): LayoutBox[] {
  const { children } = node;
  const { xOffset, yOffset } = dimension;

  const [leftNode, rightNode] = children;

  const { firstGroupSize } = dimension;
  const leftGroupBoxes = renderTileLayout(leftNode, firstGroupSize);

  const { secondGroupSize, secondGroupPosition } = dimension;
  const rightGroupBoxes = renderTileLayout(rightNode, secondGroupSize).map(
    (box) => ({
      ...box,
      x: box.x + secondGroupPosition.xOffset,
      y: box.y + secondGroupPosition.yOffset,
    })
  );

  return [...leftGroupBoxes, ...rightGroupBoxes].map((box) => ({
    ...box,
    x: box.x + xOffset,
    y: box.y + yOffset,
  }));
}

function renderGroupNode(
  node: GroupNode,
  dimension: GroupDimension
): LayoutBox[] {
  const { boxes, gap } = node;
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

  const result = boxes.slice(0, maxCount).map<LayoutBox>((box, index) => {
    const columnIndex = index % column;
    const rowIndex = Math.floor(index / column);

    const isLastRow = rowIndex === row - 1;

    const boxWidth = isLastRow ? lastRowBoxWidth : width;
    const boxHeight = height;

    const x = columnIndex * (boxWidth + gap) + xOffset;
    const y = rowIndex * (boxHeight + gap);

    return {
      ...box,
      x: isLastRow && row !== 1 ? lastRowXOffset + x : x,
      y: yOffset + y,
      width: boxWidth,
      height: boxHeight,
    };
  });

  return result;
}
