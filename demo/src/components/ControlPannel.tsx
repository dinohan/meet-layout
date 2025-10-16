import styles from "./ControlPannel.module.scss";
import { useLayoutStore } from "../state/useLayoutStore";

export function ControlPannel() {
  const screenShareTracks = useLayoutStore((state) => state.screenShareTracks);
  const pinnedTracks = useLayoutStore((state) => state.pinnedTracks);
  const tracks = useLayoutStore((state) => state.tracks);

  return (
    <section className={styles.controlPannel}>
      <button
        onClick={() => useLayoutStore.getState().actions.addScreenShareTrack()}
      >
        Add Screen Share Track
      </button>
      <ul>
        {screenShareTracks.map((track) => (
          <li key={track.id} className={styles.track}>
            <div>{track.name}</div>
            <button
              onClick={() =>
                useLayoutStore.getState().actions.removeScreenShareTrack(track)
              }
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <button
        onClick={() => useLayoutStore.getState().actions.addPinnedTrack()}
      >
        Add Pinned Track
      </button>
      <ul>
        {pinnedTracks.map((track) => (
          <li key={track.id} className={styles.track}>
            <div>{track.name}</div>
            <button
              onClick={() =>
                useLayoutStore.getState().actions.removePinnedTrack(track)
              }
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <button onClick={() => useLayoutStore.getState().actions.addTrack()}>
        Add Track
      </button>
      <ul>
        {tracks.map((track) => (
          <li key={track.id} className={styles.track}>
            <div>{track.name}</div>
            <button
              onClick={() =>
                useLayoutStore.getState().actions.removeTrack(track)
              }
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
