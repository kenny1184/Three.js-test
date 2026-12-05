# Sky Islands — Banter VR

Native JavaScript world replacing the old Three.js canvas demo. No npm install, external CDN, WebGL canvas or Unity project is needed for the hosted JavaScript files.

## Launch

Open **https://kenny1184.github.io/Three.js-test/** as a **space/world URL** in Banter (not as a browser panel). GitHub Pages must be enabled for main / root. The legacy `/Index.html` URL uses the same script. A normal web browser shows an SDK diagnostic message, not a 3D preview.

The space client injects the SDK. The script waits for `bs-loaded` and `unity-loaded` (or an already-loaded scene), then builds native objects. It supports the documented older Banter component names and the newer Creator SDK names, selecting the available constructors at runtime. Compatibility with a particular installed client still requires a real headset test.

## Play

- Five seeded floating islands, physical platforms and a catch floor.
- Click the blue island buttons at the hub using Banter interaction; click pink crystals to collect them. Collected crystals turn green.
- Return buttons on each island and below them take you back to the hub.
- Score is personal and session-local. All clients generate the same geometry; no shared leaderboard or cross-session persistence is implemented.
- Low-poly native geometry and sequential creation; no frame-by-frame JavaScript-to-Unity animation traffic.

## Validation

Run `node --test tests/world.test.cjs` with Node.js 22. Mock tests verify JS behavior only, not the native bridge or physics. Verify on a real client: hub spawn and floor, all five island buttons, return buttons, falling to the catch floor, all 21 crystals and duplicate clicks, then rejoin and verify deterministic geometry. Test independently with a second user. For startup errors inspect the page's status and console messages prefixed [Sky Islands]; use the Banter developer tools where available.

References: [Banter SDK](https://github.com/SideQuestVR/BanterSDK), [Creator SDK quick start](https://github.com/SideQuestVR/CreatorSDK/blob/main/Docs/getting-started/quick-start.md), [Banter teleport reference](https://www.vrcreators.net/docs/banter/build-a-teleport-destination-panel).
