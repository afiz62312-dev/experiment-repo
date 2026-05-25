# Next.js Authentication System

This project is a production-oriented authentication starter for a Next.js app that needs to scale to millions of users.

## Architecture

- **Postgres** stores users, refresh sessions, and audit events.
- **Prisma** owns schema and type-safe database access.
- **Argon2id** hashes passwords with memory-hard settings.
- **Short-lived JWT access tokens** keep protected requests stateless and horizontally scalable.
- **Rotating refresh sessions** are stored server-side so logout, stolen refresh-token detection, and device revocation work.
- **Redis-backed rate limiting** protects login and registration. A small in-memory fallback exists only for local development.
- **HTTP-only cookies** keep tokens away from browser JavaScript.

## Files

- `prisma/schema.prisma` - database model for users, refresh sessions, and audits.
- `lib/auth/*` - password hashing, access/refresh tokens, cookies, sessions, rate limiting, and validation.
- `app/api/auth/*/route.ts` - register, login, refresh, logout, and current-user endpoints.
- `middleware.ts` - protects `/dashboard`, `/account`, and `/admin`.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set strong random secrets for `AUTH_ACCESS_TOKEN_SECRET` and `AUTH_REFRESH_TOKEN_SECRET`.
3. Point `DATABASE_URL` at a production Postgres database.
4. Configure Upstash Redis or another Redis-compatible rate-limit backend.
5. Run:

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

## API

### Register

`POST /api/auth/register`

```json
{
  "email": "person@example.com",
  "name": "Person",
  "password": "LongPassword123"
}
```

### Login

`POST /api/auth/login`

```json
{
  "email": "person@example.com",
  "password": "LongPassword123"
}
```

### Refresh

`POST /api/auth/refresh`

Refreshes cookies using the refresh token cookie.

### Logout

`POST /api/auth/logout`

Revokes the current refresh session and clears cookies.

### Me

`GET /api/auth/me`

Returns the current user when the access token is valid.

Clients should call `POST /api/auth/refresh` after a `401` response, then retry the original request once. Middleware protects obvious page routes, but the API remains the authority for authentication and authorization.

## Scaling Notes

For millions of users, run the app as stateless Next.js workers behind a load balancer. Put Postgres behind a managed service with read replicas, connection pooling, automatic backups, and point-in-time recovery. Keep login/register writes on the primary database; use replicas for read-heavy account surfaces where eventual consistency is acceptable.

Use Redis for rate limits, temporary email verification codes, password reset throttles, and high-volume revocation checks if you add instant access-token revocation. Keep access tokens short-lived, usually 5 to 15 minutes, so most requests do not hit the database.

Partition or archive `AuditEvent` by time once volume grows. Keep indexes narrow and monitor slow queries. Add background jobs for email verification, password reset, suspicious-login alerts, and stale session cleanup.

## Security Checklist

- Serve only over HTTPS in production.
- Use `__Host-` cookie names with `Secure`, `HttpOnly`, and `SameSite=Lax`.
- Add CSRF tokens for form-based mutations outside pure JSON API usage.
- Add email verification before sensitive account actions.
- Add password reset with one-time, hashed, expiring tokens.
- Add MFA/WebAuthn for admin and high-risk accounts.
- Alert on refresh-token family reuse because it can indicate token theft.
- Use a secrets manager and rotate auth secrets with a key-id strategy if you need zero-downtime rotation.
