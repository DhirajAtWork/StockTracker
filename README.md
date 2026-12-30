# StockTracker (MERN)

Mobile-first single-page MERN stock management application with separate `frontend/` and `backend/` folders.

## Features

- **Single-page responsive UI** designed primarily for phones (touch-friendly steppers, sticky search/filter bar, bottom-sheet modal).
- **Categories**: `General` and `Petronas` stock categories with live counts.
- **Search & Filter**: Search by product name, notes, or category and filter by `All` / `General` / `Petronas`.
- **Stock Maintenance**: Add products, quick `+` / `-` stock adjustments, edit product details, low-stock alerts, and delete products.

## Structure

- `backend/` — Express, Mongoose, CORS, dotenv API server (`/api/health`, `/api/products`)
- `frontend/` — React + Vite client with `/api` proxy to `http://localhost:5000`

## Setup

### 1. Backend

```bash
cd backend
npm install
# Update .env with your MongoDB URI if needed
npm run dev
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

- Frontend runs on `http://localhost:5173`
- Backend runs on `http://localhost:5000`
