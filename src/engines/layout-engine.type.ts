import type { ContainerSize, LayoutBox, LayoutTrack } from "../common.type.js";

/** A semantic role used by conferencing UIs when allocating screen space. */
export type ParticipantKind = "regular" | "pinned" | "screen";

export interface LayoutParticipant extends LayoutTrack {
  kind?: ParticipantKind;
  /** Higher values are kept visible first when the viewport cannot fit everyone. */
  priority?: number;
}

export interface StabilityPolicy {
  /**
   * Maximum area sacrificed from the static optimum. `0.03` means candidates
   * using at least 97% of A* are eligible for the stability objective.
   */
  areaSlackRatio: number;
  movementWeight: number;
  resizeWeight: number;
}

export interface LayoutEngineInput<T extends LayoutParticipant = LayoutParticipant> {
  viewport: ContainerSize;
  participants: readonly T[];
  previous?: readonly LayoutBox<T>[];
  /** Viewport that produced `previous`; defaults to the current viewport. */
  previousViewport?: ContainerSize;
  aspectRatio?: number;
  gap?: number;
  minTileHeight?: number;
  stability?: Partial<StabilityPolicy>;
}

export type CapabilitySupport = "native" | "adapter" | "unsupported";

export interface LayoutEngineCapabilities {
  pin: CapabilitySupport;
  screenShare: CapabilitySupport;
  customGap: CapabilitySupport;
  historyAware: CapabilitySupport;
  areaStabilityControl: CapabilitySupport;
}

export interface LayoutDiagnostics {
  /** Number of geometry candidates considered for the chosen visible set. */
  candidateCount: number;
  /** Static maximum area A*, normalized by viewport area. */
  areaOptimalUtilization: number;
  /** Area of the selected stable candidate, normalized by viewport area. */
  selectedUtilization: number;
  /** `(A* - selected area) / A*`; zero when A* is selected. */
  areaLossRatio: number;
  /** Mean normalized center displacement among participants visible in both frames. */
  movement: number;
  /** Mean normalized width/height change among participants visible in both frames. */
  resize: number;
  strategy: string;
}

export interface LayoutEngineResult<T extends LayoutParticipant = LayoutParticipant> {
  engineId: string;
  boxes: LayoutBox<T>[];
  hiddenIds: string[];
  diagnostics: LayoutDiagnostics;
}

export interface LayoutEngine<T extends LayoutParticipant = LayoutParticipant> {
  readonly id: string;
  readonly label: string;
  readonly capabilities: LayoutEngineCapabilities;
  layout(input: LayoutEngineInput<T>): LayoutEngineResult<T>;
}

export const DEFAULT_STABILITY_POLICY: StabilityPolicy = {
  areaSlackRatio: 0,
  movementWeight: 1,
  resizeWeight: 0.35,
};

export function resolveStabilityPolicy(
  policy: Partial<StabilityPolicy> | undefined
): StabilityPolicy {
  return {
    areaSlackRatio: clamp(policy?.areaSlackRatio ?? 0, 0, 0.5),
    movementWeight: Math.max(
      0,
      policy?.movementWeight ?? DEFAULT_STABILITY_POLICY.movementWeight
    ),
    resizeWeight: Math.max(
      0,
      policy?.resizeWeight ?? DEFAULT_STABILITY_POLICY.resizeWeight
    ),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
