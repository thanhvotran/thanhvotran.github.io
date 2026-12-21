"""Refresh content/citation-map.json from OpenAlex (https://openalex.org).

Counts papers that cite the works listed in WORKS, by the countries of the
citing authors' institutions. Citing papers by the research group itself are
left out. On any network or data error the existing file is kept, so a failed
run never breaks the site.
"""
import collections
import datetime
import json
import pathlib
import sys
import urllib.request

WORKS = {
    "W4387215355": "MSGNN (Transportation Research Part C, 2023)",
    "W7106537463": "M2NN (Transportation Research Part C, 2026)",
}
# Thanh Tran and co-authors, used to leave out self-citations.
GROUP = {"A5028595292", "A5103537133", "A5110491638", "A5074021146"}
OUT = pathlib.Path(__file__).resolve().parent.parent / "content" / "citation-map.json"
API = "https://api.openalex.org/works?filter=cites:{w}&per_page=100&cursor={c}&select=id,publication_year,authorships"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "portfolio-citation-map"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main():
    citing = {}
    for work in WORKS:
        cursor = "*"
        while cursor:
            data = fetch(API.format(w=work, c=cursor))
            for item in data["results"]:
                citing.setdefault(item["id"], item)
            cursor = data["meta"].get("next_cursor") if data["results"] else None

    countries = collections.Counter()
    years = collections.Counter()
    papers = 0
    for item in citing.values():
        authors = {a["author"]["id"].rsplit("/", 1)[-1] for a in item["authorships"] if a["author"].get("id")}
        if authors & GROUP:
            continue
        papers += 1
        years[str(item["publication_year"])] += 1
        for code in {c for a in item["authorships"] for c in (a.get("countries") or [])}:
            countries[code] += 1

    if papers == 0:
        raise ValueError("no citing papers returned")
    result = {
        "updated": datetime.date.today().isoformat(),
        "source": "OpenAlex",
        "works": list(WORKS.values()),
        "citing_papers": papers,
        "countries": dict(countries.most_common()),
        "years": dict(sorted(years.items())),
    }
    OUT.write_text(json.dumps(result, indent=1) + "\n")
    print(f"{papers} citing papers from {len(countries)} countries")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # keep the committed file on failure
        print(f"citation map not refreshed, keeping existing file: {exc}", file=sys.stderr)
