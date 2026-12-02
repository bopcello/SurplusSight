import {
  watchAuth,
  signOutUser,
  getCollectionDocs,
  batchSetDocs,
  getUserProfile,
  saveUserProfile,
  getVisionConfig,
  createDoc,
  updateDocById
} from "./firebase-client.js";
import { syncAndLoadRegistries, MATERIAL_FACTORS } from "./data-registry.js";
import {
  SUPPORTED_VISION_MODELS,
  getModelProvider,
  processCaptureToDataUrl,
  analyzePileWithVLM,
  computeTemporalComparison,
  estimateValueAndCo2,
  buildMultilingualCopy
} from "./vision-engine.js";

const BELAGAVI_ZONES = [
  "Belagavi",
  "Tilakwadi",
  "Udyambag",
  "Camp",
  "Kakti",
  "Hindwadi",
  "Vadgaon",
  "Shahapur",
  "Hubballi-Dharwad",
  "Mysuru",
  "Tumakuru",
  "Ballari",
  "Bengaluru"
];

const MATERIAL_CATEGORIES = [
  "Steel",
  "Bricks",
  "Wood",
  "Tiles",
  "Cement",
  "Sand & Aggregates",
  "Glass & Pipes"
];

const state = {
  user: null,
  profile: null,
  activeRole: "contractor",
  activeTab: "dashboard",
  listingsSubtab: "lots",
  resellerSubtab: "orders",
  sites: [],
  resellers: [],
  benchmarks: [],
  listings: [],
  inspections: [],
  orders: [],
  visionConfig: null,
  selectedModel: (() => {
    const saved = localStorage.getItem("ss_vision_model");
    const valid = SUPPORTED_VISION_MODELS.some((m) => m.id === saved);
    return valid ? saved : SUPPORTED_VISION_MODELS[0].id;
  })(),
  localHfToken: localStorage.getItem("ss_hf_token_override") || "",
  localOpenRouterKey: localStorage.getItem("ss_openrouter_key") || "",
  capture: {
    siteId: "S001",
    pileId: "PILE-S001-A",
    privacyBlur: true,
    cameraStream: null,
    imageDataUrl: null,
    analyzing: false,
    lastResult: null,
    error: null
  },
  filters: {
    siteSearch: "",
    siteStatus: "All",
    resellerSearch: "",
    resellerCommodity: "All",
    resellerMinRating: "0",
    marketSearch: "",
    marketMaterial: "All",
    marketCondition: "All",
    marketLocation: "All",
    marketSort: "newest"
  },
  cardLanguages: {},
  marginCalc: {
    material: "Steel",
    quantity: 500,
    askingPriceInr: 26000,
    pickupCostInr: 1800
  }
};

const els = {
  loading: document.getElementById("app-loading"),
  shell: document.getElementById("app-shell"),
  sidebarRoleLabel: document.getElementById("sidebar-role-label"),
  quickSwitchBtn: document.getElementById("quick-switch-role-btn"),
  userAvatar: document.getElementById("user-avatar"),
  userName: document.getElementById("user-display-name"),
  userEmail: document.getElementById("user-email"),
  signOutBtn: document.getElementById("sidebar-signout-btn"),
  topbarTitle: document.getElementById("topbar-title"),
  topbarZoneText: document.getElementById("topbar-zone-text"),
  topbarCta: document.getElementById("topbar-primary-cta"),
  topbarCtaLabel: document.getElementById("topbar-cta-label"),
  tabContent: document.getElementById("tab-content"),
  roleModal: document.getElementById("role-modal"),
  surveyModal: document.getElementById("survey-modal"),
  surveyForm: document.getElementById("survey-form"),
  surveySubtitle: document.getElementById("survey-modal-subtitle"),
  surveyFields: document.getElementById("survey-fields"),
  surveyBackBtn: document.getElementById("survey-back-btn"),
  drawer: document.getElementById("action-drawer"),
  drawerTitle: document.getElementById("drawer-title"),
  drawerBody: document.getElementById("drawer-body"),
  drawerCloseBtn: document.getElementById("drawer-close-btn"),
  toast: document.getElementById("toast")
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInr(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return "—";
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

function showToast(msg, isError = false) {
  els.toast.textContent = msg;
  els.toast.className = isError ? "toast error" : "toast";
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.classList.add("hidden");
  }, 3600);
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

function getEffectiveHfToken() {
  return state.localHfToken || state.visionConfig?.hf_token || "";
}

function getEffectiveOpenRouterKey() {
  return state.localOpenRouterKey || state.visionConfig?.openrouter_key || "";
}

function isVisionConnected() {
  const provider = getModelProvider(state.selectedModel);
  return provider === "openrouter" ? Boolean(getEffectiveOpenRouterKey()) : Boolean(getEffectiveHfToken());
}

function openDrawer(title, bodyHtml) {
  els.drawerTitle.textContent = title;
  els.drawerBody.innerHTML = bodyHtml;
  els.drawer.classList.remove("hidden");
  refreshIcons();
}

function closeDrawer() {
  els.drawer.classList.add("hidden");
  els.drawerBody.innerHTML = "";
}

function stopCameraStream() {
  if (state.capture.cameraStream) {
    state.capture.cameraStream.getTracks().forEach((t) => t.stop());
    state.capture.cameraStream = null;
  }
}

// Boot Sequence
watchAuth(async (user) => {
  state.user = user;
  const displayName = user.displayName || user.email?.split("@")[0] || "Operator";
  els.userName.textContent = displayName;
  els.userEmail.textContent = user.email || "";
  els.userAvatar.textContent = displayName.charAt(0).toUpperCase();

  try {
    const [registries, profile, visionCfg, listings, inspections, orders] = await Promise.all([
      syncAndLoadRegistries({ getCollectionDocs, batchSetDocs }),
      getUserProfile(user.uid),
      getVisionConfig(),
      getCollectionDocs("surplus_listings"),
      getCollectionDocs("pile_inspections"),
      getCollectionDocs("orders")
    ]);

    state.sites = registries.sites;
    state.resellers = registries.resellers;
    state.benchmarks = registries.benchmarks;
    state.profile = profile;
    state.visionConfig = visionCfg;
    state.listings = sortByCreatedDesc(listings);
    state.inspections = sortByCreatedDesc(inspections);
    state.orders = sortByCreatedDesc(orders);

    if (state.sites.length) {
      state.capture.siteId = state.sites[0].site_id;
      state.capture.pileId = `PILE-${state.sites[0].site_id}-A`;
    }

    els.loading.classList.add("hidden");
    els.shell.classList.remove("hidden");

    if (!profile || !profile.active_role) {
      openRoleModal();
    } else if (!profile.onboarding_completed) {
      state.activeRole = profile.active_role;
      openSurveyModal(profile.active_role);
    } else {
      state.activeRole = profile.active_role;
      renderApp();
    }
  } catch (err) {
    console.error("Bootstrap error:", err);
    els.loading.querySelector(".panel-title").textContent = "Connection Error";
    els.loading.querySelector(".panel-desc").textContent =
      err?.message || "Unable to load Cloud Firestore data. Please reload.";
  }
});

function sortByCreatedDesc(list) {
  return [...list].sort((a, b) => String(b.created_at || b.captured_at || "").localeCompare(String(a.created_at || a.captured_at || "")));
}

// Role Selection & Onboarding Survey
function openRoleModal() {
  els.roleModal.classList.remove("hidden");
  refreshIcons();
}

function closeRoleModal() {
  els.roleModal.classList.add("hidden");
}

document.querySelectorAll("[data-choose-role]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const chosenRole = btn.getAttribute("data-choose-role");
    state.activeRole = chosenRole;
    closeRoleModal();
    const updated = await saveUserProfile(state.user.uid, {
      active_role: chosenRole,
      language: state.profile?.language || "en",
      created_at: state.profile?.created_at || new Date().toISOString()
    });
    state.profile = updated;

    if (!updated?.onboarding_completed) {
      openSurveyModal(chosenRole);
    } else {
      renderApp();
      showToast(`Switched to ${chosenRole === "contractor" ? "Contractor" : "Reseller"} workspace`);
    }
  });
});

function openSurveyModal(role) {
  const isContractor = role === "contractor";
  const zoneOptions = Array.from(
    new Set([
      ...BELAGAVI_ZONES,
      ...state.sites.map((s) => s.location.split(",")[0].trim()).filter(Boolean)
    ])
  );
  const existing = state.profile?.survey_profile || {};

  els.surveySubtitle.textContent = isContractor
    ? "Configure your contracting firm, primary operating zone, and leftover material categories."
    : "Configure your yard name, operating zone, target commodities, and fleet capabilities.";

  if (isContractor) {
    const selectedMaterials = existing.materials || ["Steel", "Cement"];
    const selectedProject = existing.project_type || "Highway & Infrastructure";
    els.surveyFields.innerHTML = `
      <div class="field-group">
        <label class="field-label" for="survey-org-name">Organization / Contracting Firm Name</label>
        <input id="survey-org-name" class="input" type="text" required value="${escapeHtml(existing.org_name || "")}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="survey-zone">Primary Operating Zone / Site Corridor</label>
        <select id="survey-zone" class="select">
          ${zoneOptions.map((z) => `<option value="${escapeHtml(z)}" ${existing.zone === z ? "selected" : ""}>${escapeHtml(z)}</option>`).join("")}
        </select>
      </div>
      <div class="field-group">
        <span class="field-label">Primary Project Type</span>
        <div class="chip-row" data-single-group="project_type">
          ${["Residential", "Commercial", "Industrial", "Highway & Infrastructure"]
        .map(
          (pt) =>
            `<button type="button" class="chip ${selectedProject === pt ? "active" : ""}" data-chip-val="${escapeHtml(pt)}">${escapeHtml(pt)}</button>`
        )
        .join("")}
        </div>
      </div>
      <div class="field-group">
        <span class="field-label">Materials Commonly Left Over</span>
        <div class="chip-row" data-multi-group="materials">
          ${MATERIAL_CATEGORIES.map(
          (m) =>
            `<button type="button" class="chip ${selectedMaterials.includes(m) ? "active" : ""}" data-chip-val="${escapeHtml(m)}">${escapeHtml(m)}</button>`
        ).join("")}
        </div>
      </div>
    `;
  } else {
    const selectedCommodities = existing.commodities || ["Steel", "Cement"];
    const caps = existing.capabilities || { delivery: true, gst: true, emi: false, used_stock: true };
    els.surveyFields.innerHTML = `
      <div class="field-group">
        <label class="field-label" for="survey-org-name">Business / Yard Name</label>
        <input id="survey-org-name" class="input" type="text" required value="${escapeHtml(existing.org_name || "")}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="survey-zone">Primary Operating Zone</label>
        <select id="survey-zone" class="select">
          ${zoneOptions.map((z) => `<option value="${escapeHtml(z)}" ${existing.zone === z ? "selected" : ""}>${escapeHtml(z)}</option>`).join("")}
        </select>
      </div>
      <div class="field-group">
        <span class="field-label">Commodities Purchased</span>
        <div class="chip-row" data-multi-group="commodities">
          ${["Steel", "Bricks", "Wood", "Tiles", "Cement", "Sand & Aggregates"]
        .map(
          (m) =>
            `<button type="button" class="chip ${selectedCommodities.includes(m) ? "active" : ""}" data-chip-val="${escapeHtml(m)}">${escapeHtml(m)}</button>`
        )
        .join("")}
        </div>
      </div>
      <div class="field-group">
        <span class="field-label">Yard Capabilities</span>
        <div class="chip-row" data-multi-group="capabilities">
          <button type="button" class="chip ${caps.delivery ? "active" : ""}" data-chip-val="delivery">Delivery / Pickup Fleet</button>
          <button type="button" class="chip ${caps.gst ? "active" : ""}" data-chip-val="gst">GST Invoicing</button>
          <button type="button" class="chip ${caps.emi ? "active" : ""}" data-chip-val="emi">EMI / Credit</button>
          <button type="button" class="chip ${caps.used_stock ? "active" : ""}" data-chip-val="used_stock">Accepts Used Stock</button>
        </div>
      </div>
    `;
  }

  bindSurveyChipHandlers();
  els.surveyModal.classList.remove("hidden");
}

function bindSurveyChipHandlers() {
  els.surveyFields.querySelectorAll("[data-single-group] .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      chip.parentElement.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
    });
  });
  els.surveyFields.querySelectorAll("[data-multi-group] .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      chip.classList.toggle("active");
    });
  });
}

els.surveyBackBtn.addEventListener("click", () => {
  els.surveyModal.classList.add("hidden");
  openRoleModal();
});

els.surveyForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const orgName = document.getElementById("survey-org-name")?.value.trim();
  const zone = document.getElementById("survey-zone")?.value || "Belagavi";
  if (!orgName) return;

  const isContractor = state.activeRole === "contractor";
  let surveyProfile;
  if (isContractor) {
    const projectType =
      els.surveyFields.querySelector("[data-single-group='project_type'] .chip.active")?.getAttribute("data-chip-val") ||
      "Highway & Infrastructure";
    const materials = Array.from(
      els.surveyFields.querySelectorAll("[data-multi-group='materials'] .chip.active")
    ).map((c) => c.getAttribute("data-chip-val"));
    surveyProfile = { org_name: orgName, zone, project_type: projectType, materials };
  } else {
    const commodities = Array.from(
      els.surveyFields.querySelectorAll("[data-multi-group='commodities'] .chip.active")
    ).map((c) => c.getAttribute("data-chip-val"));
    const activeCaps = new Set(
      Array.from(els.surveyFields.querySelectorAll("[data-multi-group='capabilities'] .chip.active")).map((c) =>
        c.getAttribute("data-chip-val")
      )
    );
    surveyProfile = {
      org_name: orgName,
      zone,
      commodities,
      capabilities: {
        delivery: activeCaps.has("delivery"),
        gst: activeCaps.has("gst"),
        emi: activeCaps.has("emi"),
        used_stock: activeCaps.has("used_stock")
      }
    };
  }

  state.profile = await saveUserProfile(state.user.uid, {
    active_role: state.activeRole,
    onboarding_completed: true,
    survey_profile: surveyProfile
  });

  els.surveyModal.classList.add("hidden");
  renderApp();
  showToast("Workspace profile saved to Cloud Firestore.");
});

// Navigation & Global Events
document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextTab = btn.getAttribute("data-tab");
    if (nextTab !== state.activeTab) {
      stopCameraStream();
      state.activeTab = nextTab;
      renderApp();
    }
  });
});

els.quickSwitchBtn.addEventListener("click", async () => {
  const nextRole = state.activeRole === "contractor" ? "reseller" : "contractor";
  await switchRole(nextRole);
});

els.signOutBtn.addEventListener("click", () => signOutUser());
els.drawerCloseBtn.addEventListener("click", closeDrawer);
els.drawer.addEventListener("click", (e) => {
  if (e.target === els.drawer) closeDrawer();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!els.drawer.classList.contains("hidden")) closeDrawer();
  }
});

els.topbarCta.addEventListener("click", () => {
  if (state.activeRole === "contractor") {
    if (state.activeTab === "marketplace" || state.activeTab === "listings") {
      openAddListingDrawer();
    } else {
      state.activeTab = "dashboard";
      renderApp();
      document.getElementById("vision-inspector-panel")?.scrollIntoView({ behavior: "smooth" });
    }
  } else {
    state.activeTab = "marketplace";
    renderApp();
  }
});

async function switchRole(nextRole) {
  stopCameraStream();
  state.activeRole = nextRole;
  state.profile = await saveUserProfile(state.user.uid, { active_role: nextRole });
  renderApp();
  showToast(`Active workspace: ${nextRole === "contractor" ? "Contractor" : "Reseller"}`);
}

function renderApp() {
  const isContractor = state.activeRole === "contractor";
  els.sidebarRoleLabel.textContent = isContractor ? "Contractor" : "Reseller";
  els.topbarZoneText.textContent = state.profile?.survey_profile?.zone || "Karnataka";

  const tabTitles = {
    dashboard: isContractor ? "Contractor Dashboard" : "Reseller Dashboard",
    listings: isContractor ? "My Listings & Pile History" : "My Orders & Inventory",
    marketplace: "Surplus Marketplace",
    settings: "Workspace Settings"
  };
  els.topbarTitle.textContent = tabTitles[state.activeTab] || "Dashboard";
  els.topbarCtaLabel.textContent = isContractor
    ? state.activeTab === "marketplace" || state.activeTab === "listings"
      ? "Add Surplus Lot"
      : "Inspect Pile"
    : "Browse Surplus";

  document.querySelectorAll("[data-tab]").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-tab") === state.activeTab);
  });

  if (state.activeTab === "dashboard") {
    renderDashboard();
  } else if (state.activeTab === "listings") {
    renderMyListings();
  } else if (state.activeTab === "marketplace") {
    renderMarketplace();
  } else {
    renderSettings();
  }

  refreshIcons();
}

// ============================================================
// TAB 1: DASHBOARD (CONTRACTOR & RESELLER)
// ============================================================
function renderDashboard() {
  if (state.activeRole === "contractor") {
    renderContractorDashboard();
  } else {
    renderResellerDashboard();
  }
}

function renderContractorDashboard() {
  const myLots = state.listings.filter((l) => l.owner_uid === state.user.uid);
  const myInspections = state.inspections.filter((i) => i.analyst_uid === state.user.uid);
  const surplusFlagged = myInspections.filter((i) => i.classification === "Surplus Pile").length;
  const suppliesSuppressed = myInspections.filter((i) => i.classification === "Supplies Pile").length;

  let totalValueInr = 0;
  let totalCo2 = 0;
  for (const lot of myLots) {
    totalValueInr += Number(lot.asking_price_inr) || 0;
    const est = estimateValueAndCo2(lot.material_type, lot.quantity);
    totalCo2 += est.co2Tonnes;
  }

  els.tabContent.innerHTML = `
    <section class="kpi-grid" aria-label="Contractor Key Metrics">
      <div class="kpi-card">
        <span class="kpi-label">My Published Lots</span>
        <span class="kpi-value mono">${myLots.length}</span>
        <span class="kpi-sub">Active &amp; closed surplus listings</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Surplus Piles Flagged</span>
        <span class="kpi-value mono" style="color:var(--amber);">${surplusFlagged}</span>
        <span class="kpi-sub">Static or growing piles ready to list</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Supplies Piles (Suppressed)</span>
        <span class="kpi-value mono" style="color:var(--cyan);">${suppliesSuppressed}</span>
        <span class="kpi-sub">Shrinking piles in active use</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Listed Recovery &amp; CO₂ Avoided</span>
        <span class="kpi-value mono" style="color:var(--emerald);">${formatInr(totalValueInr)}</span>
        <span class="kpi-sub">${totalCo2.toFixed(2)} tCO₂e embodied carbon saved</span>
      </div>
    </section>

    <section id="vision-inspector-panel" class="panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Vision AI Photo Capture &amp; Temporal Pile Inspector</h2>
          <p class="panel-desc">Capture or upload a site photo, apply Edge Privacy Blur, and compare volume against the prior inspection to classify Supplies vs. Surplus piles.</p>
        </div>
        <span class="badge ${isVisionConnected() ? "badge-emerald" : "badge-amber"}">
          ${isVisionConnected() ? `Vision AI Connected (${escapeHtml(state.selectedModel)})` : "API Key Required in Settings"}
        </span>
      </div>

      <div class="two-col">
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="field-group">
              <label class="field-label" for="cap-site-name">Your Construction Site Name</label>
              <input id="cap-site-name" class="input" type="text" value="${escapeHtml(state.capture.siteName || state.profile?.survey_profile?.org_name || "")}" placeholder="Enter your site or project name" />
            </div>
            <div class="field-group">
              <label class="field-label" for="cap-site-location">Site Location / City</label>
              <input id="cap-site-location" class="input" type="text" value="${escapeHtml(state.capture.siteLocation || state.profile?.survey_profile?.zone || "")}" placeholder="e.g. Udyambag, Belagavi" />
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;">
            <div class="field-group">
              <label class="field-label" for="cap-pile-id">Pile Identifier (for Tₙ₋₁ comparison)</label>
              <input id="cap-pile-id" class="input mono" type="text" value="${escapeHtml(state.capture.pileId)}" />
            </div>
            <button type="button" id="btn-add-my-site" class="btn btn-sm">
              <i data-lucide="map-pin"></i><span>Save My Site</span>
            </button>
          </div>

          <div class="capture-stage" id="capture-stage">
            ${state.capture.imageDataUrl
      ? `<img src="${state.capture.imageDataUrl}" alt="Processed site pile capture" />`
      : `<div class="capture-placeholder">
                    <i data-lucide="camera" style="width:28px;height:28px;color:var(--emerald);"></i>
                    <div>Start live camera or upload a site pile image</div>
                  </div>`
    }
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <button type="button" id="btn-start-camera" class="btn btn-sm">
                <i data-lucide="video"></i><span>Live Camera</span>
              </button>
              <label class="btn btn-sm" style="cursor:pointer;">
                <i data-lucide="upload"></i><span>Upload Photo</span>
                <input id="input-file-upload" type="file" accept="image/*" class="hidden" />
              </label>
              <button type="button" id="btn-run-vision" class="btn btn-primary btn-sm" ${!state.capture.imageDataUrl || state.capture.analyzing ? "disabled" : ""}>
                <i data-lucide="sparkles"></i><span>${state.capture.analyzing ? "Analyzing..." : "Analyze Pile"}</span>
              </button>
            </div>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);cursor:pointer;">
              <input id="chk-privacy-blur" type="checkbox" ${state.capture.privacyBlur ? "checked" : ""} />
              <span>Edge Privacy Blur (DPDP 2023)</span>
            </label>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          ${renderVisionResultCard()}
        </div>
      </div>
    </section>
  `;

  bindContractorDashboardEvents();
}

function renderVisionResultCard() {
  if (state.capture.error) {
    return `<div class="empty-state" style="border-color:var(--danger);color:#fca5a5;">${escapeHtml(state.capture.error)}</div>`;
  }
  const res = state.capture.lastResult;
  if (!res) {
    return `
      <div class="empty-state">
        <div style="font-weight:600;color:var(--text-primary);margin-bottom:6px;">Temporal Comparison Ready</div>
        <div>Capture or upload a pile photo and click <strong>Analyze Pile</strong> to compute volume index, Δ% vs. prior baseline, and structured material counts.</div>
      </div>
    `;
  }

  const cmp = res.comparison;
  const trendBadgeClass =
    cmp.temporalTrend === "Shrinking"
      ? "badge-cyan"
      : cmp.temporalTrend === "Growing" || cmp.temporalTrend === "Static"
        ? "badge-amber"
        : "badge-emerald";

  const classBadgeClass = cmp.classification === "Surplus Pile" ? "badge-amber" : "badge-cyan";

  return `
    <div style="background:var(--bg-elevated);border:1px solid var(--border-steel);border-radius:var(--radius-md);padding:16px;display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span class="badge ${trendBadgeClass}">${escapeHtml(cmp.temporalTrend)} (${cmp.deltaPct >= 0 ? "+" : ""}${cmp.deltaPct}%)</span>
        <span class="badge ${classBadgeClass}">${escapeHtml(cmp.classification)}</span>
      </div>

      <div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-bottom:5px;">
          <span>Current Volume Index: <strong class="mono">${cmp.currentVolumeIndex}/100</strong></span>
          <span>Prior (Tₙ₋₁): <strong class="mono">${cmp.previousVolumeIndex ?? "Baseline"}</strong></span>
        </div>
        <div class="volume-bar-track">
          <div class="volume-bar-fill" style="width:${Math.min(100, Math.max(4, cmp.currentVolumeIndex))}%;background:${cmp.classification === "Surplus Pile" ? "var(--amber)" : "var(--cyan)"};"></div>
        </div>
      </div>

      <p style="margin:0;font-size:12px;color:var(--text-secondary);">${escapeHtml(res.report.site_notes)}</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Pile</th>
              <th>Material</th>
              <th>Est. Qty</th>
              <th>Condition</th>
              <th>Conf.</th>
            </tr>
          </thead>
          <tbody>
            ${res.report.piles
      .map(
        (p) => `
              <tr>
                <td><strong>${escapeHtml(p.pile_label)}</strong></td>
                <td>${escapeHtml(p.material_category)}</td>
                <td class="mono">${escapeHtml(p.estimated_quantity)} ${escapeHtml(p.unit)}</td>
                <td>${escapeHtml(p.condition)}</td>
                <td class="mono">${p.confidence_pct}%</td>
              </tr>`
      )
      .join("")}
          </tbody>
        </table>
      </div>

      <button type="button" id="btn-publish-vision-lot" class="btn btn-primary">
        <i data-lucide="send"></i><span>Confirm &amp; Publish to Marketplace</span>
      </button>
    </div>
  `;
}

function bindContractorDashboardEvents() {
  document.getElementById("cap-site-name")?.addEventListener("input", (e) => {
    state.capture.siteName = e.target.value;
  });

  document.getElementById("cap-site-location")?.addEventListener("input", (e) => {
    state.capture.siteLocation = e.target.value;
  });

  document.getElementById("btn-add-my-site")?.addEventListener("click", () => {
    openAddSiteDrawer({
      site_name: state.capture.siteName || "",
      location: state.capture.siteLocation || state.profile?.survey_profile?.zone || ""
    });
  });

  document.getElementById("cap-pile-id")?.addEventListener("input", (e) => {
    state.capture.pileId = e.target.value.trim() || "PILE-A";
  });

  document.getElementById("chk-privacy-blur")?.addEventListener("change", (e) => {
    state.capture.privacyBlur = e.target.checked;
  });

  document.getElementById("input-file-upload")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCameraStream();
    try {
      const processed = await processCaptureToDataUrl(file, { privacyBlur: state.capture.privacyBlur });
      state.capture.imageDataUrl = processed.dataUrl;
      state.capture.error = null;
      renderDashboard();
      refreshIcons();
    } catch (err) {
      showToast(err.message || "Failed to process image.", true);
    }
  });

  document.getElementById("btn-start-camera")?.addEventListener("click", async () => {
    const stage = document.getElementById("capture-stage");
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Camera API is unavailable in this browser context. Use Upload Photo.", true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      state.capture.cameraStream = stream;
      stage.innerHTML = `
        <video id="live-video" autoplay playsinline muted></video>
        <button type="button" id="btn-snap-frame" class="btn btn-primary btn-sm" style="position:absolute;bottom:12px;right:12px;">
          Capture Frame
        </button>
      `;
      const video = document.getElementById("live-video");
      video.srcObject = stream;
      document.getElementById("btn-snap-frame")?.addEventListener("click", async () => {
        const processed = await processCaptureToDataUrl(video, { privacyBlur: state.capture.privacyBlur });
        stopCameraStream();
        state.capture.imageDataUrl = processed.dataUrl;
        state.capture.error = null;
        renderDashboard();
        refreshIcons();
      });
    } catch (err) {
      showToast(err.message || "Unable to access camera.", true);
    }
  });

  document.getElementById("btn-run-vision")?.addEventListener("click", async () => {
    const provider = getModelProvider(state.selectedModel);
    const hfToken = getEffectiveHfToken();
    const openRouterKey = getEffectiveOpenRouterKey();
    if ((provider === "openrouter" && !openRouterKey) || (provider === "huggingface" && !hfToken)) {
      showToast(
        provider === "openrouter"
          ? "Add your free OpenRouter API key in Settings first."
          : "Configure Hugging Face token in Settings first.",
        true
      );
      return;
    }
    const siteName =
      (document.getElementById("cap-site-name")?.value || state.capture.siteName || state.profile?.survey_profile?.org_name || "Active Construction Site").trim();
    const siteLocation =
      (document.getElementById("cap-site-location")?.value || state.capture.siteLocation || state.profile?.survey_profile?.zone || "Karnataka").trim();
    state.capture.siteName = siteName;
    state.capture.siteLocation = siteLocation;
    const siteId = `SITE-${state.user.uid.slice(0, 6).toUpperCase()}`;

    state.capture.analyzing = true;
    state.capture.error = null;
    renderDashboard();
    refreshIcons();

    try {
      const report = await analyzePileWithVLM({
        dataUrl: state.capture.imageDataUrl,
        siteName,
        pileId: state.capture.pileId,
        modelId: state.selectedModel,
        hfToken,
        openRouterKey
      });

      const previousInspection = state.inspections.find((i) => i.pile_id === state.capture.pileId) || null;
      const comparison = computeTemporalComparison(previousInspection, report);

      const saved = await createDoc("pile_inspections", {
        pile_id: state.capture.pileId,
        site_id: siteId,
        site_name: siteName,
        location: siteLocation,
        captured_at: new Date().toISOString(),
        model_id: state.selectedModel,
        image_data_url: state.capture.imageDataUrl,
        detected_piles: report.piles,
        total_volume_index: comparison.currentVolumeIndex,
        previous_volume_index: comparison.previousVolumeIndex,
        delta_pct: comparison.deltaPct,
        temporal_trend: comparison.temporalTrend,
        classification: comparison.classification,
        analyst_uid: state.user.uid
      });

      state.inspections.unshift(saved);
      state.capture.lastResult = { report, comparison, inspectionId: saved.id, siteName, siteLocation };
      showToast(`Inspection saved: ${comparison.temporalTrend} (${comparison.classification})`);
    } catch (err) {
      state.capture.error = err.message || "Vision AI analysis failed.";
      showToast(state.capture.error, true);
    } finally {
      state.capture.analyzing = false;
      renderDashboard();
      refreshIcons();
    }
  });

  document.getElementById("btn-publish-vision-lot")?.addEventListener("click", () => {
    const res = state.capture.lastResult;
    if (!res || !res.report.piles.length) return;
    const primary = res.report.piles[0];
    const est = estimateValueAndCo2(primary.material_category, primary.estimated_quantity);
    openAddListingDrawer({
      site_name: res.siteName || state.capture.siteName || "",
      location: res.siteLocation || state.capture.siteLocation || "",
      material_type: primary.material_category,
      quantity: primary.estimated_quantity,
      unit: primary.unit,
      condition: primary.condition,
      estimated_new_price_inr: est.benchmarkValueInr,
      asking_price_inr: Math.round(est.benchmarkValueInr * 0.68),
      pile_id: state.capture.pileId,
      latest_inspection_id: res.inspectionId,
      temporal_trend: res.comparison.temporalTrend
    });
  });
}

// ============================================================
// RESELLER DASHBOARD
// ============================================================
function renderResellerDashboard() {
  const targetCommodities = state.profile?.survey_profile?.commodities || ["Steel", "Cement"];
  const matchedLots = state.listings.filter(
    (l) => l.status === "Active Surplus" && targetCommodities.includes(l.material_type)
  );
  const activeOrders = state.orders.filter(
    (o) => o.buyer_uid === state.user.uid && o.status !== "Completed"
  );
  const acquiredLots = state.orders.filter(
    (o) => o.buyer_uid === state.user.uid && o.status === "Completed"
  );

  const calc = state.marginCalc;
  const factor = MATERIAL_FACTORS[calc.material] || MATERIAL_FACTORS.Steel;
  const benchmarkTotal = Math.round((Number(calc.quantity) || 0) * factor.defaultBenchmarkInr);
  const estResaleValue = Math.round(benchmarkTotal * 0.85);
  const netMargin = estResaleValue - (Number(calc.askingPriceInr) || 0) - (Number(calc.pickupCostInr) || 0);

  els.tabContent.innerHTML = `
    <section class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Matched Surplus Lots</span>
        <span class="kpi-value mono">${matchedLots.length}</span>
        <span class="kpi-sub">Matching ${escapeHtml(targetCommodities.join(", "))}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Active Procurement Orders</span>
        <span class="kpi-value mono" style="color:var(--amber);">${activeOrders.length}</span>
        <span class="kpi-sub">Requested, confirmed, or dispatched</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Acquired Lots</span>
        <span class="kpi-value mono" style="color:var(--emerald);">${acquiredLots.length}</span>
        <span class="kpi-sub">Completed site pickups</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">TMT Steel Benchmark</span>
        <span class="kpi-value mono">₹68.50 / kg</span>
        <span class="kpi-sub">Range ₹57–₹80 / kg (Oct-26)</span>
      </div>
    </section>

    <section class="two-col">
      <div class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">Sourcing &amp; Margin Calculator</h2>
            <p class="panel-desc">Benchmark surplus lot offers against Karnataka statewide retail midpoints.</p>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div class="field-group">
            <label class="field-label" for="mc-material">Material Category</label>
            <select id="mc-material" class="select">
              ${MATERIAL_CATEGORIES.map((m) => `<option value="${escapeHtml(m)}" ${calc.material === m ? "selected" : ""}>${escapeHtml(m)}</option>`).join("")}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="mc-qty">Quantity (${escapeHtml(factor.defaultUnit)})</label>
            <input id="mc-qty" class="input mono" type="number" min="1" value="${calc.quantity}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="mc-asking">Lot Purchase Price (₹)</label>
            <input id="mc-asking" class="input mono" type="number" min="0" value="${calc.askingPriceInr}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="mc-pickup">Pickup &amp; Handling Cost (₹)</label>
            <input id="mc-pickup" class="input mono" type="number" min="0" value="${calc.pickupCostInr}" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:14px;background:var(--bg-elevated);border-radius:var(--radius-md);border:1px solid var(--border-steel);">
          <div>
            <div style="font-size:11px;color:var(--text-secondary);">New Retail Value</div>
            <div class="mono" style="font-size:16px;font-weight:600;">${formatInr(benchmarkTotal)}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--text-secondary);">Est. Resale (85%)</div>
            <div class="mono" style="font-size:16px;font-weight:600;">${formatInr(estResaleValue)}</div>
          </div>
          <div>
            <div style="font-size:11px;color:var(--text-secondary);">Projected Net Margin</div>
            <div class="mono" style="font-size:16px;font-weight:700;color:${netMargin >= 0 ? "var(--emerald)" : "var(--danger)"};">${formatInr(netMargin)}</div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">Karnataka Material Price Benchmarks (${state.benchmarks.length})</h2>
            <p class="panel-desc">Published statewide indicative rates (GenuineRate / InfraLens).</p>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Published Range</th>
                <th>Midpoint</th>
                <th>As Of</th>
              </tr>
            </thead>
            <tbody>
              ${state.benchmarks
      .map(
        (b) => `
                <tr>
                  <td><strong>${escapeHtml(b.material)}</strong></td>
                  <td class="mono">${escapeHtml(b.published_price_range)}</td>
                  <td class="mono">${escapeHtml(b.arithmetic_midpoint)}</td>
                  <td class="mono">${escapeHtml(b.price_as_of)}</td>
                </tr>`
      )
      .join("")}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `;

  ["mc-material", "mc-qty", "mc-asking", "mc-pickup"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      state.marginCalc.material = document.getElementById("mc-material").value;
      state.marginCalc.quantity = Number(document.getElementById("mc-qty").value) || 0;
      state.marginCalc.askingPriceInr = Number(document.getElementById("mc-asking").value) || 0;
      state.marginCalc.pickupCostInr = Number(document.getElementById("mc-pickup").value) || 0;
      renderResellerDashboard();
      document.getElementById(id)?.focus();
    });
  });
}

// ============================================================
// TAB 2: MY LISTINGS
// ============================================================
function renderMyListings() {
  if (state.activeRole === "contractor") {
    renderContractorListingsTab();
  } else {
    renderResellerOrdersTab();
  }
}

function renderContractorListingsTab() {
  const myLots = state.listings.filter((l) => l.owner_uid === state.user.uid);
  const myInspections = state.inspections.filter((i) => i.analyst_uid === state.user.uid);
  const incomingOrders = state.orders.filter((o) => o.seller_uid === state.user.uid);

  els.tabContent.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <div class="subtab-bar">
        <button type="button" class="subtab-btn ${state.listingsSubtab === "lots" ? "active" : ""}" data-subtab="lots">Published Surplus Lots (${myLots.length})</button>
        <button type="button" class="subtab-btn ${state.listingsSubtab === "history" ? "active" : ""}" data-subtab="history">Temporal Pile History (${myInspections.length})</button>
        <button type="button" class="subtab-btn ${state.listingsSubtab === "offers" ? "active" : ""}" data-subtab="offers">Incoming Offers (${incomingOrders.length})</button>
      </div>
      <button type="button" id="btn-new-lot-inline" class="btn btn-primary btn-sm">
        <i data-lucide="plus"></i><span>Add Surplus Lot</span>
      </button>
    </div>

    <div id="listings-subtab-body"></div>
  `;

  document.querySelectorAll("[data-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.listingsSubtab = btn.getAttribute("data-subtab");
      renderMyListings();
    });
  });

  document.getElementById("btn-new-lot-inline")?.addEventListener("click", () => openAddListingDrawer());

  const body = document.getElementById("listings-subtab-body");
  if (state.listingsSubtab === "lots") {
    if (!myLots.length) {
      body.innerHTML = `<div class="empty-state">No surplus lots published yet. Use Vision AI on the Dashboard or click <strong>Add Surplus Lot</strong>.</div>`;
    } else {
      body.innerHTML = `
        <div class="cards-grid">
          ${myLots
          .map(
            (lot) => `
            <article class="lot-card">
              <div style="display:flex;justify-content:space-between;gap:8px;">
                <span class="badge badge-emerald">${escapeHtml(lot.material_type)}</span>
                <span class="badge ${lot.status === "Active Surplus" ? "badge-amber" : "badge-slate"}">${escapeHtml(lot.status)}</span>
              </div>
              <div>
                <strong style="font-family:var(--font-display);font-size:16px;">${escapeHtml(lot.quantity)} ${escapeHtml(lot.unit)} · ${escapeHtml(lot.condition)}</strong>
                <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(lot.site_name)} — ${escapeHtml(lot.location)}</div>
              </div>
              <div class="mono" style="font-size:15px;font-weight:600;">${formatInr(lot.asking_price_inr)}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" data-lot-status="Reserved" data-lot-id="${escapeHtml(lot.id)}">Mark Reserved</button>
                <button type="button" class="btn btn-sm" data-lot-status="Sold" data-lot-id="${escapeHtml(lot.id)}">Mark Sold</button>
              </div>
            </article>`
          )
          .join("")}
        </div>
      `;
      body.querySelectorAll("[data-lot-status]").forEach((b) => {
        b.addEventListener("click", async () => {
          const id = b.getAttribute("data-lot-id");
          const nextStatus = b.getAttribute("data-lot-status");
          await updateDocById("surplus_listings", id, { status: nextStatus });
          const target = state.listings.find((l) => l.id === id);
          if (target) target.status = nextStatus;
          renderMyListings();
          showToast(`Lot marked as ${nextStatus}`);
        });
      });
    }
  } else if (state.listingsSubtab === "history") {
    if (!myInspections.length) {
      body.innerHTML = `<div class="empty-state">No pile inspections recorded yet. Capture a site photo in Dashboard to start tracking T₀ → T₁ progression.</div>`;
    } else {
      body.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pile ID</th>
                <th>Site</th>
                <th>Captured</th>
                <th>Volume Index</th>
                <th>Delta %</th>
                <th>Trend</th>
                <th>Classification</th>
              </tr>
            </thead>
            <tbody>
              ${myInspections
          .map(
            (ins) => `
                <tr>
                  <td class="mono">${escapeHtml(ins.pile_id)}</td>
                  <td>${escapeHtml(ins.site_name)}</td>
                  <td class="mono">${escapeHtml(String(ins.captured_at || "").slice(0, 16).replace("T", " "))}</td>
                  <td class="mono">${ins.total_volume_index}/100</td>
                  <td class="mono">${ins.delta_pct >= 0 ? "+" : ""}${ins.delta_pct}%</td>
                  <td>${escapeHtml(ins.temporal_trend)}</td>
                  <td><span class="badge ${ins.classification === "Surplus Pile" ? "badge-amber" : "badge-cyan"}">${escapeHtml(ins.classification)}</span></td>
                </tr>`
          )
          .join("")}
            </tbody>
          </table>
        </div>
      `;
    }
  } else {
    if (!incomingOrders.length) {
      body.innerHTML = `<div class="empty-state">No incoming reseller offers yet.</div>`;
    } else {
      body.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Qty Requested</th>
                <th>Offer Price</th>
                <th>Delivery</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${incomingOrders
          .map(
            (ord) => `
                <tr>
                  <td><strong>${escapeHtml(ord.material_type)}</strong></td>
                  <td class="mono">${escapeHtml(ord.quantity_requested)}</td>
                  <td class="mono">${formatInr(ord.offer_price_inr)}</td>
                  <td>${ord.delivery_required ? "Pickup Fleet Required" : "Self Pickup"}</td>
                  <td><span class="badge badge-amber">${escapeHtml(ord.status)}</span></td>
                  <td style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-primary btn-sm" data-ord-status="Confirmed" data-ord-id="${escapeHtml(ord.id)}">Confirm</button>
                    <button type="button" class="btn btn-sm" data-ord-status="Dispatched" data-ord-id="${escapeHtml(ord.id)}">Dispatch</button>
                    <button type="button" class="btn btn-sm" data-ord-status="Completed" data-ord-id="${escapeHtml(ord.id)}">Complete</button>
                  </td>
                </tr>`
          )
          .join("")}
            </tbody>
          </table>
        </div>
      `;
      body.querySelectorAll("[data-ord-status]").forEach((b) => {
        b.addEventListener("click", async () => {
          const id = b.getAttribute("data-ord-id");
          const nextStatus = b.getAttribute("data-ord-status");
          await updateDocById("orders", id, { status: nextStatus });
          const target = state.orders.find((o) => o.id === id);
          if (target) target.status = nextStatus;
          renderMyListings();
          showToast(`Order updated to ${nextStatus}`);
        });
      });
    }
  }
}

function renderResellerOrdersTab() {
  const myOrders = state.orders.filter((o) => o.buyer_uid === state.user.uid);
  const acquired = myOrders.filter((o) => o.status === "Completed");

  els.tabContent.innerHTML = `
    <div class="subtab-bar">
      <button type="button" class="subtab-btn ${state.resellerSubtab === "orders" ? "active" : ""}" data-rsubtab="orders">My Procurement Orders (${myOrders.length})</button>
      <button type="button" class="subtab-btn ${state.resellerSubtab === "acquired" ? "active" : ""}" data-rsubtab="acquired">Acquired &amp; Resale Inventory (${acquired.length})</button>
    </div>
    <div id="reseller-subtab-body"></div>
  `;

  document.querySelectorAll("[data-rsubtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.resellerSubtab = btn.getAttribute("data-rsubtab");
      renderMyListings();
    });
  });

  const body = document.getElementById("reseller-subtab-body");
  const rows = state.resellerSubtab === "orders" ? myOrders : acquired;
  if (!rows.length) {
    body.innerHTML = `<div class="empty-state">No ${state.resellerSubtab === "orders" ? "procurement orders" : "acquired inventory"} yet. Visit <strong>Marketplace</strong> to place an offer on active surplus lots.</div>`;
    return;
  }

  body.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Material</th>
            <th>Site ID</th>
            <th>Qty Requested</th>
            <th>Offer Price</th>
            <th>Pipeline Status</th>
          </tr>
        </thead>
        <tbody>
          ${rows
      .map(
        (o) => `
            <tr>
              <td><strong>${escapeHtml(o.material_type)}</strong></td>
              <td class="mono">${escapeHtml(o.site_id)}</td>
              <td class="mono">${escapeHtml(o.quantity_requested)}</td>
              <td class="mono">${formatInr(o.offer_price_inr)}</td>
              <td><span class="badge ${o.status === "Completed" ? "badge-emerald" : "badge-amber"}">${escapeHtml(o.status)}</span></td>
            </tr>`
      )
      .join("")}
        </tbody>
      </table>
    </div>
  `;
}

// ============================================================
// TAB 3: MARKETPLACE (SHARED, ROLE-AWARE)
// ============================================================
function renderMarketplace() {
  const f = state.filters;
  const isContractor = state.activeRole === "contractor";
  let items = state.listings.filter((l) => {
    if (l.owner_uid && state.user?.uid && l.owner_uid === state.user.uid) return false;
    const q = f.marketSearch.toLowerCase();
    const matchText =
      !q ||
      String(l.material_type || "").toLowerCase().includes(q) ||
      String(l.site_name || "").toLowerCase().includes(q) ||
      String(l.location || "").toLowerCase().includes(q);
    const matchMat = f.marketMaterial === "All" || l.material_type === f.marketMaterial;
    const matchCond = f.marketCondition === "All" || l.condition === f.marketCondition;
    const matchLoc =
      f.marketLocation === "All" || String(l.location || "").toLowerCase().includes(f.marketLocation.toLowerCase());
    return matchText && matchMat && matchCond && matchLoc;
  });

  if (f.marketSort === "lowest_price") {
    items.sort((a, b) => (Number(a.asking_price_inr) || 0) - (Number(b.asking_price_inr) || 0));
  } else if (f.marketSort === "highest_qty") {
    items.sort((a, b) => (Number(b.quantity) || 0) - (Number(a.quantity) || 0));
  }

  const defaultLang = state.profile?.language || "en";

  const filteredResellers = state.resellers.filter((r) => {
    const q = f.resellerSearch.toLowerCase();
    const matchText =
      !q ||
      String(r.business_name || "").toLowerCase().includes(q) ||
      String(r.location || "").toLowerCase().includes(q) ||
      String(r.commodity || "").toLowerCase().includes(q);
    const matchComm =
      f.resellerCommodity === "All" ||
      String(r.commodity || "").toLowerCase().includes(f.resellerCommodity.toLowerCase());
    const minRating = Number(f.resellerMinRating) || 0;
    const matchRating = (Number(r.rating) || 0) >= minRating || r.rating == null;
    return matchText && matchComm && matchRating;
  });

  const filteredSites = state.sites.filter((s) => {
    const q = f.siteSearch.toLowerCase();
    const matchText =
      !q ||
      String(s.site_name || "").toLowerCase().includes(q) ||
      String(s.location || "").toLowerCase().includes(q) ||
      String(s.project_type || "").toLowerCase().includes(q) ||
      String(s.site_id || "").toLowerCase().includes(q);
    const matchStatus = f.siteStatus === "All" || s.site_status === f.siteStatus;
    return matchText && matchStatus;
  });

  els.tabContent.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Surplus Construction Material Marketplace (${items.length})</h2>
          <p class="panel-desc">Public surplus lots with multilingual EN / HI / KN descriptions and direct buyer-seller matching.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${isContractor
      ? `<button type="button" id="mkt-add-site-btn" class="btn btn-sm"><i data-lucide="map-pin"></i><span>Add My Site</span></button>
         <button type="button" id="mkt-add-lot-btn" class="btn btn-primary btn-sm"><i data-lucide="plus"></i><span>Add Surplus Lot</span></button>`
      : `<button type="button" id="mkt-add-store-btn" class="btn btn-primary btn-sm"><i data-lucide="store"></i><span>Add My Store</span></button>`
    }
        </div>
      </div>

      <div class="filter-bar">
        <input id="mkt-search" class="input" style="width:220px;" type="search" value="${escapeHtml(f.marketSearch)}" placeholder="Search material, site, city..." />
        <select id="mkt-condition" class="select" style="width:140px;">
          <option value="All" ${f.marketCondition === "All" ? "selected" : ""}>All Conditions</option>
          <option value="New" ${f.marketCondition === "New" ? "selected" : ""}>New</option>
          <option value="Used" ${f.marketCondition === "Used" ? "selected" : ""}>Used</option>
        </select>
        <select id="mkt-sort" class="select" style="width:160px;">
          <option value="newest" ${f.marketSort === "newest" ? "selected" : ""}>Sort: Newest</option>
          <option value="lowest_price" ${f.marketSort === "lowest_price" ? "selected" : ""}>Lowest Price</option>
          <option value="highest_qty" ${f.marketSort === "highest_qty" ? "selected" : ""}>Highest Quantity</option>
        </select>
      </div>

      <div class="chip-row">
        ${["All", ...MATERIAL_CATEGORIES]
      .map(
        (m) =>
          `<button type="button" class="chip ${f.marketMaterial === m ? "active" : ""}" data-mkt-mat="${escapeHtml(m)}">${escapeHtml(m)}</button>`
      )
      .join("")}
      </div>
    </section>

    ${items.length === 0
      ? `<div class="empty-state">No public surplus lots published yet. ${isContractor ? "Publish a lot from Vision AI or click <strong>Add Surplus Lot</strong>." : "Check active construction sites below to source upcoming surplus."}</div>`
      : `<section class="cards-grid">
            ${items
        .map((lot) => {
          const lang = state.cardLanguages[lot.id] || defaultLang;
          const copy = lot.multilingual?.[lang] || lot.multilingual?.en || `${lot.material_type} available at ${lot.site_name}`;
          return `
                  <article class="lot-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span class="badge badge-emerald">${escapeHtml(lot.material_type)}</span>
                      <span class="badge ${lot.pile_id ? "badge-amber" : "badge-slate"}">${lot.pile_id ? "Vision Verified" : escapeHtml(lot.condition)}</span>
                    </div>
                    <div>
                      <strong style="font-family:var(--font-display);font-size:17px;">${escapeHtml(lot.quantity)} ${escapeHtml(lot.unit)}</strong>
                      <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(lot.site_name)} · ${escapeHtml(lot.location)}</div>
                    </div>
                    <p style="margin:0;font-size:12px;color:var(--text-secondary);">${escapeHtml(copy)}</p>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                      <div>
                        <div class="mono" style="font-size:16px;font-weight:700;color:var(--emerald);">${formatInr(lot.asking_price_inr)}</div>
                        <div class="mono" style="font-size:11px;color:var(--text-muted);">Benchmark: ${formatInr(lot.estimated_new_price_inr)}</div>
                      </div>
                      <div class="subtab-bar">
                        ${["en", "hi", "kn"]
              .map(
                (lCode) =>
                  `<button type="button" class="subtab-btn ${lang === lCode ? "active" : ""}" data-card-lang="${lCode}" data-lot-id="${escapeHtml(lot.id)}">${lCode.toUpperCase()}</button>`
              )
              .join("")}
                      </div>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" data-open-lot="${escapeHtml(lot.id)}">
                      ${!isContractor ? "Place Offer / Request Pickup" : "View Lot &amp; Matched Resellers"}
                    </button>
                  </article>
                `;
        })
        .join("")}
          </section>`
    }

    ${isContractor
      ? `<section class="panel">
          <div class="panel-head">
            <div>
              <h2 class="panel-title">Verified Resellers &amp; Material Yards (${filteredResellers.length})</h2>
              <p class="panel-desc">Regional buyers and material yards ready to source surplus stock.</p>
            </div>
            <div class="filter-bar">
              <input id="reseller-search-input" class="input" style="width:220px;" type="search" value="${escapeHtml(f.resellerSearch)}" placeholder="Search business, city, material..." />
              <select id="reseller-comm-filter" class="select" style="width:150px;">
                <option value="All">All Commodities</option>
                ${["Steel", "Cement", "Scrap", "Timber", "Tiles", "Hardware"]
          .map((c) => `<option value="${c}" ${f.resellerCommodity === c ? "selected" : ""}>${c}</option>`)
          .join("")}
              </select>
              <select id="reseller-rating-filter" class="select" style="width:140px;">
                <option value="0" ${f.resellerMinRating === "0" ? "selected" : ""}>Any Rating</option>
                <option value="4.5" ${f.resellerMinRating === "4.5" ? "selected" : ""}>4.5★ &amp; above</option>
                <option value="4.8" ${f.resellerMinRating === "4.8" ? "selected" : ""}>4.8★ &amp; above</option>
              </select>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Business</th>
                  <th>Location</th>
                  <th>Commodities</th>
                  <th>Benchmark Range</th>
                  <th>Rating</th>
                  <th>Contact</th>
                </tr>
              </thead>
              <tbody>
                ${filteredResellers
          .map(
            (r) => `
                  <tr>
                    <td class="mono">${escapeHtml(r.reseller_id)}</td>
                    <td>
                      <strong>${escapeHtml(r.business_name)}</strong>
                      <div style="font-size:11px;color:var(--text-secondary);">${escapeHtml(r.verification_source || "Registered Yard")}</div>
                    </td>
                    <td>${escapeHtml(r.location)}</td>
                    <td>${escapeHtml(r.commodity)}</td>
                    <td class="mono" style="font-size:12px;">${escapeHtml(r.regional_benchmark_price_range || "—")}</td>
                    <td class="mono">${r.rating != null ? `${r.rating} ★ (${r.review_count || 0})` : "New Store"}</td>
                    <td>
                      <div class="mono" style="font-size:12px;">${escapeHtml(r.phone || "—")}</div>
                      ${r.source_url ? `<a href="${escapeHtml(r.source_url)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;">Maps Listing</a>` : ""}
                    </td>
                  </tr>`
          )
          .join("")}
              </tbody>
            </table>
          </div>
        </section>`
      : `<section class="panel">
          <div class="panel-head">
            <div>
              <h2 class="panel-title">Active Construction Sites (${filteredSites.length})</h2>
              <p class="panel-desc">Karnataka infrastructure &amp; contractor sites generating reusable material surplus.</p>
            </div>
            <div class="filter-bar">
              <input id="site-search-input" class="input" style="width:230px;" type="search" value="${escapeHtml(f.siteSearch)}" placeholder="Search site, corridor, agency..." />
              <select id="site-status-filter" class="select" style="width:150px;">
                <option value="All" ${f.siteStatus === "All" ? "selected" : ""}>All Statuses</option>
                <option value="Ongoing" ${f.siteStatus === "Ongoing" ? "selected" : ""}>Ongoing</option>
                <option value="Completed" ${f.siteStatus === "Completed" ? "selected" : ""}>Completed</option>
                <option value="On Hold" ${f.siteStatus === "On Hold" ? "selected" : ""}>On Hold</option>
              </select>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Project / Site</th>
                  <th>Location</th>
                  <th>Type</th>
                  <th>Progress</th>
                  <th>Revised Cost</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${filteredSites
          .map(
            (s) => `
                  <tr>
                    <td class="mono">${escapeHtml(s.site_id)}</td>
                    <td>
                      <strong>${escapeHtml(s.site_name)}</strong>
                      <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(s.implementing_agency || "Contractor Site")}</div>
                    </td>
                    <td>${escapeHtml(s.location)}</td>
                    <td>${escapeHtml(s.project_type)}</td>
                    <td class="mono">${s.physical_progress_percent != null ? `${s.physical_progress_percent}%` : "—"}</td>
                    <td class="mono">${s.revised_cost_inr_crore != null ? `₹${s.revised_cost_inr_crore} Cr` : "—"}</td>
                    <td><span class="badge ${s.site_status === "Ongoing" ? "badge-emerald" : "badge-slate"}">${escapeHtml(s.site_status)}</span></td>
                  </tr>`
          )
          .join("")}
              </tbody>
            </table>
          </div>
        </section>`
    }
  `;

  document.getElementById("mkt-add-lot-btn")?.addEventListener("click", () => openAddListingDrawer());
  document.getElementById("mkt-add-site-btn")?.addEventListener("click", () => openAddSiteDrawer());
  document.getElementById("mkt-add-store-btn")?.addEventListener("click", () => openAddStoreDrawer());

  document.getElementById("mkt-search")?.addEventListener("input", (e) => {
    state.filters.marketSearch = e.target.value;
    renderMarketplace();
    const el = document.getElementById("mkt-search");
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });
  document.getElementById("mkt-condition")?.addEventListener("change", (e) => {
    state.filters.marketCondition = e.target.value;
    renderMarketplace();
  });
  document.getElementById("mkt-sort")?.addEventListener("change", (e) => {
    state.filters.marketSort = e.target.value;
    renderMarketplace();
  });
  document.querySelectorAll("[data-mkt-mat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filters.marketMaterial = btn.getAttribute("data-mkt-mat");
      renderMarketplace();
    });
  });
  document.querySelectorAll("[data-card-lang]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.cardLanguages[btn.getAttribute("data-lot-id")] = btn.getAttribute("data-card-lang");
      renderMarketplace();
    });
  });
  document.querySelectorAll("[data-open-lot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lot = state.listings.find((l) => l.id === btn.getAttribute("data-open-lot"));
      if (lot) openLotDetailDrawer(lot);
    });
  });

  document.getElementById("reseller-search-input")?.addEventListener("input", (e) => {
    state.filters.resellerSearch = e.target.value;
    renderMarketplace();
    const el = document.getElementById("reseller-search-input");
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });
  document.getElementById("reseller-comm-filter")?.addEventListener("change", (e) => {
    state.filters.resellerCommodity = e.target.value;
    renderMarketplace();
  });
  document.getElementById("reseller-rating-filter")?.addEventListener("change", (e) => {
    state.filters.resellerMinRating = e.target.value;
    renderMarketplace();
  });

  document.getElementById("site-search-input")?.addEventListener("input", (e) => {
    state.filters.siteSearch = e.target.value;
    renderMarketplace();
    const el = document.getElementById("site-search-input");
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });
  document.getElementById("site-status-filter")?.addEventListener("change", (e) => {
    state.filters.siteStatus = e.target.value;
    renderMarketplace();
  });
}

function openAddListingDrawer(prefill = {}) {
  const defaultSiteName = prefill.site_name || state.capture.siteName || state.profile?.survey_profile?.org_name || "";
  const defaultLocation = prefill.location || state.capture.siteLocation || state.profile?.survey_profile?.zone || "";
  const material = prefill.material_type || "Steel";
  const factor = MATERIAL_FACTORS[material] || MATERIAL_FACTORS.Steel;
  const qty = prefill.quantity || 250;
  const benchmark = prefill.estimated_new_price_inr || Math.round(qty * factor.defaultBenchmarkInr);
  const asking = prefill.asking_price_inr || Math.round(benchmark * 0.7);

  openDrawer(
    "Publish Surplus Lot",
    `
      <form id="add-lot-form" style="display:flex;flex-direction:column;gap:12px;">
        <div class="field-group">
          <label class="field-label" for="lot-site-name">Your Construction Site Name</label>
          <input id="lot-site-name" class="input" type="text" required value="${escapeHtml(defaultSiteName)}" placeholder="Enter your site name" />
        </div>
        <div class="field-group">
          <label class="field-label" for="lot-site-location">Site Location / City</label>
          <input id="lot-site-location" class="input" type="text" required value="${escapeHtml(defaultLocation)}" placeholder="e.g. Udyambag, Belagavi" />
        </div>
        <div class="field-group">
          <label class="field-label" for="lot-material">Material Category</label>
          <select id="lot-material" class="select">
            ${MATERIAL_CATEGORIES.map((m) => `<option value="${escapeHtml(m)}" ${m === material ? "selected" : ""}>${escapeHtml(m)}</option>`).join("")}
          </select>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="field-group">
            <label class="field-label" for="lot-qty">Quantity</label>
            <input id="lot-qty" class="input mono" type="number" min="1" required value="${qty}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="lot-unit">Unit</label>
            <input id="lot-unit" class="input" type="text" required value="${escapeHtml(prefill.unit || factor.defaultUnit)}" />
          </div>
        </div>
        <div class="field-group">
          <label class="field-label" for="lot-condition">Condition</label>
          <select id="lot-condition" class="select">
            <option value="New" ${prefill.condition !== "Used" ? "selected" : ""}>New</option>
            <option value="Used" ${prefill.condition === "Used" ? "selected" : ""}>Used</option>
          </select>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="field-group">
            <label class="field-label" for="lot-benchmark">New Benchmark (₹)</label>
            <input id="lot-benchmark" class="input mono" type="number" min="0" required value="${benchmark}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="lot-asking">Asking Price (₹)</label>
            <input id="lot-asking" class="input mono" type="number" min="0" required value="${asking}" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary">Publish Public Lot</button>
      </form>
    `
  );

  document.getElementById("add-lot-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const siteName = document.getElementById("lot-site-name").value.trim();
    const siteLocation = document.getElementById("lot-site-location").value.trim();
    const siteId = `SITE-${Date.now().toString(36).toUpperCase()}`;
    const mat = document.getElementById("lot-material").value;
    const lotQty = Number(document.getElementById("lot-qty").value) || 1;
    const unit = document.getElementById("lot-unit").value.trim() || "units";
    const cond = document.getElementById("lot-condition").value;
    const benchInr = Number(document.getElementById("lot-benchmark").value) || 0;
    const askInr = Number(document.getElementById("lot-asking").value) || 0;

    const multilingual = buildMultilingualCopy({
      material_type: mat,
      quantity: lotQty,
      unit,
      condition: cond,
      site_name: siteName,
      location: siteLocation,
      asking_price_inr: askInr
    });

    const created = await createDoc("surplus_listings", {
      owner_uid: state.user.uid,
      is_public: true,
      site_id: siteId,
      site_name: siteName,
      location: siteLocation,
      material_type: mat,
      quantity: lotQty,
      unit,
      condition: cond,
      estimated_new_price_inr: benchInr,
      asking_price_inr: askInr,
      status: "Active Surplus",
      pile_id: prefill.pile_id || null,
      latest_inspection_id: prefill.latest_inspection_id || null,
      multilingual
    });

    state.listings.unshift(created);
    closeDrawer();
    renderApp();
    showToast("Published public surplus lot to Marketplace.");
  });
}

function openAddSiteDrawer(prefill = {}) {
  openDrawer(
    "Add Your Construction Site",
    `
      <form id="add-site-form" style="display:flex;flex-direction:column;gap:12px;">
        <div class="field-group">
          <label class="field-label" for="new-site-name">Site / Project Name</label>
          <input id="new-site-name" class="input" type="text" required value="${escapeHtml(prefill.site_name || "")}" placeholder="e.g. Hindwadi Commercial Complex" />
        </div>
        <div class="field-group">
          <label class="field-label" for="new-site-location">Location / City</label>
          <input id="new-site-location" class="input" type="text" required value="${escapeHtml(prefill.location || state.profile?.survey_profile?.zone || "")}" placeholder="e.g. Belagavi, Karnataka" />
        </div>
        <div class="field-group">
          <label class="field-label" for="new-site-type">Project Type</label>
          <select id="new-site-type" class="select">
            <option value="Commercial">Commercial</option>
            <option value="Residential">Residential</option>
            <option value="Industrial">Industrial</option>
            <option value="Highway & Infrastructure">Highway &amp; Infrastructure</option>
          </select>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="field-group">
            <label class="field-label" for="new-site-supervisor">Site Supervisor</label>
            <input id="new-site-supervisor" class="input" type="text" value="${escapeHtml(state.user.displayName || "")}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="new-site-contact">Contact Phone</label>
            <input id="new-site-contact" class="input mono" type="text" placeholder="+91 ..." />
          </div>
        </div>
        <button type="submit" class="btn btn-primary">Save Site to Public Registry</button>
      </form>
    `
  );

  document.getElementById("add-site-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const siteId = `SITE-${Date.now().toString(36).toUpperCase()}`;
    const newSite = {
      site_id: siteId,
      owner_uid: state.user.uid,
      site_name: document.getElementById("new-site-name").value.trim(),
      location: document.getElementById("new-site-location").value.trim(),
      project_type: document.getElementById("new-site-type").value,
      site_status: "Ongoing",
      supervisor: document.getElementById("new-site-supervisor").value.trim(),
      contact: document.getElementById("new-site-contact").value.trim(),
      implementing_agency: state.profile?.survey_profile?.org_name || "Private Contractor",
      physical_progress_percent: null,
      revised_cost_inr_crore: null
    };
    await batchSetDocs("construction_sites", [newSite], "site_id");
    state.sites.unshift(newSite);
    state.capture.siteName = newSite.site_name;
    state.capture.siteLocation = newSite.location;
    closeDrawer();
    renderApp();
    showToast("Construction site saved to public registry.");
  });
}

function openAddStoreDrawer() {
  const existing = state.profile?.survey_profile || {};
  openDrawer(
    "Add Your Reseller Store",
    `
      <form id="add-store-form" style="display:flex;flex-direction:column;gap:12px;">
        <div class="field-group">
          <label class="field-label" for="new-store-name">Store / Yard Name</label>
          <input id="new-store-name" class="input" type="text" required value="${escapeHtml(existing.org_name || "")}" placeholder="e.g. Udyambag Steel & Salvage" />
        </div>
        <div class="field-group">
          <label class="field-label" for="new-store-location">Store Location / Address</label>
          <input id="new-store-location" class="input" type="text" required value="${escapeHtml(existing.zone || "")}" placeholder="e.g. Udyambag, Belagavi, Karnataka" />
        </div>
        <div class="field-group">
          <label class="field-label" for="new-store-commodity">Commodities Purchased / Sold</label>
          <input id="new-store-commodity" class="input" type="text" required value="${escapeHtml((existing.commodities || ["Steel", "Cement"]).join(", "))}" placeholder="Steel, Cement, Tiles, Bricks" />
        </div>
        <div class="field-group">
          <label class="field-label" for="new-store-phone">Business Phone</label>
          <input id="new-store-phone" class="input mono" type="text" required placeholder="+91 98..." />
        </div>
        <div class="field-group">
          <label class="field-label" for="new-store-condition">Condition Accepted</label>
          <select id="new-store-condition" class="select">
            <option value="New & Used">New &amp; Used</option>
            <option value="New Only">New Only</option>
            <option value="Used / Salvage">Used / Salvage</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary">Save Store to Public Directory</button>
      </form>
    `
  );

  document.getElementById("add-store-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const resellerId = `STORE-${Date.now().toString(36).toUpperCase()}`;
    const newStore = {
      reseller_id: resellerId,
      owner_uid: state.user.uid,
      business_name: document.getElementById("new-store-name").value.trim(),
      location: document.getElementById("new-store-location").value.trim(),
      commodity: document.getElementById("new-store-commodity").value.trim(),
      phone: document.getElementById("new-store-phone").value.trim(),
      condition_accepted: document.getElementById("new-store-condition").value,
      verification_source: "Registered SurplusSight Store",
      rating: null,
      review_count: 0,
      regional_benchmark_price_range: ""
    };
    await batchSetDocs("resellers", [newStore], "reseller_id");
    state.resellers.unshift(newStore);
    closeDrawer();
    renderApp();
    showToast("Store added to public reseller directory.");
  });
}

function openLotDetailDrawer(lot) {
  const matchedResellers = state.resellers
    .filter((r) => r.commodity.toLowerCase().includes(String(lot.material_type || "").toLowerCase().split(" ")[0]))
    .slice(0, 4);

  const isReseller = state.activeRole === "reseller";

  openDrawer(
    `${lot.material_type} · ${lot.quantity} ${lot.unit}`,
    `
      <div style="padding:12px;background:var(--bg-elevated);border:1px solid var(--border-steel);border-radius:var(--radius-md);">
        <div style="font-weight:600;">${escapeHtml(lot.site_name)}</div>
        <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(lot.location)}</div>
        <div class="mono" style="margin-top:8px;font-size:18px;font-weight:700;color:var(--emerald);">${formatInr(lot.asking_price_inr)}</div>
      </div>

      ${isReseller
      ? `<form id="place-order-form" style="display:flex;flex-direction:column;gap:12px;">
              <div class="field-group">
                <label class="field-label" for="ord-qty">Quantity Requested (${escapeHtml(lot.unit)})</label>
                <input id="ord-qty" class="input mono" type="number" min="1" max="${lot.quantity}" value="${lot.quantity}" required />
              </div>
              <div class="field-group">
                <label class="field-label" for="ord-offer">Offer Price (₹)</label>
                <input id="ord-offer" class="input mono" type="number" min="1" value="${lot.asking_price_inr}" required />
              </div>
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;">
                <input id="ord-delivery" type="checkbox" checked />
                <span>Request Site Pickup Fleet</span>
              </label>
              <button type="submit" class="btn btn-primary">Place Offer</button>
            </form>`
      : ""
    }

      <div>
        <h3 style="margin:0 0 8px;font-family:var(--font-display);font-size:14px;">Matched Regional Resellers (${matchedResellers.length})</h3>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${matchedResellers
      .map(
        (r) => `
            <div style="padding:10px;border:1px solid var(--border-steel);border-radius:var(--radius-sm);background:var(--bg-elevated);">
              <div style="display:flex;justify-content:space-between;gap:8px;">
                <strong>${escapeHtml(r.business_name)}</strong>
                <span class="mono" style="font-size:12px;">${r.rating ?? "—"} ★</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(r.location)}</div>
              <div class="mono" style="font-size:12px;margin-top:4px;">${escapeHtml(r.phone || "")}</div>
            </div>`
      )
      .join("")}
        </div>
      </div>
    `
  );

  document.getElementById("place-order-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const qtyReq = Number(document.getElementById("ord-qty").value) || lot.quantity;
    const offerInr = Number(document.getElementById("ord-offer").value) || lot.asking_price_inr;
    const deliveryReq = document.getElementById("ord-delivery").checked;

    const order = await createDoc("orders", {
      listing_id: lot.id,
      site_id: lot.site_id,
      buyer_uid: state.user.uid,
      seller_uid: lot.owner_uid,
      material_type: lot.material_type,
      quantity_requested: `${qtyReq} ${lot.unit}`,
      offer_price_inr: offerInr,
      delivery_required: deliveryReq,
      status: "Requested"
    });

    state.orders.unshift(order);
    closeDrawer();
    showToast("Procurement offer submitted to contractor.");
  });
}

// ============================================================
// TAB 4: SETTINGS
// ============================================================
function renderSettings() {
  const isContractor = state.activeRole === "contractor";
  const survey = state.profile?.survey_profile || {};
  const cloudTokenPresent = Boolean(state.visionConfig?.hf_token);
  const lang = state.profile?.language || "en";

  els.tabContent.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Workspace Role Switcher</h2>
          <p class="panel-desc">Switch between Contractor and Reseller dashboards immediately. Saved to Cloud Firestore.</p>
        </div>
      </div>
      <div class="subtab-bar" style="width:fit-content;">
        <button type="button" class="subtab-btn ${isContractor ? "active" : ""}" data-settings-role="contractor">Contractor Workspace</button>
        <button type="button" class="subtab-btn ${!isContractor ? "active" : ""}" data-settings-role="reseller">Reseller Workspace</button>
      </div>
    </section>

    <section class="two-col">
      <form id="settings-profile-form" class="panel">
        <div>
          <h2 class="panel-title">Profile &amp; Operating Details</h2>
          <p class="panel-desc">Update your firm/yard identity, operating zone, and default listing language.</p>
        </div>
        <div class="field-group">
          <label class="field-label" for="set-org">Firm / Yard Name</label>
          <input id="set-org" class="input" type="text" required value="${escapeHtml(survey.org_name || "")}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="set-zone">Primary Operating Zone</label>
          <select id="set-zone" class="select">
            ${BELAGAVI_ZONES.map((z) => `<option value="${escapeHtml(z)}" ${survey.zone === z ? "selected" : ""}>${escapeHtml(z)}</option>`).join("")}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="set-lang">Default Marketplace Language</label>
          <select id="set-lang" class="select">
            <option value="en" ${lang === "en" ? "selected" : ""}>English (EN)</option>
            <option value="hi" ${lang === "hi" ? "selected" : ""}>Hindi (HI)</option>
            <option value="kn" ${lang === "kn" ? "selected" : ""}>Kannada (KN)</option>
          </select>
        </div>
        <div style="display:flex;gap:10px;">
          <button type="submit" class="btn btn-primary">Save Changes</button>
          <button type="button" id="btn-reopen-survey" class="btn">Edit Full Onboarding Survey</button>
        </div>
      </form>

      <div class="panel">
        <div>
          <h2 class="panel-title">Vision AI &amp; Cloud Registry Diagnostics</h2>
          <p class="panel-desc">Configure Hugging Face Vision model and inspect live Cloud Firestore document counts.</p>
        </div>
        <div class="field-group">
          <label class="field-label" for="set-vision-model">Vision Language Model</label>
          <select id="set-vision-model" class="select">
            ${SUPPORTED_VISION_MODELS.map(
    (m) => `<option value="${escapeHtml(m.id)}" ${state.selectedModel === m.id ? "selected" : ""}>${escapeHtml(m.label)}</option>`
  ).join("")}
          </select>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:var(--bg-elevated);border:1px solid var(--border-steel);border-radius:var(--radius-sm);">
          <span>Active Provider Status</span>
          <span class="badge ${isVisionConnected() ? "badge-emerald" : "badge-amber"}">
            ${isVisionConnected() ? `Connected (${getModelProvider(state.selectedModel) === "openrouter" ? "OpenRouter" : "HF Router"})` : "Key Required"}
          </span>
        </div>
        <div class="field-group">
          <label class="field-label" for="set-openrouter-key">OpenRouter API Key (for openrouter/free &amp; :free models)</label>
          <div style="display:flex;gap:8px;">
            <input id="set-openrouter-key" class="input mono" type="password" value="${escapeHtml(state.localOpenRouterKey)}" placeholder="sk-or-v1-..." />
            <button type="button" id="btn-save-or-key" class="btn btn-sm">Apply</button>
            <button type="button" id="btn-clear-or-key" class="btn btn-sm">Clear</button>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label" for="set-local-token">Optional Personal HF Token Override ${cloudTokenPresent ? "(Cloud Config Active)" : ""}</label>
          <div style="display:flex;gap:8px;">
            <input id="set-local-token" class="input mono" type="password" value="${escapeHtml(state.localHfToken)}" />
            <button type="button" id="btn-save-local-token" class="btn btn-sm">Apply</button>
            <button type="button" id="btn-clear-local-token" class="btn btn-sm">Clear</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px;">
          <div class="kpi-card" style="padding:10px;"><span class="kpi-label">Sites</span><strong class="mono">${state.sites.length}</strong></div>
          <div class="kpi-card" style="padding:10px;"><span class="kpi-label">Resellers</span><strong class="mono">${state.resellers.length}</strong></div>
          <div class="kpi-card" style="padding:10px;"><span class="kpi-label">Benchmarks</span><strong class="mono">${state.benchmarks.length}</strong></div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" id="btn-sync-registry" class="btn">Sync Registry</button>
          <button type="button" id="btn-settings-signout" class="btn btn-danger">Sign Out</button>
        </div>
      </div>
    </section>
  `;

  document.querySelectorAll("[data-settings-role]").forEach((btn) => {
    btn.addEventListener("click", () => switchRole(btn.getAttribute("data-settings-role")));
  });

  document.getElementById("settings-profile-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nextProfile = {
      ...(state.profile?.survey_profile || {}),
      org_name: document.getElementById("set-org").value.trim(),
      zone: document.getElementById("set-zone").value
    };
    const nextLang = document.getElementById("set-lang").value;
    state.profile = await saveUserProfile(state.user.uid, {
      survey_profile: nextProfile,
      language: nextLang
    });
    renderApp();
    showToast("Profile settings saved.");
  });

  document.getElementById("btn-reopen-survey")?.addEventListener("click", () => openSurveyModal(state.activeRole));

  document.getElementById("set-vision-model")?.addEventListener("change", (e) => {
    state.selectedModel = e.target.value;
    localStorage.setItem("ss_vision_model", state.selectedModel);
    renderSettings();
    showToast("Vision model updated.");
  });

  document.getElementById("btn-save-or-key")?.addEventListener("click", () => {
    const val = document.getElementById("set-openrouter-key").value.trim();
    state.localOpenRouterKey = val;
    localStorage.setItem("ss_openrouter_key", val);
    renderSettings();
    showToast("OpenRouter API key applied.");
  });

  document.getElementById("btn-clear-or-key")?.addEventListener("click", () => {
    state.localOpenRouterKey = "";
    localStorage.removeItem("ss_openrouter_key");
    renderSettings();
    showToast("OpenRouter API key cleared.");
  });

  document.getElementById("btn-save-local-token")?.addEventListener("click", () => {
    const val = document.getElementById("set-local-token").value.trim();
    state.localHfToken = val;
    localStorage.setItem("ss_hf_token_override", val);
    renderSettings();
    showToast("Local Vision token applied.");
  });

  document.getElementById("btn-clear-local-token")?.addEventListener("click", () => {
    state.localHfToken = "";
    localStorage.removeItem("ss_hf_token_override");
    renderSettings();
    showToast("Local override cleared; using Cloud Config.");
  });

  document.getElementById("btn-sync-registry")?.addEventListener("click", async () => {
    const registries = await syncAndLoadRegistries({ getCollectionDocs, batchSetDocs });
    state.sites = registries.sites;
    state.resellers = registries.resellers;
    state.benchmarks = registries.benchmarks;
    renderSettings();
    showToast("Cloud Firestore registry synchronized.");
  });

  document.getElementById("btn-settings-signout")?.addEventListener("click", () => signOutUser());
}

