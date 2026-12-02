# SurplusSight Web Application — Ultra-Detailed Implementation Plan

## 1. Objective & Architectural Constraints

Build **SurplusSight**, a production-grade, 100% static-hostable (GitHub Pages) web application in `Home.html` (paired with modular ES modules and stylesheets) that connects seamlessly to the existing `index.html` Firebase Authentication portal (`surplussight` Firebase project).

### Non-Negotiable Constraints
1. **GitHub Pages Compatible Frontend Only:** Pure HTML5, CSS3, and standard ES Modules (`<script type="module">`) using CDN-hosted libraries (Firebase SDK `11.6.0`, Lucide Icons). Zero build step required so GitHub Pages serves `index.html` and `Home.html` directly.
2. **Strict 4-Tab Navigation Limit:** Maximum of **4 tabs** for every user, with identical top-level tab names across both roles:
   1. `Dashboard`
   2. `My Listings`
   3. `Marketplace`
   4. `Settings`
3. **Production Copy Discipline:** Zero occurrences of `demo`, `sample`, `mock`, `dummy`, `test data`, or `placeholder` anywhere in the UI, tooltips, modals, or status badges.
4. **Zero-Leak Token Handling:** `hf token.txt` is never read, printed, or committed by the agent. It is added to `.gitignore` and provisioned via a blind Python script into Firestore (`app_config/vision`) for authenticated users.
5. **Design Excellence:** Install and apply Anthropic's `frontend-design` skill (`anthropics/skills`) into the workspace before writing UI code.
6. **Code-Only Verification:** All verification is performed via static analysis, JS syntax/module checks, CSV-to-JSON integrity checks, production-copy audits, and UX/accessibility code reviews—without launching Google Chrome.

---

## 2. Phase 1: Install `frontend-design` Skill & Secure `.gitignore`

1. Install `anthropics/skills` → `frontend-design` into `.agents/skills/frontend-design/SKILL.md` and read it in full before authoring any HTML/CSS/JS.
2. Create/update `.gitignore` to exclude `hf token.txt`, `.env`, and any temporary scripts.
3. Run a blind Python script that reads `hf token.txt` in memory (without printing or logging it) and writes it to Cloud Firestore `app_config/vision` (or a local gitignored config if Firestore rules require client auth first), ensuring the agent never sees the secret.

---

## 3. Phase 2: Firestore Data Architecture & CSV Sync

### 3.1 Existing Firebase Project (`surplussight`)
Reuse `firebaseConfig` from `index.html` with Firebase JS SDK `11.6.0` (`firebase-app.js`, `firebase-auth.js`, `firebase-firestore.js`).

### 3.2 Firestore Collections

| Collection | Document ID | Schema & Purpose |
| :--- | :--- | :--- |
| `users` | `{uid}` | Stores role (`"contractor"` \| `"reseller"`), `onboarding_completed` (boolean), `survey_profile` (firm/yard name, operating zone, project scale or commodities, delivery/GST/EMI capabilities), `language` (`"en"` \| `"hi"` \| `"kn"`), `created_at`, `updated_at`. |
| `construction_sites` | `{site_id}` (`S001`–`S015`) | `site_id`, `site_name`, `location`, `project_type`, `site_status` (`Ongoing`, `Completed`, `On Hold`), `supervisor`, `contact` (whitespace-trimmed from `construction_sites.csv`). |
| `resellers` | `{reseller_id}` (`R001`–`R015`) | `reseller_id`, `business_name`, `location`, `commodity`, `price_per_unit`, `price_numeric`, `unit_label`, `condition_accepted`, `delivery` (bool), `emi` (bool), `gst` (bool), `warranty`, `rating` (number) (parsed & trimmed from `resellers_dataset.csv`). |
| `surplus_listings` | Auto-ID | `listing_id`, `owner_uid`, `site_id`, `site_name`, `location`, `material_type`, `quantity`, `unit`, `condition` (`New` \| `Used`), `estimated_new_price_inr`, `asking_price_inr`, `status` (`Active Surplus` \| `Reserved` \| `Sold`), `pile_id`, `latest_inspection_id`, `multilingual` (`{ en, hi, kn }`), `created_at`. |
| `pile_inspections` | Auto-ID | `inspection_id`, `pile_id`, `site_id`, `site_name`, `captured_at`, `model_id`, `image_data_url`, `detected_piles` (structured JSON array), `total_volume_index`, `previous_volume_index`, `delta_pct`, `temporal_trend` (`Initial Baseline` \| `Shrinking` \| `Static` \| `Growing`), `classification` (`Supplies Pile` \| `Surplus Pile`), `analyst_uid`. |
| `orders` | Auto-ID | `order_id`, `listing_id`, `site_id`, `reseller_id`, `buyer_uid`, `seller_uid`, `material_type`, `quantity_requested`, `offer_price_inr`, `delivery_required`, `status` (`Requested` \| `Confirmed` \| `Dispatched` \| `Completed`), `created_at`. |
| `app_config` | `vision` | `hf_token` (provisioned blindly via Python, readable only by authenticated users). |

### 3.3 Idempotent CSV-to-Firestore Seeding
- On authenticated startup in `Home.html`, check `construction_sites` and `resellers` counts.
- If empty, batch-write (`writeBatch`) all 15 `construction_sites` and 15 `resellers` records into Firestore automatically.

---

## 4. Phase 3: Entry Flow — Role Popup & Onboarding Survey

### 4.1 Step 1: Role Selection Modal
Triggered on entry to `Home.html` when no active role is selected for the session (or for first-time users):
- Accessible modal (`role="dialog"`, `aria-modal="true"`) with two interactive role cards:
  - **Contractor** — *"Site operations, Vision AI pile inspection, temporal surplus detection, and lot publishing."*
  - **Reseller** — *"Hyperlocal surplus sourcing, commodity rate benchmarking, margin calculation, and pickup orders."*
- Selecting a role writes `active_role` to `users/{uid}` and advances to Step 2 if `onboarding_completed` is `false` (or loads the 4-tab app immediately if already completed).

### 4.2 Step 2: Role-Tailored Onboarding Survey Modal
A compact, 1-screen structured survey (4 fields, chip/toggle selectors for <20s completion) persisted to `users/{uid}.survey_profile` in Firestore:

- **If Contractor is selected:**
  1. **Organization / Contracting Firm Name** (text input)
  2. **Primary Operating Zone / Site** (dropdown populated from `construction_sites` locations + `Tilakwadi`, `Udyambag`, `Camp`, `Kakti`, `Hindwadi`, `Vadgoan`, `Shahapur`)
  3. **Primary Project Type** (segmented pills: `Residential`, `Commercial`, `Industrial`, `All Types`)
  4. **Materials Commonly Left Over** (multi-select chips: `Steel`, `Bricks`, `Wood`, `Tiles`, `Cement`, `Glass & Pipes`)
- **If Reseller is selected:**
  1. **Business / Yard Name** (text input)
  2. **Primary Operating Zone** (dropdown: `Udyambag`, `Tilakwadi`, `Camp`, `Kakti`, `Hindwadi`, `Vadgaon`, `Shahapur`, `Kangrali`, `Shahunagar`, `Industrial Area`)
  3. **Commodities Purchased** (multi-select chips: `Steel`, `Bricks`, `Wood`, `Tiles`, `Cement`)
  4. **Yard Capabilities** (toggle switches: `Delivery / Pickup Fleet`, `GST Invoicing`, `EMI / Credit`, `Accepts Used Stock`)

Submitting saves `{ role, survey_profile, onboarding_completed: true, updated_at }` to Firestore `users/{uid}` and renders the 4-tab workspace personalized to that profile.

---

## 5. Phase 4: Complete 4-Tab UI Framework (Contractor & Reseller)

### 5.1 App Shell & Layout Architecture
- **Desktop (`>=1024px`):** Fixed `248px` left sidebar (Brand logo, Active Role Pill, 4 Navigation Tabs, User Profile footer + Sign Out) + Fluid main canvas (`max-width: 1400px`) with sticky top header (Current Tab title, Active Zone/Site badge, Quick Action CTA).
- **Tablet & Mobile (`<1024px`):** Compact top header + fixed bottom 4-tab navigation bar (`Dashboard`, `My Listings`, `Marketplace`, `Settings`) with safe-area padding.
- **Visual System:** Deep industrial slate (`#0b1117` canvas, `#121a24` cards, `#182230` elevated surfaces), emerald primary (`#10b981`), amber warning/growing (`#f59e0b`), sky info/shrinking (`#0ea5e9`), `Inter` UI font + tabular monospace for quantities, prices (`₹`), and deltas (`%`).

---

### 5.2 Tab 1: `Dashboard`

#### When Active Role = `Contractor`
1. **KPI Strip (4 Cards):**
   - `Active Sites` (live count from `construction_sites`, filterable by status)
   - `Surplus Piles Flagged` (static/growing piles awaiting or confirmed for listing)
   - `Supplies Piles (Suppressed)` (shrinking piles in active use)
   - `Recoverable Value & CO₂` (estimated ₹ value + avoided $\text{tCO}_2$ based on `research.md` factors)
2. **Vision AI Photo Capture & Temporal Pile Inspector (Primary Card):**
   - **Site & Pile Selector:** Choose `site_id` (`S001`–`S015`) and existing `pile_id` (or create a new baseline `T0`).
   - **Capture Controls:** Live Camera (`getUserMedia` + `<canvas>` snapshot) or Drag-and-Drop / File Upload, plus **Edge Privacy Blur** toggle.
   - **Client Processing:** Offscreen canvas resize/compress (`max 1024px`, JPEG `0.82`) → Base64 Data URI.
   - **Hugging Face Vision Inference:** Calls `https://router.huggingface.co/v1/chat/completions` (`Qwen/Qwen2.5-VL-7B-Instruct` default, `meta-llama/Llama-3.2-11B-Vision-Instruct` optional) with a strict JSON schema prompt returning `{ piles: [{ pile_label, material_category, estimated_quantity, unit, coverage_area_pct, height_tier, volume_index, condition, confidence_pct, observations }], overall_volume_index, site_notes }`.
   - **Temporal Comparison Engine ($T_{n-1}$ vs $T_n$):**
     - Queries Firestore `pile_inspections` for the previous report of the same `pile_id`.
     - Computes $\Delta\% = \frac{V_{T_n} - V_{T_{n-1}}}{V_{T_{n-1}}} \times 100$:
       - $\Delta\% \le -8\%$ → **Shrinking** → `Supplies Pile` (suppressed)
       - $-8\% < \Delta\% < +8\%$ → **Static** → `Surplus Pile` (flagged for listing)
       - $\Delta\% \ge +8\%$ → **Growing** → `Surplus Pile` (flagged for listing)
     - Renders side-by-side comparison card (previous vs. current thumbnail, volume bar, delta badge, structured pile table, and one-tap **"Confirm & Publish to Marketplace"** button).
3. **Construction Sites Registry Table (`S001`–`S015`):**
   - Search + filter by `site_status` (`Ongoing`, `On Hold`, `Completed`) and `location`, showing `site_name`, `project_type`, `supervisor`, and `contact`.

#### When Active Role = `Reseller`
1. **KPI Strip (4 Cards):**
   - `Matched Surplus Lots` (listings matching the reseller's `survey_profile` commodities)
   - `Active Procurement Orders` (count of `orders` in `Requested` / `Confirmed` / `Dispatched`)
   - `Avg. Market Benchmark` (from `resellers` `price_numeric` for core commodity)
   - `Estimated Margin Opportunity` (spread between site surplus asking price and reseller unit rate)
2. **Sourcing & Margin Calculator Card:**
   - Select any active surplus lot or commodity (`Steel`, `Bricks`, `Wood`, `Tiles`, `Cement`), compare against Belagavi reseller rates (`price_per_unit`), factor pickup/delivery cost, and preview net resale margin.
3. **Reseller Network & Benchmark Directory (`R001`–`R015`):**
   - Search + filter by `commodity`, `condition_accepted`, `delivery`, `emi`, `gst`, and `rating`—allowing resellers to benchmark local competition and capabilities.

---

### 5.3 Tab 2: `My Listings`

#### When Active Role = `Contractor`
- **Sub-view 1: Published & Draft Surplus Lots:** Manage `surplus_listings` created from Vision AI or manual entry (edit asking price, mark `Reserved` / `Sold`, view multilingual EN/HI/KN copy).
- **Sub-view 2: Temporal Pile History Log:** Chronological inspection timeline (`pile_inspections`) grouped by `pile_id`, showing $T_0 \rightarrow T_1 \rightarrow T_2$ volume progression and classification (`Supplies Pile` vs. `Surplus Pile`).
- **Sub-view 3: Incoming Reseller Offers:** View `orders` placed by resellers on the contractor's lots with **Accept / Schedule Pickup / Decline** actions.

#### When Active Role = `Reseller`
- **Sub-view 1: My Procurement Orders:** Track all submitted offers (`orders` filtered by `buyer_uid`), status pipeline (`Requested` → `Confirmed` → `Dispatched` → `Completed`), and contractor site contact details.
- **Sub-view 2: Acquired & Resale Inventory:** Lots marked `Completed` / acquired by the reseller, with suggested resale pricing and condition/warranty tags.

---

### 5.4 Tab 3: `Marketplace` (Shared, Role-Aware)

- **Filter & Search Bar:** Keyword search, Material chips (`All`, `Steel`, `Bricks`, `Wood`, `Tiles`, `Cement`), Condition (`All`, `New`, `Used`), Location dropdown, and Sort (`Newest`, `Lowest Price`, `Highest Quantity`).
- **Listing Cards Grid:** Each card shows material badge, condition pill, quantity + unit, site name & location, asking price (₹) vs. new benchmark, temporal verification badge (e.g., `Vision Verified · Static Pile`), and **Language Toggle (`EN` | `HI` | `KN`)** for the listing description.
- **Role-Aware Card Actions:**
  - *Reseller:* **"Place Offer / Request Pickup"** (opens slide-over drawer to submit `quantity_requested`, `offer_price_inr`, and `delivery_required` to Firestore `orders`).
  - *Contractor:* **"View Details / Manage Lot"** (plus **"Add Surplus Lot"** quick drawer).
- **Matched Resellers Sidebar/Drawer:** When viewing a material lot, shows top-matching local resellers from `resellers` (`R001`–`R015`) with `delivery`, `emi`, `gst`, `warranty`, and `rating`.

---

### 5.5 Tab 4: `Settings` (Common to Both Roles)

1. **Workspace Role Switcher:** Prominent segmented switch (**Contractor** ↔ **Reseller**) that immediately switches the active role, updates Firestore `users/{uid}.active_role`, and re-renders Tabs 1–3 without page reload.
2. **Profile & Onboarding Details:** Edit the survey profile fields (`firm/yard name`, `operating zone`, `commodities/project type`, `capabilities`) and save to Firestore `users/{uid}`.
3. **Vision AI Configuration:** Select Hugging Face Vision Model (`Qwen/Qwen2.5-VL-7B-Instruct`, `meta-llama/Llama-3.2-11B-Vision-Instruct`, `Qwen/Qwen2.5-VL-32B-Instruct`), view token connection status (`Connected via Cloud Config` or `Custom Local Override`), and optionally set/clear a personal HF token in `localStorage`.
4. **Language & Cloud Registry Diagnostics:** Default listing language (`English`, `Hindi`, `Kannada`), live Firestore document counts (`construction_sites: 15`, `resellers: 15`, `surplus_listings`, `pile_inspections`), **"Sync Registry"** button, and **Sign Out** button.

---

## 6. Phase 5: File Structure

```text
d:\Experiments\git avalanche 2026 prompathon\
├── .gitignore                  # Excludes "hf token.txt", .env, scratch files
├── index.html                  # Existing Firebase Auth portal
├── Home.html                   # 4-Tab SurplusSight application shell + modals
├── css/
│   └── app.css                 # Design tokens, 4-tab layout, responsive grids, modals
├── js/
│   ├── firebase-client.js      # Firebase init, Auth guard, Firestore helpers
│   ├── data-registry.js        # Canonical 15 sites + 15 resellers & Firestore batch sync
│   ├── vision-engine.js        # Canvas compression, HF VLM client, temporal diff engine
│   └── app.js                  # State store, role/survey modals, 4-tab renderers
└── .agents/skills/
    └── frontend-design/        # Installed anthropics/skills frontend-design skill
```

---

## 7. Phase 6: Code-Only Verification Suite (No Chrome UI Testing)

1. **JS Syntax & ES Module Validation:** Run `node --check` on every `.js` file in `js/`.
2. **DOM ID & Event Binding Cross-Check:** Verify every `getElementById` / `querySelector` in `js/` matches an existing element in `Home.html`.
3. **CSV Parity Verification:** Run a Node script comparing `resellers_dataset.csv` (15 rows) and `construction_sites.csv` (15 rows) against `js/data-registry.js` to confirm exact field parity and zero un-trimmed whitespace.
4. **Production Copy Audit:** Scan all HTML, CSS, and JS files for `demo`, `sample`, `mock`, `dummy`, `fake`, or `test data` to guarantee zero occurrences in UI copy.
5. **UX & Accessibility Audit:** Verify 4-tab cap enforcement, responsive CSS breakpoints, `aria-modal`/`Escape` modal handling, loading/empty/error states, and zero console/runtime hazards.
