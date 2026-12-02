# Bosque La Primavera · Respuesta y Monitoreo

```bash
npm install
npm start            # Expo dev server (press a / i)
npm test             # 213 tests: every screen action + the Notes of the flow map
npm run typecheck    # tsc --noEmit
npm run lint         # expo lint
```

> Maps: on Android set `GOOGLE_MAPS_API_KEY` before creating a development build (`app.config.js` passes it to
> the `react-native-maps` plugin). iOS uses Apple Maps and also runs in Expo Go.

## Demo environment

With no `EXPO_PUBLIC_API_URL`, the app runs against an in-memory back-end (`services/mock/`) that
implements the same endpoints, PKCE login and RBAC (403) as the real API. Password for every account: `Primavera2026`.

| Role | Account | Lands on |
|---|---|---|
| Field Responder (Brigada Bravo) | `ana.torres@brigadas.demo` | R1 |
| Field Responder (Brigada Charlie) | `elisa.navarro@brigadas.demo` | R1 |
| Coordinator | `luis.mendez@brigadas.demo` | C1 |
| Administrator | `elena.rosas@brigadas.demo` | AD1 |
| Locked account (A1 · action 4) | `bloqueada@brigadas.demo` | inline error |


## Tests

`__tests__/screens/<ID>.*.test.tsx` has one `it()` per numbered **ACTION** in each screen card (named `"N · …"`),
plus checks for the card's **CONTENTS** and **BACK-END CALLS**. They render the real `app/` directory with
`expo-router/testing-library` and assert navigation with `toHavePathname`.

