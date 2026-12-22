# AgileFlow Setup

## Docker Compose MySQL

1. Install Docker Desktop.
2. Copy the ignored local template: `Copy-Item .env.docker.example .env.docker`.
3. Set `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, and optionally `MYSQL_USER`, `MYSQL_DATABASE`, and `MYSQL_HOST_PORT` in `.env.docker`.
4. Start the database without starting the backend:

   ```powershell
   docker compose --env-file .env.docker up -d
   docker compose --env-file .env.docker ps
   ```

5. Wait for the `mysql` health status to show `healthy`.
6. Copy `AgileFlow-Backend/.env.example` to `AgileFlow-Backend/.env`. Set `DB_HOST=127.0.0.1`, `DB_PORT` to the host port (3307 by default), `DB_NAME`, `DB_USER`, and `DB_PASSWORD` to match the Docker application settings. Set a development JWT secret.
7. For an existing database, inspect and apply `database/migrations/003_workspace_management.sql`, `004_sprint_retrospective.sql`, `005_chat.sql`, and `006_notifications.sql` in order. Do not run them against a fresh database created from `database/agileflow.sql`.
8. Install and run the API:

   ```powershell
   cd AgileFlow-Backend
   npm install
   npm start
   ```

The SQL initialization mount is read-only and is executed only when the MySQL data volume is empty. The persistent named volume is `agileflow_mysql_data`. The canonical SQL creates and selects `agileflow` itself and already contains `retrospective_note`; a fresh volume does not need migration 004.

## Manual MySQL

1. Install MySQL Server.
2. Open MySQL Workbench and connect to the local server.
3. Create or select the `agileflow` schema.
4. Open and execute `database/agileflow.sql`.
5. Configure the backend `.env` with the local MySQL host, port, database, username, and password.
6. Run `npm install` and `npm start` from `AgileFlow-Backend`.

This path does not depend on Docker.

## Frontend

```powershell
cd AgileFlow-Frontend
npm install
$env:EXPO_PUBLIC_API_URL="http://192.168.11.102:3000/api"
npm start
```

Alternatively copy `AgileFlow-Frontend/.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` for the target environment. Expo public variables contain only the API URL; do not place credentials or tokens there.

Use `npm run android` for an Android Emulator or a physical device that can reach `http://192.168.11.102:3000/api`. Ensure the host firewall and network route allow port 3000. Do not put credentials in Expo public variables.

## Tests and Android release

Run backend tests with `npm test` in `AgileFlow-Backend` and frontend tests with `npm test -- --runInBand` in `AgileFlow-Frontend`. Run `npx expo-doctor` before release. For a local Android bundle export use `npx expo export --platform android --output-dir .expo-export`.

For a directly installable APK, set `EXPO_PUBLIC_API_URL` in the EAS project environment to a reachable HTTPS API URL, then run `npx eas build --platform android --profile preview`. The repository's `eas.json` preview profile produces an APK for internal distribution. The backend must be reachable by the device over LAN or HTTPS; `localhost` and `10.0.2.2` are development-only addresses and are not suitable for a distributed APK.
