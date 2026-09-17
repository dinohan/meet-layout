import {
  calculateTransition,
  calculateUtilization,
} from "../internal/layout-metrics.js";
import { renderTileLayout } from "../tile-layout/renderTileLayout.js";
import type { GroupNode, LayoutNode } from "../tile-layout/tile-layout.type.js";
import type {
  LayoutEngine,
  LayoutEngineInput,
  LayoutEngineResult,
  LayoutParticipant,
  ParticipantKind,
} from "./layout-engine.type.js";

const KIND_ORDER: ParticipantKind[] = ["screen", "pinned", "regular"];

export class MeetLayoutEngine<T extends LayoutParticipant = LayoutParticipant>
  implements LayoutEngine<T>
{
  readonly id = "meet-layout-current";
  readonly label = "Legacy v0 (internal baseline)";
  readonly capabilities = {
    pin: "native",
    screenShare: "native",
    customGap: "native",
    historyAware: "unsupported",
    areaStabilityControl: "unsupported",
  } as const;

  layout(input: LayoutEngineInput<T>): LayoutEngineResult<T> {
    const node = buildMeetLayoutNode(input.participants, {
      aspectRatio: input.aspectRatio ?? 16 / 9,
      gap: input.gap ?? 8,
      minTileHeight: input.minTileHeight ?? 0,
    });
    const boxes = node ? renderTileLayout(node, input.viewport) : [];
    const visibleIds = new Set(boxes.map((box) => box.id));
    const utilization = calculateUtilization(boxes, input.viewport);
    const transition = calculateTransition(
      input.previous,
      boxes,
      input.viewport,
      input.previousViewport
    );

    return {
      engineId: this.id,
      boxes,
      hiddenIds: input.participants
        .filter((participant) => !visibleIds.has(participant.id))
        .map((participant) => participant.id),
      diagnostics: {
        candidateCount: node ? 1 : 0,
        areaOptimalUtilization: utilization,
        selectedUtilization: utilization,
        areaLossRatio: 0,
        movement: transition.movement,
        resize: transition.resize,
        strategy: "recursive Group/Flex tree",
      },
    };
  }
}

export interface MeetLayoutNodeOptions {
  aspectRatio: number;
  gap: number;
  minTileHeight: number;
}

/**
 * Converts conferencing semantics into the original recursive Group/Flex
 * grammar. Exported so the proposed search can include the current library's
 * answer as a real candidate instead of merely reimplementing it.
 */
export function buildMeetLayoutNode<T extends LayoutParticipant>(
  participants: readonly T[],
  options: MeetLayoutNodeOptions
): LayoutNode<T> | undefined {
  const groups = KIND_ORDER.map((kind) => ({
    kind,
    participants: participants.filter(
      (participant) => (participant.kind ?? "regular") === kind
    ),
  })).filter((group) => group.participants.length > 0);

  const nodes = groups.map(({ participants: groupParticipants }) =>
    createGroup(groupParticipants, options)
  );
  const first = nodes[0];
  if (!first) return undefined;

  return nodes.slice(1).reduce<LayoutNode<T>>(
    (accumulator, node, index) => ({
      type: "flex",
      gap: options.gap,
      // Screen share/pinned groups keep most of the available region.
      ratio: index === 0 ? 0.72 : 0.75,
      children: [accumulator, node],
    }),
    first
  );
}

function createGroup<T extends LayoutParticipant>(
  participants: readonly T[],
  options: MeetLayoutNodeOptions
): GroupNode<T> {
  return {
    type: "group",
    tracks: [...participants],
    minRatio: options.aspectRatio,
    maxRatio: options.aspectRatio,
    minHeight: options.minTileHeight,
    gap: options.gap,
  };
}

export const meetLayoutEngine = new MeetLayoutEngine();
