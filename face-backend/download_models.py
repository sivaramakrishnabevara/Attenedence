import urllib.request
from pathlib import Path
from config import MODELS_DIR, SFACE_MODEL_PATH, YUNET_MODEL_PATH

MODEL_URLS = {
    YUNET_MODEL_PATH: "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx",
    SFACE_MODEL_PATH: "https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx",
}


def download_models() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    for target_path, url in MODEL_URLS.items():
        if target_path.exists() and target_path.stat().st_size > 100_000:
            print(f"Model already exists: {target_path.name}")
            continue
        print(f"Downloading {target_path.name} from OpenCV Zoo...")
        urllib.request.urlretrieve(url, target_path)
        print(f"Saved {target_path.name} ({target_path.stat().st_size} bytes)")


if __name__ == "__main__":
    download_models()
