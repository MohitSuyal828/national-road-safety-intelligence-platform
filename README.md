# 🛣️ National Road Safety Intelligence Platform

<div align="center">

# Road Safety Action Desk

### From road-safety evidence to accountable action.

A decision-support and investigation-management prototype that connects  
**road-safety evidence → investigations → assigned actions → independent verification → closure**

<br>

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel)](https://national-road-safety-intelligence-p.vercel.app)
[![GitHub](https://img.shields.io/badge/Source_Code-GitHub-181717?style=for-the-badge&logo=github)](https://github.com/MohitSuyal828/national-road-safety-intelligence-platform)

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![pandas](https://img.shields.io/badge/pandas-150458?style=flat-square&logo=pandas&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Implementation-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=flat-square&logo=vercel)

</div>

---

## 📌 Overview

The **National Road Safety Intelligence Platform — Road Safety Action Desk** is a web-based academic prototype designed to address the gap between **identifying a concerning pattern in road-safety data** and ensuring that the issue is actually investigated and followed through.

Traditional dashboards can show trends, rankings and unusual values. Our project goes one step further by demonstrating what can happen **after a potentially important pattern has been identified**.

The platform allows a road-safety evidence lead to be converted into a structured investigation, followed by findings, assigned actions, evidence submission, independent verification and controlled closure.

> [!IMPORTANT]
> **An evidence lead is an investigation signal, not proof of causation.**  
> The system deliberately separates observed data from hypotheses and recommendations.

---

## 🔗 Quick Links

| Resource | Link |
|---|---|
| 🌐 **Live Application** | [Open Road Safety Action Desk](https://national-road-safety-intelligence-p.vercel.app) |
| 💻 **Source Code** | [GitHub Repository](https://github.com/MohitSuyal828/national-road-safety-intelligence-platform) |

> [!NOTE]
> The public deployment currently runs in **Demo Mode**. No account is required, and demonstration data is stored locally in the browser.

---

## 🎯 Problem Statement

Publishing road-accident statistics does not automatically ensure that an unusual pattern will be investigated.

A concerning signal may require several stages of follow-up:

```text
Road-Safety Data
       │
       ▼
Concerning Pattern
       │
       ▼
Investigation
       │
       ▼
Findings
       │
       ▼
Assigned Action
       │
       ▼
Completion Evidence
       │
       ▼
Independent Verification
       │
       ▼
Controlled Closure
```

The **Road Safety Action Desk** provides a structured prototype for managing this process.

---

## 🔄 Core Workflow

```mermaid
flowchart LR
    A[Road-Safety Data] --> B[Evidence Lead]
    B --> C[Investigation]
    C --> D[Findings]
    D --> E[Follow-up Actions]
    E --> F[Evidence Submission]
    F --> G[Independent Verification]
    G --> H[Closure]

    G -->|Returned for correction| E
```

### 1️⃣ Evidence Lead

Evidence leads highlight patterns in processed road-safety data that may deserve investigation.

A lead separates:

- **Observed evidence**
- **Possible interpretation / hypothesis**
- **What the available data cannot establish**
- **Recommended follow-up**
- **Confidence**
- **Supporting source information**

### 2️⃣ Investigation

A coordinator can convert an evidence lead into an investigation containing information such as:

- investigation title;
- investigation question;
- reason for investigation;
- responsible owner;
- geographic scope;
- priority;
- priority justification;
- due date;
- status and history.

The original evidence context is retained with the investigation.

### 3️⃣ Findings

Findings record what is discovered during an investigation.

Supported certainty levels include:

```text
Confirmed
Probable
Not yet confirmed
```

This prevents an unverified assumption from automatically being treated as an established finding.

### 4️⃣ Follow-up Actions

Actions can be created and assigned to responsible users with:

- description;
- owner;
- deadline;
- priority;
- status.

### 5️⃣ Evidence Submission

An action owner must provide:

- a meaningful completion summary;
- completion date;
- supporting file/evidence.

Submitting an action moves it into verification.

**Submission ≠ Verification.**

### 6️⃣ Independent Verification

A separate reviewer evaluates the submitted work.

The reviewer can:

- ✅ **Verify** the submission
- ↩️ **Return** it with a written reason

Returned work can be corrected and resubmitted.

Previous submissions remain part of the history.

> [!IMPORTANT]
> The workflow prevents the person who submitted the work from independently verifying their own submission.

### 7️⃣ Closure

For a case to be closed as **Verified Complete**:

- at least one finding must exist;
- actions must exist;
- all live actions must be verified;
- a closing note must be provided.

Other controlled closure paths include:

- **No Action Required**
- **Withdrawn**

A closed investigation can also be reopened with a recorded reason.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 🔍 **Evidence Leads** | Converts processed road-safety patterns into structured investigation signals |
| 📋 **Investigation Management** | Creates and manages cases from evidence leads |
| 🧾 **Findings** | Records findings with supporting basis and certainty |
| 👤 **Action Assignment** | Assigns follow-up work to responsible owners |
| 📎 **Evidence Submission** | Requires completion information and supporting files |
| ✅ **Independent Verification** | Separates task completion from approval |
| ↩️ **Correction Cycle** | Returned submissions can be corrected and resubmitted |
| 🔒 **Controlled Closure** | Business rules determine when cases can be closed |
| 🗺️ **Sites** | Supports location records with optional coordinates |
| 📝 **Field Reports** | Structured field observations using a nine-item checklist |
| 📊 **CSV Export** | Exports investigation and action records |
| 🖨️ **Printable Reports** | Generates printable case records |
| 📜 **History** | Records important workflow changes |

---

## 👥 Demo Roles

The application contains **six fictional demo users** representing five workflow roles.

| Role | Responsibility |
|---|---|
| 👑 **Administrator** | Overall workflow administration and management |
| 📋 **Coordinator** | Creates and manages investigations and actions |
| 🗺️ **Field Inspector** | Registers sites and submits field reports |
| 🛠️ **Action Owner** | Performs assigned actions and submits completion evidence |
| ✅ **Verifier** | Independently reviews submitted work |

Two fictional accounts demonstrate the **Action Owner** role.

> [!WARNING]
> Demo users are not real authenticated users. Role switching exists to demonstrate the workflow in a single browser.

---

## 📊 Data Foundation

The application uses processed road-safety data derived from publicly available Indian road-accident statistics.

### Main documented sources

1. **Ministry of Road Transport and Highways, Government of India**  
   *Road Accidents in India 2024*

2. **Open City Data Portal**  
   Road Accidents in India 2024 dataset

3. **National Commission on Population**  
   *Report of the Technical Group on Population Projections (2019)*

### Processed source files

```text
data/source/
├── findings_catalogue.csv
├── state_year_fact.csv
├── priority_framework_2024.csv
├── priority_parameters.csv
├── validation_table.csv
├── source_registry.csv
└── data_dictionary.csv
```

### Current processed-data summary

| Item | Count |
|---|---:|
| States / Union Territories | **36** |
| Years in state-level series | **2020–2024** |
| State-year records | **180** |
| Findings catalogue | **24** |
| Validation checks | **90** |
| Generated evidence leads | **28** |
| Investigation leads | **21** |
| Context leads | **7** |

---

## 🧠 Evidence-Lead Generation

Evidence leads are generated using:

```text
scripts/build_evidence_leads.py
```

The script uses **Python + pandas** to process the source CSV files and generate JSON consumed by the application.

```mermaid
flowchart LR
    A[Processed CSV Files] --> B[Python + pandas]
    B --> C[build_evidence_leads.py]
    C --> D[Generated JSON]
    D --> E[React Application]
    E --> F[Evidence Leads]
```

The current set contains:

```text
22  Findings-catalogue leads
 5  Highest-screening-tier leads
 1  Additional rule-based Goa lead
──
28  Total evidence leads
```

Of those:

```text
21  Investigation leads
 7  Background/context leads
```

The generation process keeps **numerical observation separate from interpretation** to reduce the risk of presenting a hypothesis as a fact.

---

## 🔎 Example: Nagaland Evidence Lead

One of the project's key examples is the unusual pattern found in the reported Nagaland figures.

| Indicator | 2021 | 2024 | Change |
|---|---:|---:|---:|
| Reported accidents | 746 | 129 | **−82.7%** |
| Reported fatalities | 55 | 62 | **+12.7%** |

The combination is unusual enough to justify further investigation.

However, the application **does not claim that the data proves why this occurred**.

A change in reporting or recording completeness may be worth investigating, but it remains a hypothesis until supporting evidence is obtained.

```text
OBSERVATION ≠ HYPOTHESIS ≠ CONFIRMED CAUSE
```

---

## 🏗️ System Architecture

```mermaid
flowchart TB

    UI["React 19 + TypeScript UI"]

    PERM["Permission Layer<br/>permissions.ts"]

    WF["Workflow Engine<br/>workflow.ts<br/>applyCommand()"]

    REPO["Repository Interface"]

    DEMO["Demo Repository"]
    LS["localStorage<br/>Structured Data"]
    IDB["IndexedDB<br/>Uploaded Files"]

    SUPA["Supabase Repository"]
    PG["PostgreSQL"]
    RLS["Row Level Security / RPC"]
    STORAGE["Private Storage"]

    UI --> PERM
    UI --> WF
    WF --> REPO

    REPO --> DEMO
    DEMO --> LS
    DEMO --> IDB

    REPO --> SUPA
    SUPA --> PG
    SUPA --> RLS
    SUPA --> STORAGE
```

The architecture deliberately separates:

- user interface;
- workflow/business rules;
- permission logic;
- persistence;
- file storage;
- data processing.

---

## ⚙️ Technology Stack

### Frontend

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

### Data Processing

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![pandas](https://img.shields.io/badge/pandas-150458?style=for-the-badge&logo=pandas&logoColor=white)

### Persistence / Backend Path

![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

### Testing & Deployment

![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

---

## ⚙️ Workflow Engine

The main workflow rules are centralised in:

```text
src/lib/workflow.ts
```

The central function is:

```ts
applyCommand(currentData, activeUser, command)
```

Conceptually:

```text
Current Application State
          +
     Active User
          +
       Command
          │
          ▼
    applyCommand()
          │
     ┌────┴────┐
     │         │
   VALID     INVALID
     │         │
     ▼         ▼
 Updated     Reject
  State      Action
```

This keeps important business rules out of individual interface components and makes the workflow easier to unit-test.

---

## 🔐 Permission & Verification Model

Permission logic is handled separately from the interface.

A key principle is:

> **The person who performs and submits work should not independently approve that same work.**

For example:

```mermaid
sequenceDiagram
    participant O as Action Owner
    participant S as System
    participant V as Verifier

    O->>S: Complete assigned action
    O->>S: Submit summary + date + evidence
    S->>S: Status = Submitted for Verification
    V->>S: Review submission

    alt Evidence accepted
        S->>S: Action = Verified
    else Correction required
        V->>S: Return with written reason
        S->>O: Action returned for correction
        O->>S: Correct and resubmit
    end
```

This separation of responsibility is one of the central accountability controls in the project.

---

## 🗺️ Sites & Field Reports

The application also supports field-level follow-up.

Implemented capabilities include:

- site registration;
- optional latitude and longitude;
- coordinate-range validation;
- coordinate verification status;
- structured field reports;
- nine-item field checklist;
- supporting evidence;
- controlled black-spot recording.

> [!NOTE]
> Coordinates are not automatically treated as verified.

A location can only be recorded as a black spot when an **official reference and supporting official document** are provided.

---

## 📤 Reporting & Export

The application supports:

- investigation-register CSV export;
- action-list CSV export;
- spreadsheet-formula injection protection;
- printable investigation/case reports;
- workflow/activity history.

The printable report can include investigation information, findings, actions, submissions, verification decisions, file information and history.

---

## 💾 Demo Mode

The deployed application currently runs in **Demo Mode**.

```mermaid
flowchart LR
    USER[Demo User] --> APP[React Application]
    APP --> DATA[localStorage]
    APP --> FILES[IndexedDB]

    DATA --> STATE[Application Records]
    FILES --> EVIDENCE[Uploaded Evidence]
```

### Demo-mode characteristics

- No account is required.
- Six fictional users are available.
- Users can switch between roles.
- Structured data is stored in `localStorage`.
- Uploaded files are stored in `IndexedDB`.
- Data remains local to the browser.
- Different browsers/devices do not share records.

This mode demonstrates **workflow behaviour**, not production authentication or shared persistence.

---

## 🗄️ Supabase Implementation

The repository contains a Supabase-oriented persistence implementation and SQL migrations.

```text
supabase/
└── migrations/
    ├── 0001_schema.sql
    ├── 0002_security_and_workflow.sql
    └── 0003_storage.sql
```

The implementation includes work related to:

- PostgreSQL tables;
- Row Level Security;
- database functions;
- workflow enforcement;
- private evidence storage;
- Supabase repository integration.

> [!CAUTION]
> The Supabase implementation has been written but has **not been configured and fully verified against a real Supabase project** for the current deployment.
>
> The public Vercel deployment therefore operates in **Demo Mode** and should not be described as having production authentication or operational shared Supabase persistence.

---

## 🧪 Testing

The project contains **44 automated unit tests**.

| Test Area | Tests |
|---|---:|
| Data-related tests | **11** |
| Workflow-related tests | **33** |
| **Total** | **44** |

Coverage includes areas such as:

- source-data consistency;
- evidence-lead wording;
- investigation creation;
- permissions;
- workflow transitions;
- action submission;
- independent verification;
- closure rules;
- validation;
- sites;
- field reports;
- exports.

The repository also contains a **28-step Playwright browser workflow test**.

The submitted project report records:

```text
npm install       → Successful
npm test          → 44 passed, 0 failed
npm run typecheck → Successful
npm run build     → Successful
```

The Playwright browser test exists in the repository but was not executed in the environment used for the submitted project report.

---

## 🚀 Getting Started

### Prerequisites

Use a compatible Node.js version:

```text
Node.js 20.19+
```

or:

```text
Node.js 22.12+
```

### Clone the repository

```bash
git clone https://github.com/MohitSuyal828/national-road-safety-intelligence-platform.git
```

### Enter the project directory

```bash
cd national-road-safety-intelligence-platform
```

### Install dependencies

```bash
npm install
```

### Start the development server

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

No environment variables are required to run the application in **Demo Mode**.

---

## 🧰 Useful Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start development server |
| `npm test` | Run automated unit tests |
| `npm run typecheck` | Run TypeScript checking |
| `npm run build` | Create production build |
| `npm run e2e` | Run Playwright workflow test |
| `npm run leads` | Regenerate evidence-lead data |

For Playwright, Chromium may first need to be installed:

```bash
npx playwright install chromium
```

---

## 📁 Repository Structure

```text
national-road-safety-intelligence-platform/
│
├── data/
│   └── source/                    # Processed road-safety CSV files
│
├── docs/                          # Project/technical documentation
│
├── e2e/
│   └── smoke.mjs                  # Browser workflow test
│
├── scripts/
│   └── build_evidence_leads.py    # Evidence-generation pipeline
│
├── src/
│   ├── components/                # Reusable React components
│   ├── data/                      # Generated application data
│   ├── lib/                       # Workflow, permissions & utilities
│   ├── pages/                     # Application pages
│   ├── repo/                      # Persistence implementations
│   ├── store/                     # Application state
│   └── test/                      # Automated tests
│
├── supabase/
│   └── migrations/                # Schema, security & storage SQL
│
├── .env.example
├── CHANGELOG.md
├── README.md
├── package.json
├── tsconfig.json
├── vercel.json
└── vite.config.ts
```

---

## ⚠️ Current Limitations

The current version is a **working academic prototype**, not a production government platform.

| Limitation | Current Status |
|---|---|
| Real authentication | ❌ Not active in demo deployment |
| Shared multi-user persistence | ❌ Demo data is browser-local |
| Operational Supabase backend | ⚠️ Implemented but not fully configured/verified |
| Government-system integration | ❌ None |
| Notifications/reminders | ❌ Not implemented |
| Real-time accident data | ❌ Not used |
| Real organisational pilot | ❌ Not yet conducted |
| Automatic evidence-content verification | ❌ Not implemented |

Additional limitations include:

- demonstration investigations are fictional;
- file validation checks restrictions such as type and size but does not prove the contents are genuine;
- underlying data is mainly annual and state-level;
- all source values were not independently reconciled against the original government publication;
- the current verified-completion rule requires a finding but does not require that finding to have `Confirmed` certainty.

---

## 🚫 What This Project Is Not

The Road Safety Action Desk is **not**:

- ❌ a live accident tracker;
- ❌ an accident-prediction model;
- ❌ a machine-learning crash forecasting system;
- ❌ a police dispatch platform;
- ❌ an emergency-response system;
- ❌ an official government platform;
- ❌ a replacement for government road-safety databases;
- ❌ directly connected to eDAR, iRAD, MoRTH or another official system;
- ❌ a system that independently proves why accidents occur.

It is a **decision-support and accountability prototype** for managing follow-up after a concerning data pattern has already been identified.

---

## 🔮 Future Scope

Potential next steps include:

- [ ] Configure and validate the Supabase backend
- [ ] Introduce production authentication
- [ ] Enable shared multi-user persistence
- [ ] Add notifications and deadline reminders
- [ ] Strengthen investigation-closure rules
- [ ] Expand geographical and road-level data
- [ ] Improve field-data collection
- [ ] Strengthen independent verification controls
- [ ] Conduct pilot testing with a real road-safety team
- [ ] Explore official-system integration where permitted and technically feasible

---

## 🎓 Academic Context

This project was developed as a **B.Tech Computer Science & Engineering group project** at the **School of Computer Science, UPES**.

### Project Team

| Name | SAP ID |
|---|---:|
| **Mohit Suyal** | 590017212 |
| **Aryan Mishra** | 590013495 |
| **Devansh Garg** | 590015177 |
| **Divyansh Sharma** | 590014795 |

### Project Guide

**Dr. Piyush Bagla**  
**Cluster Head — Data Science**  
School of Computer Science, UPES

---

## 📚 References

1. **Ministry of Road Transport and Highways, Government of India** — *Road Accidents in India 2024*
2. **Open City** — *Road Accidents in India 2024* dataset
3. **National Commission on Population** — *Report of the Technical Group on Population Projections (2019)*

---

## 🛡️ Responsible Interpretation

Road-safety statistics can identify patterns worth investigating, but aggregate statistics alone cannot establish causation.

The project therefore follows the principle:

```text
Observed Pattern
      ≠
Confirmed Cause
```

Evidence leads explicitly distinguish **what the data shows**, **what might explain it**, and **what the available evidence cannot establish**.

---

<div align="center">

## From road-safety evidence to accountable action.

**National Road Safety Intelligence Platform**  
**Road Safety Action Desk**

[🌐 Live Demo](https://national-road-safety-intelligence-p.vercel.app) •
[💻 Source Code](https://github.com/MohitSuyal828/national-road-safety-intelligence-platform)

<br>

*Academic demonstration project — School of Computer Science, UPES — 2026*

</div>
