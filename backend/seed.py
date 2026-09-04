import csv
from database import SessionLocal
from models.poi import POI


SYNTHETIC_HOURS = {
    "self_service": { 
        "mon": [["11:45", "14:30"], ["18:45", "21:00"]],
        "tue": [["11:45", "14:30"], ["18:45", "21:00"]],
        "wed": [["11:45", "14:30"], ["18:45", "21:00"]],
        "thu": [["11:45", "14:30"], ["18:45", "21:00"]],
        "fri": [["11:45", "14:30"], ["18:45", "21:00"]],
        "sat": [["11:45", "14:30"]],
        "sun": [],
    },
    "restaurant": {  
        "mon": [["12:00", "15:00"], ["19:00", "23:00"]],
        "tue": [["12:00", "15:00"], ["19:00", "23:00"]],
        "wed": [["12:00", "15:00"], ["19:00", "23:00"]],
        "thu": [["12:00", "15:00"], ["19:00", "23:00"]],
        "fri": [["12:00", "15:00"], ["19:00", "23:30"]],
        "sat": [["12:00", "15:00"], ["19:00", "23:30"]],
        "sun": [["12:00", "15:00"]],
    },
    "bar": { 
        "mon": [["07:00", "20:00"]],
        "tue": [["07:00", "20:00"]],
        "wed": [["07:00", "20:00"]],
        "thu": [["07:00", "20:00"]],
        "fri": [["07:00", "20:00"]],
        "sat": [["07:30", "14:00"]],
        "sun": [],
    },
    "meal_space": { 
        "mon": [["08:00", "22:00"]],
        "tue": [["08:00", "22:00"]],
        "wed": [["08:00", "22:00"]],
        "thu": [["08:00", "22:00"]],
        "fri": [["08:00", "22:00"]],
        "sat": [["08:00", "22:00"]],
        "sun": [["08:00", "22:00"]],
    },
}


def hours_from_category(category: str):
    c = category.lower()
    if "spazio" in c or "consumazione" in c:
        return SYNTHETIC_HOURS["meal_space"]
    if "self service" in c or "mensa" in c:
        return SYNTHETIC_HOURS["self_service"]
    if "ristorante" in c or "pizzeria" in c:
        return SYNTHETIC_HOURS["restaurant"]
    if "bar" in c:
        return SYNTHETIC_HOURS["bar"]
    return SYNTHETIC_HOURS["bar"]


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
    seed_from_csv("./data/punti_ristoro_bologna.csv")