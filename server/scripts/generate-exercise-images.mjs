// Batch-generate original RepMetrics exercise & yoga demonstration images
// via an external image API key stored ONLY in .env (never logged or committed).
//
// Supported providers (auto-detected from env or selected with --provider=...):
//   - openai : OPENAI_API_KEY (model: gpt-image-1)
//   - gemini : GEMINI_API_KEY (model: imagen-3.0-generate-002)
//   - fal    : FAL_KEY        (model: fal-ai/flux/schnell)
//
// Usage:
//   node --env-file=.env server/scripts/generate-exercise-images.mjs --dry-run
//   node --env-file=.env server/scripts/generate-exercise-images.mjs --provider=openai --limit=5
//   node --env-file=.env server/scripts/generate-exercise-images.mjs --provider=gemini --stages
//   node --env-file=.env server/scripts/generate-exercise-images.mjs --provider=fal --only=kettlebell-swing,bodyweight-squat
//
// Output:
//   client/public/media/exercises/<catalogKey>-<stage>.webp       (960x600 main)
//   client/public/media/exercises/<catalogKey>-<stage>-thumb.webp (480x300 thumbnail)
//   client/public/media/exercises/manifest.json                   (metadata for catalog-media.ts)

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exerciseCatalog } from "../src/exercises/catalog.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outDir = path.join(repoRoot, "client/public/media/exercises");
const rawDir = path.join(repoRoot, ".local/generated-raw");
const manifestPath = path.join(outDir, "manifest.json");

const args = new Map(
  process.argv.slice(2).map((arg) => {
    const [k, v] = arg.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  }),
);

const dryRun = args.has("dry-run");
const includeAll = args.has("all");
const withStages = args.has("stages");
const limit = args.has("limit") ? Math.max(1, Number(args.get("limit"))) : Infinity;
const onlyKeys = args.has("only")
  ? new Set(
      String(args.get("only"))
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )
  : null;

const provider =
  args.get("provider") ||
  (process.env.OPENAI_API_KEY
    ? "openai"
    : process.env.GEMINI_API_KEY
      ? "gemini"
      : process.env.FAL_KEY
        ? "fal"
        : "");

function buildPrompt(entry, stage) {
  const isYoga = entry.library === "yoga";
  const stageCue =
    stage === "setup"
      ? "the starting / setup position before moving"
      : stage === "alignment"
        ? "the clean final posture showing full alignment"
        : "the key mid-movement / execution position";

  const cue =
    entry.instructions?.[stage === "setup" ? 0 : Math.min(1, entry.instructions.length - 1)] ?? "";
  const equip =
    entry.equipment?.length && !(entry.equipment.length === 1 && entry.equipment[0] === "none")
      ? `Equipment shown accurately: ${entry.equipment.join(", ").replaceAll("_", " ")}.`
      : "No gym equipment (bodyweight / mat only).";

  if (isYoga) {
    return [
      `Photorealistic horizontal 16:10 yoga education photograph showing ${entry.name}${entry.sanskritName ? ` (${entry.sanskritName})` : ""}, demonstrating ${stageCue}.`,
      cue ? `Form cue: ${cue}` : "",
      "Adult yoga instructor in fitted dark charcoal-slate attire on a matte dark charcoal yoga mat.",
      "Calm minimal deep charcoal yoga studio (#15161A background), soft diffused studio lighting with subtle rim light.",
      "Anatomically accurate proportions, hands, feet, and spine alignment. Full body visible with generous margin. Zero text, zero watermarks, zero logos, no collage.",
    ]
      .filter(Boolean)
      .join(" ");
  }

  return [
    `Photorealistic horizontal 16:10 fitness education photograph showing ${entry.name}, demonstrating ${stageCue}.`,
    equip,
    cue ? `Form cue: ${cue}` : "",
    "Athletic adult instructor in fitted dark charcoal activewear with subtle neon-lime (#A3E635) seam accent.",
    "Modern minimal dark charcoal training studio (#121216 matte backdrop), rubber gym floor, crisp directional studio lighting with subtle rim light.",
    "Anatomically accurate proportions, realistic equipment, clear joint positioning and neutral spine. Full body visible with margin. Zero text, zero watermarks, zero logos, no collage.",
  ]
    .filter(Boolean)
    .join(" ");
}

async function generateOpenAI(prompt) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("Set OPENAI_API_KEY in .env");
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-image-1",
      prompt,
      size: "1536x1024",
      quality: "medium",
    }),
  });
  if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const b64 = data?.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI returned no image payload.");
  return Buffer.from(b64, "base64");
}

async function generateGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Set GEMINI_API_KEY in .env");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict`,
    {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: { sampleCount: 1, aspectRatio: "16:9" },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
  if (!b64) throw new Error("Gemini returned no image payload.");
  return Buffer.from(b64, "base64");
}

async function generateFal(prompt) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("Set FAL_KEY in .env");
  const res = await fetch("https://fal.run/fal-ai/flux/schnell", {
    method: "POST",
    headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      image_size: { width: 1024, height: 640 },
      num_images: 1,
    }),
  });
  if (!res.ok) throw new Error(`fal.ai HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const imageUrl = data?.images?.[0]?.url;
  if (!imageUrl) throw new Error("fal.ai returned no image URL.");
  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) throw new Error(`Failed downloading image: HTTP ${imgRes.status}`);
  return Buffer.from(await imgRes.arrayBuffer());
}

function convertToWebp(rawFile, slug, stage) {
  const py = [
    "import os, sys",
    "from pathlib import Path",
    "from PIL import Image",
    "src, slug, stage, out = sys.argv[1], sys.argv[2], sys.argv[3], Path(sys.argv[4])",
    "out.mkdir(parents=True, exist_ok=True)",
    "with Image.open(src) as img:",
    "    img = img.convert('RGB')",
    "    tr = 16 / 10; w, h = img.size; sr = w / h",
    "    if sr > tr:",
    "        nw = int(h * tr); l = (w - nw) // 2; img = img.crop((l, 0, l + nw, h))",
    "    elif sr < tr:",
    "        nh = int(w / tr); t = (h - nh) // 2; img = img.crop((0, t, w, t + nh))",
    "    img.resize((960, 600), Image.Resampling.LANCZOS).save(out / f'{slug}-{stage}.webp', 'WEBP', quality=82, method=6)",
    "    img.resize((480, 300), Image.Resampling.LANCZOS).save(out / f'{slug}-{stage}-thumb.webp', 'WEBP', quality=76, method=6)",
  ].join("\n");
  execFileSync("python", ["-c", py, rawFile, slug, stage, outDir], { stdio: "inherit" });
}

const targets = exerciseCatalog
  .filter((entry) => {
    if (onlyKeys) return onlyKeys.has(entry.catalogKey);
    if (includeAll) return true;
    return !entry.media?.length;
  })
  .slice(0, limit);

console.log(
  `Target exercises: ${targets.length} | provider: ${provider || "(none)"} | stages: ${withStages ? "setup+execution" : "primary"} | dryRun: ${dryRun}`,
);

if (dryRun) {
  for (const entry of targets.slice(0, 5)) {
    const stage = entry.library === "yoga" ? "alignment" : "execution";
    console.log(`\n[${entry.catalogKey}] (${stage})\n  ${buildPrompt(entry, stage)}`);
  }
  console.log(`\n...and ${Math.max(0, targets.length - 5)} more.`);
  process.exit(0);
}

if (!["openai", "gemini", "fal"].includes(provider)) {
  console.error(
    "No image API key detected. Add one of OPENAI_API_KEY, GEMINI_API_KEY, or FAL_KEY to .env (or pass --provider=...).",
  );
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
mkdirSync(rawDir, { recursive: true });

const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
const generate =
  provider === "openai" ? generateOpenAI : provider === "gemini" ? generateGemini : generateFal;

let ok = 0;
let failed = 0;
for (const entry of targets) {
  const isYoga = entry.library === "yoga";
  const stages =
    withStages && !isYoga ? ["setup", "execution"] : [isYoga ? "alignment" : "execution"];
  const mediaItems = [];
  for (const stage of stages) {
    const mainFile = path.join(outDir, `${entry.catalogKey}-${stage}.webp`);
    const url = `/media/exercises/${entry.catalogKey}-${stage}.webp`;
    const thumbnailUrl = `/media/exercises/${entry.catalogKey}-${stage}-thumb.webp`;
    if (!existsSync(mainFile)) {
      const prompt = buildPrompt(entry, stage);
      const rawFile = path.join(rawDir, `${entry.catalogKey}-${stage}.png`);
      try {
        process.stdout.write(`Generating ${entry.catalogKey} (${stage})... `);
        const bytes = await generate(prompt);
        writeFileSync(rawFile, bytes);
        convertToWebp(rawFile, entry.catalogKey, stage);
        rmSync(rawFile, { force: true });
        console.log("OK");
        ok++;
      } catch (err) {
        console.log(`FAILED: ${err instanceof Error ? err.message : String(err)}`);
        failed++;
        continue;
      }
    }
    mediaItems.push({
      type: "image",
      stage,
      url,
      thumbnailUrl,
      alt: `${entry.name} ${stage === "setup" ? "starting position" : stage === "alignment" ? "alignment" : "execution position"} demonstration`,
      sourceUrl: url,
      sourceType: "generated",
      attribution: `RepMetrics (${provider})`,
      license: "RepMetrics original generated asset",
      verified: true,
    });
  }
  if (mediaItems.length) {
    manifest[entry.catalogKey] = mediaItems;
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  }
}

console.log(`Done. Generated=${ok}, Failed=${failed}, Manifest=${manifestPath}`);
