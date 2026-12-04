from typing import List, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    registered_vectors: int
    database_connected: bool = True
    storage_backend: str = "MySQL (attendance_db.face_embeddings)"
    detection_model: str = "OpenCV YuNet"
    recognition_model: str = "OpenCV SFace"


class FaceStatusResponse(BaseModel):
    emp_id: str
    registered: bool
    angles: int


class FaceRegisterRequest(BaseModel):
    emp_id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    images: List[str] = Field(..., min_length=1, max_length=5)


class FaceRegisterResponse(BaseModel):
    success: bool
    emp_id: str
    registered_angles: int


class FaceVerifyRequest(BaseModel):
    emp_id: str = Field(..., min_length=1)
    image: str


class FaceVerifyResponse(BaseModel):
    match: bool
    score: float
    distance: Optional[float] = None
    reason: str


class FaceDeleteResponse(BaseModel):
    success: bool
    emp_id: str
    deleted: int
