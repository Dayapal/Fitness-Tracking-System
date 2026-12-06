import type { Starter } from "@repmetrics/shared/planning";

export const starterRoutines: {
  key: Starter["key"];
  name: string;
  entries: [string, number, number][];
}[] = [
  {
    key: "push-day",
    name: "Push Day",
    entries: [
      ["barbell-bench-press", 3, 8],
      ["seated-dumbbell-shoulder-press", 3, 10],
      ["cable-triceps-pushdown", 2, 12],
    ],
  },
  {
    key: "pull-day",
    name: "Pull Day",
    entries: [
      ["lat-pulldown", 3, 10],
      ["seated-cable-row", 3, 10],
      ["dumbbell-curl", 2, 12],
    ],
  },
  {
    key: "leg-day",
    name: "Leg Day",
    entries: [
      ["barbell-back-squat", 3, 8],
      ["seated-leg-curl", 3, 12],
      ["standing-machine-calf-raise", 2, 15],
    ],
  },
  {
    key: "upper-body",
    name: "Upper Body",
    entries: [
      ["dumbbell-bench-press", 3, 10],
      ["one-arm-dumbbell-row", 3, 10],
      ["dumbbell-lateral-raise", 2, 12],
    ],
  },
  {
    key: "lower-body",
    name: "Lower Body",
    entries: [
      ["goblet-squat", 3, 10],
      ["dumbbell-romanian-deadlift", 3, 10],
      ["dumbbell-reverse-lunge", 2, 8],
    ],
  },
  {
    key: "full-body",
    name: "Full Body",
    entries: [
      ["goblet-squat", 3, 10],
      ["push-up", 3, 8],
      ["lat-pulldown", 3, 10],
    ],
  },
  {
    key: "push-pull-legs",
    name: "Push Pull Legs",
    entries: [
      ["dumbbell-bench-press", 3, 8],
      ["seated-cable-row", 3, 10],
      ["leg-press", 3, 10],
    ],
  },
];
