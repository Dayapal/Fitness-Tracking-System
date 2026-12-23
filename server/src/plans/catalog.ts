import type { StarterPlan } from "@repmetrics/shared";

export const starterPlansCatalog: StarterPlan[] = [
  // Home workouts (5)
  {
    planKey: "home-beginner-full-body",
    name: "Beginner Full Body",
    category: "home",
    difficulty: "beginner",
    daysPerWeek: 3,
    equipmentSummary: "No equipment required",
    description:
      "Three balanced full-body sessions building foundational pushing, leg, hinge, and core strength at home.",
    schedule: [
      {
        day: "mon",
        title: "Full Body A",
        exerciseKeys: ["incline-push-up", "bodyweight-squat", "glute-bridge", "dead-bug"],
      },
      {
        day: "wed",
        title: "Full Body B",
        exerciseKeys: ["push-up", "bodyweight-reverse-lunge", "superman", "forearm-plank"],
      },
      {
        day: "fri",
        title: "Full Body C",
        exerciseKeys: ["wide-push-up", "wall-sit", "bird-dog", "single-leg-calf-raise"],
      },
    ],
  },
  {
    planKey: "home-no-equipment-strength",
    name: "No Equipment Strength",
    category: "home",
    difficulty: "intermediate",
    daysPerWeek: 4,
    equipmentSummary: "No equipment (optional sturdy bench/step)",
    description:
      "Four progressive bodyweight strength days pairing upper-body push, posterior chain, legs, and trunk control.",
    schedule: [
      {
        day: "mon",
        title: "Upper Push",
        exerciseKeys: ["decline-push-up", "diamond-push-up", "pike-push-up", "shoulder-taps"],
      },
      {
        day: "tue",
        title: "Lower Strength",
        exerciseKeys: [
          "bulgarian-split-squat",
          "single-leg-glute-bridge",
          "walking-lunges",
          "single-leg-calf-raise",
        ],
      },
      {
        day: "thu",
        title: "Upper & Back Control",
        exerciseKeys: ["archer-push-up", "reverse-plank", "prone-y-raise", "bench-triceps-dips"],
      },
      {
        day: "fri",
        title: "Legs & Core",
        exerciseKeys: ["bodyweight-squat", "jump-squat", "lying-leg-raises", "side-plank"],
      },
    ],
  },
  {
    planKey: "home-fat-loss-conditioning",
    name: "Home Fat-Loss Conditioning",
    category: "home",
    difficulty: "beginner",
    daysPerWeek: 4,
    equipmentSummary: "No equipment required",
    description:
      "High-energy bodyweight conditioning intervals paired with core endurance and active mobility recovery.",
    schedule: [
      {
        day: "mon",
        title: "Cardio Circuit",
        exerciseKeys: ["jumping-jacks", "squat-thrusts", "mountain-climbers", "high-knees"],
      },
      {
        day: "wed",
        title: "Full Body Burn",
        exerciseKeys: ["burpees", "bodyweight-squat", "push-up", "skaters"],
      },
      {
        day: "fri",
        title: "Agility & Core",
        exerciseKeys: ["bear-crawl", "inchworms", "bicycle-crunches", "flutter-kicks"],
      },
      {
        day: "sat",
        title: "Active Mobility",
        exerciseKeys: [
          "cat-cow",
          "worlds-greatest-stretch",
          "hip-flexor-stretch",
          "hamstring-stretch",
        ],
      },
    ],
  },
  {
    planKey: "home-core-strength",
    name: "Core Strength",
    category: "home",
    difficulty: "beginner",
    daysPerWeek: 3,
    equipmentSummary: "No equipment (optional exercise mat)",
    description:
      "Focused anterior, lateral, oblique, and spinal-stability core work designed to pair with any routine.",
    schedule: [
      {
        day: "mon",
        title: "Stability Focus",
        exerciseKeys: ["forearm-plank", "dead-bug", "bird-dog", "side-plank"],
      },
      {
        day: "wed",
        title: "Dynamic Core",
        exerciseKeys: [
          "bicycle-crunches",
          "reverse-crunches",
          "russian-twists",
          "mountain-climbers",
        ],
      },
      {
        day: "fri",
        title: "Control & Endurance",
        exerciseKeys: ["lying-leg-raises", "flutter-kicks", "reverse-plank", "shoulder-taps"],
      },
    ],
  },
  {
    planKey: "home-mobility-flexibility",
    name: "Mobility and Flexibility",
    category: "home",
    difficulty: "beginner",
    daysPerWeek: 4,
    equipmentSummary: "No equipment required",
    description:
      "Short joint-health sessions targeting ankles, hips, thoracic spine, shoulders, and hamstrings.",
    schedule: [
      {
        day: "mon",
        title: "Spine & Shoulders",
        exerciseKeys: ["cat-cow", "thoracic-rotations", "arm-circles", "prone-t-raise"],
      },
      {
        day: "wed",
        title: "Hips & Ankles",
        exerciseKeys: [
          "worlds-greatest-stretch",
          "hip-flexor-stretch",
          "ankle-mobility-drills",
          "hamstring-stretch",
        ],
      },
      {
        day: "fri",
        title: "Dynamic Flow",
        exerciseKeys: ["inchworms", "plank-to-downward-dog", "reverse-snow-angel", "superman"],
      },
      {
        day: "sun",
        title: "Restorative Reset",
        routineKey: "back-mobility-routine",
      },
    ],
  },

  // Gym workouts (7)
  {
    planKey: "gym-beginner-program",
    name: "Beginner Gym Program",
    category: "gym",
    difficulty: "beginner",
    daysPerWeek: 3,
    equipmentSummary: "Dumbbells, cables, and standard gym machines",
    description:
      "Confidence-building gym starter using stable machines, cables, and dumbbells for full-body progress.",
    schedule: [
      {
        day: "mon",
        title: "Full Body A",
        exerciseKeys: ["machine-chest-press", "lat-pulldown", "leg-press", "plank-to-downward-dog"],
      },
      {
        day: "wed",
        title: "Full Body B",
        exerciseKeys: [
          "dumbbell-bench-press",
          "seated-cable-row",
          "goblet-squat",
          "dumbbell-lateral-raise",
        ],
      },
      {
        day: "fri",
        title: "Full Body C",
        exerciseKeys: [
          "pec-deck",
          "assisted-pull-up",
          "dumbbell-romanian-deadlift",
          "cable-triceps-pushdown",
        ],
      },
    ],
  },
  {
    planKey: "gym-push-pull-legs",
    name: "Push-Pull-Legs",
    category: "gym",
    difficulty: "intermediate",
    daysPerWeek: 3,
    equipmentSummary: "Barbell, dumbbells, cables, rack, bench",
    description:
      "Classic three-way split separating pushing, pulling, and lower-body training for balanced volume.",
    schedule: [
      {
        day: "mon",
        title: "Push",
        exerciseKeys: [
          "barbell-bench-press",
          "incline-dumbbell-press",
          "seated-dumbbell-shoulder-press",
          "dumbbell-lateral-raise",
          "cable-triceps-pushdown",
        ],
      },
      {
        day: "wed",
        title: "Pull",
        exerciseKeys: [
          "lat-pulldown",
          "bent-over-barbell-row",
          "cable-face-pull",
          "dumbbell-curl",
          "dumbbell-hammer-curl",
        ],
      },
      {
        day: "fri",
        title: "Legs",
        exerciseKeys: [
          "barbell-back-squat",
          "barbell-romanian-deadlift",
          "leg-press",
          "seated-leg-curl",
          "standing-machine-calf-raise",
        ],
      },
    ],
  },
  {
    planKey: "gym-upper-body",
    name: "Upper Body",
    category: "gym",
    difficulty: "intermediate",
    daysPerWeek: 4,
    equipmentSummary: "Barbell, dumbbells, cables, bench",
    description:
      "Balanced horizontal and vertical pushing and pulling across chest, back, shoulders, and arms.",
    schedule: [
      {
        day: "mon",
        title: "Upper Strength",
        exerciseKeys: [
          "barbell-bench-press",
          "barbell-row",
          "standing-barbell-overhead-press",
          "pull-up",
        ],
      },
      {
        day: "tue",
        title: "Upper Hypertrophy",
        exerciseKeys: [
          "incline-dumbbell-press",
          "seated-cable-row",
          "cable-lateral-raise",
          "ez-bar-curl",
        ],
      },
      {
        day: "thu",
        title: "Chest & Back",
        exerciseKeys: ["cable-crossover", "one-arm-dumbbell-row", "pec-deck", "band-pull-apart"],
      },
      {
        day: "fri",
        title: "Shoulders & Arms",
        exerciseKeys: [
          "arnold-press",
          "dumbbell-front-raise",
          "overhead-cable-triceps-extension",
          "concentration-curl",
        ],
      },
    ],
  },
  {
    planKey: "gym-lower-body",
    name: "Lower Body",
    category: "gym",
    difficulty: "intermediate",
    daysPerWeek: 2,
    equipmentSummary: "Barbell, dumbbells, rack, gym machines",
    description:
      "Two complementary lower-body sessions pairing quad-dominant squats with hamstring and glute hinges.",
    schedule: [
      {
        day: "mon",
        title: "Quad & Glute Focus",
        exerciseKeys: [
          "barbell-back-squat",
          "dumbbell-lunge",
          "leg-extension",
          "hip-abductor-machine",
          "standing-machine-calf-raise",
        ],
      },
      {
        day: "thu",
        title: "Posterior Chain",
        exerciseKeys: [
          "conventional-deadlift",
          "barbell-hip-thrust",
          "lying-leg-curl",
          "hip-adductor-machine",
          "seated-machine-calf-raise",
        ],
      },
    ],
  },
  {
    planKey: "gym-full-body-strength",
    name: "Full Body Strength",
    category: "gym",
    difficulty: "intermediate",
    daysPerWeek: 3,
    equipmentSummary: "Barbell, rack, bench, dumbbells",
    description:
      "Compound-lift-focused strength progression centered on squat, press, hinge, and row.",
    schedule: [
      {
        day: "mon",
        title: "Day 1 — Squat & Bench",
        exerciseKeys: [
          "barbell-back-squat",
          "barbell-bench-press",
          "bent-over-barbell-row",
          "pallof-press",
        ],
      },
      {
        day: "wed",
        title: "Day 2 — Deadlift & Press",
        exerciseKeys: [
          "conventional-deadlift",
          "standing-barbell-overhead-press",
          "chin-up",
          "cable-crunch",
        ],
      },
      {
        day: "fri",
        title: "Day 3 — Front Squat & Incline",
        exerciseKeys: [
          "barbell-front-squat",
          "incline-barbell-bench-press",
          "one-arm-dumbbell-row",
          "dumbbell-suitcase-hold",
        ],
      },
    ],
  },
  {
    planKey: "gym-muscle-building",
    name: "Muscle Building",
    category: "gym",
    difficulty: "intermediate",
    daysPerWeek: 4,
    equipmentSummary: "Full gym (free weights, cables, machines)",
    description:
      "Classic upper/lower hypertrophy program combining compound lifts with targeted isolation volume.",
    schedule: [
      {
        day: "mon",
        title: "Upper A",
        exerciseKeys: [
          "dumbbell-bench-press",
          "lat-pulldown",
          "dumbbell-fly",
          "cable-bicep-curl",
          "cable-triceps-pushdown",
        ],
      },
      {
        day: "tue",
        title: "Lower A",
        exerciseKeys: [
          "smith-machine-squat",
          "dumbbell-romanian-deadlift",
          "leg-extension",
          "seated-leg-curl",
          "dumbbell-calf-raise",
        ],
      },
      {
        day: "thu",
        title: "Upper B",
        exerciseKeys: [
          "incline-dumbbell-press",
          "seated-cable-row",
          "dumbbell-lateral-raise",
          "incline-dumbbell-curl",
          "overhead-dumbbell-triceps-extension",
        ],
      },
      {
        day: "fri",
        title: "Lower B",
        exerciseKeys: [
          "leg-press",
          "barbell-hip-thrust",
          "dumbbell-reverse-lunge",
          "lying-leg-curl",
          "seated-machine-calf-raise",
        ],
      },
    ],
  },
  {
    planKey: "gym-general-conditioning",
    name: "General Strength and Conditioning",
    category: "gym",
    difficulty: "intermediate",
    daysPerWeek: 3,
    equipmentSummary: "Kettlebell, medicine ball, suspension trainer, bands",
    description:
      "Athletic functional training combining swings, slams, suspension pulls, and carries.",
    schedule: [
      {
        day: "mon",
        title: "Power & Pull",
        exerciseKeys: [
          "kettlebell-swing",
          "suspension-trainer-row",
          "medicine-ball-slam",
          "forearm-plank",
        ],
      },
      {
        day: "wed",
        title: "Strength & Balance",
        exerciseKeys: ["goblet-squat", "push-up", "band-pull-apart", "dumbbell-suitcase-hold"],
      },
      {
        day: "fri",
        title: "Core & Stamina",
        exerciseKeys: [
          "kettlebell-deadlift",
          "exercise-ball-crunch",
          "mountain-climbers",
          "close-grip-bench-press",
        ],
      },
    ],
  },

  // Yoga (6)
  {
    planKey: "yoga-beginner-plan",
    name: "Beginner Yoga",
    category: "yoga",
    difficulty: "beginner",
    daysPerWeek: 3,
    equipmentSummary: "Yoga mat (optional blanket or blocks)",
    description:
      "A gentle three-day weekly foundation pairing beginner flows, breathwork, and evening unwinding.",
    schedule: [
      { day: "mon", title: "Beginner Practice", routineKey: "10-minute-beginner-yoga" },
      { day: "wed", title: "Back Mobility", routineKey: "back-mobility-routine" },
      { day: "fri", title: "Evening Relaxation", routineKey: "evening-relaxation-yoga" },
    ],
  },
  {
    planKey: "yoga-daily-morning",
    name: "Daily Morning Yoga",
    category: "yoga",
    difficulty: "beginner",
    daysPerWeek: 5,
    equipmentSummary: "Yoga mat",
    description:
      "Five-minute energizing morning habits to mobilize the spine, awaken breathing, and improve posture.",
    schedule: [
      { day: "mon", title: "Morning Wake-up", routineKey: "5-minute-morning-yoga" },
      { day: "tue", title: "Morning Wake-up", routineKey: "5-minute-morning-yoga" },
      { day: "wed", title: "Morning Wake-up", routineKey: "5-minute-morning-yoga" },
      { day: "thu", title: "Morning Wake-up", routineKey: "5-minute-morning-yoga" },
      { day: "fri", title: "Morning Sun Flow", routineKey: "beginner-sun-salutation" },
    ],
  },
  {
    planKey: "yoga-flexibility-program",
    name: "Flexibility Program",
    category: "yoga",
    difficulty: "beginner",
    daysPerWeek: 4,
    equipmentSummary: "Yoga mat (optional blocks/pillow)",
    description:
      "Consistent hip, hamstring, chest, and spine lengthening sessions without forcing painful depth.",
    schedule: [
      { day: "mon", title: "Full Flexibility", routineKey: "20-minute-flexibility-yoga" },
      { day: "wed", title: "Hip Opening", routineKey: "hip-opening-routine" },
      { day: "fri", title: "Back Mobility", routineKey: "back-mobility-routine" },
      { day: "sun", title: "Full Body Balance", routineKey: "15-minute-full-body-yoga" },
    ],
  },
  {
    planKey: "yoga-relaxation-recovery",
    name: "Relaxation and Recovery",
    category: "yoga",
    difficulty: "beginner",
    daysPerWeek: 3,
    equipmentSummary: "Yoga mat, folded blanket or bolster",
    description:
      "Calm restorative evenings supporting stress relief, gentle breathwork, and post-gym recovery.",
    schedule: [
      { day: "tue", title: "Stress Relief", routineKey: "stress-relaxation-routine" },
      { day: "thu", title: "Evening Unwind", routineKey: "evening-relaxation-yoga" },
      { day: "sun", title: "Gentle Full Reset", routineKey: "evening-relaxation-yoga" },
    ],
  },
  {
    planKey: "yoga-full-body",
    name: "Full Body Yoga",
    category: "yoga",
    difficulty: "intermediate",
    daysPerWeek: 3,
    equipmentSummary: "Yoga mat",
    description:
      "Alternating mindful strength, balance, flexibility, and restorative recovery throughout the week.",
    schedule: [
      { day: "mon", title: "Full Body Foundation", routineKey: "15-minute-full-body-yoga" },
      { day: "wed", title: "30-Minute Flow", routineKey: "30-minute-yoga-flow" },
      { day: "fri", title: "Flexibility & Rest", routineKey: "20-minute-flexibility-yoga" },
    ],
  },
  {
    planKey: "yoga-sun-salutation",
    name: "Guided Sun Salutation",
    category: "yoga",
    difficulty: "beginner",
    daysPerWeek: 4,
    equipmentSummary: "Yoga mat",
    description:
      "Practice Surya Namaskar steadily four times a week to link flowing posture transitions with breath.",
    schedule: [
      { day: "mon", title: "Sun Salutation Practice", routineKey: "beginner-sun-salutation" },
      { day: "wed", title: "Sun Salutation Practice", routineKey: "beginner-sun-salutation" },
      { day: "fri", title: "Sun Salutation Practice", routineKey: "beginner-sun-salutation" },
      { day: "sun", title: "Sun Flow + Recovery", routineKey: "10-minute-beginner-yoga" },
    ],
  },
];
