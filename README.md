# CampusSense

A context-aware platform for university students (course *Context-Aware Systems*). It suggests nearby
services (canteens, drinking fountains, university offices, museums) using the **position**, the **time**
(opening hours, agenda), the **user preferences** and the **geofences** defined from the app, and it explains
the reason of every suggestion.

The platform has three applications and one database:

| Folder | What it is | Stack |
|---|---|---|
| `backend/` | REST API, ranking, spatial queries | FastAPI, SQLAlchemy, GeoAlchemy2 |
| `frontend/` | Web dashboard for administration and monitoring | Next.js, React, Leaflet, Recharts |
| `mobile/` | Mobile app for the students | Expo, React Native, expo-router |
| database | Spatial database (PoIs, users, events, agenda, geofences) | PostgreSQL 15 + PostGIS 3.4 |
| `docs/` | Technical report (IEEE template) and the privacy evaluation script | LaTeX, Node.js |

## Requirements

- Docker with Docker Compose (back-end, database and dashboard).
- Node.js **20.19.4 or newer** for the mobile app (e.g. with [nvm](https://github.com/nvm-sh/nvm): `nvm install 22`).
- The **Expo Go** app on a phone connected to the same Wi-Fi network as the computer (or an emulator).

## Start the platform (database, back-end, dashboard)

1. Create the environment files (they are not versioned):

   ```bash
   cp .env.example .env                      # database credentials: keep the default values
   echo "NEXT_PUBLIC_API_BASE=http://localhost:8000" > frontend/.env.local
   ```

2. Start the three services:

   ```bash
   docker compose up --build
   ```

   The back-end creates the tables at start-up. The first start takes a few minutes.

3. In another terminal, load the 642 points of interest (only the first time; running it again skips the
   PoIs that already exist):

   ```bash
   docker compose exec backend python seed.py
   ```

4. Open:
   - dashboard: <http://localhost:3000>
   - interactive API documentation: <http://localhost:8000/docs>

Ports used: `3000` (dashboard), `8000` (API), `5432` (database).

The API documentation can be read without the server: open `docs/swagger/index.html` in a browser (Swagger UI, with
its files inside the folder: no internet is needed). Swagger UI is distributed under the Apache License 2.0
(see `docs/swagger/LICENSE` and `NOTICE`; the licenses of the libraries inside the bundle are in
`swagger-ui-bundle.js.LICENSE.txt`).

## Start the mobile app

The phone must reach the back-end, so use the **IP address of the computer** on the local network, not `localhost`.

```bash
cd mobile
npm install
echo "EXPO_PUBLIC_API_BASE=http://<computer-ip>:8000" > .env
npx expo start
```

Scan the QR code with Expo Go. At the first launch the app asks for a name and creates the user.

Useful screens (Profile tab):
- **Location (dev)**: choose the real GPS or a **simulated position** (tap the map to move it), and the
  location-privacy level (Off, Low, Medium, High).
- **My areas**: create and delete geofences (circle or polygon).
- **Suggestion history**: events with their reason, with feedback (useful, not useful, saved, ignored).
- **Reset (dev)**: deletes everything stored on the device (user, preferences, offline cache) and starts again.

Notifications are in-app banners and work while the app is in the foreground (a check runs every 60 seconds;
moving the simulated position forces an immediate check).

## Other commands

```bash
# Reset the database (deletes all the data) and load the PoIs again
docker compose down
docker volume rm campus-assistant_postgis_data
docker compose up -d db backend
docker compose exec backend python seed.py

# Privacy vs quality-of-service evaluation (Monte Carlo, used in the Results of the report)
NODE_NO_WARNINGS=1 node docs/privacy_eval.mjs

# Rebuild the report (run it three times to resolve the references)
cd docs && pdflatex main.tex
```
