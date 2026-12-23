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
- **Driving (mobile):** left-side steering buttons; right-side accelerator, brake/reverse, horn and handbrake. Camera look is on the open right-side screen area; controls remain independently touchable.
- **Driving (desktop):** Arrow keys or WASD; Space for handbrake, E to enter/exit a vehicle, L for headlights.
- **Human mode (mobile):** bottom-left analog joystick; bottom-right screen area to look around; tap the RUN button to cycle Walk → Run → Sprint; use JUMP to jump.
- **Human mode (desktop):** Arrow keys or WASD to move, Shift to sprint, Space to jump, E to enter/exit a nearby vehicle.
- Drag right to look right and drag upward to look up. Double-tap the look area to reset the camera.
- Use the Driver View button to switch between cockpit and chase camera.

## Data, accuracy and limitations
- Damoh map geometry uses OpenStreetMap contributors' data (ODbL 1.0). The mapped area is limited to the configured city-centre bounding box and OSM coverage may be incomplete.
- The Creta-inspired vehicle is a procedural visual approximation, not a licensed Hyundai model. Vehicle parameters are estimates and are not OEM-validated.
- Traffic lights, route selection, collision handling, engine sound and tyre/suspension behaviour remain simulator approximations; real-device handling and performance testing are still required.
- Overpass servers require internet for the first map load. A locally cached map can be used later when browser storage remains available.

## Deployment
GitHub Actions builds the Vite production bundle and deploys `dist` to GitHub Pages on pushes to `main`.
## Character asset credit
- Pedestrian player character: “Casual Man” by Grab3D, released under CC0 1.0 (public domain): https://grab3d.com/models/characters/man/
- The game loads the textured, rigged GLB at runtime. If the asset host is unavailable, the built-in procedural pedestrian remains as a fallback.


## Third-person gameplay controls
Human and vehicle cameras use separate orbit state. Human movement is camera-relative while character facing follows movement; camera look alone does not rotate the character. The on-foot controller has analog movement, three locomotion speeds, jump/landing states, building and vehicle collision checks, and independent pointer tracking for simultaneous touch inputs. The vehicle controller keeps its existing speed/gear, suspension and traffic systems and adds a held handbrake input. These controls are inspired by common third-person mobile gameplay patterns; this project does not use Free Fire source code or proprietary assets.
