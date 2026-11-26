#!/usr/bin/env python3
"""Turn Backblaze daily drive-stats CSVs into LastSpin's compact fleet.json.

Usage:
  python pipeline/build_dataset.py --input ./pipeline/raw --out public/data/fleet.json
Options:
  --horizon 30     label a snapshot 1 if the drive fails within this many days
  --sample 1.0     keep this fraction of HEALTHY snapshots (all failing ones are always kept)

One snapshot per drive is taken on the first file of each month. Pure standard library, streams files.
"""
import argparse, csv, glob, json, os, random
from datetime import date

COLUMNS = ["id", "model", "period", "hours", "s5", "s187", "s188", "s197", "s198", "d197", "temp", "y"]

def num(v):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return 0

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--out", default="public/data/fleet.json")
    ap.add_argument("--horizon", type=int, default=30)
    ap.add_argument("--sample", type=float, default=1.0)
    a = ap.parse_args()
    files = sorted(glob.glob(os.path.join(a.input, "**", "*.csv"), recursive=True))
    if not files:
        raise SystemExit(f"No CSV files found under {a.input}")
    random.seed(7)
    fail_date, prev197, snaps, seen_months = {}, {}, [], set()
    for path in files:
        first_in_month = None
        with open(path, newline="", encoding="utf-8", errors="replace") as fh:
            for r in csv.DictReader(fh):
                d = date.fromisoformat(r["date"])
                if first_in_month is None:
                    first_in_month = (d.year, d.month) not in seen_months
                    if first_in_month:
                        seen_months.add((d.year, d.month))
                sn = r["serial_number"]
                if num(r.get("failure")) == 1 and sn not in fail_date:
                    fail_date[sn] = d
                if not first_in_month:
                    continue
                s197 = num(r.get("smart_197_raw"))
                d197 = max(0, s197 - prev197.get(sn, s197))
                prev197[sn] = s197
                temp = num(r.get("smart_194_raw"))
                temp = temp & 0xFF if temp > 100 else temp
                snaps.append((sn, r["model"], d, num(r.get("smart_9_raw")), num(r.get("smart_5_raw")), num(r.get("smart_187_raw")),
                              num(r.get("smart_188_raw")), s197, num(r.get("smart_198_raw")), d197, temp))
    rows, periods, models = [], set(), set()
    for sn, model, d, *rest in snaps:
        fd = fail_date.get(sn)
        y = 1 if fd is not None and 0 <= (fd - d).days <= a.horizon else 0
        if not y and a.sample < 1.0 and random.random() > a.sample:
            continue
        period = f"{d.year}Q{(d.month - 1) // 3 + 1}"
        periods.add(period); models.add(model)
        rows.append([sn, model, period, *rest, y])
    out = {"meta": {"name": f"Backblaze drive stats ({len(files)} daily files)", "synthetic": False, "horizonDays": a.horizon,
                    "healthySample": a.sample, "periods": sorted(periods), "models": sorted(models)}, "columns": COLUMNS, "rows": rows}
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    with open(a.out, "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    print(f"wrote {a.out}: {len(rows)} snapshots, {sum(r[-1] for r in rows)} failures, periods {sorted(periods)}")

if __name__ == "__main__":
    main()
