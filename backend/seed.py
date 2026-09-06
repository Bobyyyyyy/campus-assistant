import csv
from database import SessionLocal
from models.poi import POI


SYNTHETIC_HOURS = {
    "ristorazione": {  # bars, canteens, restaurants: lunch and dinner slots
        "mon": [["07:30", "15:00"], ["18:30", "21:00"]],
        "tue": [["07:30", "15:00"], ["18:30", "21:00"]],
        "wed": [["07:30", "15:00"], ["18:30", "21:00"]],
        "thu": [["07:30", "15:00"], ["18:30", "21:00"]],
        "fri": [["07:30", "15:00"], ["18:30", "21:00"]],
        "sat": [["07:30", "15:00"]],
        "sun": [],
    },
    "unibo": {  # offices/departments: standard working hours, weekdays only
        "mon": [["08:30", "17:30"]],
        "tue": [["08:30", "17:30"]],
        "wed": [["08:30", "17:30"]],
        "thu": [["08:30", "17:30"]],
        "fri": [["08:30", "14:00"]],
        "sat": [],
        "sun": [],
    },
    "museo": {  # museums: daytime, closed Mondays (common for museums)
        "mon": [],
        "tue": [["10:00", "18:00"]],
        "wed": [["10:00", "18:00"]],
        "thu": [["10:00", "18:00"]],
        "fri": [["10:00", "18:00"]],
        "sat": [["10:00", "19:00"]],
        "sun": [["10:00", "19:00"]],
    },
}


def hours_from_category(category: str):
    """Return synthetic opening hours for a category.
    Fontanelle have no hours (always accessible) -> returns None."""
    c = category.lower()
    if "fontanella" in c:
        return SYNTHETIC_HOURS["unibo"]
    if "ristorazione" in c:
        return SYNTHETIC_HOURS["ristorazione"]
    if "unibo" in c:
        return SYNTHETIC_HOURS["unibo"]
    if "museo" in c:
        return SYNTHETIC_HOURS["museo"]
    return None  # unknown category: no hours

def seed_from_csv(path: str):
    db = SessionLocal()
    try:
        with open(path, newline="", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            inserted = 0
            skipped = 0
            for row in reader:
                name = row["Nome"].strip()
                lat = float(row["Latitudine"])
                lon = float(row["Longitudine"])
                category = row["Tipologia"].strip()

                existing = db.query(POI).filter(POI.name == name).first()
                if existing:
                    skipped += 1
                    continue

                poi = POI(
                    name=name,
                    category=category,
                    address=row["Indirizzo"].strip(),
                    hours=hours_from_category(category),
                    geom=f"SRID=4326;POINT({lon} {lat})",  # EWKT: lon first, then lat
                )
                db.add(poi)
                inserted += 1

            db.commit()
            print(f"Inserted {inserted} POIs, skipped {skipped} duplicates.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_from_csv("./data/starting_db.csv")