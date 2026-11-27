import { FaDumbbell } from "react-icons/fa6"
import styles from "../styles/workouts.module.css"

export function WorkoutOrbArtwork({ variant = "default" }: { variant?: "default" | "training" }) {
  const training = variant === "training"

  return (
    <>
      <span
        className={`${styles.orbitTrack} ${styles.orbitTrackPrimary} ${training ? styles.orbitTrackTraining : ""}`}
        aria-hidden="true"
      >
        <i className={styles.orbitPoint} />
      </span>
      {!training && (
        <span
          className={`${styles.orbitTrack} ${styles.orbitTrackSecondary}`}
          aria-hidden="true"
        >
          <i className={`${styles.orbitPoint} ${styles.orbitPointSecondary}`} />
        </span>
      )}
      <span className={`${styles.orbRing} ${training ? styles.orbRingTraining : ""}`} aria-hidden="true" />
      <span className={`${styles.orbCore} ${training ? styles.orbCoreTraining : ""}`}>
        <FaDumbbell aria-hidden="true" />
      </span>
    </>
  )
}
