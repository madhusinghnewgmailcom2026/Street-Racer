# Street Racer X — Damoh Open-World Driving

A Three.js + Vite mobile-friendly driving simulator prototype set in the main city area of Damoh, Madhya Pradesh. The web build is deployed with GitHub Pages and the Android wrapper uses Capacitor.

## Current features
- Procedural Creta-inspired SUV and cockpit/driver camera.
- 360-degree chase-camera look control.
- Approximate four-corner tyre forces, load transfer, suspension response and automatic six-speed drivetrain.
- Damoh roads, building footprints, named places and available traffic signals from OpenStreetMap.
- AI traffic follows mapped road segments and uses simplified signal stopping.
- Mobile touch controls, headlights, horn, speed/gear/distance HUD.
- OpenStreetMap attribution is shown in-game. Map data is cached locally when browser storage is available.

## Run locally
```bash
npm install
npm run dev
``

Create a production build with `npm run build`.

## Controls
- Mobile: on-screen steering, accelerate and brake/reverse buttons.
- Drag the game view to look around; double-tap to reset the view.
- Use the Driver View button to switch between cockpit and chase camera.
- Desktop: Arrow keys or WASD; press L to toggle headlights.

## Data, accuracy and limitations
- Damoh map geometry uses OpenStreetMap contributors' data (ODbL 1.0). The mapped area is limited to the configured city-centre bounding box and OSM coverage may be incomplete.
- The Creta-inspired vehicle is a procedural visual approximation, not a licensed Hyundai model. Vehicle parameters are estimates and are not OEM-validated.
- Traffic lights, route selection, collision handling, engine sound and tyre/suspension behaviour remain simulator approximations; real-device handling and performance testing are still required.
- Overpass servers require internet for the first map load. A locally cached map can be used later when browser storage remains available.

## Deployment
GitHub Actions builds the Vite production bundle and deploys `dist` to GitHub Pages on pushes to `main`.
## Character asset credit
- Pedestrian player character: “Casual Man” by vinish.dev, used under Creative Commons Attribution 4.0 (CC BY 4.0): https://vinish.dev/free-3d-models/people
- The game loads the textured, rigged GLB at runtime. If the asset host is unavailable, the built-in procedural pedestrian remains as a fallback.
