import type { ExerciseInput } from "@repmetrics/shared";

type EnrichmentFields = Pick<
  ExerciseInput,
  | "slug"
  | "library"
  | "trainingType"
  | "movementPattern"
  | "description"
  | "breathing"
  | "benefits"
  | "commonMistakes"
  | "safetyNotes"
  | "modifications"
  | "progressions"
>;

const generalStrengthSafety = [
  "Use a controllable load and stop if you feel sharp joint pain, dizziness, or unusual discomfort.",
  "Maintain controlled tempo and full breathing throughout every set.",
];

const patternMetadata: Record<
  NonNullable<ExerciseInput["movementPattern"]>,
  {
    breathing: string;
    benefits: string[];
    commonMistakes: { title: string; correction: string }[];
    safetyNotes: string[];
    modifications: string[];
    progressions: string[];
  }
> = {
  push: {
    breathing: "Inhale smoothly as you lower under control; exhale firmly as you press away.",
    benefits: [
      "Builds pressing strength across the targeted upper-body musculature.",
      "Reinforces shoulder stability and trunk bracing under load.",
    ],
    commonMistakes: [
      {
        title: "Flaring elbows too wide or shrugging shoulders",
        correction:
          "Keep shoulders packed down away from your ears and elbows at a comfortable angle.",
      },
      {
        title: "Bouncing through the bottom of the rep",
        correction: "Pause softly at peak depth and press upward under steady control.",
      },
    ],
    safetyNotes: [
      ...generalStrengthSafety,
      "Use safety pins, spotters, or manageable loads when pressing heavy weights.",
    ],
    modifications: [
      "Use a lighter weight, shorter comfortable range, or an assisted/elevated variation.",
    ],
    progressions: ["Slow the lowering phase to 3 seconds or add a brief pause near the bottom."],
  },
  pull: {
    breathing: "Exhale as you pull or curl toward your body; inhale slowly as you extend back.",
    benefits: [
      "Develops pulling strength to balance pressing movements and support posture.",
      "Strengthens grip endurance and upper-back/arm control.",
    ],
    commonMistakes: [
      {
        title: "Using torso momentum or shrugging up",
        correction: "Reduce the load so the target muscles initiate and finish every rep.",
      },
      {
        title: "Stopping short of a controlled stretch",
        correction: "Extend smoothly at the bottom without relaxing joints forcefully.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Reduce resistance, use a machine/band assistance, or shorten the lever arm."],
    progressions: ["Add a 1-second squeeze at peak contraction and control the eccentric return."],
  },
  squat: {
    breathing: "Inhale and brace before descending; exhale smoothly as you stand tall.",
    benefits: [
      "Builds lower-body strength across quads, glutes, and trunk stabilizers.",
      "Supports everyday standing, lifting, and athletic power.",
    ],
    commonMistakes: [
      {
        title: "Knees caving inward or heels lifting",
        correction: "Track knees cleanly over your middle toes and keep full feet grounded.",
      },
      {
        title: "Rounding the lower back at depth",
        correction: "Use a depth where your spine stays neutral and hips stay controlled.",
      },
    ],
    safetyNotes: [...generalStrengthSafety, "Use rack safety bars when squatting with a barbell."],
    modifications: ["Squat to a sturdy box or chair, or hold a lighter load."],
    progressions: ["Increase load gradually or add a 2-second pause near the bottom."],
  },
  hinge: {
    breathing:
      "Inhale and brace your trunk before hinging; exhale as your hips drive forward to stand.",
    benefits: [
      "Strengthens the posterior chain including hamstrings, glutes, and back stabilizers.",
      "Teaches safe hip-hinging mechanics for lifting from the floor.",
    ],
    commonMistakes: [
      {
        title: "Rounding the spine under tension",
        correction:
          "Keep weights close to your legs and hinge only as far as your back stays flat.",
      },
      {
        title: "Overarching the lower back at lockout",
        correction: "Finish tall with glutes squeezed and ribs stacked over your pelvis.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Shorten range with elevated blocks or practice with lighter dumbbells."],
    progressions: ["Slow the descent to 3 seconds while preserving crisp hamstring tension."],
  },
  lunge: {
    breathing: "Inhale as you lower smoothly into the split stance; exhale as you drive upward.",
    benefits: [
      "Develops unilateral leg and glute strength to address side-to-side imbalances.",
      "Challenges hip stability, balance, and coordination.",
    ],
    commonMistakes: [
      {
        title: "Stepping on a narrow tightrope line",
        correction: "Keep feet hip width apart laterally for a sturdy base.",
      },
      {
        title: "Letting the front knee collapse inward",
        correction: "Press evenly through the front foot with the knee aligned over your toes.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Hold a wall or rack lightly for balance, or lower load and depth."],
    progressions: ["Add a bottom pause or advance load carefully once balance is solid."],
  },
  core: {
    breathing:
      "Keep breaths calm and continuous while bracing the midsection—avoid holding your breath.",
    benefits: [
      "Strengthens trunk stability to protect posture and transfer force during lifts.",
      "Builds repeatable core endurance with minimal setup.",
    ],
    commonMistakes: [
      {
        title: "Arching the lower back when fatigued",
        correction: "Shorten the hold or rep range as soon as alignment slips.",
      },
      {
        title: "Holding the breath tightly",
        correction: "Count steady inhales and exhales throughout the set.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Use shorter levers (bent knees, elevated hands) or shorter hold intervals."],
    progressions: ["Extend hold duration, lever length, or add gentle controlled resistance."],
  },
  carry: {
    breathing: "Breathe steadily behind a lightly braced core while standing tall.",
    benefits: [
      "Develops grip endurance, shoulder packing, and anti-lateral core stability.",
      "Transfers directly to everyday carrying strength.",
    ],
    commonMistakes: [
      {
        title: "Leaning sideways toward or away from the load",
        correction: "Keep shoulders and hips completely level throughout the hold.",
      },
      {
        title: "Shrugging the working shoulder upward",
        correction: "Keep the neck long and grip firmly without tension creeping into the jaw.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Use a lighter weight or shorter time intervals."],
    progressions: ["Extend hold time cleanly or increase weight gradually."],
  },
  locomotion: {
    breathing: "Maintain continuous rhythmic breathing matched to your pace.",
    benefits: [
      "Improves total-body conditioning and coordination.",
      "Requires minimal setup and space.",
    ],
    commonMistakes: [
      {
        title: "Letting form degrade as pace rises",
        correction: "Slow the rhythm to keep clean posture.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Reduce tempo or impact."],
    progressions: ["Extend intervals while keeping crisp form."],
  },
  balance: {
    breathing: "Use calm steady breaths with eyes focused on a still point.",
    benefits: ["Improves joint stability and body awareness."],
    commonMistakes: [
      {
        title: "Rushing out of unstable positions",
        correction: "Use light support until balance settles.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Keep a hand near a stable wall."],
    progressions: ["Hold longer with calm breath."],
  },
  rotation: {
    breathing: "Exhale lightly through rotation; inhale returning to center.",
    benefits: ["Builds controlled trunk rotation and stability."],
    commonMistakes: [
      {
        title: "Twisting rapidly with momentum",
        correction: "Move deliberately from the ribcage.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Reduce range of motion."],
    progressions: ["Pause briefly at peak rotation."],
  },
  backbend: {
    breathing: "Breathe steadily across the ribcage without straining the neck.",
    benefits: ["Strengthens posterior-chain extensors and opens the front body."],
    commonMistakes: [
      {
        title: "Overarching painfully in the lower back",
        correction: "Lengthen the spine and engage glutes gently.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Use a gentler lift height."],
    progressions: ["Add brief pauses with smooth breathing."],
  },
  forward_bend: {
    breathing: "Inhale to lengthen; exhale easing smoothly forward.",
    benefits: ["Encourages hamstring and back flexibility."],
    commonMistakes: [
      {
        title: "Forcing toes with a strained spine",
        correction: "Bend knees slightly and hinge gently from hips.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Keep knees softly bent."],
    progressions: ["Hold calmly for additional breaths."],
  },
  inversion: {
    breathing: "Never hold your breath; maintain gentle even breaths.",
    benefits: ["Challenges overhead balance and strength."],
    commonMistakes: [
      {
        title: "Attempting without foundational strength",
        correction: "Build steady shoulder and core stability first.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Practice gentle wall-assisted progressions."],
    progressions: ["Increase controlled hold duration."],
  },
  breathwork: {
    breathing: "Keep breaths smooth and unforced.",
    benefits: ["Supports calm focus and steady breathing awareness."],
    commonMistakes: [
      {
        title: "Forcing breath holds until dizzy",
        correction: "Return immediately to natural breathing if lightheaded.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Shorten breath ratios for comfort."],
    progressions: ["Extend session duration gradually."],
  },
  stretch: {
    breathing: "Use long, calm exhales to gradually release muscle tension.",
    benefits: ["Supports comfortable joint mobility and recovery."],
    commonMistakes: [
      {
        title: "Bouncing into tight ranges",
        correction: "Hold steadily at a gentle, pain-free stretch.",
      },
    ],
    safetyNotes: generalStrengthSafety,
    modifications: ["Support with cushions or reduce stretch depth."],
    progressions: ["Hold smoothly for longer relaxed intervals."],
  },
};

type Spec = [
  library: NonNullable<ExerciseInput["library"]>,
  trainingType: NonNullable<ExerciseInput["trainingType"]>,
  movementPattern: NonNullable<ExerciseInput["movementPattern"]>,
  description: string,
];

const specs: Record<string, Spec> = {
  "barbell-bench-press": [
    "gym",
    "strength",
    "push",
    "A classic horizontal barbell press developing chest, shoulder, and triceps pressing strength.",
  ],
  "dumbbell-bench-press": [
    "gym",
    "strength",
    "push",
    "A versatile flat-bench dumbbell press allowing natural wrist angles and independent arm work.",
  ],
  "incline-dumbbell-press": [
    "gym",
    "hypertrophy",
    "push",
    "A low-incline dumbbell press targeting the upper chest, anterior shoulders, and triceps.",
  ],
  "push-up": [
    "bodyweight",
    "strength",
    "push",
    "The foundational no-equipment horizontal press building chest, triceps, shoulder, and core strength.",
  ],
  "cable-fly": [
    "gym",
    "hypertrophy",
    "push",
    "A standing cable chest fly delivering smooth constant tension across the pectorals.",
  ],
  "machine-chest-press": [
    "gym",
    "strength",
    "push",
    "A guided seated chest press offering high stability for progressive pressing loads.",
  ],
  "pull-up": [
    "gym",
    "strength",
    "pull",
    "A demanding vertical bodyweight pull building lats, upper back, biceps, and grip strength.",
  ],
  "chin-up": [
    "gym",
    "strength",
    "pull",
    "An underhand vertical pull pairing lat development with strong biceps involvement.",
  ],
  "assisted-pull-up": [
    "gym",
    "strength",
    "pull",
    "A counterweight machine pull-up scaling vertical pulling strength smoothly for any level.",
  ],
  "barbell-row": [
    "gym",
    "strength",
    "pull",
    "A heavy hip-hinged barbell row targeting the lats, rhomboids, mid-back, and core.",
  ],
  "seated-cable-row": [
    "gym",
    "hypertrophy",
    "pull",
    "A stable seated horizontal cable pull strengthening the mid-back, lats, and arms.",
  ],
  "one-arm-dumbbell-row": [
    "gym",
    "hypertrophy",
    "pull",
    "A bench-supported unilateral row building balanced lat thickness with low lower-back fatigue.",
  ],
  "lat-pulldown": [
    "gym",
    "hypertrophy",
    "pull",
    "A seated cable pulldown ideal for building vertical pulling strength and lat width.",
  ],
  "standing-barbell-overhead-press": [
    "gym",
    "strength",
    "push",
    "A strict standing vertical press building shoulder, triceps, and braced full-body stability.",
  ],
  "seated-dumbbell-shoulder-press": [
    "gym",
    "hypertrophy",
    "push",
    "A back-supported overhead dumbbell press allowing natural shoulder alignment.",
  ],
  "dumbbell-lateral-raise": [
    "gym",
    "hypertrophy",
    "push",
    "A targeted isolation raise developing side deltoid width and shoulder control.",
  ],
  "cable-lateral-raise": [
    "gym",
    "hypertrophy",
    "push",
    "A low-pulley lateral raise maintaining smooth tension from start to finish.",
  ],
  "dumbbell-reverse-fly": [
    "gym",
    "hypertrophy",
    "pull",
    "A hinged rear-deltoid and upper-back raise supporting balanced shoulder health.",
  ],
  "cable-face-pull": [
    "gym",
    "mobility",
    "pull",
    "A rope pull toward face level strengthening rear delts, external rotators, and upper back.",
  ],
  "dumbbell-curl": [
    "gym",
    "hypertrophy",
    "pull",
    "A classic standing dumbbell curl building balanced biceps strength and control.",
  ],
  "dumbbell-hammer-curl": [
    "gym",
    "hypertrophy",
    "pull",
    "A neutral-grip curl emphasizing the brachialis, biceps, and forearm muscles.",
  ],
  "incline-dumbbell-curl": [
    "gym",
    "hypertrophy",
    "pull",
    "A stretched-position seated curl emphasizing the long head of the biceps.",
  ],
  "ez-bar-curl": [
    "gym",
    "hypertrophy",
    "pull",
    "An angled-bar curl delivering heavy biceps loading with gentler wrist alignment.",
  ],
  "cable-triceps-pushdown": [
    "gym",
    "hypertrophy",
    "push",
    "A high-pulley triceps isolation movement keeping elbows locked near the torso.",
  ],
  "overhead-cable-triceps-extension": [
    "gym",
    "hypertrophy",
    "push",
    "An overhead rope extension targeting the long head of the triceps under constant tension.",
  ],
  "lying-ez-bar-triceps-extension": [
    "gym",
    "hypertrophy",
    "push",
    "A bench triceps extension (skull crusher) building arm lockout strength.",
  ],
  "close-grip-push-up": [
    "bodyweight",
    "strength",
    "push",
    "A narrow-elbow push-up shifting bodyweight pressing demand strongly onto the triceps.",
  ],
  "barbell-back-squat": [
    "gym",
    "strength",
    "squat",
    "The foundational loaded barbell squat building total lower-body strength and trunk rigidity.",
  ],
  "goblet-squat": [
    "gym",
    "strength",
    "squat",
    "A front-loaded dumbbell squat encouraging upright posture and deep, stable squat mechanics.",
  ],
  "bodyweight-squat": [
    "bodyweight",
    "endurance",
    "squat",
    "A fundamental no-equipment lower-body movement building leg endurance and squat mobility.",
  ],
  "dumbbell-reverse-lunge": [
    "gym",
    "strength",
    "lunge",
    "A weighted backward-stepping lunge targeting quads and glutes with strong knee stability.",
  ],
  "leg-press": [
    "gym",
    "strength",
    "squat",
    "A back-supported machine press allowing focused quad and glute loading without spinal load.",
  ],
  "leg-extension": [
    "gym",
    "hypertrophy",
    "squat",
    "A seated machine isolation exercise targeting the quadriceps directly.",
  ],
  "barbell-romanian-deadlift": [
    "gym",
    "strength",
    "hinge",
    "A loaded hip hinge emphasizing hamstring length, glute strength, and spinal bracing.",
  ],
  "dumbbell-romanian-deadlift": [
    "gym",
    "hypertrophy",
    "hinge",
    "A versatile dumbbell hip hinge building hamstring and glute strength smoothly.",
  ],
  "seated-leg-curl": [
    "gym",
    "hypertrophy",
    "hinge",
    "A seated hamstring isolation curl training the knee flexors in a lengthened hip position.",
  ],
  "lying-leg-curl": [
    "gym",
    "hypertrophy",
    "hinge",
    "A prone machine curl isolating both legs' hamstrings smoothly.",
  ],
  "barbell-hip-thrust": [
    "gym",
    "strength",
    "hinge",
    "A bench-supported heavy hip extension building strong glutes and lockout power.",
  ],
  "glute-bridge": [
    "bodyweight",
    "strength",
    "hinge",
    "A floor-based glute activation and strength move suitable for every fitness level.",
  ],
  "single-leg-glute-bridge": [
    "bodyweight",
    "strength",
    "hinge",
    "A unilateral floor bridge challenging glute strength and pelvic levelness.",
  ],
  "cable-glute-kickback": [
    "gym",
    "hypertrophy",
    "hinge",
    "A controlled low-cable hip extension isolating glute contraction.",
  ],
  "dumbbell-step-up": [
    "gym",
    "strength",
    "lunge",
    "A loaded box step-up developing single-leg strength, balance, and hip drive.",
  ],
  "standing-machine-calf-raise": [
    "gym",
    "hypertrophy",
    "squat",
    "A straight-leg machine calf raise emphasizing the gastrocnemius.",
  ],
  "seated-machine-calf-raise": [
    "gym",
    "hypertrophy",
    "squat",
    "A bent-knee machine calf raise targeting the deeper soleus muscle.",
  ],
  "single-leg-calf-raise": [
    "bodyweight",
    "endurance",
    "squat",
    "A bodyweight single-leg heel raise building calf strength and ankle stability anywhere.",
  ],
  "dumbbell-calf-raise": [
    "gym",
    "hypertrophy",
    "squat",
    "A simple standing weighted calf raise scalable with everyday dumbbells.",
  ],
  "forearm-plank": [
    "bodyweight",
    "endurance",
    "core",
    "An isometric anterior-core hold training total-body spinal stability without equipment.",
  ],
  "side-plank": [
    "bodyweight",
    "endurance",
    "core",
    "A lateral isometric hold strengthening the obliques, hips, and shoulder stabilizer.",
  ],
  "dead-bug": [
    "bodyweight",
    "mobility",
    "core",
    "A supine cross-body drill reinforcing deep core control while keeping the lower back quiet.",
  ],
  "bird-dog": [
    "bodyweight",
    "mobility",
    "core",
    "A hands-and-knees stability drill pairing glute extension with anti-rotation core control.",
  ],
  "cable-crunch": [
    "gym",
    "hypertrophy",
    "core",
    "A kneeling high-cable abdominal flexion movement allowing progressive core loading.",
  ],
  "pallof-press": [
    "gym",
    "endurance",
    "core",
    "A standing anti-rotation cable press training trunk stiffness against lateral pull.",
  ],
  "dead-hang": [
    "gym",
    "mobility",
    "pull",
    "An overhead bar hold building grip endurance, forearm strength, and shoulder decompression.",
  ],
  "dumbbell-wrist-curl": [
    "gym",
    "hypertrophy",
    "pull",
    "A forearm-supported isolation curl strengthening wrist flexors and grip.",
  ],
  "reverse-dumbbell-wrist-curl": [
    "gym",
    "hypertrophy",
    "pull",
    "A palm-down wrist extension balancing forearm musculature.",
  ],
  "dumbbell-suitcase-hold": [
    "gym",
    "endurance",
    "carry",
    "A one-arm isometric hold training grip strength and anti-lateral trunk stability.",
  ],
  "band-assisted-pull-up": [
    "gym",
    "strength",
    "pull",
    "A band-assisted bar pull-up helping build strict vertical pulling strength.",
  ],
  "kettlebell-deadlift": [
    "gym",
    "strength",
    "hinge",
    "A beginner-friendly floor hinge teaching safe neutral-spine lifting with a kettlebell.",
  ],
  "parallel-bar-dip": [
    "gym",
    "strength",
    "push",
    "A demanding bodyweight vertical press on parallel bars building triceps, chest, and shoulders.",
  ],
};

export function getExerciseEnrichment(catalogKey: string): EnrichmentFields | undefined {
  const spec = specs[catalogKey];
  if (!spec) return undefined;
  const [library, trainingType, movementPattern, description] = spec;
  const meta = patternMetadata[movementPattern];
  return {
    slug: catalogKey,
    library,
    trainingType,
    movementPattern,
    description,
    breathing: meta.breathing,
    benefits: meta.benefits,
    commonMistakes: meta.commonMistakes,
    safetyNotes: meta.safetyNotes,
    modifications: meta.modifications,
    progressions: meta.progressions,
  };
}
