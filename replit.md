# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Auth**: express-session + connect-pg-simple + bcryptjs
- **Frontend**: React + Vite + Tailwind + Recharts + Framer Motion + Lucide
- **WhatsApp**: whatsapp-web.js + System Chromium (Nix) on port 3001

## Application: Bulk WhatsApp Messaging SaaS Platform (WaSaaS)

Multi-user SaaS platform for bulk WhatsApp messaging via WhatsApp Web automation.

### Features
- User authentication (register/login/logout) with session-based auth
- **Real** WhatsApp QR code connection via `whatsapp-web.js` microservice (port 3001)
- Contact management with CSV import
- Message templates with variable substitution ({name}, {phone}, {company}) and call-to-action buttons
- Campaign management with bulk messaging (real sending when WhatsApp connected; simulated 90% success otherwise)
- Chat interface (WhatsApp-like conversation view)
- Message logs with status tracking (sent/failed/pending)
- Dashboard with analytics charts

### User Roles
- **admin**: Full system access
- **user**: Standard user access

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/          # Express API server (TypeScript, port 8080)
│   ├── whatsapp-service/    # whatsapp-web.js microservice (CommonJS JS, port 3001)
│   └── whatsapp-platform/   # React + Vite frontend (WaSaaS app)
├── lib/
│   ├── api-spec/            # OpenAPI spec + Orval codegen config
│   ├── api-client-react/    # Generated React Query hooks
│   ├── api-zod/             # Generated Zod schemas from OpenAPI
│   └── db/                  # Drizzle ORM schema + DB connection
├── scripts/                 # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## WhatsApp Service

The `artifacts/whatsapp-service/` directory runs a standalone Express microservice on port 3001.

- **Technology**: `whatsapp-web.js` + System Chromium from Nix (`chromium` package)
- **Chromium path**: `/nix/store/.../chromium-138.../bin/chromium-browser` (auto-detected via `findChromium()`)
- **Sessions**: Stored in `artifacts/whatsapp-service/sessions/` using `LocalAuth` strategy
- **Session ID format**: `user_{userId}_account_{accountId}`
- **API Server proxy**: `artifacts/api-server/src/routes/whatsapp.ts` proxies WhatsApp QR/status/send calls to `http://localhost:3001` (or `WHATSAPP_SERVICE_URL`)

### WhatsApp Service Endpoints
- `GET /health` — Health check
- `GET /qr/:sessionId` — Start session / get QR code (PNG data URL, polls up to 30s)
- `GET /status/:sessionId` — Session status
- `POST /send-message` — Send a text message
- `POST /send-media` — Send a media message
- `POST /disconnect/:sessionId` — Logout and disconnect
- `GET /sessions` — List active sessions

## Database Schema

Tables:
- `users` - User accounts (name, email, password_hash, company_name, phone, role)
- `contacts` - Contact management (user_id, name, phone, tags)
- `templates` - Message templates (user_id, name, message)
- `template_buttons` - CTA buttons for templates (template_id, button_text, button_url, button_type)
- `campaigns` - Messaging campaigns (user_id, campaign_name, template_id, status, counts)
- `campaign_contacts` - Campaign-contact associations
- `message_logs` - Per-message send logs (status: sent/failed/pending)
- `whatsapp_accounts` - WhatsApp session accounts per user
- `chat_messages` - Chat message history (inbound/outbound)
- `session` - Express session storage (auto-created by connect-pg-simple)

## API Routes

All routes under `/api/`:
- `GET /healthz` - Health check
- `POST /auth/register` - User registration
- `POST /auth/login` - Login
- `POST /auth/logout` - Logout
- `GET /auth/me` - Current user
- `GET /dashboard/stats` - Dashboard statistics
- `GET/POST /contacts` - List/create contacts
- `POST /contacts/import` - CSV import
- `GET/PUT/DELETE /contacts/:id` - Contact CRUD
- `GET/POST /templates` - List/create templates
- `GET/PUT/DELETE /templates/:id` - Template CRUD
- `GET/POST /campaigns` - List/create campaigns
- `DELETE /campaigns/:id` - Delete campaign
- `POST /campaigns/:id/start` - Start campaign (bulk send via WhatsApp service)
- `GET /campaigns/:id/logs` - Campaign logs
- `GET /messages/logs` - All message logs
- `GET/POST /whatsapp/accounts` - List/create WhatsApp accounts
- `GET /whatsapp/accounts/:id/qr` - Get real QR code (proxied to whatsapp-service)
- `GET /whatsapp/accounts/:id/status` - Connection status (proxied)
- `POST /whatsapp/accounts/:id/disconnect` - Disconnect (proxied)
- `GET /chat/conversations` - List conversations
- `GET /chat/conversations/:phone` - Get messages for a conversation
- `POST /chat/send` - Send a chat message

## Notes

- Session secret should be set via `SESSION_SECRET` environment variable in production.
- The `pnpm-workspace.yaml` `onlyBuiltDependencies` list includes `puppeteer` to allow Chromium download (though system Chromium from Nix is used).
- System Chromium installed via Nix (`chromium` package) at `/nix/store/...-chromium-138.../bin/chromium-browser`.
