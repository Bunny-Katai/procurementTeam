# Procurement Team Case Study Submission

Full-stack procurement workflow implementation using React + TypeScript on the frontend and ASP.NET Core Web API on the backend.

## Tech Stack

- Frontend: React 19, TypeScript, Vite
- Backend: ASP.NET Core (.NET 10), EF Core, SQLite
- External Integration: EnterBridge case-study catalog/price API

## Repository Structure

```text
procurementTeam/
  client/                        # React UI
    src/
      App.tsx
      App.css
      services/api.ts
      types/models.ts

  server/src/Procurement.Api/    # ASP.NET Core API
    Controllers/
    Application/DTOs/
    Domain/
    Infrastructure/
```

## Architecture Overview

This project follows a backend-for-frontend pattern:

- The frontend never calls the external catalog API directly.
- The backend integrates with the external API and normalizes data.
- Orders are persisted locally in SQLite for traceability.

Key behavior:

- Product prices are captured at order submission time and stored per order item.
- Submitted order timestamps are stored as local Mountain Time values.
- The UI displays submitted times in Mountain Time for consistency.

## Prerequisites

- Node.js 20+
- .NET SDK 10.0+

Optional:

- `sqlite3` CLI (for manual DB inspection/reset)

## Quick Start

### 1) Start backend API

```bash
cd server/src/Procurement.Api
dotnet restore
dotnet run
```

Backend runs on:

- `http://localhost:5109` (default)
- Swagger UI (Development): `http://localhost:5109/swagger`

### 2) Start frontend

```bash
cd client
npm install
npm run dev
```

Frontend runs on:

- `http://localhost:5173`

If API URL changes, set:

```bash
VITE_API_BASE_URL=http://localhost:5109
```

## Build Verification

```bash
cd server/src/Procurement.Api
dotnet build

cd ../../../client
npm run build
```

## Implemented Features (UI)

- Product browsing table
  - search by SKU/name/category
  - category filter
- Create order flow
  - "Submitted by" + notes
  - select quantities per product
  - submit order to backend
- Submitted orders view
  - order status
  - item count
  - timestamp displayed in Mountain Time

## Implemented Backend Capabilities

- External catalog and price proxy endpoints
- Order create/read with local persistence
- Price snapshot capture at submit time
- Saved lists endpoints
- Item-level review endpoint with order status roll-up
- Basic price-trend analytics endpoint

## API Endpoints (summary)

- `GET /api/products`
- `GET /api/prices/{productId}/history`
- `GET /api/orders`
- `POST /api/orders`
- `POST /api/orders/from-saved-list/{savedListId}`
- `PUT /api/orders/{orderId}/items/{itemId}/review`
- `GET /api/savedlists`
- `POST /api/savedlists`
- `GET /api/analytics/price-trends?productId={id}`

## Local Database

- SQLite file: `server/src/Procurement.Api/procurement.db`
- Auto-created on backend startup via `EnsureCreated()`

Example manual inspection:

```bash
cd server/src/Procurement.Api
sqlite3 procurement.db
```

## Brief Notes on Key Decisions

- Architecture decision: Used a backend-for-frontend approach so the React client only talks to the .NET API. This keeps external API details, retries, and payload normalization on the server side.
- Architecture decision: Chose SQLite for local persistence to keep setup simple for reviewers while still demonstrating EF Core modeling and relational workflows.
- Data model decision: Modeled `Order` (header) and `OrderItem` (line items) as separate entities with one-to-many relationship and cascade delete.
- Data model decision: Stored `CapturedUnitPrice` and captured timestamp on each order item to preserve an auditable price snapshot at submit time.
- Data model decision: Kept status fields as enums to make workflow state explicit (`Submitted`, `Approved`, `PartiallyRejected`, `Rejected`).
- Built in UI: Product browsing/filtering, order creation, quantity entry, submitted-order list, and Mountain Time timestamp display.
- Built in API: Product proxy, price history proxy, order create/read, saved-list endpoints, review endpoint, and analytics endpoint.
- Skipped for this submission: Authentication/authorization, full role-based UX split, automated test suite, and production-level observability/hardening.
- Why skipped: Prioritized end-to-end procurement flow and clean architecture boundaries within case-study scope and timeline.


