# RestaurantOS: AI-Powered Restaurant Management Platform

A full-stack restaurant management platform with role-based access, inventory and purchasing, supplier invoices and payments, and an **AI invoice processing module** that reads printed and handwritten supplier invoices, lets a human review the result, and saves it as a purchase with stock updates and an Excel expense register.

| | |
|---|---|
| **Live application** | `restaurant-os-nu-steel.vercel.app` |
| **Backend API** | `https://restaurant-os-1-ekr8.onrender.com/api/health` |

> The backend runs on a free Render instance and sleeps when idle. The first request after a break can take 30 to 60 seconds. Open the API health link above first, then the app.

---

## Contents

1. [Architecture](#architecture)
2. [Tech stack](#tech-stack)
3. [AI invoice processing](#ai-invoice-processing)
4. [Other features](#other-features)
5. [Run locally](#run-locally)
6. [Run with Docker](#run-with-docker)
7. [Environment variables](#environment-variables)
8. [Deployment](#deployment)
9. [Roles and permissions](#roles-and-permissions)
10. [API overview](#api-overview)
11. [Testing](#testing)
12. [Design decisions and assumptions](#design-decisions-and-assumptions)
13. [Known limitations](#known-limitations)

---

## Architecture

```
 Browser (React SPA, Vercel)
        │  /api/*  (Vercel rewrite → same-site cookies)
        ▼
 Express API (Render) ──► PostgreSQL (Neon, via Prisma)
        │
        │  X-Internal-Token (service-to-service)
        ▼
 FastAPI AI service (Render) ──► Gemini API (primary)
                              └► Tesseract OCR (fallback)
```

- The **browser never talks to the AI service**. Express authenticates the user, checks permissions, forwards the file, and stores the result.
- The AI service accepts requests only with a shared internal token.
- The frontend calls `/api/...` on its own domain. In production a Vercel rewrite proxies this to the backend, so auth cookies stay same-site and no CORS or cross-site cookie setup is needed.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS, Axios |
| Backend | Node.js, Express 5, Prisma ORM, Zod validation, Multer, ExcelJS |
| Database | PostgreSQL (Neon) |
| AI service | Python, FastAPI, Gemini API, PyMuPDF, Tesseract (pytesseract), Pillow |
| Auth | JWT access and refresh tokens in cookies, bcrypt, rate-limited login |
| Security | Helmet, CORS allow-list, role-based permission middleware, internal service token |
| Testing | Vitest and Supertest (server), Pytest (AI service) |
| Deployment | Vercel (client), Render (server and AI service), Neon (database), Docker Compose for local |

---

## AI invoice processing

### Workflow

1. **Upload** a supplier invoice (PDF, JPG, PNG, WEBP, TIFF; up to 10 MB).
2. **Extract.** The AI service renders PDFs to images and sends every page to Gemini with a strict JSON schema prompt. If Gemini is unavailable or fails, it falls back to Tesseract OCR with rule-based parsing.
3. **Normalize.** Amounts, dates and line items are cleaned (see below).
4. **Review.** The user sees the extracted fields next to an editable form. Nothing is saved yet.
5. **Save.** The reviewed invoice becomes a **purchase**: line items are stored, stock is increased in the default warehouse, stock movements are recorded, and the invoice document is marked `SAVED`.
6. **Export.** An Excel **expense register** can be downloaded at any time.

### What is extracted

Supplier name, customer (Bill To) name, invoice number, invoice date, due date, subtotal, tax, total, currency, and line items (description, quantity, unit, unit price, line total). Printed and handwritten invoices are both supported.

### Accuracy and safety measures

- **Supplier vs customer separation.** The prompt distinguishes `From / Seller / Vendor` from `Bill To / Customer`. If both come back identical, the supplier is cleared and a warning is shown.
- **No automatic ingredient mapping.** OCR descriptions are never fuzzy-matched to ingredients, because partial matches caused wrong mappings (for example "Coffee" matched to "Basmati rice"). The user selects each ingredient manually.
- **No invented values.** Missing quantity or price stays empty and must be reviewed. Missing unit price or line total is derived only by plain arithmetic from printed values.
- **Cross-checks.** The service warns when line totals do not match the subtotal, or when subtotal + tax does not match the total.
- **Date normalization.** Handles formats such as `February 20, 2026`, `20/02/2026`, `20-Feb-2026`. Day-first formats are tried before month-first.
- **Human in the loop.** The UI states that OCR assists but does not approve. The user must confirm before anything is stored.

### Purchase calculation and validation rules

- A purchase **requires at least one mapped ingredient**, because it updates stock.
- The **server calculates the total**: `sum(line quantity × unit cost) + tax`. A client-supplied total is never trusted, so tax is counted exactly once.
- Unit costs stay **pre-tax**, so stock valuation is not inflated by tax.
- Money is calculated in integer cents to avoid floating-point errors.
- The whole save runs in **one database transaction**: purchase, items, invoice status, stock changes and stock movements either all succeed or all roll back.
- An invoice document can be used **only once** (status `REVIEW` to `SAVED`), and only within the same restaurant.
- Missing supplier-ingredient links are created automatically on save, since a reviewed invoice shows the supplier sells those items.
- Duplicate invoice numbers for the same supplier are rejected with a clear 409 error.

### Expense register (Excel export)

`GET /api/invoice-processing/export` produces a workbook with three sheets:

| Sheet | Content |
|---|---|
| **Supplier Invoices** | Purchase and invoice numbers, supplier, dates, ingredient lines, taxable amount, tax, invoice total, paid amount, payment status |
| **Operating Expenses** | Date, title, category, amount, notes, recorded by |
| **Extracted Invoices** | Every uploaded invoice, including ones not yet saved, with status and the raw extracted JSON |

### Using the sample invoices

1. Register, then create a supplier matching the invoice's seller (for example `My company`).
2. Create the ingredients the invoice lists (for example `Coffee`, `Cups`).
3. Open **AI Invoice**, upload a sample, map each line to an ingredient, check quantities, prices and tax.
4. Save, then check **Supplier Invoices** and stock levels.
5. Download the expense register.

---

## Other features

- **Role-based access** for Owner, Manager, Chef, Waiter and Cashier
- **Tables, menu, recipes, ingredients, suppliers, staff**
- **Orders** with a status workflow and automatic stock deduction from recipes
- **Inventory**: products, categories, warehouses, stock in/out, stock transfers, purchase orders
- **Expenses**, **supplier invoices** and **payments** (partial payments supported, overpayment blocked)
- **Dashboard** with business metrics
- **AI insights**: shortage analysis, reorder recommendations, menu pricing suggestions, preparation time estimates, waste analysis

---

## Run locally

**Prerequisites:** Node.js 20+, Python 3.12+, a PostgreSQL database (Neon or local), a Gemini API key, and optionally Tesseract OCR for the fallback.

### 1. Database and server

```bash
cd server
cp .env.example .env          # fill in the values (see Environment variables)
npm install
npx prisma migrate deploy
npm run dev                   # http://localhost:5007
```

### 2. AI service

```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # set GEMINI_API_KEY and AI_SERVICE_TOKEN
uvicorn app.main:app --reload --port 8000
```

`AI_SERVICE_TOKEN` must be **identical** in `server/.env` and `ai-service/.env`.

To use the Tesseract fallback, install Tesseract. On Windows, set `TESSERACT_CMD` to the executable path. The Docker image installs it automatically.

### 3. Client

```bash
cd client
npm install
npm run dev                   # http://localhost:5173 (proxies /api to :5007)
```

Open `http://localhost:5173/register` to create your restaurant and Owner account.

---

## Run with Docker

```bash
docker compose up --build     # app on http://localhost:8080
```

This starts PostgreSQL, the AI service, the API and the client behind nginx. Set `GEMINI_API_KEY` for the AI service (for example in a root `.env` file or the compose environment) to enable Gemini extraction.

---

## Environment variables

### Server (`server/.env`)

| Variable | Purpose |
|---|---|
| `PORT` | API port (default 5007) |
| `DATABASE_URL` | PostgreSQL connection string (Neon **pooled** URL) |
| `DIRECT_URL` | Direct connection string, used for migrations |
| `JWT_SECRET` | Secret for signing tokens |
| `JWT_EXPIRES_IN` | Access token lifetime |
| `NODE_ENV` | `development` or `production` |
| `CLIENT_URL` | Allowed CORS origin (the frontend URL) |
| `TAX_RATE_PERCENT` | Server-side tax rate for orders |
| `TZ` | Dashboard timezone (default `Asia/Kolkata`) |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy such as Render |
| `COOKIE_SAMESITE` | Cookie SameSite policy (default `lax`) |
| `AI_SERVICE_URL` | Base URL of the FastAPI service |
| `AI_SERVICE_TOKEN` | Shared internal token (must match the AI service) |

### AI service (`ai-service/.env`)

| Variable | Purpose |
|---|---|
| `AI_SERVICE_TOKEN` | Shared internal token |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Model name (default `gemini-2.5-flash`) |
| `TESSERACT_CMD` | Optional path to the Tesseract binary |

Real `.env` files are git-ignored; only `.env.example` files are committed.

---

## Deployment

Deploy in this order, because each step needs the URL from the previous one.

1. **Database (Neon).** Run `npx prisma migrate deploy` from `server/` against the Neon direct URL.
2. **AI service (Render).** Root `ai-service`; build `pip install -r requirements.txt`; start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_SERVICE_TOKEN`.
3. **API (Render).** Root `server`; build `npm install && npx prisma generate`; start `node src/server.js`. Set the server variables above, with `AI_SERVICE_URL` pointing at step 2, `TRUST_PROXY=1`, `NODE_ENV=production`.
4. **Client (Vercel).** Root `client`, framework Vite. `client/vercel.json` proxies `/api/*` to the Render API and falls back to `index.html` for client-side routes.
5. Set `CLIENT_URL` on the API to the final Vercel URL.

---

## Roles and permissions

| Role | Access |
|---|---|
| **Owner / Manager** | Everything (Managers cannot manage other Managers) |
| **Chef** | Orders (confirm, prepare, ready), recipes, ingredients, record stock usage and waste |
| **Waiter** | Tables, menu, create orders, mark served |
| **Cashier** | Orders (payment, complete), expenses (read) |

Permissions are defined in one place (`server/src/config/rolePermissions.js`) and enforced by middleware on every route.

---

## API overview

All routes are under `/api` and require authentication unless noted.

| Area | Endpoints |
|---|---|
| Health | `GET /health` (public) |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` |
| Core | `/staff`, `/tables`, `/menu`, `/ingredients`, `/suppliers`, `/recipes`, `/orders`, `/dashboard` |
| Inventory | `/inventory`, `/purchase-orders` |
| Finance | `/expenses`, `/purchases` (create, list, record payment) |
| Invoice AI | `POST /invoice-processing/extract`, `GET /invoice-processing/documents/:id`, `GET /invoice-processing/export` |
| AI insights | `GET /ai/insights` |

Internal AI service (token required): `POST /api/v1/invoices/extract`, `POST /api/v1/insights`, `GET /health`.

---

## Testing

```bash
# Server: create server/.env.test with a database whose name contains restaurant_os_test
cd server && npm test

# AI service
cd ai-service && pytest
```

The server suite covers authentication, staff, tables, orders with inventory deduction, purchases, purchase orders and invoice processing. The AI service tests cover invoice parsing and insights.

---

## Design decisions and assumptions

- **Human review before saving.** OCR on handwriting is never perfect, so the extraction is a draft. This trades speed for correctness in financial data.
- **Gemini first, Tesseract fallback.** Gemini handles handwriting and layout far better; Tesseract keeps the feature working when the API is unavailable.
- **Server-side totals.** The backend recomputes money in cents rather than trusting the client.
- **Transactions everywhere money and stock move together,** so a failure cannot leave stock changed without a purchase record (or the reverse).
- **Invoice files stored in the database,** so the solution works on hosts with ephemeral disks such as Render.
- **Same-site proxying on Vercel** instead of cross-site cookies, for reliable cookie authentication.
- **Currency.** The app is built for INR. Amounts are displayed and stored as rupees.

## Known limitations

- **Single currency.** Some sample invoices are printed in dollars; their numbers are stored as rupees without conversion. Multi-currency support is a planned improvement.
- **Free-tier cold starts** on Render delay the first request.
- **Handwriting accuracy** depends on image quality. The review step exists for this reason.
- **Tesseract fallback** is less accurate than Gemini and does not extract line items.
- **Manual ingredient mapping** is required for each invoice line. Suggesting matches from past mappings is a possible next step.
