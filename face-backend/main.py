import numpy as np
from fastapi import FastAPI, HTTPException
from config import FACE_MATCH_THRESHOLD
from database import (
    check_db_health,
    delete_employee_embeddings,
    employee_exists,
    ensure_face_embeddings_table,
    get_employee_angle_count,
    get_employee_embeddings,
    replace_employee_embeddings,
)
from face_engine import FaceValidationError, get_face_engine
from schemas import (
    FaceDeleteResponse,
    FaceRegisterRequest,
    FaceRegisterResponse,
    FaceStatusResponse,
    FaceVerifyRequest,
    FaceVerifyResponse,
    HealthResponse,
)

app = FastAPI(title="Attendance Local Face Recognition API", version="1.0.0")


@app.on_event("startup")
def startup_event() -> None:
    get_face_engine()
    try:
        ensure_face_embeddings_table()
    except Exception as exc:
        print(f"[Face API Startup Warning] Could not ensure face_embeddings table: {exc}")


@app.get("/api/faces/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    try:
        connected, count = check_db_health()
        return HealthResponse(
            status="ok" if connected else "error",
            registered_vectors=count,
            database_connected=connected,
        )
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"MySQL biometric storage unavailable: {exc}")


@app.get("/api/faces/status/{emp_id}", response_model=FaceStatusResponse)
def face_status(emp_id: str) -> FaceStatusResponse:
    angles = get_employee_angle_count(emp_id)
    return FaceStatusResponse(
        emp_id=emp_id,
        registered=angles > 0,
        angles=angles,
    )


@app.post("/api/faces/register", response_model=FaceRegisterResponse)
def register_face(payload: FaceRegisterRequest) -> FaceRegisterResponse:
    if not employee_exists(payload.emp_id):
        raise HTTPException(status_code=404, detail=f"Employee {payload.emp_id} not found.")

    engine = get_face_engine()
    embeddings = []
    for img_str in payload.images:
        try:
            emb = engine.extract_embedding(img_str)
            if emb.shape != (128,) or not np.isfinite(emb).all():
                raise FaceValidationError("Could not extract face embedding.")
            embeddings.append(emb)
        except FaceValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    registered_angles = replace_employee_embeddings(
        payload.emp_id, payload.name, embeddings
    )

    return FaceRegisterResponse(
        success=True,
        emp_id=payload.emp_id,
        registered_angles=registered_angles,
    )


@app.post("/api/faces/verify", response_model=FaceVerifyResponse)
def verify_face(payload: FaceVerifyRequest) -> FaceVerifyResponse:
    engine = get_face_engine()
    try:
        live_embedding = engine.extract_embedding(payload.image)
    except FaceValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    stored_embeddings = get_employee_embeddings(payload.emp_id)
    if not stored_embeddings:
        return FaceVerifyResponse(
            match=False,
            score=0,
            distance=None,
            reason=f"No registered biometric face found for {payload.emp_id}. Please register in Admin Dashboard first.",
        )

    distances = [float(np.linalg.norm(live_embedding - stored)) for stored in stored_embeddings]
    best_distance = min(distances)

    # Map L2 distance on unit vectors [0, 2] to a 0-100 display score
    similarity_score = round(max(0.0, min(100.0, (1.0 - (best_distance / 2.0)) * 100.0)), 1)
    is_match = best_distance <= FACE_MATCH_THRESHOLD

    if is_match:
        return FaceVerifyResponse(
            match=True,
            score=similarity_score,
            distance=round(best_distance, 4),
            reason=f"Biometric Face Verified ({similarity_score}% match, distance {best_distance:.3f})",
        )

    return FaceVerifyResponse(
        match=False,
        score=similarity_score,
        distance=round(best_distance, 4),
        reason=f"Biometric Mismatch ({similarity_score}% similarity, distance {best_distance:.3f}). Attendance rejected.",
    )


@app.delete("/api/faces/{emp_id}", response_model=FaceDeleteResponse)
def delete_face(emp_id: str) -> FaceDeleteResponse:
    deleted = delete_employee_embeddings(emp_id)
    return FaceDeleteResponse(
        success=True,
        emp_id=emp_id,
        deleted=deleted,
    )
