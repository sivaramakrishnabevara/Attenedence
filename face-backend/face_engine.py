import base64
import threading
import cv2
import numpy as np
from config import SFACE_MODEL_PATH, YUNET_MODEL_PATH, YUNET_SCORE_THRESHOLD


class FaceValidationError(ValueError):
    """Raised when an input image fails biometric validation."""


class FaceEngine:
    def __init__(self) -> None:
        if not YUNET_MODEL_PATH.exists() or not SFACE_MODEL_PATH.exists():
            raise RuntimeError(
                "Local ONNX face models not found in face-backend/models/. Run download_models.py first."
            )
        self._lock = threading.Lock()
        self._detector = cv2.FaceDetectorYN.create(
            str(YUNET_MODEL_PATH),
            "",
            (320, 320),
            score_threshold=YUNET_SCORE_THRESHOLD,
            nms_threshold=0.3,
            top_k=5000,
        )
        self._recognizer = cv2.FaceRecognizerSF.create(str(SFACE_MODEL_PATH), "")

    def _decode_base64_image(self, image_str: str) -> np.ndarray:
        if not image_str or not isinstance(image_str, str) or not image_str.strip():
            raise FaceValidationError("Empty image payload.")

        payload = image_str.strip()
        if "," in payload and payload.lower().startswith("data:image"):
            payload = payload.split(",", 1)[1]

        try:
            raw_bytes = base64.b64decode(payload, validate=True)
        except Exception as exc:
            raise FaceValidationError("Invalid base64 image data.") from exc

        if not raw_bytes:
            raise FaceValidationError("Empty image payload.")

        arr = np.frombuffer(raw_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None or img.size == 0:
            raise FaceValidationError("Invalid base64 image data.")
        return img

    def extract_embedding(self, image_str: str) -> np.ndarray:
        """
        Decodes base64 image, detects a single face with YuNet, aligns it,
        and extracts an L2-normalized 128-dimensional SFace embedding.
        """
        img = self._decode_base64_image(image_str)
        height, width = img.shape[:2]

        with self._lock:
            self._detector.setInputSize((width, height))
            _, faces = self._detector.detect(img)

            if faces is None or len(faces) == 0:
                raise FaceValidationError("No face detected in image.")
            if len(faces) > 1:
                raise FaceValidationError(
                    "Multiple faces detected. Only one person may be in frame."
                )

            try:
                aligned = self._recognizer.alignCrop(img, faces[0])
                feature = self._recognizer.feature(aligned)
            except Exception as exc:
                raise FaceValidationError("Could not extract face embedding.") from exc

        vec = feature.flatten().astype(np.float32)
        if vec.shape[0] != 128:
            raise FaceValidationError("Could not extract face embedding.")

        norm = float(np.linalg.norm(vec))
        if norm <= 1e-8 or np.isnan(norm):
            raise FaceValidationError("Could not extract face embedding.")

        return vec / norm


_engine_instance: FaceEngine | None = None


def get_face_engine() -> FaceEngine:
    global _engine_instance
    if _engine_instance is None:
        _engine_instance = FaceEngine()
    return _engine_instance
