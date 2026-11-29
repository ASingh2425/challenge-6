# Smogwise

Smogwise turns a local air-quality reading and a daily routine into three practical actions. It shows what each change affects, from time spent exercising outdoors to a car trip a family can avoid. Schools and housing communities can copy the same plan as a shareable advisory.

## Run

Requires Node.js 22 or later. Three.js is the only npm dependency.

```sh
npm ci
npm test
npm run build
npm start
```

Open http://localhost:8787. To enable Gemini, copy `.env.example` to `.env` and set `GEMINI_API_KEY` on the server. For hosting, set the same name as a runtime secret. Use a restricted API key and project quota for a public demo. The Node server can run on any host that provides Node.js and outbound HTTPS. The build also emits a Worker entry point at `dist/server/index.js`.

## Deploy to Vercel

Import this repository as a Vercel project and use its repository root. The checked-in configuration builds the frontend into `public/` and deploys `/api/plan` as a Node.js Function. Set `GEMINI_API_KEY` as a sensitive variable in the Vercel Production environment and deploy again if you add it after the first build. The demo works with the built-in planner while Gemini is unavailable. Test the production URL while signed out before sharing it with judges.

## Interactive city view

The Three.js scene shows a fictional neighbourhood with separate activity, transport and home views. The Before and Your plan controls compare the original routine with the selected actions. The city scene uses WebGL 2 where available and an interactive Canvas 2D renderer using the same geometry elsewhere. The impact numbers come from the saved plan and remain readable without either renderer. Animation pauses off-screen and honours reduced motion.

## Scenario demos

Choose **School pickup**, **School sports day**, or **Essential commute** to prefill a different routine while keeping the selected city and air data. Each example exposes one reversible change. Try cancelling the ride, closing the indoor hall, or removing the filter to see the recommendation and impact update together.

## Data and recommendations

| Mode | What you see |
| --- | --- |
| Severe-smog demo | A clearly labelled sample reading and a prefilled family routine. |
| Enter a CPCB reading | India AQI, station and timestamp supplied by the user. Readings older than three hours remain visible and trigger general guidance. |
| Regional estimate | Current Open-Meteo / CAMS regional PM2.5 estimate. It is presented as a concentration. A failed or stale fetch gives general guidance and prompts the user to enter a CPCB reading. |

Gemini 3.1 Flash-Lite parses a user's follow-up into a short list of constraints. The server validates the structured response against the four supported values. Recommendations come from reviewed rules informed by the [NCDC advisory](https://ncdc.mohfw.gov.in/wp-content/uploads/2025/11/Ministrys-DO-dated-01.11.2025.pdf) and [EPA filtration guidance](https://www.epa.gov/indoor-air-quality-iaq/air-cleaners-and-air-filters-home). Only the follow-up text goes to Gemini. The form, buttons and simple phrase matching work when the model is unavailable. Follow-ups can apply a constraint (“The driver cancelled”) or clear it (“The ride is back on”). The assistant names the active changes, shows which recommendations changed, and allows the last change to be undone or individual constraints to be removed.

Outdoor minutes are calculated from the user’s plan. A round trip is counted only against the stated comparison of two separate journeys. Personal exposure needs additional information such as indoor concentrations and time spent in each location.

## 24-hour outlook

The hour slider and the hourly table use India Standard Time. Demo values are synthetic. In regional estimate mode, Open-Meteo / CAMS supplies hourly PM2.5 concentrations starting at the current model hour. Missing values are shown as gaps. A manually entered station AQI is kept separate from the regional outlook. Selecting an hour compares concentrations and does not recalculate AQI or change the daily plan.

## Travel comparison

Compare a separate private car, bus or metro, and walking or cycling against a reference trip. If you enter the distance of the full private-car round trip, the comparison shows the corresponding private-car kilometres added or avoided for a complete substitution. The cards describe route and outdoor-waiting considerations. Choosing a mode rebuilds the active plan and updates the travel layer in the city model. The comparison does not estimate emissions or personal exposure.

## Indoor room calculator

Enter room length, width, and ceiling height in metres. Enter a particle clean air delivery rating (CADR) in m³/h or cfm. The calculator divides rated delivery in m³/h by room volume in m³. The result is the purifier’s equivalent particle air changes per hour at the entered rating. It is separate from ventilation and measured pollutant concentration. The room illustration is schematic. Choosing a purifier or prioritizing no-cost steps updates the indoor plan and city view.

## Community notice

The active plan can be shared as text or a downloadable PNG. The notice includes the air-data source, sample or stale status where applicable, the recommended actions, and their direct impacts. The community pickup calculator assumes that each agreed pair is two different households replacing their two separate car round trips with one shared round trip. It uses only the number of pairs entered and clears that count whenever the current plan no longer supports a shared ride.

## Demo walkthrough

Select **Open guided demo** or open `/?demo=pickup` in a separate tab. The four steps show separate pickups, a shared ride, a cancellation, and an example notice for six household pairs. The walkthrough uses labeled sample data and does not need a live model key.

For a recording that also shows the configured Gemini integration:


1. Open the Delhi severe-smog demo. Show the 45-minute outdoor activity and the shared-pickup trip.
2. Switch to Travel and compare Before with Your plan. Then type “The recreation centre is unavailable.” With a configured API key, look for **Interpreted with Gemini** and show how the activity recommendation changes.
3. Select **We can’t share a ride** and show the recommendation to avoid idling. Check that the avoided-trip claim disappears.
4. Select **Apartment community**, generate a fresh plan and copy the advisory.
5. Show the source and methods panel. Explain why the tool displays station AQI and modeled PM2.5 separately.

## Verification

`npm test` covers AQI thresholds, stale and invalid inputs, modeled data provenance, provider failure, Gemini output validation with mocked provider responses, and request restrictions.
