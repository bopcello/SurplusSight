import { MATERIAL_FACTORS } from "./data-registry.js";

export const HF_ROUTER_URL = "https://router.huggingface.co/v1/chat/completions";
export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
export const NVIDIA_NIM_URL =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ? "/api/nvidia/v1/chat/completions"
    : "https://integrate.api.nvidia.com/v1/chat/completions";

export const SUPPORTED_VISION_MODELS = [
  {
    id: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    label: "NVIDIA Nemotron 3.5 Super VL 120B (Default)",
    provider: "nvidia"
  },
  {
    id: "Qwen/Qwen3-VL-8B-Instruct",
    label: "Qwen3-VL-8B-Instruct (HF Router)",
    provider: "huggingface"
  },
  {
    id: "Qwen/Qwen3-VL-30B-A3B-Instruct",
    label: "Qwen3-VL-30B-A3B-Instruct (HF Router)",
    provider: "huggingface"
  }
];

export function getModelProvider(modelId) {
  const found = SUPPORTED_VISION_MODELS.find((m) => m.id === modelId);
  if (found) return found.provider;
  if (String(modelId || "").startsWith("nvidia/")) return "nvidia";
  if (String(modelId || "").startsWith("openrouter/") || String(modelId || "").endsWith(":free")) {
    return "openrouter";
  }
  return "huggingface";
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

/**
 * Calls Hugging Face Inference Providers OpenAI-compatible Vision API
 * and returns a normalized structured pile inspection report.
 */
export async function analyzePileWithVLM({ dataUrl, siteName, pileId, modelId, hfToken, nvidiaKey, openRouterKey }) {
  const chosenModel = modelId || SUPPORTED_VISION_MODELS[0].id;
  const provider = getModelProvider(chosenModel);
  const apiUrl =
    provider === "nvidia" ? NVIDIA_NIM_URL : provider === "openrouter" ? OPENROUTER_URL : HF_ROUTER_URL;
  const authToken =
    provider === "nvidia" ? nvidiaKey : provider === "openrouter" ? openRouterKey : hfToken;

  if (!authToken) {
    throw new Error("Vision AI key is not configured in Cloud Config.");
  }

  const systemPrompt = [
    "You are SurplusSight Vision AI, a construction site material auditor.",
    "Analyze the site photo and identify all visible construction material piles.",
    "Return ONLY valid JSON (no markdown fences, no commentary) matching this exact schema:",
    "{",
    '  "piles": [',
    "    {",
    '      "pile_label": "string (e.g. TMT Rebar Bundle A)",',
    '      "material_category": "Steel | Bricks | Wood | Tiles | Cement | Sand & Aggregates | Glass & Pipes",',
    '      "estimated_quantity": number,',
    '      "unit": "string (kg, pieces, cft, sqft, bags, units)",',
    '      "coverage_area_pct": number (0-100),',
    '      "height_tier": "Low | Medium | High",',
    '      "volume_index": number (0-100 normalized visual volume score),',
    '      "condition": "New | Used",',
    '      "confidence_pct": number (0-100),',
    '      "observations": "concise 1-sentence physical condition note"',
    "    }",
    "  ],",
    '  "overall_volume_index": number (0-100),',
    '  "site_notes": "concise 1-sentence site staging summary"',
    "}"
  ].join("\n");

  const userPrompt = `Inspect construction site "${siteName}" (Pile ID: ${pileId}). Identify each distinct material pile, estimate quantity, condition, and normalized volume_index (0-100).`;

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${authToken}`
  };
  if (provider === "openrouter") {
    headers["HTTP-Referer"] = window.location.origin;
    headers["X-Title"] = "SurplusSight";
  }

  let response;
  try {
    response = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: chosenModel,
        temperature: 0.15,
        max_tokens: 900,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: userPrompt },
              { type: "image_url", image_url: { url: dataUrl } }
            ]
          }
        ]
      })
    });
  } catch (networkErr) {
    if (provider === "nvidia") {
      throw new Error(
        "Browser CORS blocked direct request to integrate.api.nvidia.com. Use a CORS-enabled proxy or local CORS-unblocked browser session."
      );
    }
    throw networkErr;
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    if (response.status === 402) {
      throw new Error(
        "Hugging Face Inference Providers credits are exhausted on the connected token (HTTP 402). Add credits / PRO on Hugging Face or apply another HF token in Settings."
      );
    }
    throw new Error(`Vision API error (${response.status}): ${errText.slice(0, 220) || response.statusText}`);
  }

  const payload = await response.json();
  const rawContent = payload?.choices?.[0]?.message?.content || "";
  return parseStructuredVisionJson(rawContent);
}

function parseStructuredVisionJson(rawText) {
  let cleaned = String(rawText).trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  const parsed = JSON.parse(cleaned);
  const piles = Array.isArray(parsed.piles) ? parsed.piles : [];
  const normalizedPiles = piles.map((p, idx) => ({
    pile_label: String(p.pile_label || `Pile ${idx + 1}`).trim(),
    material_category: normalizeMaterialCategory(p.material_category),
    estimated_quantity: Math.max(1, Number(p.estimated_quantity) || 10),
    unit: String(p.unit || "units").trim(),
    coverage_area_pct: clampNumber(p.coverage_area_pct, 1, 100, 25),
    height_tier: ["Low", "Medium", "High"].includes(p.height_tier) ? p.height_tier : "Medium",
    volume_index: clampNumber(p.volume_index, 1, 100, 40),
    condition: p.condition === "Used" ? "Used" : "New",
    confidence_pct: clampNumber(p.confidence_pct, 1, 100, 82),
    observations: String(p.observations || "Material stack detected in staging zone.").trim()
  }));

  const avgVol = normalizedPiles.length
    ? Math.round(normalizedPiles.reduce((acc, p) => acc + p.volume_index, 0) / normalizedPiles.length)
    : 0;

  return {
    piles: normalizedPiles,
    overall_volume_index: clampNumber(parsed.overall_volume_index, 0, 100, avgVol),
    site_notes: String(parsed.site_notes || "Inspection complete.").trim()
  };
}

function normalizeMaterialCategory(raw) {
  const s = String(raw || "").toLowerCase();
  if (s.includes("steel") || s.includes("rebar") || s.includes("tmt") || s.includes("iron")) return "Steel";
  if (s.includes("brick") || s.includes("block")) return "Bricks";
  if (s.includes("wood") || s.includes("timber") || s.includes("ply")) return "Wood";
  if (s.includes("tile") || s.includes("ceramic") || s.includes("granite")) return "Tiles";
  if (s.includes("cement") || s.includes("bag")) return "Cement";
  if (s.includes("sand") || s.includes("aggregate") || s.includes("gravel")) return "Sand & Aggregates";
  if (s.includes("glass") || s.includes("pipe") || s.includes("pvc")) return "Glass & Pipes";
  return "Steel";
}

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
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

