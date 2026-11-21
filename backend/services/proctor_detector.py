import os
import sys
import base64
import io
import time
from typing import Dict, Any, Optional, Tuple, List
import numpy as np

# Path to the exported ONNX model
MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
MODEL_PATH = os.path.join(MODEL_DIR, "proctor_phone_yolov8n.onnx")
PYTHON_ENV_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "ai_training_env", "Scripts", "python.exe")

class ProctorPhoneDetector:
    _instance = None

    def __init__(self):
        self.session = None
        self.input_name = None
        self.output_name = None
        self.img_size = (416, 416)
        self._init_session()

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _init_session(self):
        try:
            import onnxruntime as ort
            if os.path.exists(MODEL_PATH):
                # Try CUDAExecutionProvider if available on RTX 3050, fallback to CPUExecutionProvider
                providers = ['CUDAExecutionProvider', 'CPUExecutionProvider']
                try:
                    self.session = ort.InferenceSession(MODEL_PATH, providers=providers)
                except Exception:
                    self.session = ort.InferenceSession(MODEL_PATH, providers=['CPUExecutionProvider'])
                self.input_name = self.session.get_inputs()[0].name
                self.output_name = self.session.get_outputs()[0].name
                print(f"[ProctorDetector] Successfully loaded ONNX model from {MODEL_PATH} using providers {self.session.get_providers()}")
            else:
                print(f"[ProctorDetector] Warning: Model file not found at {MODEL_PATH}")
        except ImportError:
            print("[ProctorDetector] Note: onnxruntime not directly installed in current interpreter; will use bridge fallback.")
        except Exception as e:
            print(f"[ProctorDetector] Initialization error: {e}")

    def preprocess_image(self, img_bytes: bytes) -> Tuple[Optional[np.ndarray], int, int]:
        """
        Decodes image bytes, resizes to (416, 416), normalizes to [0, 1] RGB,
        and returns (tensor BCHW, orig_width, orig_height).
        """
        try:
            from PIL import Image
            image = Image.open(io.BytesIO(img_bytes)).convert("RGB")
            orig_w, orig_h = image.size
            resized = image.resize(self.img_size, Image.Resampling.BILINEAR)
            img_arr = np.array(resized, dtype=np.float32) / 255.0
            # HWC to CHW
            img_arr = np.transpose(img_arr, (2, 0, 1))
            # CHW to BCHW
            tensor = np.expand_dims(img_arr, axis=0)
            return tensor, orig_w, orig_h
        except Exception as e:
            print(f"[ProctorDetector] Preprocessing error: {e}")
            return None, 0, 0

    def detect_from_bytes(self, img_bytes: bytes, confidence_threshold: float = 0.35) -> Dict[str, Any]:
        """
        Detects prohibited mobile phones in an image frame.
        Returns a dict:
        {
            "detected": bool,
            "confidence": float,
            "label": str,
            "bbox": [x, y, w, h] (normalized 0-1 or pixel relative),
            "inference_time_ms": float
        }
        """
        t0 = time.time()

        # If onnxruntime is loaded in this process
        if self.session is not None:
            tensor, orig_w, orig_h = self.preprocess_image(img_bytes)
            if tensor is None:
                return {"detected": False, "confidence": 0.0, "label": "", "bbox": [], "inference_time_ms": 0}

            try:
                outputs = self.session.run([self.output_name], {self.input_name: tensor})
                # Shape: [1, 5, num_anchors]
                output = outputs[0][0]
                scores = output[4, :]
                max_score = float(np.max(scores))
                best_idx = int(np.argmax(scores))

                inf_time = round((time.time() - t0) * 1000, 2)

                if max_score >= confidence_threshold:
                    box = output[:4, best_idx]
                    # Convert YOLO cx, cy, w, h (on 416x416) to orig image bbox [x, y, w, h]
                    cx, cy, bw, bh = box[0], box[1], box[2], box[3]
                    scale_x = orig_w / 416.0
                    scale_y = orig_h / 416.0
                    x = max(0, int((cx - bw / 2) * scale_x))
                    y = max(0, int((cy - bh / 2) * scale_y))
                    w = min(orig_w - x, int(bw * scale_x))
                    h = min(orig_h - y, int(bh * scale_y))

                    return {
                        "detected": True,
                        "confidence": round(max_score, 4),
                        "label": "MOBILE PHONE (RTX-TRAINED AI CONFIRMED)",
                        "bbox": [x, y, w, h],
                        "inference_time_ms": inf_time
                    }
                else:
                    return {
                        "detected": False,
                        "confidence": round(max_score, 4),
                        "label": "",
                        "bbox": [],
                        "inference_time_ms": inf_time
                    }
            except Exception as e:
                print(f"[ProctorDetector] Inference run error: {e}")

        # Fallback: Run via ai_training_env subprocess if not in-process
        if os.path.exists(PYTHON_ENV_PATH):
            return self._detect_via_subprocess(img_bytes, confidence_threshold)

        return {"detected": False, "confidence": 0.0, "label": "", "bbox": [], "inference_time_ms": 0}

    def _detect_via_subprocess(self, img_bytes: bytes, confidence_threshold: float) -> Dict[str, Any]:
        try:
            import subprocess
            import json
            b64_str = base64.b64encode(img_bytes).decode('ascii')
            script = f"""
import base64, io, sys, json
import numpy as np
from PIL import Image
import onnxruntime as ort

sess = ort.InferenceSession(r'{MODEL_PATH}', providers=['CUDAExecutionProvider', 'CPUExecutionProvider'])
inp_name = sess.get_inputs()[0].name

b64 = sys.stdin.read().strip()
data = base64.b64decode(b64)
img = Image.open(io.BytesIO(data)).convert('RGB')
orig_w, orig_h = img.size
resized = img.resize((416, 416), Image.Resampling.BILINEAR)
arr = np.array(resized, dtype=np.float32) / 255.0
arr = np.transpose(arr, (2, 0, 1))
tensor = np.expand_dims(arr, axis=0)

out = sess.run(None, {{inp_name: tensor}})[0][0]
scores = out[4, :]
max_score = float(np.max(scores))
best_idx = int(np.argmax(scores))

if max_score >= {confidence_threshold}:
    box = out[:4, best_idx]
    cx, cy, bw, bh = box[0], box[1], box[2], box[3]
    scale_x = orig_w / 416.0
    scale_y = orig_h / 416.0
    x = max(0, int((cx - bw / 2) * scale_x))
    y = max(0, int((cy - bh / 2) * scale_y))
    w = min(orig_w - x, int(bw * scale_x))
    h = min(orig_h - y, int(bh * scale_y))
    print(json.dumps({{"detected": True, "confidence": round(max_score, 4), "label": "MOBILE PHONE (RTX-TRAINED AI CONFIRMED)", "bbox": [x, y, w, h]}}))
else:
    print(json.dumps({{"detected": False, "confidence": round(max_score, 4), "label": "", "bbox": []}}))
"""
            p = subprocess.Popen(
                [PYTHON_ENV_PATH, "-c", script],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True
            )
            stdout, stderr = p.communicate(input=b64_str, timeout=6)
            if p.returncode == 0 and stdout.strip():
                return json.loads(stdout.strip())
            else:
                print(f"[ProctorDetector] Subprocess error: {stderr}")
        except Exception as e:
            print(f"[ProctorDetector] Bridge error: {e}")
        return {"detected": False, "confidence": 0.0, "label": "", "bbox": [], "inference_time_ms": 0}

detector = ProctorPhoneDetector.get_instance()
