import csv

INPUT = "punti_interesse_unibo.csv"    # <-- metti qui il nome del tuo file originale
OUTPUT = "punti_interesse_unibo2.csv"

def clean_name(name: str) -> str:
    """Long unibo names are ';'-separated lists of offices.
    Keep only the first entry as the POI label."""
    first = name.split(";")[0].strip()
    return first

def to_coord(raw: str) -> float | None:
    """Coordinates in the source are integers like 444991 meaning 44.4991.
    Divide by 10000. Return None if the value is missing/invalid."""
    raw = raw.strip()
    if not raw:
        return None
    try:
        return int(raw) / 10000
    except ValueError:
        return None

with open(INPUT, newline="", encoding="utf-8") as f_in, \
     open(OUTPUT, "w", newline="", encoding="utf-8") as f_out:
    reader = csv.reader(f_in)
    writer = csv.writer(f_out)

    # New schema header
    writer.writerow(["nome", "tipologia", "Indirizzo", "Latitudine", "Longitudine", "Nascosto"])

    kept = 0
    skipped = 0
    for row in reader:
        # Source columns: tipologia, nome, indirizzo, comune, lat_raw, lon_raw
        if len(row) < 6:
            skipped += 1
            continue

        tipologia = row[0].strip()
        nome_raw = row[1].strip()
        indirizzo = row[2].strip()
        lat_raw = row[4]
        lon_raw = row[5]

        # Skip completely empty separator rows
        if not tipologia and not nome_raw:
            skipped += 1
            continue

        lat = to_coord(lat_raw)
        lon = to_coord(lon_raw)
        if lat is None or lon is None:
            skipped += 1
            continue

        nome = clean_name(nome_raw)

        writer.writerow([nome, tipologia, indirizzo, lat, lon, "False"])
        kept += 1

    print(f"Kept {kept} rows, skipped {skipped}.")
