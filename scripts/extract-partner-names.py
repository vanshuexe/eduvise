"""Read only institution names and countries from the supplied TIE workbook."""

import json
import re
import sys
import unicodedata
from pathlib import Path

import openpyxl


COUNTRIES = {
    "Austria": "Austria", "Belgium": "Belgium", "China": "China",
    "Cyprus": "Cyprus", "Denmark": "Denmark", "Finland": "Finland",
    "France": "France", "Germany": "Germany", "Greece": "Greece",
    "Hungary": "Hungary", "Italy": "Italy", "Japan": "Japan",
    "Lithuania": "Lithuania", "Malta": "Malta",
    "Netherlands": "Netherlands", "New Zealand": "New Zealand",
    "Poland": "Poland", "South Korea": "South Korea", "Spain": "Spain",
    "Sweden": "Sweden", "Switzerland": "Switzerland",
    "UAE": "United Arab Emirates",
}


def clean_name(value):
    name = re.sub(r"\s+Last Updated on\s+\d{2}-\d{2}-\d{4}.*$", "", value.strip(), flags=re.I)
    name = re.sub(r"\s+", " ", name)
    name = name.replace("University of Jyv�skyl�", "University of Jyväskylä")
    name = name.replace("University of Sk�vde", "University of Skövde")
    name = name.replace("Universit� Cattolica", "Università Cattolica")
    name = name.replace("Yamanashi Gakuin University �", "Yamanashi Gakuin University –")
    return name


def key(name):
    return "".join(c for c in unicodedata.normalize("NFKD", name.casefold()) if c.isalnum())


def extract(workbook):
    records = []
    seen = set()
    for sheet in workbook.worksheets[1:]:
        fixed_country = next((country for prefix, country in COUNTRIES.items() if sheet.title.startswith(prefix)), None)
        if not fixed_country and not sheet.title.startswith("UK & Ireland"):
            raise ValueError(f"Unmapped sheet: {sheet.title}")
        for row in sheet.iter_rows(min_col=1, max_col=3, values_only=True):
            number, raw_name, row_country = row
            if isinstance(number, bool) or not isinstance(number, (int, float)) or not isinstance(raw_name, str):
                continue
            name = clean_name(raw_name)
            if not name:
                continue
            country = fixed_country or {"UK": "United Kingdom", "Ireland": "Ireland"}.get(str(row_country).strip())
            if not country:
                raise ValueError(f"Unknown country for {name}: {row_country}")
            if "LearnKey Institute, Malta" in name and country != "Malta":
                continue  # Repeated cross-country line in three unrelated tabs.
            identifier = (country, key(name))
            if identifier in seen:
                continue
            seen.add(identifier)
            records.append({"country": country, "name": name})
    return sorted(records, key=lambda record: (record["country"], record["name"].casefold()))


if __name__ == "__main__":
    source, destination = map(Path, sys.argv[1:3])
    book = openpyxl.load_workbook(source, read_only=True, data_only=True)
    items = extract(book)
    destination.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    from collections import Counter
    print(json.dumps(Counter(item["country"] for item in items), sort_keys=True))
