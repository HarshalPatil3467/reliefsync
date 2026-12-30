# ReliefSync – AI-Powered Real-Time Disaster Response & Resource Coordination System

A full-stack BE IT academic-project scaffold based on the supplied ReliefSync proposal and UI references. It is intentionally modular: the frontend is Next.js/React/TypeScript/Tailwind, the backend is FastAPI, and AI modules expose replaceable service interfaces with clearly labelled demo data when trained models are unavailable.

## Stack
- Next.js + React + TypeScript + Tailwind CSS
- FastAPI + REST/OpenAPI
- MongoDB + Redis-ready services
- Leaflet/OpenStreetMap-ready map layer
- ECharts-ready analytics
- JWT/RBAC-ready authentication
- FCM/SMTP-ready notifications
- Docker/Nginx/AWS-ready deployment
- Prometheus/Grafana/ELK-compatible observability

## Run locally
### Frontend
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:3000.

### Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Swagger: http://localhost:8000/docs

### Docker
```bash
docker compose up --build
```

## Environment
Copy `.env.example` to `.env` and set real values before production. Never expose secrets to the browser.

## AI disclaimer
Risk, allocation and demand values in the demo are **Demo AI Data**. They are not guaranteed real-world outcomes and are not based on a claimed trained disaster model. The architecture supports later integration of Random Forest/XGBoost for allocation/risk and LSTM/Prophet for demand forecasting.

## Design source alignment
The project proposal specifies centralized disaster management, shelters, volunteers, resources, donations, citizen emergency requests, real-time tracking, dashboards/analytics, Redis caching, RabbitMQ/FCM/SMTP, Leaflet/OpenStreetMap, Docker/AWS/CI-CD, and monitoring/logging. The UI references emphasize a government/emergency-operations visual language with red/orange/green/blue status semantics and role-specific dashboards.


### Frontend note
This project uses Tailwind CSS 3.x with the PostCSS plugin configuration included in `frontend/postcss.config.mjs`. Do not install the latest Tailwind CSS 4.x package into this project without migrating the PostCSS configuration.
