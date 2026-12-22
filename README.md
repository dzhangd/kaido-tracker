# Kaido

Kaido is a mobile ride tracker for the Shimanami Kaido between Onomichi and Sunrise Itoyama in Imabari. Choose either direction, set the day's finish and add timed stops. The tracker compares your estimated finish with local sunset.

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost](http://localhost:3000). GPS requires location permission and HTTPS on a phone. Keep the page open for live updates. When you return, the app restores the ride from browser storage and reconnects if tracking was active.

Run `npm test`, `npm run lint` and `npm run build` to verify changes. Use `npm start` after building. A Next.js server supports Google Maps short-link expansion.

## Riding

- Tap the sunset card to set an overnight finish. GPS pauses on arrival. Start the next day in the same browser.
- In Explore, bookmark places or import a Google Maps place link. Open a stop and choose **Add to ride** to include its detour and planned visit in your ETA.
- When you leave the course and any planned detour, the orange line shows the estimated return route. Tap the location button to zoom in. Bike directions opens Google Maps. The tracker resumes automatically on rejoining.
- A weak fix or a location outside the local street network can prevent an accurate estimate. Follow local signs. See [routing assumptions and data credits](ROUTING.md).

The route, street lookup, sunset calculation and GPS processing run locally. No database or account is needed. Clearing site data removes your ride and bookmarks.

## Mobile previews

<img src="demo/off-course.jpg" alt="Automatic return and sunset estimate" width="285"> <img src="demo/rejoin-map.jpg" alt="Zoomed return path" width="285">
