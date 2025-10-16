import type { LayoutTrack } from "meet-layout";
import { create } from "zustand";

export interface Track extends LayoutTrack {
  name: string;
}

interface LayoutState {
  screenShareTracks: Track[];
  pinnedTracks: Track[];
  tracks: Track[];
}

interface LayoutActions {
  addScreenShareTrack: () => void;
  removeScreenShareTrack: (track: Track) => void;
  addPinnedTrack: () => void;
  removePinnedTrack: (track: Track) => void;
  addTrack: () => void;
  removeTrack: (track: Track) => void;
}

interface LayoutStore extends LayoutState {
  actions: LayoutActions;
}

let trackId = 0;

export const useLayoutStore = create<LayoutStore>()((set) => ({
  screenShareTracks: [],
  pinnedTracks: [],
  tracks: [],
  actions: {
    addScreenShareTrack: () => {
      trackId++;
      const track = { id: trackId.toString(), name: `Screen Share ${trackId}` };
      set((state) => ({
        screenShareTracks: [...state.screenShareTracks, track],
      }));
    },
    removeScreenShareTrack: (track) => {
      set((state) => ({
        screenShareTracks: state.screenShareTracks.filter(
          (t) => t.id !== track.id
        ),
      }));
    },
    addPinnedTrack: () => {
      trackId++;
      const track = { id: trackId.toString(), name: `Pinned ${trackId}` };
      set((state) => ({
        pinnedTracks: [...state.pinnedTracks, track],
      }));
    },
    removePinnedTrack: (track) => {
      set((state) => ({
        pinnedTracks: state.pinnedTracks.filter((t) => t.id !== track.id),
      }));
    },
    addTrack: () => {
      trackId++;
      const track = { id: trackId.toString(), name: `Track ${trackId}` };
      set((state) => ({
        tracks: [...state.tracks, track],
      }));
    },
    removeTrack: (track) => {
      set((state) => ({
        tracks: state.tracks.filter((t) => t.id !== track.id),
      }));
    },
  },
}));
