import { renderTileLayout } from "meet-layout";
import type { LayoutNode, ContainerSize } from "meet-layout";
import styles from "./Layout.module.css";
import { useEffect, useRef, useState } from "react";
import { useLayoutStore, type Track } from "../state/useLayoutStore";
import { motion } from "motion/react";

const screenShareTrackConfig = {
  type: "group",
  minRatio: 16 / 9,
  maxRatio: 16 / 9,
  minHeight: 100,
  gap: 8,
} as const;

const pinnedTrackConfig = {
  type: "group",
  minRatio: 1,
  maxRatio: 16 / 9,
  minHeight: 100,
  gap: 8,
} as const;

const trackConfig = {
  type: "group",
  minRatio: 1,
  maxRatio: 16 / 9,
  minHeight: 100,
  gap: 8,
} as const;

function useLayoutNode(): LayoutNode<Track> | null {
  const screenShareTracks = useLayoutStore((state) => state.screenShareTracks);
  const pinnedTracks = useLayoutStore((state) => state.pinnedTracks);
  const tracks = useLayoutStore((state) => state.tracks);

  if (
    screenShareTracks.length > 0 &&
    pinnedTracks.length > 0 &&
    tracks.length > 0
  ) {
    return {
      type: "flex",
      gap: 16,
      ratio: 3 / 4,
      children: [
        {
          type: "flex",
          gap: 16,
          ratio: 3 / 4,
          children: [
            {
              ...screenShareTrackConfig,
              tracks: screenShareTracks,
            },
            {
              ...pinnedTrackConfig,
              tracks: pinnedTracks,
            },
          ],
        },
        {
          ...trackConfig,
          tracks: tracks,
        },
      ],
    };
  }

  if (
    screenShareTracks.length > 0 &&
    pinnedTracks.length === 0 &&
    tracks.length > 0
  ) {
    return {
      type: "flex",
      gap: 16,
      ratio: 3 / 4,
      children: [
        {
          ...screenShareTrackConfig,
          tracks: screenShareTracks,
        },
        {
          ...trackConfig,
          tracks: tracks,
        },
      ],
    };
  }

  if (
    screenShareTracks.length === 0 &&
    pinnedTracks.length > 0 &&
    tracks.length > 0
  ) {
    return {
      type: "flex",
      gap: 16,
      ratio: 3 / 4,
      children: [
        {
          ...pinnedTrackConfig,
          tracks: pinnedTracks,
        },
        {
          ...trackConfig,
          tracks: tracks,
        },
      ],
    };
  }

  if (
    screenShareTracks.length > 0 &&
    pinnedTracks.length > 0 &&
    tracks.length === 0
  ) {
    return {
      type: "flex",
      gap: 16,
      ratio: 3 / 4,
      children: [
        {
          ...screenShareTrackConfig,
          tracks: screenShareTracks,
        },
        {
          ...pinnedTrackConfig,
          tracks: pinnedTracks,
        },
      ],
    };
  }

  if (
    screenShareTracks.length > 0 &&
    pinnedTracks.length === 0 &&
    tracks.length === 0
  ) {
    return {
      ...screenShareTrackConfig,
      tracks: screenShareTracks,
    };
  }

  if (
    screenShareTracks.length === 0 &&
    pinnedTracks.length > 0 &&
    tracks.length === 0
  ) {
    return {
      ...pinnedTrackConfig,
      tracks: pinnedTracks,
    };
  }

  if (
    screenShareTracks.length === 0 &&
    pinnedTracks.length === 0 &&
    tracks.length > 0
  ) {
    return {
      ...trackConfig,
      tracks,
    };
  }

  return null;
}

export function Layout() {
  const [containerSize, setContainerSize] = useState<ContainerSize>({
    width: 1920,
    height: 1080,
  });
  const layoutNode = useLayoutNode();

  const boxes = layoutNode
    ? renderTileLayout<Track>(layoutNode, containerSize)
    : [];

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(function observeContainerSize() {
    if (containerRef.current) {
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        const { width, height } = entry.contentRect;
        setContainerSize({ width, height });
      });
      observer.observe(containerRef.current);

      return () => observer.disconnect();
    }
  }, []);

  return (
    <main className={styles.layout}>
      <div className={styles.boxes} ref={containerRef}>
        {boxes.map((box) => (
          <motion.div
            className={styles.box}
            key={box.id}
            style={{
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
            }}
          >
            {box.track.name}
          </motion.div>
        ))}
      </div>
    </main>
  );
}
