import { FaDumbbell } from "react-icons/fa6"
import styles from "../styles/workouts.module.css"

export function WorkoutOrbArtwork() {
  return (
    <>
      <span
        className={`${styles.orbitTrack} ${styles.orbitTrackPrimary}`}
        aria-hidden="true"
      >
        <i className={styles.orbitPoint} />
      </span>
      <span
        className={`${styles.orbitTrack} ${styles.orbitTrackSecondary}`}
        aria-hidden="true"
      >
        <i className={`${styles.orbitPoint} ${styles.orbitPointSecondary}`} />
      </span>
      <span className={styles.orbRing} aria-hidden="true" />
      <span className={styles.orbCore}>
        <FaDumbbell aria-hidden="true" />
      </span>
    </>
  )
}
