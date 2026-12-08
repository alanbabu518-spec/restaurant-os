# RestaurantOS

AI-powered restaurant management platform: React + Express + PostgreSQL (Prisma), FastAPI for AI features.

## Features
Role-based access (Owner, Manager, Chef, Waiter, Cashier) · Tables · Orders (status workflow, auto stock deduction) ·
Menu · Recipes · Ingredients · Suppliers · Staff · Inventory (products, categories, warehouses, stock in/out,
purchase orders) · Expenses · Supplier invoices & payments · Dashboard.

## Run locally
```bash
# 1. Server
cd server
cp .env.example .env        # fill DATABASE_URL, DIRECT_URL, JWT_SECRET
npm install
npx prisma migrate deploy
npm run dev                 # http://localhost:5007

# 2. Client
cd client
npm install
npm run dev                 # http://localhost:5173 (proxies /api to :5007)
```
Register at `/register`. That creates the restaurant, the Owner and a default "Main Warehouse".
Create staff for the other roles from the Staff page.

## Run with Docker
```bash
docker compose up --build   # app on http://localhost:8080
```

## Tests
Create `server/.env.test` with a database whose name contains `restaurant_os_test`, then:
```bash
cd server && npm test
```

## Roles
| Role | Access |
|---|---|
| Owner / Manager | Everything (Managers cannot manage other Managers) |
| Chef | Orders (confirm/prepare/ready), recipes, ingredients, record stock usage/waste |
| Waiter | Tables, menu, create orders, mark served |
| Cashier | Orders (payment, complete), expenses (read) |

## Configuration
`CLIENT_URL` (CORS), `TAX_RATE_PERCENT` (server-side tax), `TZ` (dashboard timezone), `TRUST_PROXY` (behind a proxy).