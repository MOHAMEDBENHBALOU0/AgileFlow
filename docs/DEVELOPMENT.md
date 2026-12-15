# AgileFlow Development Guide

## Backend workflow

```powershell
cd AgileFlow-Backend
npm install
Copy-Item .env.example .env
# Configure the ignored .env for Docker or manual MySQL.
npm test
npm start
```

The API uses JavaScript and the route/controller/service/model convention. Keep SQL parameterized, derive identity from JWTs, authorize through database workspace membership, and use transactions for multi-step writes. Add or update API documentation and controlled tests with behavior changes.

## Frontend workflow

```powershell
cd AgileFlow-Frontend
npm install
$env:EXPO_PUBLIC_API_URL="http://localhost:3000/api"
npm start
```

Use `npm run android`, `npm run ios`, or `npm run web` where the local Expo environment supports it. Android Emulator networking normally uses `10.0.2.2` for the host machine; physical devices use a reachable LAN address. The frontend currently includes mock data and UI flows, so API integration should be treated as pending unless explicitly documented.

## Git hygiene

Review `git status`, ignored files, and the diff before every commit. Never add `.env`, `.env.docker`, `node_modules`, `.expo`, build output, uploads, local database files, passwords, tokens, certificates, or private keys. Keep `package-lock.json`, schema files, migrations, source, tests, and documentation tracked.

## Changes and releases

Do not rewrite existing history during preparation. Use focused commits, explain database changes, and verify a clean test run. The repository currently has no selected root license; resolve licensing before public release.
