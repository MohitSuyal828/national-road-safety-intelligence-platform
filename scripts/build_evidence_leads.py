#!/usr/bin/env python3
"""
Builds src/data/evidenceLeads.generated.json from the validated processed files copied
out of road_safety_platform_mvp_v3_2.zip (see data/source/SHA256SUMS.txt).

Separation of concerns (this is the core evidence-integrity rule of the product):
  * OBSERVED       -> copied or computed from the CSVs by this script. Never typed by hand.
  * INTERPRETATION -> short authored text in INTERPRETATION below. Always phrased as a hypothesis.
  * RECOMMENDATION -> authored verification step. Never a conclusion.

Nothing here modifies the original analysis. It only reads the CSVs.
"""
import json
import math
import pathlib
import hashlib
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "source"
OUT = ROOT / "src" / "data"
OUT.mkdir(parents=True, exist_ok=True)

findings = pd.read_csv(SRC / "findings_catalogue.csv").set_index("Finding_ID")
state = pd.read_csv(SRC / "state_year_fact.csv")
prio = pd.read_csv(SRC / "priority_framework_2024.csv")
registry = pd.read_csv(SRC / "source_registry.csv")
validation = pd.read_csv(SRC / "validation_table.csv").set_index("Check ID")


def clean(v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None
    return v


def fmt(n):
    return f"{int(round(n)):,}"


# ---------------------------------------------------------------- source registry lookup
def reg(keyword):
    row = registry[registry["file"].str.contains(keyword, regex=False)].iloc[0]
    return {
        "file": row["file"],
        "reportTable": row["corresponding_report_table"],
        "provenance": row["provenance_status"],
        "catalogueUrl": clean(row["catalogue_page_url"]),
        "hashConfirmed": bool(row["byte_identical_to_catalogue_copy"]) if pd.notna(row["byte_identical_to_catalogue_copy"]) else None,
    }


SOURCES = {
    "states": [reg("states-road-accidents"), reg("states-fatalities")],
    "population": [reg("Population_Projection")],
    "collision": [reg("type-of-collision")],
    "violation": [reg("type-of-violation")],
    "device": [reg("safety-device")],
    "cities": [reg("cities-accidents")],
}

# finding -> (source group(s), validation check IDs to display, category, kind, state(optional))
MAP = {
    "F01": (["states"], ["V013", "V017"], "National context", "context", None),
    "F02": (["states"], ["V010", "V017"], "National context", "context", None),
    "F03": (["states", "population"], ["V026", "V088"], "National context", "context", None),
    "F04": (["states"], ["V017"], "State patterns", "context", None),
    "F05": (["states", "population"], ["V018", "V026"], "State patterns", "investigate", None),
    "F06": (["states"], ["V023", "V018"], "Reporting consistency", "investigate", None),
    "F07": (["states"], ["V025", "V017"], "State patterns", "investigate", None),
    "F08": (["states"], ["V039"], "State patterns", "investigate", None),
    "F09": (["states"], ["V010", "V023", "V018"], "Reporting consistency", "investigate", "Nagaland"),
    "F10": (["collision"], ["V066"], "Collision & behaviour", "investigate", None),
    "F11": (["collision"], ["V066"], "Collision & behaviour", "investigate", None),
    "F12": (["collision"], ["V066"], "Collision & behaviour", "investigate", None),
    "F13": (["violation"], ["V067"], "Collision & behaviour", "investigate", None),
    "F14": (["violation"], ["V067"], "Collision & behaviour", "investigate", None),
    "F15": (["device"], ["V070", "V071", "V090"], "Safety devices", "investigate", None),
    "F16": (["device"], ["V070", "V090"], "Safety devices", "context", None),
    "F17": (["cities"], ["V038", "V040"], "Cities", "investigate", None),
    "F18": (["cities"], ["V038"], "Cities", "investigate", None),
    "F19": (["cities", "states"], ["V038", "V040"], "Cities", "context", None),
    "F20": (["states", "collision", "violation"], ["V010", "V017"], "National context", "context", None),
    "F21": (["states", "population"], ["V026"], "Screening results", "investigate", None),
    "F22": (["states", "population"], ["V026"], "Screening results", "investigate", None),
}
# F23's evidence value is the literal string "none" (no units) so no lead is generated for it.

# ------------------------------------------------------------------ authored interpretation
# (why it deserves examination, what it cannot establish is taken from the catalogue 'Caveat',
#  verification question, recommended next step)
AUTHORED = {
    "F01": ("Reported deaths rise in every year of the series. This is national context for any state-level work, not a finding to act on by itself.",
            "Which states account for the growth, and is any of it explained by changes in reporting coverage?",
            "Use as framing only. Open state-level leads before creating a case."),
    "F02": ("Reported accidents and deaths grow at different rates. Accident counts depend on state registration practice, so the gap may say more about recording than about safety.",
            "Is the difference between accident growth and death growth consistent across states, or driven by a few?",
            "Context only. See the reporting-consistency leads for states that deserve a case."),
    "F03": ("A per-capita death rate is a population-level indicator that allows comparison across years. It is not a measure of risk per kilometre travelled.",
            "Does the denominator used here match the one used in the programme's own reporting?",
            "Cite with the denominator caveat whenever the rate is quoted."),
    "F04": ("Absolute deaths concentrate in a few large states. This tells a programme where numbers are largest, not where an individual is at greatest risk.",
            "Is the programme's field capacity aligned with where recorded deaths are concentrated?",
            "Context for resource planning. Pair with per-capita leads."),
    "F05": ("A state can look very different in raw counts and in per-capita terms. Using only one view may point a programme at the wrong place.",
            "For states in one list but not the other, what explains the difference: population, road network, or recording?",
            "Always review raw and per-capita views together before choosing where to investigate."),
    "F06": ("The reported deaths-per-100-accidents ratio varies about twelve-fold between states. A spread this wide is more consistent with different recording thresholds than with true differences in lethality, but the data cannot confirm that.",
            "What are the criteria each state uses to register a non-fatal accident, and have they changed?",
            "Request the state recording protocol from the lowest- and highest-ratio states and compare them."),
    "F07": ("These states add the most deaths in absolute terms, so they shape the national trend. Small-state percentages are noisy and 2020 is a pandemic-depressed base.",
            "Is the increase in these states consistent with changes in vehicle registrations, road length or reporting coverage?",
            "Decide whether a state-level case is warranted after reviewing the caveat on the 2020 base."),
    "F08": ("These states show the fastest recent growth among states with a meaningful base. A two-year change is a prompt to look, not a trend.",
            "Is the 2022 to 2024 increase present across districts, or concentrated in a few?",
            "Request district-level counts from the state transport research wing for 2022 to 2024."),
    "F09": ("Reported accidents fall sharply while reported deaths do not. A drop that large with no matching drop in deaths is more consistent with a change in recording or completeness than with a real safety change, but this is unverified.",
            "Did Nagaland's reporting coverage, classification or recording practice change between 2021 and 2024?",
            "Ask the state's reporting authority for its recording procedure and any change in format, coverage or software between 2021 and 2024."),
    "F10": ("Rear-end collisions are the largest recorded category. 'Others' is also large and undefined, so the ranking depends on how crashes are classified.",
            "How are collision types assigned, and is the 'Others' category being used as a default?",
            "Request the collision-type coding guidance before using this to set field priorities."),
    "F11": ("Hit-and-run records show the highest deaths per accident. Non-fatal hit-and-run cases may be under-recorded, which would inflate the ratio.",
            "How complete is recording of non-fatal hit-and-run cases compared with fatal ones?",
            "Review hit-and-run recording completeness with police data owners."),
    "F12": ("Some categories rose and others fell between 2023 and 2024. A one-year change in one category may be a classification effect.",
            "Did the collision-type classification or form change between 2023 and 2024?",
            "Check the reporting-format notes for 2024 before reading this as a behavioural change."),
    "F13": ("Over-speeding is recorded in about seven of ten accidents. With one violation per accident, this may reflect a default coding convention rather than the cause.",
            "How is the primary violation chosen when several could apply?",
            "Review the violation coding instructions. Do not describe this as the cause of deaths."),
    "F14": ("These categories are small and falling in recorded counts. Impairment and phone use are hard to establish after a crash, so detection may explain the fall.",
            "How is drunk driving or phone use established after a crash, and has that changed?",
            "Treat as a detection-bias flag and not as evidence that the behaviours are rare."),
    "F15": ("Recorded deaths without a helmet or seat belt are a large share of recorded deaths. The cross-table reconciliation of these totals is unresolved, so the scale is indicative only.",
            "Which published tables should these national totals reconcile to, and why do ministerial figures differ?",
            "Resolve the discrepancy with the data owner before quoting these figures externally."),
    "F16": ("Driver and passenger shares among recorded no-device deaths. Description only.",
            "Are driver and passenger roles defined consistently across tables?",
            "Descriptive only. Resolve F15 first."),
    "F17": ("These cities lead the 50-city list on recorded counts. Counts scale with population and city boundaries, and no city population is available here.",
            "Are city boundaries (municipal or urban agglomeration) consistent across cities?",
            "Use as an attention list only. Obtain city boundaries and populations before comparing."),
    "F18": ("Death-per-accident ratios differ widely between cities, mirroring the state-level pattern. This points at recording differences.",
            "Do the cities at each extreme use different thresholds for registering non-fatal accidents?",
            "Treat as a data-consistency flag and ask city police units about recording practice."),
    "F19": ("The 50 listed cities hold a larger share of accidents than of deaths. Cities are also inside state totals, so the comparison mixes jurisdictions.",
            "Does urban recording of non-fatal accidents differ from rural recording?",
            "Context only. Do not use the city list to represent urban India."),
    "F20": ("National totals agree across the state, collision and violation files. This supports internal consistency of the baseline but is not independent verification against the primary source.",
            "Can the supplied totals be confirmed against the primary government publication?",
            "Context. Confirm against the primary publication before external publication."),
    "F21": ("Five states are in the top quartile on at least three of four dimensions. The tiers come from analyst-chosen thresholds, and only one state keeps the same tier under every alternative setting.",
            "Do local sources confirm that these states warrant closer review, independent of the screening rule?",
            "Use as a candidate list. Create state-level investigations that start with data verification."),
    "F22": ("A weighted score orders states for review. The order shifts with the weights and some states are unstable.",
            "Does the order hold if the weights change, and are the unstable states worth reviewing anyway?",
            "Use the order only to decide where to look first. It is not a risk ranking."),
}

# ---------------------------------------------------------------------------------- build
SERIES_YEARS = [2020, 2021, 2022, 2023, 2024]


def series_for(name):
    rows = state[state["state_ut_standardized"] == name].sort_values("year")
    out = []
    for _, r in rows.iterrows():
        out.append({
            "year": int(r["year"]),
            "accidents": None if pd.isna(r["reported_accidents"]) else int(r["reported_accidents"]),
            "deaths": None if pd.isna(r["reported_fatalities"]) else int(r["reported_fatalities"]),
        })
    return out


def check_rows(ids):
    out = []
    for i in ids:
        r = validation.loc[i]
        out.append({"id": i, "check": r["Check"], "result": r["Result"], "status": r["Status"]})
    return out


def confidence_summary(text):
    t = str(text)
    return t


leads = []
for fid, (groups, checks, category, kind, st) in MAP.items():
    f = findings.loc[fid]
    why, question, rec = AUTHORED[fid]
    src = [s for g in groups for s in SOURCES[g]]
    lead = {
        "id": f"EL-{fid}",
        "origin": "findings_catalogue.csv",
        "findingId": fid,
        "derived": False,
        "category": category,
        "kind": kind,
        "title": f["Finding"],
        "geography": f["Geography"],
        "state": st,
        "period": str(f["Period"]),
        "observed": {
            "evidence": f["Evidence"],
            "calculation": f["Calculation"],
            "series": series_for(st) if st else None,
        },
        "interpretation": why,
        "confidence": {"label": f["Confidence"], "checks": check_rows(checks)},
        "sources": src,
        "cannotEstablish": f["Caveat"],
        "verificationQuestion": question,
        "recommendation": rec,
        "decisionUse": f["Possible_Decision_Use"],
        "featured": fid == "F09",
    }
    leads.append(lead)

# ------------------------------------------------------- derived lead set 1: screening Tier 1 states
tier1 = prio[prio["screening_tier_rule_based"].str.startswith("Tier 1")].sort_values("screening_rank_base")
for _, r in tier1.iterrows():
    name = r["state_ut_standardized"]
    ser = series_for(name)
    stable = "keeps the same tier under every alternative setting" if r["sens_n_distinct_tiers_across_settings"] == 1 else f"changes tier under alternative settings ({int(r['sens_n_distinct_tiers_across_settings'])} different tiers across settings)"
    leads.append({
        "id": f"EL-T1-{name.upper().replace(' ', '-').replace('&', 'AND')}",
        "origin": "priority_framework_2024.csv",
        "findingId": None,
        "derived": True,
        "category": "Screening results",
        "kind": "investigate",
        "title": f"{name} is a rule-based Tier 1 screening unit for 2024",
        "geography": name,
        "state": name,
        "period": "2024 (change 2022 to 2024)",
        "observed": {
            "evidence": (f"Reported deaths {fmt(r['reported_fatalities'])}; reported accidents {fmt(r['reported_accidents'])}; "
                         f"{r['deaths_per_100000_population']:.1f} deaths per 100,000 projected residents; "
                         f"change in deaths 2022 to 2024 {r['chg_pct_base_to_ref']:+.1f}%; "
                         f"top quartile on {int(r['rule_hits_of_4'])} of 4 dimensions; screening rank {int(r['screening_rank_base'])} of 36"),
            "calculation": "Rule-based tiering from config/priority_config.json in the source project (top quartile on 3 or more of 4 dimensions)",
            "series": ser,
        },
        "interpretation": f"This state meets the screening rule for closer review. Its tier {stable}. The screening rule is an analyst choice, not a measurement of danger.",
        "confidence": {"label": f"Data confidence flag: {r['data_confidence']}; rank stability: {r['stability']}",
                       "checks": check_rows(["V026", "V018"])},
        "sources": SOURCES["states"] + SOURCES["population"],
        "cannotEstablish": "This is a screening aid for deciding where to look. It does not predict future deaths, does not measure how dangerous roads are, and cannot identify locations or causes. Weights and thresholds are analyst choices.",
        "verificationQuestion": f"Do state and district records for {name} confirm the pattern, and where within the state are the recorded deaths concentrated?",
        "recommendation": f"Request district-wise deaths for {name} from the state road-safety authority and review them before choosing sites.",
        "decisionUse": "Candidate list for deeper investigation",
        "featured": False,
    })

# ---------------------------------------- derived lead set 2: accidents fall while deaths rise (rule-based)
# Rule (documented in the lead): reported accidents fall by >= 5% and reported deaths rise by >= 10%
# between 2021 and 2024, deaths base >= 50. Nagaland is already covered by catalogue finding F09.
A = state.pivot(index="state_ut_standardized", columns="year", values="reported_accidents")
D = state.pivot(index="state_ut_standardized", columns="year", values="reported_fatalities")
for name in A.index:
    if name in ("Nagaland",):
        continue
    a21, a24, d21, d24 = A.loc[name, 2021], A.loc[name, 2024], D.loc[name, 2021], D.loc[name, 2024]
    if any(pd.isna(x) for x in (a21, a24, d21, d24)) or d21 < 50 or a21 == 0:
        continue
    ap, dp = (a24 / a21 - 1) * 100, (d24 / d21 - 1) * 100
    if ap <= -5 and dp >= 10:
        leads.append({
            "id": f"EL-DIV-{name.upper().replace(' ', '-').replace('&', 'AND')}",
            "origin": "state_year_fact.csv",
            "findingId": None,
            "derived": True,
            "category": "Reporting consistency",
            "kind": "investigate",
            "title": f"{name}: reported accidents fell {abs(ap):.1f}% while reported deaths rose {dp:.1f}% (2021 to 2024)",
            "geography": name,
            "state": name,
            "period": "2021-2024",
            "observed": {
                "evidence": f"Accidents {fmt(a21)} (2021) to {fmt(a24)} (2024); deaths {fmt(d21)} to {fmt(d24)}",
                "calculation": f"Accidents: ({fmt(a24)}/{fmt(a21)}-1)*100 = {ap:.1f}%. Deaths: ({fmt(d24)}/{fmt(d21)}-1)*100 = {dp:.1f}%. Selection rule: accidents down by 5% or more, deaths up by 10% or more, 2021 deaths at least 50.",
                "series": series_for(name),
            },
            "interpretation": "Accidents and deaths moved in opposite directions. This can happen for several reasons and the data cannot say which applies.",
            "confidence": {"label": "High (observed counts); the reason is not known", "checks": check_rows(["V010", "V017", "V018"])},
            "sources": SOURCES["states"],
            "cannotEstablish": "Cannot show why the two series diverge. Smaller states have volatile counts. Accident counts are not comparable across states.",
            "verificationQuestion": f"Did recording coverage, classification or practice change in {name} between 2021 and 2024?",
            "recommendation": f"Ask the reporting authority in {name} whether recording procedures changed in this period.",
            "decisionUse": "Candidate for provenance review",
            "featured": False,
        })

# order: featured first, investigate before context, then by id
leads.sort(key=lambda l: (not l["featured"], l["kind"] != "investigate", l["category"], l["id"]))

(OUT / "evidenceLeads.generated.json").write_text(json.dumps(leads, indent=1, ensure_ascii=False))

# ----------------------------------------------------------------------- dataset provenance block
sha = {}
for line in (SRC / "SHA256SUMS.txt").read_text().splitlines():
    h, n = line.split()
    sha[n] = h
meta = {
    "package": "road_safety_platform_mvp_v3_2.zip",
    "filesUsed": sorted(sha.keys()),
    "sha256": sha,
    "validationSummary": validation["Status"].value_counts().to_dict(),
    "leadCount": len(leads),
    "leadCountByOrigin": pd.Series([l["origin"] for l in leads]).value_counts().to_dict(),
    "notes": [
        "All figures are reported counts from the supplied MoRTH-derived open-data files, as validated in the source project.",
        "Sources are catalogue-attributed and hash-confirmed. They have NOT been independently verified at the primary government source.",
        "Population denominators are 2019-vintage projections, not census counts.",
    ],
}
(OUT / "sourceMeta.generated.json").write_text(json.dumps(meta, indent=1))
print(f"wrote {len(leads)} leads:", meta["leadCountByOrigin"])

# =====================================================================================================
# State & national indicators (for the "State indicators" view). Observed values only: copied or
# arithmetically derived from state_year_fact.csv / priority_framework_2024.csv. No interpretation.
# =====================================================================================================
def num(v):
    return None if pd.isna(v) else float(v)

years = sorted(int(y) for y in state["year"].unique())
pf = prio.set_index("state_ut_standardized")
states_out = []
for name, g in state.groupby("state_ut_standardized"):
    g = g.sort_values("year")
    ser = []
    for _, r in g.iterrows():
        ser.append({
            "year": int(r["year"]),
            "accidents": None if pd.isna(r["reported_accidents"]) else int(r["reported_accidents"]),
            "deaths": None if pd.isna(r["reported_fatalities"]) else int(r["reported_fatalities"]),
            "deathsPer100k": None if pd.isna(r["deaths_per_100000_population"]) else round(float(r["deaths_per_100000_population"]), 2),
            "deathsPer100Accidents": None if pd.isna(r["reported_fatalities_per_100_reported_accidents"]) else round(float(r["reported_fatalities_per_100_reported_accidents"]), 2),
            "note": clean(r["comparability_notes"]),
        })
    by = {p["year"]: p for p in ser}

    def chg(key, a, b):
        x, y = by.get(a, {}).get(key), by.get(b, {}).get(key)
        return None if x in (None, 0) or y is None else round((y / x - 1) * 100, 1)

    row = {
        "name": name, "series": ser,
        "chgAccidents2021to2024": chg("accidents", 2021, 2024),
        "chgDeaths2021to2024": chg("deaths", 2021, 2024),
        "tier": None, "rank": None, "confidence": None, "stability": None,
    }
    if name in pf.index:
        p = pf.loc[name]
        row.update({"tier": str(p["screening_tier_rule_based"]), "rank": int(p["screening_rank_base"]),
                    "confidence": str(p["data_confidence"]), "stability": str(p["stability"])})
    states_out.append(row)

national = []
for y in years:
    g = state[state["year"] == y]
    national.append({"year": y, "accidents": int(g["reported_accidents"].sum()), "deaths": int(g["reported_fatalities"].sum()),
                     "statesReporting": int(g["reported_accidents"].notna().sum())})

(OUT / "stateIndicators.generated.json").write_text(json.dumps({
    "years": years, "national": national, "states": sorted(states_out, key=lambda r: r["name"]),
    "sourceFiles": ["state_year_fact.csv", "priority_framework_2024.csv"],
    "notes": [
        "National totals are the sum of the state/UT rows in state_year_fact.csv.",
        "Per-100,000 rates use population estimates carried in the source file (2019-vintage projections, not census counts).",
        "Reported accidents depend on each state's registration practice and are not comparable across states.",
        "Screening tier and rank come from priority_framework_2024.csv and are a screening aid, not a risk ranking.",
    ],
}, indent=1))
print(f"wrote stateIndicators: {len(states_out)} states, years {years}")
