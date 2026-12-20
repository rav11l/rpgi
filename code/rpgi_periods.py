# -*- coding: utf-8 -*-
"""Live RPGI series for the DEL website, derived from the original Rosstat books.

Do not alter the published v0.1.0 H1 series or frozen working-paper datasets.
For each market/year use the edition with the greatest published quarter
coverage, then apply the existing edition ranking. H1, M9 and individual
quarters use the ratio of mean prices over the same periods; a centre is
included only if every requested price is numeric and positive on both markets.
"""
import csv
import glob
import os
import re
import statistics as st
from collections import defaultdict
from rosstat_parse import parse, edition_rank

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data")
SRC = os.path.join(DATA, "sources", "rosstat")
OUT = os.path.join(DATA, "rpgi_periods.csv")
LEGACY = os.path.join(DATA, "rpgi_v0.1.0.csv")
FIELDS = ["window", "year", "quarter", "centre", "gap_pct", "median_centres_pct",
          "rank", "centres_n", "gap_to_median", "perv_mean", "vtor_mean",
          "src_perv", "src_vtor"]
ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4}


def quarters(book):
    available = set()
    for vals in book["data"].values():
        for name, value in vals.items():
            m = re.match(r"^(IV|III|II|I)\s*квартал", name.strip())
            if m and value is not None and value > 0:
                available.add(ROMAN[m.group(1)])
    return available


def value(vals, q):
    for name, v in vals.items():
        m = re.match(r"^(IV|III|II|I)\s*квартал", name.strip())
        if m and ROMAN[m.group(1)] == q:
            return v
    return None


def make_cut(year, window, quarter, qs, p, v):
    rows = []
    for centre in sorted(set(p["data"]) & set(v["data"])):
        pp = [value(p["data"][centre], q) for q in qs]
        vv = [value(v["data"][centre], q) for q in qs]
        if any(x is None or x <= 0 for x in pp + vv):
            continue
        pm, vm = st.mean(pp), st.mean(vv)
        g = round(100 * (pm / vm - 1), 4)
        rows.append((centre, g, pm, vm))
    rows.sort(key=lambda row: -row[1])
    if not rows:
        raise ValueError(f"No observations: {year} {window} {quarter}")
    med = st.median([row[1] for row in rows])
    return [dict(window=window, year=year, quarter=quarter, centre=c,
                 gap_pct=round(g, 2), median_centres_pct=round(med, 2),
                 rank=i, centres_n=len(rows),
                 gap_to_median=round(g / med, 2) if med else "",
                 perv_mean=round(pm, 2), vtor_mean=round(vm, 2),
                 src_perv=p["path"], src_vtor=v["path"])
            for i, (c, g, pm, vm) in enumerate(rows, 1)]


def verify_h1(rows):
    """Guard existing H1 comparisons against accidental changes of coverage or method."""
    with open(LEGACY, encoding="utf-8", newline="") as f:
        old = {(int(r["year"]), r["centre"]): r for r in csv.DictReader(f, delimiter=";")}
    new = {(r["year"], r["centre"]): r for r in rows if r["window"] == "h1"}
    if old.keys() != new.keys():
        raise ValueError("H1 coverage differs from legacy; review source editions before publication")
    changes = []
    for k, r in new.items():
        a = old[k]
        if (abs(r["gap_pct"] - float(a["gap_pct"])) > 0.011
                or abs(r["median_centres_pct"] - float(a["median_centres_pct"])) > 0.011
                or r["rank"] != int(a["rank"])
                or r["centres_n"] != int(a["centres_n"])):
            changes.append(k)
        # Preserve the exact published H1 series; differences of <= 0.01 are rounding.
        for col in ("gap_pct", "median_centres_pct", "gap_to_median"):
            r[col] = float(a[col]) if a[col] else ""
    if changes:
        raise ValueError(f"H1 differs from legacy: {changes[:10]}")


def main():
    books = defaultdict(list)
    for path in sorted(glob.glob(os.path.join(SRC, "*.xlsx"))):
        book = parse(path)
        if book and book["market"]:
            qs = quarters(book)
            if qs:
                books[(book["year"], book["market"])].append((book, qs))
    selected = {}
    for key, items in books.items():
        selected[key] = max(items, key=lambda item: (
            max(item[1]), len(item[1]), -edition_rank(item[0]["path"])))
    rows = []
    for year in sorted({year for year, _ in selected}):
        if (year, "perv") not in selected or (year, "vtor") not in selected:
            continue
        p, pq = selected[(year, "perv")]
        v, vq = selected[(year, "vtor")]
        common = pq & vq
        for window, qs in (("h1", [1, 2]), ("m9", [1, 2, 3])):
            if set(qs) <= common:
                rows.extend(make_cut(year, window, "", qs, p, v))
        for q in sorted(common):
            rows.extend(make_cut(year, "quarter", q, [q], p, v))
    verify_h1(rows)
    if not rows:
        raise ValueError("No complete periods")
    cut_keys = {(r["window"], r["year"], r["quarter"]) for r in rows}
    n9 = len([key for key in cut_keys if key[0] == "m9"])
    print(f"RPGI live series: {len(rows)} rows, {len(cut_keys)} periods, {n9} M9 periods")
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS, delimiter=";", lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    os.replace(tmp, OUT)


if __name__ == "__main__":
    main()
