# Periapsis — Agent Briefing

> This document is optimized for agent consumption. It is a curated extract, not a comprehensive reference. Links point to the full design docs for each topic.

---

## What This System Is

Periapsis is an AI-native airline operations platform for Part 121 carriers. One human operator manages day-of-operations by directing a team of specialized AI agents. It is a **full operations management system** — real flight data, crew records, aircraft state, operational workflows — with AI agents embedded as first-class actors. It is not a chatbot layer on top of existing software.

The four core modules in v1 are **Flight Dispatch**, **Crew Scheduling**, **Maintenance Control**, and **Ops Coordination**. Flight Scheduling, Aircraft Routing, Training & Records, HR & Workforce, and a Crew Portal are planned for later releases.

---

## Module Map

| Module | Responsibility |
|---|---|
| Flight Dispatch | Flight release (OFP), flight watch, redispatch |
| Crew Scheduling | Crew pairing, rostering, reserve, FRMS, IRROPS recovery |
| Maintenance Control | Airworthiness, MEL deferrals, AOG control, technical releases |
| Ops Coordination | Gate operations, turn monitoring, EDCT management, disruption cascades |

Each module owns its data and communicates with others through the **NATS JetStream event bus**. No direct service-to-service calls for operational state.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Module services | Python / FastAPI |
| High-throughput ingest & event consumers | Go |
| Event bus | NATS JetStream |
| Operational DB | PostgreSQL (serializable isolation for release/assignment writes) |
| Time-series store | TimescaleDB (OOOI events, duty telemetry, agent action log) |
| Document store | PostgreSQL JSONB (NOTAMs, OFPs, weather, TFRs, agent messages) |
| Cache | Redis (flight state, crew duty state, aircraft status, active NOTAMs) |
| Optimization (MIP) | IBM CPLEX / Gurobi + custom Python column generation framework |
| Optimization (CP) | Google OR-Tools CP-SAT |
| ML training | PyTorch, TensorFlow, LightGBM |
| ML serving | TensorFlow Serving, FastAPI |
| ML lifecycle | MLflow |
| Batch orchestration | Apache Airflow |
| Frontend | React + TypeScript, AG Grid Enterprise, WebSockets |
| Auth | OAuth 2.0 + JWT (RS256); agents use Client Credentials flow |
| Infra | Docker, Kubernetes, AWS (primary), Azure (DR) |

---

## Agent Roles & Permissions

| Agent | Domain | Write Access | v1? |
|---|---|---|---|
| Dispatcher | Flight release & monitoring | Flight status, release, fuel load | ✅ |
| Crew Scheduler | Crew legality & assignment | Crew assignments, pairing adjustments | ✅ |
| Flight Planner | Route & fuel planning | Flight plans, fuel loads, alternates | ✅ |
| Ops Coordinator | Ground ops & IRROPS | Gate assignments, delay codes, ground service flags | ✅ |
| MCC Agent | Aircraft airworthiness, MEL, AOG | **Advisory only — no write authority** | ✅ |
| NOTAM Analyst | Airspace & restriction parsing | NOTAM priority flags, alerts | ✅ |
| Safety Officer | Safety reporting & compliance | ASAP/ASRS drafts, safety flags | 🔜 post-v1 |

**Authority model — three tiers, operator-configured per agent:**
- **Advisory** — agent surfaces info and recommendations; no data written (default)
- **Agentic** — agent proposes an action; human approves before any write occurs
- **Autonomous** — agent acts within operator-defined parameters; every action logged and reversible

**DAL enforcement:** Agent tokens carry `type: agent`. Agents cannot transition a flight to `RELEASED` or an aircraft to `SERVICEABLE` without a human confirmation event in the audit log within the last 5 minutes, regardless of authority mode.

**Scope enforcement is at the data layer, not by convention.** A Crew Scheduler token cannot write flight releases. A Dispatcher token cannot modify crew pairings.

---

## Key Architectural Constraints

These are invariants — never design around them:

1. **Agents read and write the same data store as humans.** No shadow copies, no simplified representations.
2. **All state changes are event-sourced.** Operational records are never overwritten; amendments create new records. Current state is derived from event history.
3. **No flight can be released against an aircraft with an active AOG** or an expired MEL/ADD item.
4. **No flight can be released while a `CREW_LEGAL_LIMIT_BREACH` or `CREW_QUALIFICATION_EXPIRED` event is unresolved** for any assigned crew member.
5. **Every agent action is written to an immutable audit log** with timestamp, agent ID, action type, entities affected, and rationale.
6. **Dispatch release writes use optimistic concurrency** (`release_version` compare-and-swap) within a SERIALIZABLE transaction. A version mismatch returns 409 Conflict.
7. **The constraint engine validates all operational decisions** (dispatch releases, crew assignments) before commitment. FAR 117, EASA FTL, and CARs 705 rule sets are pluggable configurations, not hard-coded.

---

## Flight State Machine (summary)

`SCHEDULED → FILED → RELEASED → DELAYED → DEPARTED → AIRBORNE → LANDED → ARRIVED`
Branches: any non-terminal state → `CANCELLED`; `AIRBORNE` at non-destination → `DIVERTED`

Every transition publishes `FLIGHT_STATE_CHANGED` to the event bus.

---

## Key Terminology

| Term | Meaning |
|---|---|
| OFP | Operational Flight Plan — the dispatch release document |
| OOOI | Out / Off / On / In — the four ACARS flight events |
| IRROPS | Irregular Operations — any deviation from planned schedule |
| MEL | Minimum Equipment List — authorizes flight with specified items inoperative |
| ADD | Acceptable Deferred Defect (CARs) — an active MEL deferral |
| AOG | Aircraft on Ground — aircraft blocked from dispatch, no available MEL deferral |
| ETR | Estimated Time to Release — MCC's recovery estimate for an AOG aircraft |
| FDP | Flight Duty Period — crew duty window, subject to FAR 117 / EASA FTL / CARs 700 limits |
| WOCL | Window of Circadian Low — 02:00–05:59 local; highest fatigue risk window |
| Pairing | Multi-day crew duty sequence, base-to-base |
| EDCT | Expected Departure Clearance Time — ATC slot time issued during GDP/GS programs |
| MCC | Maintenance Control Centre — authoritative source on aircraft airworthiness |
| Technical Release / CRS | Formal certification that an aircraft is airworthy post-maintenance |

---

## Documentation Map

| Topic | Document |
|---|---|
| Product rationale | `00 Overview/Product Vision.md` |
| Platform one-pager | `00 Overview/Platform Summary.md` |
| Full terminology | `00 Overview/Terminology.md` |
| Architecture principles | `01 Architecture/Design Principles.md` |
| Service topology | `01 Architecture/Service Map.md` |
| Event flows & state machine | `01 Architecture/Event Flow.md` |
| Tech stack with rationale | `01 Architecture/Tech Stack.md` |
| Flight Dispatch module | `02 Modules/Flight Dispatch/Flight Dispatch Guide.md` |
| Crew Scheduling module | `02 Modules/Crew Scheduling/Crew Scheduling Guide.md` |
| Maintenance Control module | `02 Modules/Maintenance Control/Maintenance Control Guide.md` |
| Ops Coordination module | `02 Modules/Ops Coordination/Ops Coordination Guide.md` |
| Database design & DAL | `03 Data/Storage/Database Design.md` |
| Core schemas | `03 Data/Schemas/` (Flight, Crew, Aircraft, Station, Airspace, Pairing) |
| Auth & JWT schema | `04 APIs/Authentication.md` |
| Internal API & event catalog | `04 APIs/Internal APIs.md` |
| External integrations | `04 APIs/External APIs.md` |
| Agent roles & authority model | `08 AI/Agent Architecture.md` |
| Business rules overview | `05 Business Rules/Business Rules Overview.md` |
| Cross-module constraints | `05 Business Rules/Cross-Module Constraint Interactions.md` |
| Key decisions log | `90 Decisions/` |
