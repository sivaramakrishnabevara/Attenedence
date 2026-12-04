# Attendance — AI Face Recognition Employee Attendance Management System

## 1. Introduction
**Attendance** is a full-stack Employee Attendance Management System using **React + Vite + TypeScript + Tailwind CSS**, **Node.js + Express + TypeScript**, **MySQL (`attendance_db`)**, and a **Python FastAPI Face Recognition API** (OpenCV YuNet + SFace + NumPy).

## 2. MySQL-Only Local Architecture
All services run locally on your Windows computer with **MySQL** as the single database server:
- **React Frontend:** `http://localhost:5173` (offline bundle, no external CDNs)
- **Node.js Backend:** `http://localhost:5001`
- **Python FastAPI Face API:** `http://127.0.0.1:8000/api/faces`
- **MySQL Database:** `localhost:3306` (`attendance_db`, including `face_embeddings` table)

### Local Face Recognition Engine
- **Detection:** OpenCV YuNet (`face_detection_yunet_2023mar.onnx`)
- **Recognition:** OpenCV SFace (`face_recognition_sface_2021dec.onnx`) producing 128-dimensional L2-normalized `float32` embeddings stored as `BLOB` in `attendance_db.face_embeddings`.
- **Matching:** NumPy Euclidean distance (`np.linalg.norm(live_embedding - stored_embedding)`) against all registered angles for the employee, using `FACE_MATCH_THRESHOLD=1.12`.
- **Note:** SFace is a local development fallback model; its embeddings and threshold are not compatible with a different production model. Re-register employee faces when deploying to a production service with a different model.

## 3. One-Command Local Startup
- **First-time setup:** Double-click `setup-local.bat`
- **Start all services:** Double-click `start-local.bat`
- **Stop managed services:** Double-click `stop-local.bat`

## 4. Database & Admin Initialization
```powershell
cd backend
npm run migrate
npm run seed:admin
```

## 5. Switching Between Local and Production Modes
- **Local Mode (`backend/.env`):**
  ```env
  FACE_API_MODE=local
  FACE_API_BASE_URL=http://127.0.0.1:8000/api/faces
  ```
- **Production Mode (`backend/.env`):**
  ```env
  FACE_API_MODE=production
  FACE_API_BASE_URL=https://YOUR_PRODUCTION_DOMAIN/api/faces
  ```
