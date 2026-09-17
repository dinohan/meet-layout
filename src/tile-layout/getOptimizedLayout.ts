import { ContainerSize, LayoutTrack } from "../common.type.js";
import {
  GroupDimension,
  GroupNode,
  FlexDimension,
  FlexNode,
  LayoutDimension,
  LayoutNode,
} from "./tile-layout.type.js";

export function getOptimizedLayout<T extends LayoutTrack>(
  node: LayoutNode<T>,
  containerSize: ContainerSize
): LayoutDimension {
  if (node.type === "flex") {
    return getFlexLayout(node, containerSize);
  }

  return getGroupLayout(node, containerSize);
}

/** 이 함수는 종과 횡 배치를 모두 시뮬레이션 한 후, 결과가 (박스 개수, 또는 전체 박스 면적의 합) 더 좋은 쪽을 선택한다. */
function getFlexLayout<T extends LayoutTrack>(
  node: FlexNode<T>,
  containerSize: ContainerSize
): FlexDimension {
  const { width: containerWidth, height: containerHeight } = containerSize;

  const { children, ratio, gap } = node;
  const [firstChild, secondChild] = children;

  /**
   * 자식들을 **횡**으로 배치하는 경우, 첫번째 자식의 공간 정보
   * - 횡으로 배치했으므로, 높이는 전체 높이와 같다.
   * - 너비는 지정된 비율(`ratio`)에 따라 제공된다.
   */
  const h1stDim = getOptimizedLayout(firstChild, {
    ...containerSize,
    width: (containerWidth + gap) * ratio - gap,
  });
  /**
   * 자식들을 **종**으로 배치하는 경우, 첫번째 자식의 공간 정보
   * - 종으로 배치했으므로, 너비는 전체 너비와 같다.
   * - 높이는 지정된 비율(`ratio`)에 따라 제공된다.
   */
  const v1stDim = getOptimizedLayout(firstChild, {
    ...containerSize,
    height: (containerHeight + gap) * ratio - gap,
  });

  /**
   * 자식들을 **횡**으로 배치하는 경우, 두번째 자식의 공간 정보
   * - container.width로 전체 너비에서 첫번째 자식의 최적 너비(`h1stDim.optWidth`)를 뺀 값을 할당 받게 된다.
   */
  const h2ndDim = getOptimizedLayout(secondChild, {
    ...containerSize,
    width: containerWidth - h1stDim.optWidth - gap,
  });
  /**
   * 자식들을 **종**으로 배치하는 경우, 두번째 자식의 공간 정보
   * - container.height로 전체 높이에서 첫번째 자식의 최적 높이(`v1stDim.optHeight`)를 뺀 값을 할당 받게 된다.
   */
  const v2ndDim = getOptimizedLayout(secondChild, {
    ...containerSize,
    height: containerHeight - v1stDim.optHeight - gap,
  });

  if (
    /** 횡으로 배치했을 때 더 많은 박스를 표시할 수 있는 경우, */
    /** 또는, 횡으로 배치했을 때 자식 박스들이 더 큰 면적을 표시하는 경우 */
    v1stDim.area + v2ndDim.area <
    h1stDim.area + h2ndDim.area
  ) {
    /** 현재 노드를 횡배치로 결정 */

    /** 첫번째 자식과 두번째 자식 각각의 최적 너비를 더한 값이 현재 노드의 최적 너비가 된다. */
    const hOptWidth = h1stDim.optWidth + gap + h2ndDim.optWidth;
    /** 횡으로 배치하는 경우, 첫번째 자식과 두번째 자식 중 더 큰 최적 높이가 현재 노드의 최적 높이가 된다. */
    const hOptHeight = Math.max(h1stDim.optHeight, h2ndDim.optHeight);
    /** 전체 너비보다 최적 너비가 작은 경우, 중앙 정렬을 위해 x축 오프셋을 계산한다. */
    const xOffset = (containerWidth - hOptWidth) / 2;

    return {
      width: hOptWidth,
      height: containerHeight,
      optWidth: hOptWidth,
      optHeight: hOptHeight,
      xOffset,
      yOffset: 0,
      /** 두 자식의 최대 표시 박스 개수가 현재 노드의 최대 표시 박스 개수가 된다. */
      maxCount: h1stDim.maxCount + h2ndDim.maxCount,
      /** 두 자식의 면적의 합이 현재 노드의 면적이 된다. */
      area: h1stDim.area + h2ndDim.area,
      firstGroupSize: {
        width: h1stDim.optWidth,
        height: containerHeight,
      },
      secondGroupPosition: {
        xOffset: h1stDim.optWidth + gap,
        yOffset: 0,
      },
      secondGroupSize: {
        width: h2ndDim.optWidth,
        height: containerHeight,
      },
    };
  }

  /** 현재 노드를 종배치로 결정 */

  /** 종으로 배치하는 경우, 첫번째 자식과 두번째 자식 중 더 큰 최적 너비가 현재 노드의 최적 너비가 된다. */
  const vOptWidth = Math.max(v1stDim.optWidth, v2ndDim.optWidth);
  /** 첫번째 자식과 두번째 자식 각각의 최적 높이를 더한 값이 현재 노드의 최적 높이가 된다. */
  const vOptHeight = v1stDim.optHeight + gap + v2ndDim.optHeight;
  /** 전체 높이보다 최적 높이가 작은 경우, 중앙 정렬을 위해 y축 오프셋을 계산한다. */
  const yOffset = (containerHeight - vOptHeight) / 2;

  return {
    width: containerWidth,
    height: vOptHeight,
    optWidth: vOptWidth,
    optHeight: vOptHeight,
    xOffset: 0,
    yOffset,
    maxCount: v1stDim.maxCount + v2ndDim.maxCount,
    area: v1stDim.area + v2ndDim.area,
    firstGroupSize: {
      width: containerWidth,
      height: v1stDim.optHeight,
    },
    secondGroupPosition: {
      xOffset: 0,
      yOffset: v1stDim.optHeight + gap,
    },
    secondGroupSize: {
      width: containerWidth,
      height: v2ndDim.optHeight,
    },
  };
}

/**
 * 주어진 containerSize 내에서 boxes를 최적으로 배치하는 레이아웃을 찾는다.
 *
 * 최적:
 *  1. 화면에 표시되는 박스 수가 최대가 되는 레이아웃
 *  2. 화면에 표시되는 박스 면적의 합이 최대가 되는 레이아웃
 *  3. 빈 공간이 최소가 되는 레이아웃
 */
export function getGroupLayout<T extends LayoutTrack>(
  node: GroupNode<T>,
  containerSize: ContainerSize
): GroupDimension {
  const { width: containerWidth, height: containerHeight } = containerSize;
  const { tracks, minRatio, maxRatio, minHeight: $minHeight, gap } = node;
  const minHeight = Math.min(
    $minHeight,
    containerHeight,
    containerWidth / maxRatio
  );
  const minWidth = getMinWidth({ minHeight, minRatio });
  const count = tracks.length;

  /**
   * 빈 공간의 개수
   * - ex) 3x3 공간에서 박스가 7개인 경우, 빈 공간은 2개이다.
   */
  let minRemain = 0;
  let column = 1;
  let row = 1;
  /** 1개 박스의 너비 */
  let width = Math.min(containerWidth, containerHeight * maxRatio);
  /** 1개 박스의 높이 */
  let height = Math.min(containerHeight, containerWidth / minRatio);
  /** 모든 박스 면적의 합 */
  let maxArea = 0;

  /**
   * 요구하는 박스 개수 `count`부터 1까지, 각각의 박스 개수에 대해 최적의 레이아웃을 찾는다.
   * 단, 최적의 레이아웃을 찾았다면(`maxArea > 0`), 시뮬레이션을 중단한다.
   */
  for (let $count = count; $count >= 1 && maxArea <= 0; $count--) {
    /** column: 1 부터 표시 박스개수까지, 각각의 column 개수에 대해 최적의 레이아웃을 찾는다. */
    for (let cols = 1; cols <= $count; cols++) {
      /** 현재 column 개수에 대한 row 개수*/
      const rows = Math.ceil($count / cols);

      /** 전체 너비를 cols로 나누어 width를 계산한다. */
      let tWidth = (containerWidth + gap) / cols - gap;
      /** 전체 높이를 rows로 나누어 height를 계산한다. */
      let tHeight = (containerHeight + gap) / rows - gap;

      if (tWidth / tHeight < minRatio) {
        /** 가로 세로 비율이 minRatio 보다 작은 경우 (위로 길쭉한 경우)
         * 현재 width에 대한 최대 높이로 맞춘다. */
        tHeight = tWidth / minRatio;
      } else if (tWidth / tHeight > maxRatio) {
        /** 가로 세로 비율이 maxRatio 보다 큰 경우 (옆으로 길쭉한 경우)
         * 현재 height에 대한 최대 너비로 맞춘다. */
        tWidth = tHeight * maxRatio;
      }

      /** 허용되는 최소 높이보다 작은 경우 */
      if (tHeight < minHeight) continue;
      /** 허용되는 최소 너비보다 작은 경우 */
      if (tWidth < minWidth) continue;
      /** 공간을 세로로 벗어나는 경우 */
      if ((tHeight + gap) * rows - gap > containerHeight) continue;
      /** 공간을 가로로 벗어나는 경우 */
      if ((tWidth + gap) * cols - gap > containerWidth) continue;

      /** 1개 박스의 면적 */
      const boxArea = tHeight * tWidth;
      /** 전체 박스 면적의 합 */
      const area = boxArea * $count;

      /** 반복 수행 중 이번 결과가 기존 결과보다 좋은 경우, 기존 결과를 대체한다. */
      if (area >= maxArea) {
        const remain = cols * rows - $count;
        /** 이전 결과와 면적 값이 같지만, 빈 공간 개수가 이전보다 많다면 채택하지 않는다. */
        if (area === maxArea && remain > minRemain) {
          continue;
        }

        /** 기존 결과를 대체한다. */

        maxArea = area;
        minRemain = remain;
        column = cols;
        row = rows;
        width = tWidth;
        height = tHeight;
      }
    }
  }

  const maxCount = Math.min(row * column, count);

  const xOffset = (containerWidth + gap - (width + gap) * column) / 2;
  const yOffset = (containerHeight + gap - (height + gap) * row) / 2;

  /** 마지막 열의 박스 개수, 이는 column보다 작을 수 있다. */
  const lastRowBoxCount = column - minRemain;
  /** 마지막 열에 공간이 남는다면, 가능한 한 너비를 넓힌다. */
  const lastRowBoxWidth = minRemain
    ? Math.min(
        height * maxRatio,
        (containerWidth + gap) / lastRowBoxCount - gap
      )
    : width;
  /** 마지막 열의 x축 오프셋 */
  const lastRowXOffset = minRemain
    ? (containerWidth - ((lastRowBoxWidth + gap) * lastRowBoxCount - gap)) / 2 -
      xOffset
    : 0;

  /**
   * 전체 박스들이 차지하는 너비 (여백 제외)
   * - 가장 왼쪽 박스의 좌측 모서리부터, 가장 오른쪽 박스의 우측 모서리까지의 거리
   */
  const optWidth = (width + gap) * column - gap;
  /**
   * 전체 박스들의 최적 높이 (여백 제외)
   * - 가장 위 박스의 윗 박스의 모서리부터, 가장 아래 박스의 하단 모서리까지의 거리
   */
  const optHeight = (height + gap) * row - gap;

  const area = width * height * maxCount;

  return {
    column,
    row,
    maxCount,
    width: Math.floor(width),
    height: Math.floor(height),
    xOffset: Math.floor(xOffset),
    yOffset: Math.floor(yOffset),
    lastRowBoxWidth: Math.floor(lastRowBoxWidth),
    lastRowXOffset: Math.floor(lastRowXOffset),
    optWidth: Math.floor(optWidth),
    optHeight: Math.floor(optHeight),
    area: Math.floor(area),
  };
}

function getMinWidth({
  minHeight,
  minRatio,
}: {
  minHeight: number;
  minRatio: number;
}): number {
  return minHeight * minRatio;
}
