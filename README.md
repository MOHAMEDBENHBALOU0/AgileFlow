# AgileFlow

AgileFlow is a mobile Agile project-management application built around shared Workspace, Project, Task, Kanban, and Scrum data. The repository contains a React Native/Expo client and a Node.js/Express REST API backed by MySQL.

## Current status

Backend phases B1–B6 are implemented: authentication, workspaces, the one-project-per-workspace Project API, Tasks, comments and attachment metadata, and Sprints/Scrum views. The frontend currently contains Expo screens, contexts, and mock data; complete frontend-to-backend integration is still planned. File-upload work exists in the current development tree but is not treated as a completed release feature by this preparation task. Socket.IO real-time communication is planned and not yet integrated.

## Stack and architecture

- Frontend: React Native, Expo, React Navigation, JavaScript
- Backend: Node.js, Express, JWT authentication, parameterized MySQL queries
- Database: MySQL 8.4-compatible schema and ordered migrations
- Planned: Socket.IO real-time updates

The backend follows route → controller → service → model/repository layers. Workspace membership is loaded from the database for authorization. Kanban and Scrum reuse the same `tasks` rows; `sprint_tasks` only relates existing tasks to a sprint.

## Repository layout

```text
AgileFlow/
├── AgileFlow-Frontend/       Expo application and mock/client UI code
├── AgileFlow-Backend/        Express API, tests, and API documentation
├── database/                 Canonical schema and migrations
├── docker-compose.yml        Optional local MySQL service
├── .env.docker.example       Docker configuration template
└── docs/                     Setup and development guides
```

## Prerequisites

- Node.js 18 or newer
- npm
- MySQL Server, or Docker Desktop with Compose
- Expo-compatible development environment for mobile work

## Quick start with Docker MySQL

```powershell
Copy-Item .env.docker.example .env.docker
# Edit .env.docker and set local-only passwords.
docker compose --env-file .env.docker up -d
docker compose --env-file .env.docker ps
```

The service exposes MySQL on host port 3307 by default and initializes a fresh named volume from `database/agileflow.sql`. The healthcheck must become `healthy` before the API connects. The SQL file already creates/selects `agileflow` and includes the B6 retrospective column; do not run migration 004 again on a fresh volume.

Configure `AgileFlow-Backend/.env` with `DB_HOST=127.0.0.1`, `DB_PORT=3307`, `DB_NAME=agileflow`, and the same application credentials as `.env.docker`, then start the backend:

```powershell
cd AgileFlow-Backend
Copy-Item .env.example .env
npm install
npm start
```

See [docs/SETUP.md](docs/SETUP.md) for the complete workflow.

## Manual MySQL setup

Install MySQL Server, connect with MySQL Workbench, create/select the `agileflow` database, and import `database/agileflow.sql`. Configure the backend with the local host and port, then run `npm start` from `AgileFlow-Backend`. This method is independent of Docker. See [docs/DATABASE.md](docs/DATABASE.md).

## Frontend

```powershell
cd AgileFlow-Frontend
npm install
$env:EXPO_PUBLIC_API_URL="http://localhost:3000/api"
npm start
```

For the standard Android Emulator use `http://10.0.2.2:3000/api`; for a physical device use the computer's reachable LAN IP and ensure both devices can reach the backend. The centralized client setting is `src/config/env.js`. Expo public variables are not secret storage.

## Configuration and security

Copy example files; never commit `.env`, `.env.docker`, tokens, passwords, private keys, uploads, or local database files. Use a long random `JWT_SECRET` outside development and real SMTP/database credentials only in ignored environment files. Review [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) before making the first commit.

## API and testing

Backend API references are in `AgileFlow-Backend/docs/`, including authentication, workspaces, projects, tasks, attachments, and sprints. Run the backend test suite with:

```powershell
cd AgileFlow-Backend
npm test
```

Tests use controlled repositories and do not imply live MySQL integration. No frontend test script is currently defined.

## Contribution and license

Use focused branches and pull requests, keep schema changes in ordered migrations, update documentation and tests with behavior changes, and never include secrets. A project license has not been selected for this repository; add one before public distribution.

## Troubleshooting

- Docker port conflict: change `MYSQL_HOST_PORT` in `.env.docker` and match `DB_PORT` in the backend `.env`.
- API cannot connect: wait for the MySQL healthcheck and verify host, port, database, user, and password.
- Android cannot reach API: use `10.0.2.2` on the standard emulator or the host LAN IP on a physical device.
- Schema mismatch: inspect the current tables before applying migrations; apply migrations once and in order.
