import os
import sys
import io
import time
import base64
from typing import Dict, Any, Optional, Tuple, List
import numpy as np
from PIL import Image
import cv2

# Ensure Ultralytics config stays inside workspace
os.environ['YOLO_CONFIG_DIR'] = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "Ultralytics")

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
YOLO_PT_PATH = os.path.join(MODEL_DIR, "yolov8n.pt")
PYTHON_ENV_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "ai_training_env", "Scripts", "python.exe")

class ProctorPhoneDetector:
    _instance = None

    def __init__(self):
        self.model = None
        self.device = 'cpu'
        self._init_model()

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _init_model(self):
        try:
            import torch
            from ultralytics import YOLO

            if torch.cuda.is_available():
                self.device = 'cuda:0'
                print(f"[ProctorDetector] CUDA GPU Active: {torch.cuda.get_device_name(0)}")
            else:
                self.device = 'cpu'
                print("[ProctorDetector] Running on CPU (CUDA not available)")

            if os.path.exists(YOLO_PT_PATH):
                self.model = YOLO(YOLO_PT_PATH)
                print(f"[ProctorDetector] Successfully loaded YOLOv8 from {YOLO_PT_PATH} on {self.device}")
            else:
                print(f"[ProctorDetector] Warning: Model file not found at {YOLO_PT_PATH}")
        except Exception as e:
            print(f"[ProctorDetector] Model initialization error: {e}")

    def estimate_gaze_from_frame(self, img_np: np.ndarray, candidate_bbox: Optional[List[int]] = None) -> Dict[str, Any]:
        """
        Analyzes eye-to-forehead illumination ratio and ocular cast shadow.
        Looking at screen: monitor backlight illuminates cornea & eyes (ratio >= 0.95).
        Looking down at lap/phone: brow ridges & eyelids shadow the eye socket, causing ratio < 0.85 and high contrast shadow.
        Looking away sideways: horizontal cheek luminance ratio deviates from symmetry (< 0.65 or > 1.55).
        """
        try:
            gray = cv2.cvtColor(img_np, cv2.COLOR_RGB2GRAY)
            h, w = gray.shape

            # Use candidate bounding box if available, otherwise central upper quadrant
            if candidate_bbox and len(candidate_bbox) == 4:
                cx, cy, cw, ch = candidate_bbox
                upper = gray[max(0, cy + int(ch * 0.12)):min(h, cy + int(ch * 0.45)), max(0, cx + int(cw * 0.20)):min(w, cx + int(cw * 0.80))]
            else:
                upper = gray[int(0.18 * h):int(0.55 * h), int(0.25 * w):int(0.75 * w)]

            uh, uw = upper.shape
            if uh < 10 or uw < 10:
                return {"status": "center", "confidence": 0.50, "ratio": 1.0}

            forehead = upper[:int(0.35 * uh), :]
            eyes = upper[int(0.35 * uh):int(0.75 * uh), :]

            f_lum = float(np.mean(forehead))
            e_lum = float(np.mean(eyes))
            e_std = float(np.std(eyes))

            left_side = float(np.mean(upper[:, :int(0.45 * uw)]))
            right_side = float(max(1.0, np.mean(upper[:, int(0.55 * uw):])))
            yaw_ratio = left_side / right_side
            ratio = round(e_lum / max(1.0, f_lum), 3)

            if ratio < 0.85 or e_std > 42:
                return {"status": "downward_lap", "confidence": 0.92, "ratio": ratio}
            elif yaw_ratio < 0.62 or yaw_ratio > 1.58:
                return {"status": "away", "confidence": 0.88, "ratio": ratio}
            else:
                return {"status": "center", "confidence": 0.96, "ratio": ratio}
        except Exception as e:
            return {"status": "center", "confidence": 0.50, "ratio": 1.0}

    def detect_from_bytes(self, img_bytes: bytes, confidence_threshold: float = 0.10) -> Dict[str, Any]:
        """
        Detects prohibited mobile phones, remote electronic devices, secondary laptops/screens,
        counts candidates, and performs ocular gaze estimation with high sensitivity.
        """
        t0 = time.time()

        if self.model is None:
            self._init_model()

        if self.model is not None:
            try:
                image = Image.open(io.BytesIO(img_bytes)).convert("RGB")
                orig_w, orig_h = image.size
                img_np = np.array(image)

                # Low confidence threshold (0.07) so angled, case-covered, or dimly-lit mobile phones are captured
                results = self.model(img_np, device=self.device, conf=0.07, verbose=False)
                res = results[0]

                best_gadget: Optional[Dict[str, Any]] = None
                best_conf = 0.0
                person_count = 0
                candidate_box = None
                max_person_area = 0

                for box in res.boxes:
                    cls_id = int(box.cls[0])
                    cls_name = self.model.names[cls_id]
                    conf = float(box.conf[0])
                    xyxy = box.xyxy[0].tolist()

                    bx = max(0, int(xyxy[0]))
                    by = max(0, int(xyxy[1]))
                    bw = min(orig_w - bx, int(xyxy[2] - xyxy[0]))
                    bh = min(orig_h - by, int(xyxy[3] - xyxy[1]))
                    area = bw * bh

                    # Track human candidate
                    if cls_name == 'person':
                        person_count += 1
                        if area > max_person_area:
                            max_person_area = area
                            candidate_box = [bx, by, bw, bh]

                    # Prohibited Gadget Detection:
                    is_gadget = False
                    gadget_label = 'MOBILE PHONE'

                    if cls_name == 'cell phone' and conf >= min(confidence_threshold, 0.10):
                        is_gadget = True
                        gadget_label = 'MOBILE PHONE (AI VISION CONFIRMED)'
                    elif cls_name == 'remote' and conf >= min(confidence_threshold, 0.08):
                        # Remote class on COCO models heavily triggers on smartphones held in hands
                        is_gadget = True
                        gadget_label = 'MOBILE PHONE / GADGET (AI VISION CONFIRMED)'
                    elif cls_name in ['mouse', 'book', 'wallet'] and conf >= 0.10:
                        # Handheld oblong slab in lower torso/lap/hand area
                        long_side = max(bw, bh)
                        short_side = max(1, min(bw, bh))
                        ar = long_side / short_side
                        if 1.2 <= ar <= 3.2 and 400 < area < 40000:
                            is_gadget = True
                            gadget_label = 'HANDHELD DEVICE / SMARTPHONE (SUSPECT OBJECT)'
                    elif cls_name == 'laptop' and conf >= 0.35 and area > 10000:
                        is_gadget = True
                        gadget_label = 'SECONDARY LAPTOP / SCREEN'
                    elif cls_name == 'tv' and conf >= 0.40 and area > 15000:
                        is_gadget = True
                        gadget_label = 'EXTERNAL MONITOR'

                    if is_gadget and conf > best_conf:
                        best_conf = conf
                        best_gadget = {
                            "detected": True,
                            "confidence": round(conf, 4),
                            "label": gadget_label,
                            "bbox": [bx, by, bw, bh]
                        }

                gaze_data = self.estimate_gaze_from_frame(img_np, candidate_box)
                inf_time = round((time.time() - t0) * 1000, 2)

                if best_gadget is not None:
                    return {
                        **best_gadget,
                        "person_count": person_count,
                        "candidate_bbox": candidate_box,
                        "gaze": gaze_data,
                        "inference_time_ms": inf_time
                    }
                else:
                    return {
                        "detected": False,
                        "confidence": round(best_conf, 4),
                        "label": "",
                        "bbox": [],
                        "person_count": person_count,
                        "candidate_bbox": candidate_box,
                        "gaze": gaze_data,
                        "inference_time_ms": inf_time
                    }
            except Exception as e:
                print(f"[ProctorDetector] Detection run error: {e}")

        return {
            "detected": False,
            "confidence": 0.0,
            "label": "",
            "bbox": [],
            "person_count": 1,
            "candidate_bbox": None,
            "gaze": {"status": "center", "confidence": 0.5, "ratio": 1.0},
            "inference_time_ms": 0
        }

detector = ProctorPhoneDetector.get_instance()
