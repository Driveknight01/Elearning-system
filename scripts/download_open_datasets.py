"""
Downloads verified public-domain / open-source academic datasets into scripts/seed_cache/
for seeding production-grade, non-duplicate flashcard sets into SmartFlash PostgreSQL.
"""
from pathlib import Path
import httpx

CACHE_DIR = Path(__file__).resolve().parent / "seed_cache"

DATASETS = {
    "jlpt_n5.csv": "https://raw.githubusercontent.com/jamsinclair/open-anki-jlpt-decks/main/src/n5.csv",
    "jlpt_n4.csv": "https://raw.githubusercontent.com/jamsinclair/open-anki-jlpt-decks/main/src/n4.csv",
    "jlpt_n3.csv": "https://raw.githubusercontent.com/jamsinclair/open-anki-jlpt-decks/main/src/n3.csv",
    "jlpt_n2.csv": "https://raw.githubusercontent.com/jamsinclair/open-anki-jlpt-decks/main/src/n2.csv",
    "hsk_1.json": "https://raw.githubusercontent.com/clem109/hsk-vocabulary/master/hsk-vocab-json/hsk-level-1.json",
    "hsk_2.json": "https://raw.githubusercontent.com/clem109/hsk-vocabulary/master/hsk-vocab-json/hsk-level-2.json",
    "hsk_3.json": "https://raw.githubusercontent.com/clem109/hsk-vocabulary/master/hsk-vocab-json/hsk-level-3.json",
    "hsk_4.json": "https://raw.githubusercontent.com/clem109/hsk-vocabulary/master/hsk-vocab-json/hsk-level-4.json",
    "cefr_en.csv": "https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-vocabulary-profile-1.5.csv",
    "en_dictionary.json": "https://raw.githubusercontent.com/adambom/dictionary/master/dictionary.json",
    "periodic_table.json": "https://raw.githubusercontent.com/Bowserinator/Periodic-Table-JSON/master/PeriodicTableJSON.json",
    "country_capitals.json": "https://raw.githubusercontent.com/samayo/country-json/master/src/country-by-capital-city.json",
    "country_continents.json": "https://raw.githubusercontent.com/samayo/country-json/master/src/country-by-continent.json",
}


def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=30.0, follow_redirects=True) as client:
        for filename, url in DATASETS.items():
            dest = CACHE_DIR / filename
            if dest.exists() and dest.stat().st_size > 100:
                print(f"[SKIP] {filename} already cached ({dest.stat().st_size:,} bytes)")
                continue
            print(f"[GET ] {filename} ...")
            resp = client.get(url)
            resp.raise_for_status()
            dest.write_bytes(resp.content)
            print(f"[OK  ] {filename} ({len(resp.content):,} bytes)")
    print("All open datasets ready in:", CACHE_DIR)


if __name__ == "__main__":
    main()
