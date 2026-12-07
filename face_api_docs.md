# Face Recognition API Documentation

REST API reference for the Python FastAPI + PostgreSQL (`pgvector`) facial recognition service powering attendance registration and verification.

## Base URL & Interactive Docs

| Environment | Base URL |
| :--- | :--- |
| **Base URL** | `http://103.99.109.76:7080/api/faces` |
| **SSH Tunnel (Local Test)** | `http://127.0.0.1:8081/api/faces` |
| **Interactive Swagger UI** | `http://127.0.0.1:8000/docs` *(via SSH tunnel to `:8000`)* |

- **Content-Type:** `application/json`
- **Database:** PostgreSQL (`myapp_db`, table `face_rec.users`, 128-dimension `vector(128)` embeddings)

---

## Endpoints

### 1. Health Check

Checks that FastAPI and PostgreSQL (`face_rec.users`) are reachable and returns the total number of stored face vectors.

- **Method & Path:** `GET /api/faces/health`
- **Response (`200 OK`):**
  ```json
  {
    "status": "ok",
    "registered_vectors": 3
  }
  ```

---

### 2. Check Employee Face Status

Checks whether an employee has any registered face vectors in `face_rec.users`.

- **Method & Path:** `GET /api/faces/status/{emp_id}`
- **Path Parameter:**
  - `emp_id` (`string`) — Employee ID (e.g., `GSR-101`)
- **Response (`200 OK`):**
  ```json
  {
    "emp_id": "GSR-101",
    "registered": true,
    "angles": 3
  }
  ```

---

### 3. Register / Update Employee Face

Extracts 128-dimension embeddings from 1–5 images and stores them in `face_rec.users` for `emp_id`. Any existing vectors for that `emp_id` are replaced atomically.

- **Method & Path:** `POST /api/faces/register`
- **Request Body:**
  ```json
  {
    "emp_id": "GSR-101",
    "name": "Suresh Reddy",
    "images": [
      "data:image/jpeg;base64,/9j/4AAQ...",
      "data:image/jpeg;base64,/9j/4AAQ...",
      "data:image/jpeg;base64,/9j/4AAQ..."
    ]
  }
  ```

- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "emp_id": "GSR-101",
    "registered_angles": 3
  }
  ```

- **Error (`400 Bad Request`):**
  Possible `400` validation messages:
  - `"Empty image payload."`
  - `"Invalid base64 image data."`
  - `"No face detected in image."`
  - `"Multiple faces detected. Only one person may be in frame."`
  - `"Could not extract face embedding."`

---

### 4. Verify Live Face

Extracts a 128-dimension embedding from the live image and compares it against all stored vectors for `emp_id` using `pgvector` L2 (Euclidean) distance (`<->`). A match succeeds when `distance <= FACE_MATCH_THRESHOLD` (default `0.48`).

- **Method & Path:** `POST /api/faces/verify`
- **Request Body:**
  ```json
  {
    "emp_id": "GSR-101",
    "image": "data:image/jpeg;base64,/9j/4AAQ..."
  }
  ```
- **Response (`200 OK` — Verified):**
  ```json
  {
    "match": true,
    "score": 68.4,
    "distance": 0.3162,
    "reason": "Biometric Face Verified (68.4% match, distance 0.316)"
  }
  ```
- **Response (`200 OK` — Mismatch):**
  ```json
  {
    "match": false,
    "score": 34.1,
    "distance": 0.659,
    "reason": "Biometric Mismatch (34.1% similarity, distance 0.659). Attendance rejected."
  }
  ```
- **Response (`200 OK` — Not Registered):**
  ```json
  {
    "match": false,
    "score": 0,
    "reason": "No registered biometric face found for GSR-101. Please register in Admin Dashboard first."
  }
  ```

---

### 5. Delete Employee Face Vectors

Removes all stored face embeddings for an employee from `face_rec.users`.

- **Method & Path:** `DELETE /api/faces/{emp_id}`
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "emp_id": "GSR-101",
    "deleted": 3
  }
  ```
