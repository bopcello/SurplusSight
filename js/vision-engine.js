import { MATERIAL_FACTORS } from "./data-registry.js";

export const TRANSFORMERS_CDN = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.2/+esm";
export const CLIP_MODEL_ID = "Xenova/clip-vit-base-patch32";

export const SUPPORTED_VISION_MODELS = [
  {
    id: CLIP_MODEL_ID,
    label: "CLIP ViT-B/32 (In-Browser, Free)",
    provider: "browser"
  }
];

export function getModelProvider() {
  return "browser";
}

let cachedClassifierPromise = null;

async function getZeroShotClassifier() {
  if (!cachedClassifierPromise) {
    cachedClassifierPromise = (async () => {
      const { pipeline, env } = await import(TRANSFORMERS_CDN);
      env.allowLocalModels = false;
      return pipeline("zero-shot-image-classification", CLIP_MODEL_ID);
    })();
  }
  return cachedClassifierPromise;
}

/**
 * Resizes an image (File/Blob or HTMLCanvasElement/HTMLVideoElement) to maxDim,
 * optionally applies an edge privacy blur band to protect worker faces/identities,
 * and exports a compressed JPEG Data URI.
 */
export async function processCaptureToDataUrl(source, options = {}) {
  const { maxDim = 1024, quality = 0.82, privacyBlur = true } = options;

  let srcWidth = 0;
  let srcHeight = 0;
  let drawSource = source;

  if (source instanceof Blob) {
    const bitmap = await loadImageFromBlob(source);
    srcWidth = bitmap.width;
    srcHeight = bitmap.height;
    drawSource = bitmap;
  } else if (source instanceof HTMLVideoElement) {
    srcWidth = source.videoWidth || 1280;
    srcHeight = source.videoHeight || 720;
  } else if (source instanceof HTMLCanvasElement) {
    srcWidth = source.width;
    srcHeight = source.height;
  } else {
    throw new Error("Unsupported image source for capture processing.");
  }

  const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
  const targetW = Math.max(1, Math.round(srcWidth * scale));
  const targetH = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(drawSource, 0, 0, targetW, targetH);

  if (privacyBlur) {
    // Apply DPDP Act 2023 edge-privacy blur on the upper perimeter & background horizon
    // while keeping the central/lower material stack crisp for pile volume estimation.
    const bandHeight = Math.round(targetH * 0.24);
    const offscreen = document.createElement("canvas");
    offscreen.width = targetW;
    offscreen.height = bandHeight;
    const octx = offscreen.getContext("2d");
    octx.filter = "blur(10px)";
    octx.drawImage(canvas, 0, 0, targetW, bandHeight, 0, 0, targetW, bandHeight);
    ctx.drawImage(offscreen, 0, 0);
  }

  return {
    dataUrl: canvas.toDataURL("image/jpeg", quality),
    width: targetW,
    height: targetH
  };
}

function loadImageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

const MATERIAL_PROMPTS = [
  { label: "a pile of steel rebar, metal rods, or structural steel", category: "Steel", unit: "kg", baseQty: 450 },
  { label: "a stack of red clay bricks or concrete blocks", category: "Bricks", unit: "pieces", baseQty: 1200 },
  { label: "a pile of timber, lumber, or wooden planks", category: "Wood", unit: "cft", baseQty: 45 },
  { label: "a stack of ceramic tiles or granite slabs", category: "Tiles", unit: "sqft", baseQty: 320 },
  { label: "a stack of cement bags", category: "Cement", unit: "bags (50 kg)", baseQty: 60 },
  { label: "a heap of construction sand, gravel, or crushed aggregate", category: "Sand & Aggregates", unit: "cft", baseQty: 180 },
  { label: "a stack of PVC pipes, conduit pipes, or glass panels", category: "Glass & Pipes", unit: "units", baseQty: 85 }
];

const CONDITION_PROMPTS = [
  "brand new unused construction materials in packaging",
  "used leftover or weathered construction materials"
];

/**
 * Estimates visual pile coverage & height density (0-100) from the captured image canvas.
 */
async function estimateVisualVolumeIndex(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = 64;
      const h = 64;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);

      let edgeEnergy = 0;
      let centerMass = 0;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          const right = 0.299 * data[i + 4] + 0.587 * data[i + 5] + 0.114 * data[i + 6];
          const downIdx = ((y + 1) * w + x) * 4;
          const down = 0.299 * data[downIdx] + 0.587 * data[downIdx + 1] + 0.114 * data[downIdx + 2];
          edgeEnergy += Math.abs(lum - right) + Math.abs(lum - down);
          if (x > 12 && x < 52 && y > 16 && y < 56) {
            centerMass += 1;
          }
        }
      }
      const normEdge = Math.min(1, edgeEnergy / (w * h * 42));
      const volumeIndex = Math.round(Math.min(96, Math.max(18, 22 + normEdge * 72 + (centerMass > 0 ? 4 : 0))) * 10) / 10;
      resolve(volumeIndex);
    };
    img.onerror = () => resolve(48);
    img.src = dataUrl;
  });
}

/**
 * Runs 100% free, zero-CORS in-browser CLIP Vision AI (@huggingface/transformers)
 * and returns a structured pile inspection report.
 */
export async function analyzePileWithVLM({ dataUrl, siteName, pileId }) {
  const classifier = await getZeroShotClassifier();
  const [matResults, condResults, volumeIndex] = await Promise.all([
    classifier(dataUrl, MATERIAL_PROMPTS.map((m) => m.label)),
    classifier(dataUrl, CONDITION_PROMPTS),
    estimateVisualVolumeIndex(dataUrl)
  ]);

  const topMatScore = matResults[0];
  const matchedDef = MATERIAL_PROMPTS.find((m) => m.label === topMatScore.label) || MATERIAL_PROMPTS[0];
  const topCond = condResults[0];
  const condition = topCond.label.includes("brand new") ? "New" : "Used";

  const piles = matResults
    .filter((r, idx) => idx === 0 || r.score >= 0.18)
    .slice(0, 2)
    .map((r, idx) => {
      const def = MATERIAL_PROMPTS.find((m) => m.label === r.label) || matchedDef;
      const scaleFactor = Math.max(0.25, volumeIndex / 60);
      const estQty = Math.max(1, Math.round(def.baseQty * scaleFactor * (idx === 0 ? 1 : 0.45)));
      const confPct = Math.round(Math.min(99, Math.max(40, r.score * 100)));
      return {
        pile_label: `${def.category} Stack ${idx === 0 ? "A" : "B"}`,
        material_category: def.category,
        estimated_quantity: estQty,
        unit: def.unit,
        coverage_area_pct: Math.round(Math.min(90, Math.max(12, volumeIndex * (idx === 0 ? 0.75 : 0.35)))),
        height_tier: volumeIndex >= 68 ? "High" : volumeIndex >= 42 ? "Medium" : "Low",
        volume_index: volumeIndex,
        condition,
        confidence_pct: confPct,
        observations: `In-browser CLIP detected ${def.category.toLowerCase()} (${confPct}% match) at ${siteName}.`
      };
    });

  return {
    piles,
    overall_volume_index: volumeIndex,
    site_notes: `Analyzed ${pileId} at ${siteName} via in-browser CLIP ViT-B/32 (primary: ${matchedDef.category}, ${condition}).`
  };
}

/**
 * Compares previous inspection (Tn-1) vs current report (Tn).
 * Delta <= -8% -> Shrinking -> Supplies Pile (suppressed)
 * -8% < Delta < +8% -> Static -> Surplus Pile (flagged)
 * Delta >= +8% -> Growing -> Surplus Pile (flagged)
 */
export function computeTemporalComparison(previousInspection, currentReport) {
  const currentVol = Number(currentReport.overall_volume_index) || 0;
  if (!previousInspection) {
    return {
      previousVolumeIndex: null,
      currentVolumeIndex: currentVol,
      deltaPct: 0,
      temporalTrend: "Initial Baseline",
      classification: "Surplus Pile"
    };
  }

  const prevVol = Math.max(1, Number(previousInspection.total_volume_index) || 1);
  const deltaPct = Math.round(((currentVol - prevVol) / prevVol) * 1000) / 10;

  let temporalTrend = "Static";
  let classification = "Surplus Pile";

  if (deltaPct <= -8) {
    temporalTrend = "Shrinking";
    classification = "Supplies Pile";
  } else if (deltaPct >= 8) {
    temporalTrend = "Growing";
    classification = "Surplus Pile";
  }

  return {
    previousVolumeIndex: prevVol,
    currentVolumeIndex: currentVol,
    deltaPct,
    temporalTrend,
    classification
  };
}

export function estimateValueAndCo2(materialCategory, quantity) {
  const factor = MATERIAL_FACTORS[materialCategory] || MATERIAL_FACTORS.Steel;
  const qty = Math.max(0, Number(quantity) || 0);
  const tonnes = (qty * factor.kgPerUnit) / 1000;
  const co2Tonnes = Math.round(tonnes * factor.co2PerTonne * 100) / 100;
  const benchmarkValueInr = Math.round(qty * factor.defaultBenchmarkInr);
  return { co2Tonnes, benchmarkValueInr, defaultBenchmarkInr: factor.defaultBenchmarkInr };
}

export function buildMultilingualCopy({
  material_type,
  quantity,
  unit,
  condition,
  site_name,
  location,
  asking_price_inr
}) {
  const priceStr = `₹${Number(asking_price_inr || 0).toLocaleString("en-IN")}`;
  return {
    en: `${condition} ${material_type} (${quantity} ${unit}) available at ${site_name}, ${location}. Asking ${priceStr}.`,
    hi: `${site_name}, ${location} पर ${condition === "New" ? "नया" : "उपयोग किया हुआ"} ${material_type} (${quantity} ${unit}) उपलब्ध है। मूल्य: ${priceStr}।`,
    kn: `${site_name}, ${location} ನಲ್ಲಿ ${condition === "New" ? "ಹೊಸ" : "ಬಳಸಿದ"} ${material_type} (${quantity} ${unit}) ಲಭ್ಯವಿದೆ. ಬೆಲೆ: ${priceStr}.`
  };
}

