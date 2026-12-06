const prefix = "repmetrics-workout:";
let activeOwner: string | undefined;
let epoch = 0;
export const workoutStorageKey = (ownerId: string, workoutId: string) =>
  `${prefix}${ownerId}:${workoutId}`;
export const workoutStorageEpoch = () => epoch;

export function clearWorkoutRecovery(ownerId: string, workoutId: string) {
  try {
    localStorage.removeItem(workoutStorageKey(ownerId, workoutId));
  } catch {
    /* Storage is optional. */
  }
}

export function clearOtherWorkoutRecovery(ownerId?: string) {
  if (activeOwner !== ownerId) {
    activeOwner = ownerId;
    epoch += 1;
  }
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix) && (!ownerId || !key.startsWith(`${prefix}${ownerId}:`)))
        localStorage.removeItem(key);
    }
  } catch {
    // Workout sessions remain available through the server when browser storage is blocked.
  }
}
