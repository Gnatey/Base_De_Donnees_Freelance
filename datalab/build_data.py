"""
Construit les fichiers JSON du Data Lab à partir des tables nettoyées.
Usage : python datalab/build_data.py
"""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
CLEAN = ROOT / "01-marche-emploi-data" / "data" / "clean"
OUT = Path(__file__).resolve().parent / "marche-emploi" / "data.json"


def nz(v):
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    return v


def build_marche_emploi():
    o = pd.read_csv(CLEAN / "fact_offers.csv")
    b = pd.read_csv(CLEAN / "bridge_offer_skill.csv")
    r = pd.read_csv(CLEAN / "fact_recommendations.csv")

    skills = (b.groupby(["skill", "skill_family"])["offer_id"].nunique()
              .reset_index().sort_values("offer_id", ascending=False))
    skill_idx = {s: i for i, s in enumerate(skills["skill"])}
    by_offer = b.groupby("offer_id")

    offers = []
    for _, x in o.iterrows():
        sk = by_offer.get_group(x.offer_id) if x.offer_id in by_offer.groups else pd.DataFrame(columns=b.columns)
        offers.append({
            "f": x.job_family, "r": x.region, "d": str(x.department), "c": x.contract_type,
            "s": x.seniority, "y": nz(x.min_years_experience), "rp": x.remote_policy,
            "ct": x.company_type, "src": x.source,
            "sal": nz(x.salary_mid), "smin": nz(x.salary_min), "smax": nz(x.salary_max),
            "k": [skill_idx[s] for s in sk["skill"]],
            "m": [skill_idx[s] for s in sk.loc[sk["requirement"] == "Indispensable", "skill"]],
        })

    # Flux entrant (non filtré par les sélecteurs : c'est l'amont de l'étude)
    triage = r["status"].value_counts().to_dict()
    sources = (r.groupby("source").agg(n=("recommendation_id", "count"),
                                       kept=("status", lambda s: int((s == "accepted").sum())),
                                       senior=("flag_senior", "sum"))
               .reset_index().query("n >= 20").sort_values("n", ascending=False))
    rej = (r[(r["status"] == "rejected") & r["reject_reason"].notna() & (r["reject_reason"] != "")]
           ["reject_reason"].value_counts().reset_index())
    rej.columns = ["reason", "n"]
    received = pd.to_datetime(r["received_at"], utc=True, format="ISO8601")
    collected = pd.to_datetime(o["collected_at"], utc=True, format="ISO8601")

    data = {
        "meta": {
            "n_received": int(len(r)), "n_offers": int(len(o)),
            "n_skills": int(len(skills)),
            "from": min(received.min(), collected.min()).strftime("%Y-%m-%d"),
            "to": max(received.max(), collected.max()).strftime("%Y-%m-%d"),
        },
        "skills": [{"name": s, "family": fam} for s, fam in zip(skills["skill"], skills["skill_family"])],
        "offers": offers,
        "triage": {k: int(v) for k, v in triage.items()},
        "sources": [{"source": s, "n": int(n), "kept": int(k), "senior": int(se)}
                    for s, n, k, se in sources[["source", "n", "kept", "senior"]].itertuples(index=False)],
        "rejects": [{"reason": a, "n": int(n)} for a, n in rej.itertuples(index=False)],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(OUT, f"{OUT.stat().st_size/1024:.0f} Ko", data["meta"], data["triage"])


if __name__ == "__main__":
    build_marche_emploi()
