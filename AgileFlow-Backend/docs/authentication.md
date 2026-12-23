# Authentication API

Authentication is implemented under `/api/auth` using the existing MySQL schema, bcrypt, JWT, and Express validation middleware. The frontend is not modified by this phase.

## Endpoints

### `POST /api/auth/register`

Request:

```json
{
  "fullName": "Alex Morgan",
  "email": "alex@example.com",
  "password": "StrongPass1",
  "confirmPassword": "StrongPass1"
}
```

Returns `201` with a user ID and a message. The account remains unverified. Duplicate emails return `409`; invalid input returns `422`.

### `POST /api/auth/verify-email`

Request: `{ "token": "<64-character-token>" }`

Returns `200` after checking the hashed token, expiry, and single-use state. Invalid, expired, or reused tokens return `400`.

### `POST /api/auth/resend-verification`

Request: `{ "email": "alex@example.com" }`

Returns the same generic `200` response whether the account is missing, already verified, or unverified. The endpoint is rate-limited.

### `POST /api/auth/login`

Request: `{ "email": "alex@example.com", "password": "StrongPass1" }`

Returns `200` with `{ token, user }` only for verified accounts. Incorrect credentials return `401`; unverified accounts return `403`. Password hashes are never returned.

JWTs contain the numeric `userId` claim. Protected handlers receive `req.user.userId` after `authenticateToken`.

The returned `user` includes `avatarUrl` (or `null`).

### `GET /api/users/me`

Returns `{ user }` for the signed-in user.

### `POST /api/users/me/avatar`

`multipart/form-data` with one `image` field: PNG or JPG, at most 5 MB, checked by type and by content. Returns `{ user }` with the new `avatarUrl`. The previous photo is deleted from disk when nothing else uses it, and stays in place when the upload is refused. Members, join requests, tasks, comments, sprints, conversations and messages return the photo next to the name.

### `POST /api/auth/forgot-password`

Request: `{ "email": "alex@example.com" }`

Returns the same generic `200` response for existing and missing accounts. Reset tokens are random, hashed before storage, and time-limited.

### `POST /api/auth/reset-password`

Request:

```json
{
  "token": "<64-character-token>",
  "password": "NewStrong1",
  "confirmPassword": "NewStrong1"
}
```

Returns `200` after atomically changing the bcrypt hash and consuming the reset token. Invalid, expired, or reused tokens return `400`.

## Environment configuration

Copy `.env.example` to `.env` and configure values without committing the file. Required production settings include a strong `JWT_SECRET`, database credentials, and SMTP values:

- `JWT_SECRET`, `JWT_EXPIRES_IN`
- `BCRYPT_SALT_ROUNDS`
- `VERIFICATION_TOKEN_TTL_MINUTES`, `RESET_TOKEN_TTL_MINUTES`
- `EMAIL_DELIVERY_MODE=smtp`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`

When SMTP is not configured, development can use `EMAIL_DELIVERY_MODE=console` and `DEV_AUTH_EMAILS=true`. Tokens are then written only to the development logger and are never included in API responses. This fallback throws rather than logging tokens when `NODE_ENV=production`.

## Development testing

1. Use a non-production database or the controlled in-memory test doubles in `tests/auth.test.js`.
2. Set `NODE_ENV=development`, `EMAIL_DELIVERY_MODE=console`, and `DEV_AUTH_EMAILS=true` for manual local flow testing.
3. Start the backend with `npm start`.
4. Register, copy the development-only logged verification token, verify it, and log in.
5. Use the logged reset token for the password reset flow.
6. Run `npm test` before committing.

The rate limiter is in-memory and per process. A shared store should replace it when multiple backend instances are deployed.
