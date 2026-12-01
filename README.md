<a id="readme-top"></a>

<div align="center">

  <img src="https://img.shields.io/badge/SurplusSight-AI%20Construction%20Surplus%20Intelligence-10B981?style=for-the-badge&logo=eye&logoColor=white" alt="SurplusSight Banner" />

  <h1>SurplusSight</h1>

  <p>
    <strong>Vision tells us what is there. The ledger tells us what should be there. The gap is surplus.</strong>
    <br />
    AI-powered construction surplus detection, temporal pile tracking, and hyperlocal circular marketplace.
  </p>

  <p>
    <a href="https://bopcello.github.io/SurplusSight/"><strong>Live Login Portal »</strong></a>
    &middot;
    <a href="#architecture">Architecture</a>
    &middot;
    <a href="#getting-started">Getting Started</a>
    &middot;
    <a href="#roadmap">Roadmap</a>
    &middot;
    <a href="https://github.com/bopcello/SurplusSight/issues">Report Bug</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=black" alt="Firebase" />
    <img src="https://img.shields.io/badge/Flutter-Android%20Client-02569B?style=flat-square&logo=flutter&logoColor=white" alt="Flutter" />
    <img src="https://img.shields.io/badge/AI-YOLO%20%2B%20RAG-10B981?style=flat-square" alt="AI" />
    <img src="https://img.shields.io/badge/Hosted-GitHub%20Pages-222222?style=flat-square&logo=githubpages&logoColor=white" alt="GitHub Pages" />
    <img src="https://img.shields.io/badge/Compliance-DPDP%202023%20%7C%20C%26D%20Rules%202025-0EA5E9?style=flat-square" alt="Compliance" />
  </p>

</div>

---

<details>
  <summary><strong>Table of Contents</strong></summary>
  <ol>
    <li><a href="#about-the-project">About The Project</a></li>
    <li><a href="#the-problem--opportunity">The Problem &amp; Opportunity</a></li>
    <li><a href="#architecture">Architecture &amp; Pipeline</a></li>
    <li><a href="#built-with">Built With</a></li>
    <li><a href="#getting-started">Getting Started</a></li>
    <li><a href="#privacy--regulatory-alignment">Privacy &amp; Regulatory Alignment</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

---

## About The Project

**SurplusSight** turns idle, leftover construction materials on active building sites into verified, hyperlocal supply—automatically.

Existing surplus marketplaces rely on busy site managers remembering to manually photograph, count, grade, and list leftover stock. In practice, that rarely happens: unused bricks, steel rebar, vitrified tiles, timber, and pipes sit untouched until they are damaged, stolen, or hauled away at scrap value.

**SurplusSight solves the supply bottleneck:**
- **Automated Discovery:** Existing site CCTV feeds (plus on-demand Flutter mobile capture for blind spots) detect material piles on-site.
- **Temporal Intelligence:** Instead of flagging every stack as waste, SurplusSight tracks pile volume over time ($T_0, T_1, T_2 \dots$). A shrinking stack is an active **Supplies Pile**; a static or growing stack after its scheduled work phase is flagged as a **Surplus Pile**.
- **Ledger + RAG Reconciliation:** Retrieval-Augmented Generation (RAG) fuses visual detections with delivery challans (GRNs) and Bill of Quantities (BOQ) schedules to verify surplus, suggest resale pricing, and draft multilingual listings (**English, Hindi, Kannada**).
- **Human-in-the-Loop Trust:** Site managers confirm AI-generated surplus drafts in a single tap before they go live to nearby contractors and material resellers.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## The Problem & Opportunity

| Metric | Value | Context |
| :--- | :--- | :--- |
| **Indian Construction Output (2026)** | ~₹25.3 lakh crore | Materials account for 50–65% of project cost |
| **Typical Site Material Wastage** | 5–10% | Driven by over-ordering, design changes, and untracked leftovers |
| **Unused-Material Pool (TAM)** | **~₹97,000 crore / yr** | ≈ \$10.6B annually in purchased-but-unused materials |
| **Current Recycling Rate** | ~1% | Despite up to 90% of C&D material being reusable or repurposable |
| **Carbon Impact** | Up to **2.5 tCO₂ / tonne** | Avoided per tonne of structural steel reused instead of newly produced |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Architecture

```mermaid
flowchart LR
    A["Site CCTV / Flutter Camera"] --> B["Edge Privacy Filter<br/>(Worker Blurring)"]
    B --> C["Material Detection<br/>(YOLO-family)"]
    C --> D{"Temporal Tracker<br/>(T0 -> T1 -> T2)"}
    D -- "Shrinking" --> E["Supplies Pile<br/>(Suppressed)"]
    D -- "Static / Growing" --> F["RAG + Ledger Check<br/>(BOQ & Delivery Challans)"]
    F --> G["One-Tap Manager Confirm<br/>(Flutter App)"]
    G --> H["Verified Hyperlocal Listing<br/>(EN / HI / KN)"]
```

### Repository Contents (Auth & Web Portal)

| File | Purpose |
| :--- | :--- |
| [`index.html`](./index.html) | Production Firebase Authentication portal (Email/Password sign-in, account creation, password reset, and Google OAuth) |
| [`Home.html`](./Home.html) | Post-authentication redirect target (intentionally empty placeholder for the upcoming application shell) |
| [`research.md`](./research.md) | Verified market research, Belagavi field data, unit economics, and AI/RAG feasibility brief |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Built With

- **Authentication & Cloud:** Firebase Authentication (Email/Password + Google OAuth), Cloud Firestore, Cloud Storage, Cloud Functions
- **Mobile Client (Planned):** Flutter (Android) with on-demand camera capture
- **AI / Vision:** YOLO-family object detection, temporal bounding-box trend analysis, RAG over BOQ & delivery challans
- **Web Hosting:** GitHub Pages

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Getting Started

### Live Portal

Visit the hosted authentication portal on GitHub Pages:
👉 **[https://bopcello.github.io/SurplusSight/](https://bopcello.github.io/SurplusSight/)**

### Local Preview

1. **Clone the repository**
   ```bash
   git clone https://github.com/bopcello/SurplusSight.git
   cd SurplusSight
   ```

2. **Serve locally** (Firebase Auth requires HTTP/HTTPS rather than `file://`)
   ```bash
   npx serve .
   # or
   python -m http.server 8080
   ```

3. **Open in browser**
   Navigate to `http://localhost:8080/index.html`. On successful Email/Password or Google sign-in, the portal redirects to `Home.html`.

### Firebase Configuration

The web portal is connected to the `surplussight` Firebase project (`index.html`). To enable or manage sign-in providers:
1. Open the [Firebase Console](https://console.firebase.google.com/project/surplussight/authentication).
2. Ensure **Email/Password** and **Google** are enabled under **Authentication → Sign-in method**.
3. Ensure `bopcello.github.io` (and `localhost` for local testing) are listed under **Authentication → Settings → Authorized domains**.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Privacy & Regulatory Alignment

- **DPDP Act, 2023 Compliance by Design:** CCTV frames are processed at the edge; workers are blurred/excluded before any material crop leaves the site, and raw worker video is never stored in the cloud.
- **Environment (C&D) Waste Management Rules, 2025:** Effective 1 April 2026, introducing Extended Producer Responsibility (EPR) targets scaling from 25% to 100% by 2028–29 for projects ≥ 20,000 sq m. SurplusSight's verified diversion logs align directly with compliance reporting.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Roadmap

- [x] Market & technical feasibility research ([`research.md`](./research.md))
- [x] Firebase project provisioning (`surplussight`) & Web App registration
- [x] Authentication portal (`index.html`) with Email/Password + Google OAuth & GitHub Pages deployment
- [ ] **Phase 1 — Prototype:** Labelled dataset (bricks, rebar, tiles, wood, glass) + temporal classifier + Flutter manager confirm flow
- [ ] **Phase 2 — Belagavi Pilot:** 5–10 active construction sites & hyperlocal dealer onboarding
- [ ] **Phase 3 — Regional GTM:** Belagavi + Hubballi-Dharwad expansion & logistics integration
- [ ] **Phase 4 — Scale:** Karnataka tier-2 cities & EPR compliance suite for large developers

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/bopcello/SurplusSight/issues).

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

## Acknowledgments

- Research & pitch engineering for **Avalanche 2026 Prompt-A-Thon** (Department of Information Science & Engineering, KLS Gogte Institute of Technology, Belagavi)
- README structure inspired by [othneildrew/Best-README-Template](https://github.com/othneildrew/Best-README-Template) and [matiassingers/awesome-readme](https://github.com/matiassingers/awesome-readme)

<p align="right">(<a href="#readme-top">back to top</a>)</p>
