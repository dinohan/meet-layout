export interface LayoutTrack {
  id: string;
}

export interface LayoutBox<T extends LayoutTrack> {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  track: T;
}

export interface ContainerSize {
  width: number;
  height: number;
}
