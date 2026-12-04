import base64
import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from main import app
from face_engine import FaceValidationError, get_face_engine


def make_blank_jpeg_b64() -> str:
    img = np.zeros((240, 240, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")


def test_empty_image_validation():
    engine = get_face_engine()
    with pytest.raises(FaceValidationError, match="Empty image payload."):
        engine.extract_embedding("")


def test_invalid_base64_validation():
    engine = get_face_engine()
    with pytest.raises(FaceValidationError, match="Invalid base64 image data."):
        engine.extract_embedding("not-valid-base64!!!")


def test_no_face_detected_validation():
    engine = get_face_engine()
    with pytest.raises(FaceValidationError, match="No face detected in image."):
        engine.extract_embedding(make_blank_jpeg_b64())


def test_health_and_unregistered_status():
    with TestClient(app) as client:
        res = client.get("/api/faces/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"
        assert res.json()["storage_backend"] == "MySQL (attendance_db.face_embeddings)"

        status_res = client.get("/api/faces/status/EMP-TEST-UNREG")
        assert status_res.status_code == 200
        assert status_res.json()["registered"] is False
        assert status_res.json()["angles"] == 0
