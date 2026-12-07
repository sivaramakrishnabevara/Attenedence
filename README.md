# Attendance — AI Face Recognition Employee Attendance Management System

## 1. Architecture
- **React Frontend:** `http://localhost:5175`
- **Node.js + Express Backend:** `http://localhost:5001`
- **Main Application Database:** MySQL (`attendance_db` on `localhost:3306`)
- **Face Recognition Service:** External Python FastAPI + PostgreSQL (`pgvector`) service documented in `face_api_docs.md`.

## 2. Configuration (`backend/.env`)
Set `FACE_API_BASE_URL` to your external Face Recognition API URL (or SSH tunnel):
```env
FACE_API_MODE=production
FACE_API_BASE_URL=http://127.0.0.1:8081/api/faces
```

## 3. Startup
- **First-time setup:** Double-click `setup-local.bat`
- **Start Backend & Frontend:** Double-click `start-local.bat`
- **Stop managed processes:** Double-click `stop-local.bat`
