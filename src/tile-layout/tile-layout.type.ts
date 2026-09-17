import { LayoutTrack } from "../common.type.js";

/** 실제 박스를 소유하고 있는 노드 */
export interface GroupNode<T extends LayoutTrack> {
  type: "group";
  /** 자식 박스들의 최소 비율 */
  minRatio: number;
  /** 자식 박스들의 최대 비율 */
  maxRatio: number;
  /** 자식 박스들의 최소 높이 */
  minHeight: number;
  /** 자식 박스들 사이의 여백 */
  gap: number;
  /** 자식 박스들 */
  tracks: T[];
}

/** 자식 노드를 가지는 노드 */
export interface FlexNode<T extends LayoutTrack> {
  type: "flex";
  /** 자식 그룹 사이의 여백 */
  gap: number;
  /**
   * first child node의 최대 비율
   * @example first / (first + second)
   */
  ratio: number;
  /** 자식 노드 */
  children: [LayoutNode<T>, LayoutNode<T>];
}

export type LayoutNode<T extends LayoutTrack> = FlexNode<T> | GroupNode<T>;

interface Dimension {
  /** 환경 내에서 표시할 수 있는 최대 박스 개수 */
  maxCount: number;
  /** 여백을 제외한 최적화된 너비 */
  optWidth: number;
  /** 여백을 제외한 최적화된 높이 */
  optHeight: number;
  /** 실제 박스들이 차지하는 면적 */
  area: number;
}

interface Position {
  xOffset: number;
  yOffset: number;
}

interface Size {
  width: number;
  height: number;
}

export interface FlexDimension extends Dimension, Position, Size {
  /** 첫번째 자식 그룹의 크기 */
  firstGroupSize: Size;
  /** 두번째 자식 그룹의 시작 좌표 */
  secondGroupPosition: Position;
  /** 두번째 자식 그룹의 크기 */
  secondGroupSize: Size;
}

export interface GroupDimension extends Position, Size, Dimension {
  column: number;
  row: number;
  /** 마지막 열에 빈 공간이 있는 경우, expend된 너비 */
  lastRowBoxWidth: number;
  /** 마지막 열에 빈 공간이 있는 경우, 마지막 열 박스들의 시작 좌표 */
  lastRowXOffset: number;
}

export type LayoutDimension = FlexDimension | GroupDimension;
