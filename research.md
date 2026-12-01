# SurplusSight — Research Brief for Prompt-A-Thon Round 1 (Idea Arena)

*Domain: Environment & Sustainability · Event: Avalanche, KLS Gogte Institute of Technology (GIT), Belagavi · Compiled 30 Nov 2026*

**Why "SurplusSight" instead of "Re-Build Loop":** it says what the product does (AI that *sees* surplus) in one word, it is easy to say aloud on a stage, and it is not a generic "circular economy" label. Other options if you prefer: **LoopYard**, **IdleStock**, **SecondSlab**. (I have not done a trademark or domain check on any of them.)

---

## 0. How to read this document

Every number is tagged so you know what you can safely say to judges.

| Tag | Meaning |
|---|---|
| ✅ | Found in a named source (listed in Section 14). Safe to cite. |
| 🟡 | Our assumption or model. Say "we estimate". Show the formula. |
| 🔴 | Not found / could not verify. Do not state as fact. |

**Three things you must know before presenting**

1. **The "150 Mt of C&D waste" figure is mostly demolition and mixed debris, not fresh surplus.** Your idea targets *unused new material on active sites*. If a judge asks, answer this honestly (Section 3.3). It actually strengthens you.
2. **A CCTV camera cannot know that a pile is "surplus."** It can only see a pile. Surplus = delivered minus needed. The strongest version of the idea fuses vision with delivery and BOQ data (Section 5.2).
3. **Vendor market-size reports in this space disagree by 1000x** (some say USD 245 *billion*, others USD 246 *million* for the same India C&D recycling market). That is why the TAM below is built bottom-up from your own definition, not copied from a report.

---

## 1. Executive summary (the 30-second version)

- Indian construction output is about **₹25.3 lakh crore in 2026** ✅ (ConsTrack360 via ResearchAndMarkets).
- Materials are roughly **50–65% of project cost** ✅ (trade sources; see caveat).
- Typical site wastage is **5–10% of material** ✅ (peer-reviewed study + CPWD-style norms).
- So the **unused-material pool (your TAM) is about ₹97,000 crore (≈ USD 10.6 bn) a year** 🟡 (range ₹63,000–1,65,000 crore).
- India recycles only about **1%** of its C&D waste ✅ (CSE, 2020), while government data says up to **90%** can be reused or repurposed ✅ (Down To Earth).
- A new rule, the **C&D Waste Management Rules 2025, took effect 1 April 2026** and brings Extended Producer Responsibility (EPR) with recycling targets rising from 25% to 100% by 2028-29 ✅.
- Competitors exist (manual listing platforms) but **none found that detects surplus automatically** 🟡.

---

## 2. Panel Alignment: KLS GIT Information Science & Engineering (ISE)

> **Competition framing (Round 1):** We are **not** building the full product right now. We are showing the panel *why* this problem and solution score highest on the competition criteria (creativity, originality, feasibility, presentation) and *how* a well-engineered prompt + RAG pipeline brings the idea to life.

- **Target audience:** **Faculty of the Department of Information Science & Engineering (ISE), KLS GIT**, and specifically **Mrs. Anusha P.C.** (listed as the Faculty Coordinator on the event website).
- **Department context:** KLS GIT's ISE department (HOD: Prof. Rakesh J. Kadkol ✅) emphasizes AI/ML, Data Science, IoT, Cloud Computing, and hosts the **ACM Student Chapter** ✅.
- **How to tailor the pitch for ISE faculty & Mrs. Anusha P.C.:**
  1. **Lead with the software & AI architecture, not just construction stats:** Show the **Flutter + Firebase** app flow, the **temporal CCTV classification + RAG** logic (Supplies Pile vs. Surplus Pile), and **2–3 concrete system prompts** with sample JSON/multilingual outputs.
  2. **Show why Generative AI + RAG is essential (not a wrapper):** Vision alone cannot distinguish a *supplies pile* (shrinking) from a *surplus pile* (static/growing). RAG retrieves BOQ/delivery context from Firebase so the LLM + classifier reasons over *time + ledger*, then generates verified Kannada/Hindi/English listings.
  3. **Respect engineering rigor:** Acknowledge failure modes (occlusion, dense stacks, DPDP Act 2023 privacy compliance via edge blurring) and show clean evaluation metrics (mAP, precision/recall on temporal pile classification).

---

## 3. Problem depth (this is what Round 1 actually scores)

### 3.1 The scale of the problem

| Fact | Value | Source |
|---|---|---|
| India's C&D waste per year (official estimate) | ~150 million tonnes ✅ | BMTPC via CSE, 2020 |
| Unofficial estimates | 3–5x higher ✅ | CSE, 2020 |
| Official recycling capacity | 6,500 tonnes/day, about 1–1.3% ✅ | CSE, 2020 |
| Share that could be reused or repurposed | Up to 90% ✅ | Government data cited by Down To Earth |
| Cities expected to have recycling plants by 2017 vs actual | 53 expected, 13 delivered ✅ | CSE, 2020 |
| Share of C&D waste generation avoidable by design-stage planning | 33% ✅ | CSE researchers via Outlook Business |
| Metals are the most efficiently recycled C&D material, then wood | ✅ | Springer review (Clean Technologies and Environmental Policy, 2025) |

### 3.2 Why surplus appears on sites (the causal chain)

Over-ordering → design changes → poor storage → breakage and theft → leftover stock nobody tracks → dumped or sold at scrap rates.

Supporting evidence:

- A study of Indian sites found **bricks, tiles and plaster mortar are the most wasteful materials**, driven by poor worker skills, poor supervision and weak management ✅.
- **Wastage ranges by material (typical Indian practice):**

| Material | Typical wastage | Source |
|---|---|---|
| Cement | 1–3% (norm); 5–7% on poorly managed sites | CPWD-style norms; trade guide ✅ |
| Steel (TMT) | 3–7% (norm); 2–4% typical | InfraLens summary of CPWD; trade guide ✅ |
| Bricks | 5–10% | InfraLens summary of CPWD ✅ |
| Tiles | 5–10% (IS 13712 practice) | Trade reference ✅ |
| Sand | 8–12% | Trade reference ✅ |
| Timber / wood | 5–20% (trade norm) | InfraLens, SheetGauge ✅ |

> **Source quality note:** these tables come from engineering reference sites and contractor blogs that quote CPWD and IS codes. They are consistent with each other and with one peer-reviewed survey, but none is an official government table. Cite as "industry norms (CPWD/IS-based)".

- A student project measuring real sites (SRPEC) found actual wastage of cement 0.88–1.73%, steel 2.1–4.6%, bricks ~6.5%, sand ~3.4–3.8% ✅. Real sites vary a lot, which supports the need for per-site detection instead of averages.

### 3.3 The honest caveat on the 150 Mt number (use this proactively)

The 150 Mt covers *all* C&D waste: demolition rubble, concrete, soil, mixed debris. Fresh, unused, still-sellable material is a smaller slice. That is exactly why your TAM is defined as **materials purchased minus materials used**, not "all waste". Say this on stage before a judge asks. It shows you understand your own problem.

### 3.4 Regulatory tailwind (strong, current, verifiable)

- The **Environment (C&D) Waste Management Rules, 2025** were published 2 April 2025 and **took effect 1 April 2026** ✅.
- They introduce **EPR for the first time** in India's C&D regime ✅. Recycling targets for reconstruction and demolition projects: 25% (2025-26), 50% (2026-27), 75% (2027-28), **100% from 2028-29** ✅.
- EPR applies to projects of **20,000 sq m built-up area or more**; they must register on a CPCB portal and buy EPR certificates ✅.
- Road projects must use 5% recycled C&D material from 2026-28, 10% from 2028-30 and 15% from 2030-31 ✅.
- **Important nuance:** debris (cement concrete, bricks, tiles) counts toward EPR targets, but resalable items such as iron, wood, plastic and glass are *excluded* and handled under other rules ✅.
  - **So:** bricks and tiles = EPR-relevant. Steel, wood and glass resale = pure economics, no regulatory pull. Do not claim EPR drives all of your market.
  - Also, 20,000 sq m is large. Most Belagavi sites are smaller, so EPR is a *later* large-developer wedge, not your first customer.

### 3.5 Environmental impact (why this is an *Environment* problem, not just a business one)

| Item | Value | Source |
|---|---|---|
| Indian steel emission intensity | ~2.54 tCO₂ per tonne crude steel (global average ~1.91) ✅ | CSE (FY2023-24); CEEW |
| Indian cement emission intensity | ~0.63 tCO₂e per tonne ✅ | NITI Aayog via CSE |
| Steel and cement share of India's CO₂ | Over 10% together ✅ | Union Bank / CEEW-based report, 2026 |

🟡 **Illustrative impact math:** every tonne of structural steel that is reused instead of newly produced avoids up to ~2.5 tCO₂ of production emissions (an upper bound, since reuse still has handling and transport emissions). Say "up to", never "exactly".

### 3.6 The one-line problem statement (draft, edit freely)

> *Indian construction sites buy more material than they use. The excess is invisible to everyone but the site manager, is rarely tracked, and is dumped or sold at scrap value, while small contractors nearby pay full price for the same bricks, steel and tiles. India recycles about 1% of its C&D waste.*

---

## 4. Similar products, pricing, business model

### 4.1 Competitive landscape

| Player | What it is | Model / pricing | Detects surplus automatically? | Status in my research |
|---|---|---|---|---|
| **Bikrri** (Pune, launched Jan 2026) | Listing platform for builders, dealers, warehouses to list unused inventory | States no commission mark-ups ✅ | No, manual listing ✅ | Verified (Punekar News, 14 Jan 2026) |
| **MaalGodaam** | Generic Hindi/Urdu term for goods warehouse; only an unverified GitHub repo exists — no live commercial construction-surplus platform found ✅ | No live commercial pricing verified | No evidence of automation | Verified absent as a live commercial rival ✅ |
| **ZiNterio Surplus** (Mangaluru, Karnataka) | Circular community facilitation platform for reusable construction & interior material surplus (`zinterio.in`) ✅ | Community facilitator (users set price/transport directly; main catalog is quote-based / fixed MRP on select items) ✅ | No, manual community listing ✅ | Verified (active regional initiative) ✅ |
| **NxtBrick** | Early-stage `@NxtBrick` surplus-inventory marketplace handle (distinct from Bigbloc's *NXTBLOC* AAC blocks and Europe's *NXT Brick*) ✅ | No live public pricing found 🟡 | No evidence of automation 🟡 | Concept / early handle only 🟡 |


> **Pricing honesty:** I could not find published price lists for any Indian surplus platform. Generic marketplace benchmarks: commission of **3–8%** is typical for transaction marketplaces ✅ (Shipturtle guide); one listed Gurugram supplier startup reports **12% commission** ✅ (SMERGERS listing). Use **8–12%** for a managed surplus marketplace with verification (🟡 assumption, higher than generic because you verify and grade stock).

### 4.2 Differentiation (what you can truthfully claim)

1. **Discovery is automated, not volunteered.** Existing Indian platforms found in my search depend on someone choosing to list. Your system proposes the listing.
2. **Verification is built in.** Site manager confirms in one tap, which also answers the trust problem buyers have with unknown surplus.
3. **Grading and pricing guidance.** Suggested resale price as a percentage of new price by material (Section 11).
4. **Compliance angle.** Auto-generates the waste-diversion record useful for the 2025 C&D rules (🟡 future feature).

⚠️ "No competitor does automatic detection" is something I could only support with *absence of evidence*. Phrase it as "we found no Indian platform that does this" rather than "nobody does this".

### 4.3 Why marketplaces for surplus struggle (use this to show you know the risk)

A Finnish master's study of a circular surplus marketplace found that sustainability commitment and economics drive engagement, but firms face **inefficient surplus management, limited demand and difficulty scaling** ✅ (Univ. of Turku thesis). Your answer: automate *supply* (AI detection) and start *hyperlocal* (one city) so demand is nearby.

---

## 5. Product logic that survives tough questions

### 5.1 The pipeline

`Existing site CCTV → edge detector (bricks, rebar/steel, tiles, wood, glass, pipes) → "possible surplus" flag → site-manager confirm → quantity + condition + photo → price suggestion → listing → buyer match → pickup/delivery`

### 5.2 The upgrade that fixes the biggest weakness

CCTV sees *a pile of bricks*, not *surplus bricks*. To know it is surplus:

- Compare **materials delivered** (challan/GRN, photo of delivery slip) against **materials planned** (BOQ or schedule) and **work completed**.
- Flag when a pile **stays untouched** for N days after the relevant work phase has ended.
- Always require **human confirmation** before listing.

Pitch line: *"Vision tells us what is there. The ledger tells us what should be there. The gap is surplus."*

---

## 6. TAM · SAM · SOM (built on your definition)

**Your definition:** TAM = total raw-material purchases by Indian construction in a year **minus** what is actually used.

### 6.1 Inputs

| Input | Base | Range | Source / status |
|---|---|---|---|
| India construction output, 2026 | ₹25.31 lakh crore | ₹22.77 lakh crore (2025 figure) | ConsTrack360 via ResearchAndMarkets ✅ |
| Materials share of project cost | 55% | 50–65% | Trade sources ✅ (see caveat) |
| Purchased-but-not-used (wastage + leftovers) | 7% | 5–10% | CPWD-style norms and field studies ✅ |
| Resellable share of that pool | 65% | 50–75% | 🟡 (excludes cement slurry, sand, aggregates; keeps steel, bricks/blocks, tiles, wood, fittings, pipes, electricals) |
| Karnataka share of India (proxy: GDP) | 9.19% | – | Karnataka Economic Survey 2025-26 ✅ |
| Belagavi district share of Karnataka GSDP | 3.9% | 3.8–3.9% | Economic Survey 2025-26 ✅ |
| "Organised" share of sites reachable in Phase 1 | 30% | 20–40% | 🟡 (the sector is described as ~80% unorganised ✅ YourStory, 2021, so ≤ 20–40% is plausible) |
| USD conversion | ₹92 per USD | – | Implied by Karnataka GSDP ₹32.81 lakh crore = $357.06 bn ✅ |

### 6.2 The funnel

| Layer | Formula | Base value | Range |
|---|---|---|---|
| Materials purchased, India | 25.31 × 55% | **₹13.9 lakh crore** | |
| **TAM** (purchased − used) | × 7% | **≈ ₹97,400 crore (~$10.6 bn)** | **₹63,300 – 1,64,500 crore ($6.9–17.9 bn)** |
| Resellable TAM | × 65% | ≈ ₹63,300 crore | |
| **SAM** (Karnataka, resellable, organised sites) | × 9.19% × 30% | **≈ ₹1,750 crore (~$190 M)** | |
| Karnataka resellable pool (before the organised filter) | × 9.19% | ≈ ₹5,820 crore | |
| Belagavi district resellable pool | × 3.9% | **≈ ₹227 crore** | |
| Belagavi organised slice | × 30% | ≈ ₹68 crore | |
| **SOM, Year 3** (Belagavi, 3–8% of pool) | | **₹6.8–18.2 crore GMV** | |
| Revenue at 10% commission | | **₹0.7–1.8 crore** | |

**Sensitivity:** using the older ₹22.77 lakh crore output figure instead cuts TAM by about 10%. The ConsTrack360 release reuses ₹25.31 lakh crore in both its 2025 and 2026 editions, so treat it as a ±10% number and say so.

**Say this on stage:** "We did not count the whole construction market. We counted only what contractors buy and never use: about ₹97,000 crore a year, roughly ₹1 lakh crore. Our first target is a city-sized slice of ₹227 crore."

### 6.3 Growth rates (CAGR)

| Metric | Value | Source |
|---|---|---|
| India construction market, 2020–2025 | CAGR 14.2% ✅ | ConsTrack360 |
| India construction forecast | CAGR **8.8%** (2026–2030) quoted; endpoints ₹22.77 → ₹39.10 lakh crore ✅ | ConsTrack360 |
| Independent check | Endpoints imply ~11.4%/yr; Ken Research says **6.87%** (USD 740 bn → 1,102 bn, 2025–2031); TechSci says **7.29%** ✅ | Compare before quoting |
| Construction materials market | USD 82.5 bn by 2028, CAGR **10.6%** ✅ | Invest India |
| Residential construction | USD 350 bn by 2030 (grew 6.8% in FY2024-25) ✅ | Deloitte India, Sept 2025 |
| Construction share of GDP | ~8–9% now ✅ (one source projects 15% by 2030, aggressive) | ConstructionPlacements |

🟡 **Recommendation:** quote **"7–9% a year"** as the conservative range. It is covered by three independent sources, and the 11% reading is an arithmetic inconsistency in one vendor's release.

> ⚠️ The vendor figures for the India *C&D recycling* market range from USD 230 million (Credence) to USD 246 million (Spherical Insights) to "USD 245 *billion*" (IMARC's page, almost certainly a units error). **Do not quote any of them.** Use the bottom-up TAM above.

---

## 7. Revenue model, unit economics, break-even

### 7.1 Two standalone revenue models (🟡 design choices, calibrated for 18-month break-even)

Both models keep **site onboarding free** (zero friction to capture supply) and target **operational (run-rate) break-even at Month 18 (May 2028, assuming a December 2026 start)** against an assumed monthly fixed cost of **₹6 lakh/month (₹72 lakh/year)** (small team, cloud/edge compute, field verification, local marketing).

| Model | Who pays & pricing | Month 18 break-even target | Belagavi market check | Phase 2–3 add-ons |
|---|---|---|---|---|
| **Model 1: Reseller-Only Subscription** | Only local material dealers & scrap buyers pay **₹5,000/month** blended ARPU (e.g., ₹4,000 Standard, ₹8,000 Pro) for verified surplus alerts & lead access | **120 paying resellers** (`₹6L ÷ ₹5,000`) | **~17%** of Belagavi's 690–710 online resellers (~7–9% of 1,270–1,740 total resellers), before Hubballi-Dharwad | Featured listings, buyer-side logistics margin (Phase 2), EPR compliance reports for ≥ 20,000 sq m projects (Phase 3) |
| **Model 2: Pure Commission on Every Sale** | Free to join for both sites and resellers; **10% commission** on verified GMV per completed sale (within 8–12% benchmark) | **₹60 lakh/month GMV** (**₹7.2 crore/year** run-rate) | **3.2%** of Belagavi's ₹227 crore resellable pool (~40–50 active transacting sites/month) | Buyer-side logistics margin (Phase 2), EPR & compliance reporting (Phase 3) |

### 7.2 18-month ramp to break-even (🟡 model; replace with real costs once you have quotes)

| Window (from Dec 2026) | Stage | Model 1 (Reseller Subscription) | Model 2 (10% Commission) |
|---|---|---|---|
| **Months 1–4** (Dec 2026 – Mar 2027) | Prototype | ₹0 (build & label dataset) | ₹0 GMV (build & label dataset) |
| **Months 5–10** (Apr – Sep 2027) | Pilot | 10–20 early dealers (free/trial; `₹0.5–1.0L/mo`) | 5–10 sites → `₹5–8L/mo` GMV (`₹0.5–0.8L/mo` rev) |
| **Months 11–14** (Oct 2027 – Jan 2028) | City GTM (Belagavi) | 50–70 paying dealers (`₹2.5–3.5L/mo`) | 20–30 sites → `₹25–35L/mo` GMV (`₹2.5–3.5L/mo` rev) |
| **Months 15–18** (Feb – May 2028) | GTM (+ Hubballi-Dharwad) | **120 paying dealers (`₹6.0L/mo` → Break-even)** | **40–50 sites → `₹60L/mo` GMV (`₹6.0L/mo` → Break-even)** |

**Reading:** Both models reach operational break-even in **18 months (1.5 years)** without needing national scale—Model 1 offers predictable recurring revenue from existing dealers, while Model 2 removes upfront adoption friction ("pay only when a sale closes"). Note that this is **run-rate break-even** (covering ₹6 lakh/month operating costs), not cumulative payback of Months 1–10 pilot burn (covered by pre-seed grants).

### 7.3 Margin pressures to acknowledge

- Handling, storage and transport of heavy goods can eat the commission. Mitigate with direct site-to-site pickup in Phase 1.
- Salvaged material typically sells at about half of new retail price, and about a quarter if sold to scrap dealers (US benchmarks, Section 11). Your sellers still gain because the alternative is dumping.

---

## 8. Scalability and feasibility

| Dimension | Assessment | Evidence |
|---|---|---|
| **Technical feasibility** | Moderate. Detecting materials in site images works; dense stacks are harder | SODA benchmark: YOLOv4 reached **81.47% mAP** on 15 site classes, with materials scoring higher than workers ✅. A rebar-counting model hit **97.9% mAP**; a YOLOv8 model reached **91.9% mAP** in another study ✅. But an early SSD study got only **28% accuracy on rebar** ✅, and one YOLOv8 study topped out near **57% mAP** on complex backgrounds ✅. Results swing with training data quality |
| **Commercial feasibility** | Plausible at city level | Break-even needs ~2–3% of a city pool (Section 7) |
| **Market proof for site vision** | Strong | Buildots has raised $297M for CCTV/helmet-camera analysis ✅ |
| **Operational feasibility** | Hardest part | Pickup logistics, grading disputes, seasonal demand |
| **Scalability** | High once detection models are trained | Per-site marginal cost is mostly compute and field verification. Region-specific materials (e.g., Mangalore tiles, laterite blocks) need local retraining |
| **Regulatory** | Supportive | 2025 C&D rules; EPR relevant for large sites |
| **Privacy & Legal (DPDP Act 2023)** | Compliant by design | Under India's **DPDP Act, 2023**, CCTV of identifiable people is digital personal data (employers/sites are Data Fiduciaries). **Section 7(i)** allows workplace CCTV for asset security without explicit consent if paired with gate signage, purpose limitation, auto-purge schedules, and **Section 8(5)** security safeguards (encryption, role-based access, audit logs) ✅. AI/biometric tracking draws stricter scrutiny ✅. **SurplusSight mitigation:** process frames on-edge, blur/exclude workers before any crop hits Firebase, and never store raw worker video |

### 8.1 Proposed Tech Stack & Prompt-Driven Architecture (Design-Stage)

> **Note:** We are **not** building the production system for Round 1. This stack shows technical feasibility and how a structured prompt + RAG workflow brings the concept to life.

1. **Flutter + Firebase (App & Cloud Backbone):**
   - **Flutter Android App:** Dual-mode interface for site managers (confirming alerts, capturing manual pile photos, viewing ledger) and local buyers/resellers (browsing verified hyperlocal surplus).
   - **Firebase:** Firebase Auth (role-based access), Cloud Firestore (real-time pile inventory, BOQ/delivery ledger, listings), Cloud Storage (encrypted, worker-blurred material crops), and Cloud Functions (triggering prompt pipelines and push notifications).
2. **On-Demand Surplus Pile Capture (Flutter Camera Module):**
   - Site managers can directly capture images of surplus piles inside the Flutter Android app—covering blind spots, indoor rooms (tiles, sanitaryware, electricals), or sites without CCTV, while feeding labeled ground-truth images back into the model.
3. **Temporal Classification Model + RAG (Supplies Pile vs. Surplus Pile):**
   - **Temporal Vision Tracking:** Instead of judging a single frame, CCTV snapshots at intervals ($T_0, T_1, T_2 \dots$) track each detected material pile's bounding-box area/volume trend:
     - **Reducing pile over time** → active consumption → classified as a **Supplies Pile** (suppressed, no alert).
     - **Static or growing pile over time** (untouched for $N$ days, or growing after its BOQ work phase ends) → classified as a **Surplus Pile**.
   - **RAG (Retrieval-Augmented Generation):** Before alerting, the system retrieves the site's delivery challans, BOQ quantities, and current project phase from Firestore/vector store. A structured prompt fuses *(vision class + temporal trend + retrieved BOQ/delivery context)* to confirm surplus likelihood, suggest resale pricing, and generate a multilingual (Kannada/Hindi/English) draft listing for one-tap manager approval.

---

## 9. Roadmap

Dates assume a start in December 2026. Treat as a plan, not a promise.

| Stage | Timing | Goal | Exit metric |
|---|---|---|---|
| **Prototype** | Dec 2026 – Mar 2027 | Vision model on a small labelled set (bricks, steel/rebar, tiles, wood, glass) + listing flow + one-tap confirm | ≥ 80% mAP on your own test images; working demo |
| **Pilot** | Apr – Sep 2027 | 5–10 Belagavi sites (mix of residential, renovation, one RERA project) | ₹25–50 lakh GMV; ≥ 70% of AI flags confirmed by managers |
| **GTM** | Oct 2027 – May 2028 (Months 11–18) | Belagavi + Hubballi-Dharwad; partner with contractor associations, material dealers, local scrap dealers | **Month 18 break-even (₹6L/mo rev):** 120 paying resellers (Model 1) *or* ₹60L/mo / ₹7.2 cr/yr GMV run-rate at 10% commission (Model 2) |
| **Scale A** | Jun 2028 – 2029 | Karnataka tier-2 cities, Kolhapur/Goa border markets; add logistics | ₹35 crore GMV (about 2% of the Karnataka organised pool ✅ model) |
| **Scale B** | 2029–31 | Top 15–20 Indian cities; EPR and compliance product for ≥ 20,000 sq m projects; developer enterprise deals | Multi-city; ₹190 crore GMV (1% of India's organised resellable pool 🟡) |
| **Funding 1** | Pre-seed (2027) | Grants and angels to fund the pilot | **SISFS:** up to ₹20 lakh grant (PoC/prototype) + up to ₹50 lakh debt/debentures ✅; **Karnataka ELEVATE:** up to ₹50 lakh equity-free seed grant (*Beyond Bengaluru* track) ✅; **CNEST (KLE Tech, Belagavi):** TBI 2.0 with ₹10 lakh equity-free seed support ✅; **KLS GIT GRID** on-campus support ✅ |
| **Funding 2** | Seed (2028) | Hire engineering and operations; add logistics | 🟡 Illustrative ₹2–4 crore. Global analogues raised small seeds (Ectos €80k, Offxet €205k ✅) so Indian seeds can be modest |
| **Series A** | 2029–30 | Multi-city expansion | 🟡 Illustrative ₹15–25 crore |
| **IPO** | 2034+ (optionality, not a plan) | | See reality check below |

**IPO reality check (judges will respect this):** Infra.Market, India's largest construction-materials platform, got SEBI approval for a ₹5,000 crore IPO in January 2026 ✅, yet reporting in 2026 says it is shelving the standalone IPO and pursuing a share-swap route via Shalimar Paints, partly because of weaker public-market appetite ✅ (Inc42). It had ₹18,472 crore revenue and ~₹220 crore profit in FY25 ✅. Realistic exits for a company like yours: **acquisition by a materials platform, an EPR/recycling player, or a ConTech company**, with an SME-platform listing as a possibility. Say so plainly.

---

## 10. AI: usage, functionality, necessity, impact

### 10.1 Where AI is used

| Layer | AI technique | Role |
|---|---|---|
| Detection | Object detection and segmentation (YOLO-family) on CCTV frames | Spot and count bricks, rebar, tiles, wood, glass, pipes |
| Quantity estimate | Counting and area/volume estimation from images | Draft quantities for the manager to correct |
| Condition grading | Vision classification (intact / damaged / weathered) | Price suggestion |
| Reconciliation | Rules + LLM to read delivery slips and BOQ lines | Compute delivered − used = candidate surplus |
| Listing | **Generative AI / prompting** | Auto-write listing title, description, specs and Kannada/Hindi/English versions from the confirmed photo and data |
| Matching | Retrieval and ranking | Suggest buyers within a short radius |
| Assistant | Prompted conversational agent | Lets a site manager say or type "I have 400 leftover vitrified tiles" and creates a draft listing |

Because this is a **Prompt-A-Thon**, make the **prompting layer** explicit: structured prompts that turn a photo plus slip into a consistent, verified, multilingual listing. Show 2–3 actual prompts and outputs in your deck. 🟡 Suggested.

### 10.2 Why AI is *necessary* (not decoration)

- Manual listing is the bottleneck. Existing Indian platforms depend on someone remembering to list ✅ (your own market research).
- Manual inventory counting is described as subjective, slow and error-prone, especially for dense stacks ✅ (steel-pipe counting study).
- Continuous monitoring across many sites is not possible with a human walk-through. ✅ logic
- Honest limit: AI is necessary for **detection and drafting**, not for **trust**. Human confirmation stays.

### 10.3 Impact (quantified where sources allow)

- **Economic:** an Indian site loses material value equal to 5–10% of its material spend. On a ₹5 crore project at 55% material share and 7% wastage, that is about ₹19 lakh. 🟡 model.
- **Environmental:** up to ~2.5 tCO₂ avoided per tonne of steel reused; ~0.63 tCO₂e per tonne of cement-based material displaced ✅ factors, 🟡 application.
- **Waste diversion:** supports the 2025 rules' push for recycling targets (25% → 100% by 2028-29) ✅.
- **Social:** cheaper materials for small contractors and homeowners; local jobs in grading, pickup and verification. 🟡

### 10.4 Failure modes to mention (shows maturity)

False positives (a legitimate stack flagged as surplus), occlusion, night footage, monsoon, region-specific material look, worker privacy. Mitigation: human-in-the-loop, confidence thresholds, edge processing, worker blurring.

---

## 11. Belagavi field data and recovery values (your checklist item 6)

### 11.1 What exists vs what must be measured

| Question | What I found | Status |
|---|---|---|
| Number of construction sites in Belagavi | **RERA-registered projects: ~416–460** in Belagavi (`rerascore.in`: 416; `rerainspector.com`: 460) ✅. RERA only covers projects > 500 sq m or > 8 units ✅. D&B lists **2,916** residential building-construction company profiles for Belagavi ✅. **BUDA** recently expanded its jurisdiction to **58 surrounding villages** requiring prior building permissions (Kanabargi Scheme No. 61 alone has ~₹137 cr allocation), alongside **Belagavi City Corporation (BCC)** online building-plan approvals and the **Cantonment Board** ✅. No unified public annual permit counter is published across all three bodies | ✅ partial (multi-body split) |
| Belagavi economy | 3.9% of Karnataka GSDP, third largest district ✅; population of the city corporation area cited as 6.56 lakh ✅ | ✅ |
| Total C&D waste in Belagavi | Under **CITIIS 2.0** (VIISWAS project, ₹135 cr total—Belagavi is the only Karnataka city selected), a dedicated **50-tonne-per-day (TPD) C&D waste processing facility** is proposed at **Alarwad and Turmuri** (~₹12.92 cr) ✅ (superseding earlier 10 TPD estimates). Household waste is ~250–270 t/day ✅. Still no official city-wide daily C&D generation audit published | ✅ facility plan (50 TPD) |
| Estimated C&D waste (top-down) | 🟡 India's 150 Mt ÷ ~1.46 bn people ≈ 103 kg per person per year → city of 6.56 lakh ≈ **67,000 t/year ≈ 185 t/day**. This is a *scaling model* and likely overstates a tier-2 city. Gurugram, a booming metro, was reported at ~2,000 t/day ✅ | 🟡 |
| Unused-material surplus in Belagavi (money) | **≈ ₹349 crore a year** unused-material pool, of which ≈ ₹227 crore resellable 🟡 (Section 6) | 🟡 |
| Resellable share of waste by weight | 🟡 A field-test study on an Indian-context shelter project (journal snippet, not fully verified) reports pass rates of **65% for brick/masonry, 40% for timber, 90% for steel, 35% for concrete rubble**; implying roughly **a quarter to a third of mixed C&D waste by weight** is reusable as discrete goods. Fresh surplus is far higher | 🟡 |
| Sorting and inspection time per tonne | **Semi-mechanised sorting ≈ 5.1 t per person-day (range 2.7–8.9)** ✅ → **~1.6 person-hours per tonne** (MoHUA manual, dry recyclables). Manual-only benchmarks: **0.5–1 t per worker-hour** ✅ (vendor). Chinese plant: 14 workers sort 80 t/h with ~70% purity ✅. 🟡 For discrete surplus goods (needs grading and photos) plan **2–4 person-hours per tonne including inspection** | 🟡 |
| Number of resellers in Belagavi (Online Survey + GBP Model) | **Online directory scrape (Justdial & IndiaMART):** **540–550+** building-material dealers (incl. **130–136+** tile dealers and timber merchants in Gandhi Nagar, Autonagar, Khade Bazaar) + **150–160+** verified scrap dealers/buyers (incl. **47+** steel scrap buyers across Udyambag, Shahapur, Machche, Khanapur Rd, Kaktives Rd, Kakati) ✅. **GBP Multiplier Estimate (🟡):** General SMB Google Business Profile (GBP) adoption is **~35–40%** ✅ (BrightLocal/industry benchmark; higher in Indian retail due to Google Pay for Business). Applying a **50–65%** online/GBP coverage rate to formal material dealers gives **~830–1,100 total material/hardware outlets**, and a **25–35%** coverage rate to informal scrap/salvage dealers (`155 ÷ 0.30`) gives **~440–640 total scrap & salvage resellers** → **~1,270–1,740 total local resellers/buyers** (~690–710 already online for Phase 1 outreach) | ✅ online counts + 🟡 GBP model |

### 11.2 Recovery value, as % of new price (benchmarks, mostly from the US)

These are *benchmarks, not Indian data*. State that clearly.

| Material | Reuse / resale value | Scrap value | Source |
|---|---|---|---|
| General salvaged materials | About **50%** of new price ✅ | About **25%** of new price ✅ | CED Engineering (J. Paul Guyer); US Army PWTB 200-1-26 (Habitat for Humanity also uses 50%) |
| Dimensional lumber / wood | About **50%** of new retail ✅; one study found reclaimed lumber value at **33.5%** of delivered lumber ✅ | Low (mulch/fuel) | US Army PWTB; ILSR study |
| Bricks | Salvaged brick **35–50¢ vs 45–65¢ new**, so about **60–85%** of new ✅ (US, older); another US estimate values reused brick at 25¢ each | Crushed to aggregate (low value) | SE2050 (Webster); ILSR |
| Steel | Scrap value is the floor; reuse of reclaimed sections costs about **10% more** than new in the UK ✅, which is why reuse is only **5–10%** of the structural steel market there ✅ | Scrap-metal price | Arup reuse-potential report |
| Tiles, sanitaryware, doors, windows | Wide spread: some architectural items sell high; **windows as low as 10% of retail** ✅ | – | Riverdale deconstruction case study |
| Materials with value 50–85% of new | Defined as a category ✅ | – | Riverdale case study |

🟡 **Suggested working assumptions for your pilot pricing (not facts):**

| Material | Starting resale % of new | Notes |
|---|---|---|
| Wood / timber | 40–50% | Quality and moisture dependent |
| Sheet metal / steel (intact lengths) | 55–70% | Scrap rate is the floor, mild rust acceptable |
| Bricks / blocks (intact, unused) | 60–80% | Unused stock should sell close to new minus convenience |
| Tiles (boxed, same batch) | 50–70% | Batch matching matters |
| Glass / sanitaryware | 30–50% | Fragile, high transport cost |
| Cement (sealed bags) | Very low | Shelf-life issue; low priority |

---

## 12. Extended checklist: what else wins a round that tests problem quality

### 12.1 Scoring criteria mapping (from the Round 1 rules)

| Criterion | What to show |
|---|---|
| **Creativity** | The reframing: from "waste management" to "surplus discovery". CCTV that finds value, not just hazards |
| **Originality** | Detection + ledger + marketplace combined. Name what exists (Bikrri, Ectos, Buildots) and where you differ |
| **Feasibility** | 18-month break-even (120 local resellers or 3.2% of a city pool at 10% commission); edge processing; human confirmation; staged pilot |
| **Presentation** | One story, one number per slide, one live or recorded demo, one real photo from a Belagavi site |

### 12.2 Recommended slide flow (8 slides)

1. **The hook:** a photo of leftover material on a Belagavi site (take it yourselves).
2. **The problem in numbers:** 150 Mt, ~1% recycled, 5–10% wastage, ~₹1 lakh crore unused material.
3. **Why it persists:** chain of causes; existing platforms depend on manual listing.
4. **Why now:** the 2025 C&D rules took effect April 2026; AI vision is mature enough (Buildots $297M).
5. **Solution:** pipeline diagram, human in the loop, ledger fusion.
6. **Prompting and AI:** 2–3 real prompts and outputs.
7. **Market and model:** TAM → SAM → SOM; break-even; roadmap on one slide.
8. **Impact and ask:** tCO₂, rupees recovered, jobs; what you need next.

### 12.3 Questions judges are likely to ask, with answers

| Question | Answer in one breath |
|---|---|
| "Is 150 Mt waste really your problem?" | "No. Most of it is demolition debris. Our target is unused new material: about 5–10% of purchases, roughly ₹1 lakh crore a year." |
| "Can a camera tell what is surplus?" | "Not alone. We compare detections with delivery and BOQ data and ask the site manager to confirm." |
| "Why would a contractor share CCTV?" | "Edge processing, no footage leaves the site, workers are blurred, and they gain cash from stock that is otherwise dumped." |
| "What if the material is poor quality?" | "Grading, photo evidence, return window, and we start with unused boxed or intact stock." |
| "Why not just WhatsApp groups?" | "They work today. That proves demand. We add detection, verification, price guidance and records." |
| "Is this generative AI?" | "Detection is vision AI. Listing, translation, slip-reading and the voice assistant are prompt-driven generative AI." |
| "Who pays?" | "Sites list free. Either resellers/dealers pay ₹5,000/mo for verified leads (Model 1), or we take a 10% commission per completed sale (Model 2). Large developers later for EPR reporting." |
| "Why Belagavi?" | "RERA lists 400+ projects, the district is 3.9% of Karnataka's economy, and we can visit sites this week." |

### 12.4 Risks to name before the judges do

Demand-side liquidity, logistics cost, quality disputes, privacy, model accuracy on dense piles, regional material variety, dependence on site-manager honesty, and weak enforcement of C&D rules in small cities (CSE notes low awareness and uneven implementation ✅).

### 12.5 Remaining gaps (after deep re-research)

- No unified public annual building-permit counter across BCC, BUDA (58-village expansion), and Belagavi Cantonment Board, and no official city-wide daily C&D waste generation audit (though the CITIIS 2.0 50 TPD plant plan is verified).
- Indian primary data on resale value by material; the recovery percentages in Section 11.2 remain US/UK benchmarks until replaced by local Belagavi quotes.
- Live commercial pricing for `@NxtBrick` (appears concept/early-stage only).
- Exact GBP-only count vs. Justdial/IndiaMART overlap for Belagavi resellers (currently modelled via directory scrape + SMB GBP adoption benchmark).

---

## 14. Sources

**Problem and waste**
- CSE, "India manages to recover and recycle only about 1 per cent of its construction and demolition waste" (25 Aug 2020): cseindia.org/india-manages-to-recover-and-recycle-only-about-1-per-cent-of-its-construction-and-demolition-10326
- Down To Earth, "India recycles only 1% of its C&D waste: CSE": downtoearth.org.in/news/waste/india-recycles-only-1-of-its-construction-and-demolition-waste-cse-73027
- Down To Earth, "India needs to recycle its construction & demolition waste effectively": downtoearth.org.in/waste/india-needs-to-recycle-its-construction-demolition-waste-effectively
- Outlook Business, "The fine line between construction and destruction" (33% avoidable)
- Springer, Clean Technologies and Environmental Policy (2025), doi 10.1007/s10098-025-03365-9

**Wastage**
- "A study on planned and actual wastage of materials in Indian construction industry" (ResearchGate, 359789693)
- InfraLens wastage factors (infralens.in/term/wastage; infralens.in/knowledge/construction-material-wastage-factors-india)
- SheetGauge cutting and wastage guide; SiteSetu wastage guides (trade blogs; used only as corroboration)
- SRPEC student project report (civil.srpec.org.in/files/Project/2013/10.pdf); IRJET V6I5920

**Regulation**
- MoEFCC notification G.S.R. 219(E), 2 April 2025, via Gazette Tracker; Legal500; Corporate Professionals; CEEW blog "Can C&D Waste Rules 2025 clean up India's construction waste?"; Waste & Recycling magazine

**Market size**
- ResearchAndMarkets / ConsTrack360 India Construction Industry Databook (BusinessWire 6 May 2025; Jan 2026 update, researchandmarkets.com/r/67jt7u)
- Ken Research (6.87%); TechSci Research (7.29%); Invest India (construction materials USD 82.5 bn by 2028, 10.6% CAGR)
- Deloitte India, "Building beyond basics" (16 Sept 2025)
- Karnataka Economic Survey 2025-26 (Deccan Herald; All About Belgaum; instakas summary)

**Competitors**
- Punekar News, Bikrri (14 Jan 2026)
- ZiNterio Surplus (`zinterio.in`, Mangaluru circular community platform); MatWo (`matwo.in`); BuilditIndia (`builditindia.com`); Bigbloc `NXTBLOC` (`bigbloc.in`); `@NxtBrick` (Linktree)
- TechCrunch (Buildots $45M, May 2025); Globes/Construction Dive/SiliconANGLE (Buildots $130M, total $297M)
- Dealroom (Ectos, Offxet); Brick&Bolt (`bricknbolt.com`; YourStory 2021)
- Entrackr (Infra.Market FY25); Inc42 (Infra.Market pre-IPO and Shalimar route); Angel One (SEBI approval)
- Shipturtle marketplace guide (commission benchmark); SMERGERS listing (12% commission example)
- Univ. of Turku thesis on circular surplus platforms (`utupub.fi`)

**Belagavi & Online Reseller Survey**
- All About Belgaum (RERA registrations; CITIIS 2.0 50 TPD C&D plant at Alarwad & Turmuri; BUDA 58-village expansion & Kanabargi Scheme 61; BCC online building plans; Belagavi economy); Times of India & Belgaum Mirror (CITIIS 2.0 VIISWAS ₹135 cr)
- `rerascore.in/karnataka`; `rerainspector.com/state/karnataka`; D&B Belagavi directory
- Justdial Belagavi (Building Material Dealers 540–550+, Tile Dealers 130–136+, Scrap Buyers 150–160+, Steel Scrap Buyers 47+); IndiaMART Belagavi (`dir.indiamart.com`)
- BrightLocal / WiserNotify SMB GBP adoption benchmark (~35–40%); India SME Forum / Google Pay for Business merchant ecosystem (23M+ merchants)

**Privacy & Grants**
- Digital Personal Data Protection (DPDP) Act, 2023 (Sections 7(i) & 8(5)); Taxmann, Legal500, Lawrbit, Kinnex workplace CCTV compliance guides
- Startup India Seed Fund Scheme (`startupindia.gov.in`); Karnataka ELEVATE (`startupwire.in` / KITS); CNEST TBI 2.0 at KLE Tech Belagavi (`incorpx.io`); KLS GIT GRID (`git.edu`)

**AI feasibility**
- SODA dataset (arXiv 2202.09554); Buildings 2023 (SSD rebar, doi 10.3390/buildings13041074); rebar-counting YOLO papers; MDPI Sustainability 15(3):2358; MDPI Buildings 15(2):252 (China sorting plant)

**Recovery values**
- CED Engineering (J. Paul Guyer) C&D recycling cost assessment; US Army PWTB 200-1-26; ILSR "Finding value in recovered building materials"; SE2050 (Webster); Arup "Evaluating re-use potential"; Riverdale deconstruction case study; MoHUA SWM Manual ch. 8 (sorting productivity)

**Emissions**
- CSE steel report (2.54 tCO₂/tcs, FY2023-24); CEEW (2.36 tCO₂/tcs, 2021-22); CSE cement report (0.63 tCO₂e/t, NITI Aayog)

**Avalanche / GIT**
- git.edu/campus-life/avalanche; KLS GIT e-Spectra newsletters (Nov-Dec 2025, Oct 2023); The Goan (Material Testing Lab, 28 Oct 2026); Belgaum Mirror (AURA 2K26); KLS GIT LinkedIn
