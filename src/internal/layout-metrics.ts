import type { ContainerSize, LayoutBox, LayoutTrack } from "../common.type.js";

export interface TransitionMetrics {
  movement: number;
  resize: number;
  sharedCount: number;
  enteredIds: string[];
  exitedIds: string[];
  churn: number;
}

export interface ConstraintViolations {
  nonFiniteOrNonPositive: number;
  outOfBounds: number;
  duplicateIds: number;
  overlaps: number;
  aspectRatio: number;
  missingIds: number;
  unexpectedIds: number;
}

export interface LayoutValidationOptions {
  expectedIds?: readonly string[];
  aspectRatio?: number;
  epsilon?: number;
  aspectEpsilonPx?: number;
}

export function calculateUtilization<T extends LayoutTrack>(
  boxes: readonly LayoutBox<T>[],
  viewport: ContainerSize
): number {
  const viewportArea = viewport.width * viewport.height;
  if (viewportArea <= 0) return 0;

  return (
    boxes.reduce((sum, box) => sum + box.width * box.height, 0) / viewportArea
  );
}

/**
 * Centers and sizes are normalized in their own frame's viewport before the
 * delta is computed. This avoids counting a pure responsive resize as motion.
 */
export function calculateTransition<T extends LayoutTrack>(
  previous: readonly LayoutBox<T>[] | undefined,
  next: readonly LayoutBox<T>[],
  viewport: ContainerSize,
  previousViewport: ContainerSize = viewport
): TransitionMetrics {
  const previousBoxes = previous ?? [];
  const previousById = new Map(previousBoxes.map((box) => [box.id, box]));
  const nextById = new Map(next.map((box) => [box.id, box]));
  const enteredIds = next
    .filter((box) => !previousById.has(box.id))
    .map((box) => box.id);
  const exitedIds = previousBoxes
    .filter((box) => !nextById.has(box.id))
    .map((box) => box.id);

  const width = Math.max(viewport.width, Number.EPSILON);
  const height = Math.max(viewport.height, Number.EPSILON);
  const previousWidth = Math.max(previousViewport.width, Number.EPSILON);
  const previousHeight = Math.max(previousViewport.height, Number.EPSILON);
  let movement = 0;
  let resize = 0;
  let sharedCount = 0;

  for (const previousBox of previousBoxes) {
    const nextBox = nextById.get(previousBox.id);
    if (!nextBox) continue;

    const previousCenterX = previousBox.x + previousBox.width / 2;
    const previousCenterY = previousBox.y + previousBox.height / 2;
    const nextCenterX = nextBox.x + nextBox.width / 2;
    const nextCenterY = nextBox.y + nextBox.height / 2;

    movement +=
      Math.hypot(
        nextCenterX / width - previousCenterX / previousWidth,
        nextCenterY / height - previousCenterY / previousHeight
      ) / Math.SQRT2;
    resize +=
      0.5 *
      (Math.abs(nextBox.width / width - previousBox.width / previousWidth) +
        Math.abs(nextBox.height / height - previousBox.height / previousHeight));
    sharedCount += 1;
  }

  const unionSize = new Set([
    ...previousBoxes.map((box) => box.id),
    ...next.map((box) => box.id),
  ]).size;

  return {
    movement: sharedCount > 0 ? movement / sharedCount : 0,
    resize: sharedCount > 0 ? resize / sharedCount : 0,
    sharedCount,
    enteredIds,
    exitedIds,
    churn: unionSize > 0 ? (enteredIds.length + exitedIds.length) / unionSize : 0,
  };
}

export function validateLayout<T extends LayoutTrack>(
  boxes: readonly LayoutBox<T>[],
  viewport: ContainerSize,
  options: LayoutValidationOptions = {}
): ConstraintViolations {
  const epsilon = options.epsilon ?? 0.5;
  const expectedIds = new Set(options.expectedIds ?? boxes.map((box) => box.id));
  const actualIds = new Set<string>();
  const violations: ConstraintViolations = {
    nonFiniteOrNonPositive: 0,
    outOfBounds: 0,
    duplicateIds: 0,
    overlaps: 0,
    aspectRatio: 0,
    missingIds: 0,
    unexpectedIds: 0,
  };

  for (const box of boxes) {
    if (
      !Number.isFinite(box.x + box.y + box.width + box.height) ||
      box.width <= 0 ||
      box.height <= 0
    ) {
      violations.nonFiniteOrNonPositive += 1;
    }
    if (
      box.x < -epsilon ||
      box.y < -epsilon ||
      box.x + box.width > viewport.width + epsilon ||
      box.y + box.height > viewport.height + epsilon
    ) {
      violations.outOfBounds += 1;
    }
    if (actualIds.has(box.id)) violations.duplicateIds += 1;
    actualIds.add(box.id);

    if (
      options.aspectRatio !== undefined &&
      Math.abs(box.width - box.height * options.aspectRatio) >
        (options.aspectEpsilonPx ?? epsilon)
    ) {
      violations.aspectRatio += 1;
    }
  }

  for (let firstIndex = 0; firstIndex < boxes.length; firstIndex += 1) {
    const first = boxes[firstIndex];
    if (!first) continue;
    for (
      let secondIndex = firstIndex + 1;
      secondIndex < boxes.length;
      secondIndex += 1
    ) {
      const second = boxes[secondIndex];
      if (!second) continue;
      const overlapWidth =
        Math.min(first.x + first.width, second.x + second.width) -
        Math.max(first.x, second.x);
      const overlapHeight =
        Math.min(first.y + first.height, second.y + second.height) -
        Math.max(first.y, second.y);
      if (overlapWidth > epsilon && overlapHeight > epsilon) {
        violations.overlaps += 1;
      }
    }
  }

  for (const id of expectedIds) {
    if (!actualIds.has(id)) violations.missingIds += 1;
  }
  for (const id of actualIds) {
    if (!expectedIds.has(id)) violations.unexpectedIds += 1;
  }

  return violations;
}

export function totalConstraintViolations(
  violations: ConstraintViolations
): number {
  return Object.values(violations).reduce((sum, value) => sum + value, 0);
}
