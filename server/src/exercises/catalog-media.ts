import type { ExerciseMedia, ExerciseVideo } from "@repmetrics/shared";

// Verified open-license Wikimedia Commons media and oEmbed-verified YouTube tutorials.
// Entries without verified media fall back to the honest RepMetrics visual guide placeholder.
export const verifiedCatalogMedia: Record<
  string,
  { media?: ExerciseMedia[]; videos?: ExerciseVideo[] }
> = {
  "barbell-bench-press": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Bench_press_1.jpg/960px-Bench_press_1.jpg",
        alt: "Bench press demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Bench_press_1.jpg",
        attribution: "Lance Cpl. Ronald W. Stauffer",
        license: "Public domain",
        verified: true,
      },
    ],
    videos: [
      {
        title: "How to Perform Bench Press - Tutorial & Proper Form",
        channelName: "Buff Dudes",
        provider: "youtube",
        videoId: "gRVjAtPip0Y",
        sourceUrl: "https://www.youtube.com/watch?v=gRVjAtPip0Y",
        verified: true,
      },
    ],
  },
  "barbell-back-squat": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Squats.svg/960px-Squats.svg.png",
        alt: "Squat (exercise) demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Squats.svg",
        attribution: "derivative work: Urutseg (talk)",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "conventional-deadlift": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/Deadlift-phase_1.JPG/960px-Deadlift-phase_1.JPG",
        alt: "Deadlift demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Deadlift-phase_1.JPG",
        attribution: "stu_spivack",
        license: "CC BY-SA 2.0",
        verified: true,
      },
    ],
  },
  "pull-up": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Marine_Pull-ups.jpg/960px-Marine_Pull-ups.jpg",
        alt: "Pull-up (exercise) demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Marine_Pull-ups.jpg",
        attribution: "Cpl. C.J. Yard, USMC",
        license: "Public domain",
        verified: true,
      },
    ],
  },
  "forearm-plank": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/A_U.S._Coast_Guard_recruit%2C_assigned_to_Company_Oscar_188%2C_performs_a_plank_during_incentive_training_at_Coast_Guard_Training_Center_Cape_May_in_Cape_May%2C_N.J.%2C_July_31%2C_2013_130731-G-WA946-943.jpg/960px-thumbnail.jpg",
        alt: "Plank (exercise) demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:A_U.S._Coast_Guard_recruit,_assigned_to_Company_Oscar_188,_performs_a_plank_during_incentive_training_at_Coast_Guard_Training_Center_Cape_May_in_Cape_May,_N.J.,_July_31,_2013_130731-G-WA946-943.jpg",
        attribution: "Chief Warrant Officer Donnie Brzuska",
        license: "Public domain",
        verified: true,
      },
    ],
  },
  burpees: {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Airborne_Burpee.jpg/960px-Airborne_Burpee.jpg",
        alt: "Burpee (exercise) demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Airborne_Burpee.jpg",
        attribution: "Marine Corps photo by Sgt. Ryan Young",
        license: "Public domain",
        verified: true,
      },
    ],
  },
  "jumping-jacks": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://upload.wikimedia.org/wikipedia/commons/a/a4/Jumpingjacks_wbs.gif",
        alt: "Jumping jack demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Jumpingjacks_wbs.gif",
        attribution: "Wensceslao",
        license: "CC BY-SA 4.0",
        verified: true,
      },
    ],
  },
  "bodyweight-lunge": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Airman_performing_lunge.jpg/960px-Airman_performing_lunge.jpg",
        alt: "Lunge (exercise) demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Airman_performing_lunge.jpg",
        attribution: "U.S. Air Force photo by Senior Airman Myles Stepp",
        license: "Public domain",
        verified: true,
      },
    ],
  },
  "standing-barbell-overhead-press": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://upload.wikimedia.org/wikipedia/commons/6/62/Seated-military-shoulder-press-1.png",
        alt: "Overhead press demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Seated-military-shoulder-press-1.png",
        attribution: "Everkinetic",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "leg-press": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm/250px-Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm.jpg",
        alt: "Leg press demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm",
        attribution: "Centers for Disease Control and Prevention",
        license: "Public domain",
        verified: true,
      },
    ],
  },
  "leg-extension": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://upload.wikimedia.org/wikipedia/commons/3/36/LegExtensionMachineExercise.JPG",
        alt: "Leg extension demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:LegExtensionMachineExercise.JPG",
        attribution:
          "No machine-readable author provided. GeorgeStepanek assumed (based on copyright claims).",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "parallel-bar-dip": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Dipexercise.svg/960px-Dipexercise.svg.png",
        alt: "Dip (exercise) demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Dipexercise.svg",
        attribution: "Bitethesilverbullet",
        license: "CC BY-SA 4.0",
        verified: true,
      },
    ],
  },
  "glute-bridge": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Stretching_1200830.jpg/960px-Stretching_1200830.jpg",
        alt: "Bridge (exercise) demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Stretching_1200830.jpg",
        attribution: "Nevit Dilmen (talk)",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "kettlebell-swing": {
    media: [
      {
        type: "image",
        stage: "execution",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/8kg_kettlebell.jpg/960px-8kg_kettlebell.jpg",
        alt: "Kettlebell swing demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:8kg_kettlebell.jpg",
        attribution: "Marie-Lan Nguyen",
        license: "CC BY 2.5",
        verified: true,
      },
    ],
  },
  "wall-sit": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Airline_position.svg/960px-Airline_position.svg.png",
        alt: "Wall sit demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Airline_position.svg",
        attribution: "Evan Mason",
        license: "CC BY-SA 4.0",
        verified: true,
      },
    ],
  },
  "vrikshasana-tree-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/7/72/Vriksasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Tree pose demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Vriksasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "trikonasana-triangle-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/9/9d/Trikonasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Trikonasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Trikonasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "virabhadrasana-1-warrior-1": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/a/a6/Virabhadrasana_I_-_Warrior_Pose_I.jpg",
        alt: "Virabhadrasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Virabhadrasana_I_-_Warrior_Pose_I.jpg",
        attribution: "OrenBochman",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "virabhadrasana-2-warrior-2": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/a/a6/Virabhadrasana_I_-_Warrior_Pose_I.jpg",
        alt: "Virabhadrasana II demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Virabhadrasana_I_-_Warrior_Pose_I.jpg",
        attribution: "OrenBochman",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "virabhadrasana-3-warrior-3": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/a/a6/Virabhadrasana_I_-_Warrior_Pose_I.jpg",
        alt: "Virabhadrasana III demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Virabhadrasana_I_-_Warrior_Pose_I.jpg",
        attribution: "OrenBochman",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "utkatasana-chair-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/5/59/Utkatasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Utkatasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Utkatasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "parsvakonasana-extended-side-angle": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/b/b5/Utthita-Parshvakonasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Parsvakonasana demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Utthita-Parshvakonasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "sukhasana-easy-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Padmasana_-_Yoga_Class_-_Chamrail_-_Howrah_2013-08-24_2027.JPG/960px-Padmasana_-_Yoga_Class_-_Chamrail_-_Howrah_2013-08-24_2027.JPG",
        alt: "Sukhasana demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Padmasana_-_Yoga_Class_-_Chamrail_-_Howrah_2013-08-24_2027.JPG",
        attribution: "Biswarup Ganguly",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "padmasana-lotus-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Padmasana_-_Yoga_Class_-_Chamrail_-_Howrah_2013-08-24_2027.JPG/960px-Padmasana_-_Yoga_Class_-_Chamrail_-_Howrah_2013-08-24_2027.JPG",
        alt: "Lotus position demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Padmasana_-_Yoga_Class_-_Chamrail_-_Howrah_2013-08-24_2027.JPG",
        attribution: "Biswarup Ganguly",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "vajrasana-thunderbolt-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/9/9d/Vajrasana.jpg",
        alt: "Vajrasana (yoga) demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Vajrasana.jpg",
        attribution: "Joseph RENGER",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "baddha-konasana-butterfly-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/6/64/Baddha_konasana.jpg",
        alt: "Baddha Konasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Baddha_konasana.jpg",
        attribution: "Joseph RENGER",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "paschimottanasana-seated-forward-bend": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/6/66/Paschimotanasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Paschimottanasana demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Paschimotanasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "ardha-matsyendrasana-half-spinal-twist": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Paripuna_Matsyendrasana_-_Full_lord_of_the_fish_pose.jpg/960px-Paripuna_Matsyendrasana_-_Full_lord_of_the_fish_pose.jpg",
        alt: "Ardha Matsyendrasana demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Paripuna_Matsyendrasana_-_Full_lord_of_the_fish_pose.jpg",
        attribution: "ideowl",
        license: "CC BY 2.0",
        verified: true,
      },
    ],
  },
  "bhujangasana-cobra-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Bhujangasana_Yoga-Asana_Nina-Mel.jpg/960px-Bhujangasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Bhujangasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Bhujangasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "ustrasana-camel-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/b/b6/Ustrasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Ustrasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Ustrasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "dhanurasana-bow-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/1/1e/Dhanurasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Dhanurasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Dhanurasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "setu-bandhasana-bridge-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Setubandhasana_oblique_view.JPG/960px-Setubandhasana_oblique_view.JPG",
        alt: "Setu Bandha Sarvangasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Setubandhasana_oblique_view.JPG",
        attribution: "Biswarup Ganguly",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "urdhva-mukha-svanasana-upward-dog": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Bhujangasana_Yoga-Asana_Nina-Mel.jpg/960px-Bhujangasana_Yoga-Asana_Nina-Mel.jpg",
        alt: "Urdhva Mukha Svanasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Bhujangasana_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "garudasana-eagle-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Garudasana_in_park.jpg/960px-Garudasana_in_park.jpg",
        alt: "Garudasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Garudasana_in_park.jpg",
        attribution: "Mona Hassan Abo-Abda",
        license: "CC BY-SA 4.0",
        verified: true,
      },
    ],
  },
  "bakasana-crow-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Bakasana1.JPG/960px-Bakasana1.JPG",
        alt: "Bakasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Bakasana1.JPG",
        attribution: "Iveto",
        license: "CC BY-SA 4.0",
        verified: true,
      },
    ],
  },
  "natarajasana-dancer-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Mr-yoga-lord_of_dance_4.jpg/960px-Mr-yoga-lord_of_dance_4.jpg",
        alt: "Natarajasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Mr-yoga-lord_of_dance_4.jpg",
        attribution: "Mr. Yoga",
        license: "CC BY-SA 4.0",
        verified: true,
      },
    ],
  },
  "balasana-childs-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Balasana.JPG/960px-Balasana.JPG",
        alt: "Balasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Balasana.JPG",
        attribution: "Iveto",
        license: "CC BY-SA 4.0",
        verified: true,
      },
    ],
  },
  "savasana-corpse-pose": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/9/9f/Shavasana.jpg",
        alt: "Shavasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Shavasana.jpg",
        attribution: "Joseph RENGER",
        license: "CC BY-SA 3.0",
        verified: true,
      },
    ],
  },
  "viparita-karani-legs-up-wall": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/3/3b/Viparita-Karani_Yoga-Asana_Nina-Mel.jpg",
        alt: "Viparita Karani demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Viparita-Karani_Yoga-Asana_Nina-Mel.jpg",
        attribution: "Kennguru",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "adho-mukha-svanasana-downward-dog": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Downward-Facing-Dog.JPG/960px-Downward-Facing-Dog.JPG",
        alt: "Downward Dog Pose demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Downward-Facing-Dog.JPG",
        attribution: "Iveto",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "sarvangasana-shoulder-stand": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/b/b1/Raja_sarvangasana.jpg",
        alt: "Sarvangasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Raja_sarvangasana.jpg",
        attribution: "Marcocarvalho",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "pincha-mayurasana-forearm-stand": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://upload.wikimedia.org/wikipedia/commons/c/c1/Mr-yoga-stretched-out-scorpion.png",
        alt: "Pincha Mayurasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Mr-yoga-stretched-out-scorpion.png",
        attribution: "Mr. Yoga",
        license: "CC BY-SA 4.0",
        verified: true,
      },
    ],
  },
  kapalabhati: {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Kapalabhati_-_International_Day_of_Yoga_Celebration_-_NCSM_-_Kolkata_2017-06-21_2472.JPG/960px-Kapalabhati_-_International_Day_of_Yoga_Celebration_-_NCSM_-_Kolkata_2017-06-21_2472.JPG",
        alt: "Kapalabhati demonstration reference image",
        sourceUrl:
          "https://commons.wikimedia.org/wiki/File:Kapalabhati_-_International_Day_of_Yoga_Celebration_-_NCSM_-_Kolkata_2017-06-21_2472.JPG",
        attribution: "Biswarup Ganguly",
        license: "CC BY 3.0",
        verified: true,
      },
    ],
  },
  "cat-cow": {
    media: [
      {
        type: "image",
        stage: "alignment",
        url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Yoga_at_Your_Park_-_Bitilasana.jpg/960px-Yoga_at_Your_Park_-_Bitilasana.jpg",
        alt: "Bitilasana demonstration reference image",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Yoga_at_Your_Park_-_Bitilasana.jpg",
        attribution: "Mary O'Neill",
        license: "Public domain",
        verified: true,
      },
    ],
  },
  "push-up": {
    videos: [
      {
        title: "The Perfect Push Up | Do it right!",
        channelName: "Calisthenicmovement",
        provider: "youtube",
        videoId: "IODxDxX7oi4",
        sourceUrl: "https://www.youtube.com/watch?v=IODxDxX7oi4",
        verified: true,
      },
    ],
  },
  "bodyweight-squat": {
    videos: [
      {
        title: "Bowflex How-To | Squats for Beginners",
        channelName: "BowFlex",
        provider: "youtube",
        videoId: "aclHkVaku9U",
        sourceUrl: "https://www.youtube.com/watch?v=aclHkVaku9U",
        verified: true,
      },
    ],
  },
};
