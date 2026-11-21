"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  ShieldCheck, Eye, Compass, Camera, Sparkles, CheckCircle2, 
  AlertTriangle, ArrowLeft, ArrowRight, ArrowDown, Move, Lock
} from 'lucide-react';

export interface WorkspaceCalibrationProfile {
  center: { x: number; y: number };
  eyeLevelY: number;
  minYaw: number;
  maxYaw: number;
  screenBottomPitch: number; // Pitch boundary below which is lap gaze
  backgroundLocked: boolean;
  timestamp: number;
}

interface WorkspaceCalibrationModalProps {
  isOpen: boolean;
  onCalibrationComplete: (profile: WorkspaceCalibrationProfile) => void;
  onCancel?: () => void;
  stream?: MediaStream | null;
}

type CalibrationStep = 'intro' | 'center' | 'left' | 'right' | 'down' | 'lock' | 'complete';

export const WorkspaceCalibrationModal: React.FC<WorkspaceCalibrationModalProps> = ({
  isOpen,
  onCalibrationComplete,
  onCancel,
  stream
}) => {
  const [currentStep, setCurrentStep] = useState<CalibrationStep>('intro');
  const [progress, setProgress] = useState(0);
  const [stepTimer, setStepTimer] = useState(3);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Calibration measurements
  const profileRef = useRef<WorkspaceCalibrationProfile>({
    center: { x: 0.5, y: 0.38 },
    eyeLevelY: 0.35,
    minYaw: 0.70,
    maxYaw: 1.45,
    screenBottomPitch: 0.46,
    backgroundLocked: false,
    timestamp: Date.now()
  });

  const localStreamRef = useRef<MediaStream | null>(null);

  // Initialize camera for calibration
  useEffect(() => {
    if (!isOpen) return;

    let activeStream: MediaStream | null = null;
    const initCamera = async () => {
      try {
        if (stream && stream.active) {
          activeStream = stream;
        } else {
          activeStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
            audio: false
          });
          localStreamRef.current = activeStream;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = activeStream;
          videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        console.error("Calibration camera error:", err);
      }
    };

    initCamera();

    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => t.stop());
        localStreamRef.current = null;
      }
    };
  }, [isOpen, stream]);

  // Sample current face center & yaw from video canvas
  const sampleFaceMetrics = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return null;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const w = 120;
    const h = 90;
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    let skinCount = 0;
    let sumX = 0;
    let sumY = 0;
    let leftSkin = 0;
    let rightSkin = 0;

    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const idx = (y * w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        // Shadow/light-tolerant skin
        const isSkin = (r > 38 && g > 24 && b > 16 && (r - b) >= 4 && (r >= g || Math.abs(r - g) <= 12) && lum > 20);

        if (isSkin && y < h * 0.75 && x > w * 0.15 && x < w * 0.85) {
          skinCount++;
          sumX += x;
          sumY += y;

          if (x < w * 0.50) leftSkin++;
          else rightSkin++;
        }
      }
    }

    if (skinCount < 15) return null;

    const normCenterX = (sumX / skinCount) / w;
    const normCenterY = (sumY / skinCount) / h;
    const yawRatio = leftSkin / Math.max(1, rightSkin);

    return { normCenterX, normCenterY, yawRatio, skinCount };
  }, []);

  // Step Sequencer
  useEffect(() => {
    if (!isOpen || currentStep === 'intro' || currentStep === 'complete') return;

    let durationMs = 1200; // 1.2s per step
    if (currentStep === 'center') durationMs = 1600;

    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);

      const metrics = sampleFaceMetrics();
      if (metrics) {
        if (currentStep === 'center') {
          profileRef.current.center = { x: metrics.normCenterX, y: metrics.normCenterY };
          profileRef.current.eyeLevelY = metrics.normCenterY * 0.88;
        } else if (currentStep === 'left') {
          profileRef.current.minYaw = Math.min(profileRef.current.minYaw, Math.max(0.40, metrics.yawRatio * 0.90));
        } else if (currentStep === 'right') {
          profileRef.current.maxYaw = Math.max(profileRef.current.maxYaw, Math.min(2.20, metrics.yawRatio * 1.10));
        } else if (currentStep === 'down') {
          // Record lowest screen reading boundary (anything lower during exam is Lap Gaze!)
          profileRef.current.screenBottomPitch = Math.max(0.44, metrics.normCenterY + 0.04);
        } else if (currentStep === 'lock') {
          profileRef.current.backgroundLocked = true;
        }
      }

      if (elapsed >= durationMs) {
        clearInterval(interval);
        setProgress(0);

        // Advance to next step
        if (currentStep === 'center') setCurrentStep('left');
        else if (currentStep === 'left') setCurrentStep('right');
        else if (currentStep === 'right') setCurrentStep('down');
        else if (currentStep === 'down') setCurrentStep('lock');
        else if (currentStep === 'lock') {
          setCurrentStep('complete');
          setTimeout(() => {
            onCalibrationComplete(profileRef.current);
          }, 800);
        }
      }
    }, 50);

    return () => clearInterval(interval);
  }, [currentStep, isOpen, onCalibrationComplete, sampleFaceMetrics]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-stone-800 text-stone-100 rounded-2xl max-w-xl w-full p-6 shadow-2xl relative overflow-hidden">
        
        {/* Glow ambient accent */}
        <div className="absolute top-0 right-1/4 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
              <Compass className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-wide">Workspace & Gaze Calibration</h3>
              <p className="text-[11px] text-stone-400">Lock your workspace and calibrate 5-point screen focus</p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800">
            5-POINT CALIBRATION
          </span>
        </div>

        {/* Video Preview with Target Guide */}
        <div className="relative mt-4 aspect-video bg-black rounded-xl overflow-hidden border border-stone-800">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover -scale-x-100 opacity-80"
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Calibrating Animated Target Dot */}
          {currentStep !== 'intro' && currentStep !== 'complete' && (
            <div 
              className="absolute pointer-events-none transition-all duration-300 ease-out z-20 flex items-center justify-center"
              style={{
                left: currentStep === 'center' || currentStep === 'lock' ? '50%'
                    : currentStep === 'left' ? '18%'
                    : currentStep === 'right' ? '82%'
                    : '50%',
                top: currentStep === 'center' || currentStep === 'lock' ? '50%'
                   : currentStep === 'down' ? '84%'
                   : '50%',
                transform: 'translate(-50%, -50%)'
              }}
            >
              <div className="relative flex items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 border-2 border-emerald-400 animate-ping absolute" />
                <div className="w-6 h-6 rounded-full bg-emerald-400 border-2 border-white shadow-lg flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-white" />
                </div>
              </div>
            </div>
          )}

          {/* Step Guide Banner inside Video */}
          <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex items-center justify-between z-10">
            <div className="flex items-center gap-2">
              {currentStep === 'intro' && (
                <span className="text-xs text-stone-200">Ready to calibrate your workspace.</span>
              )}
              {currentStep === 'center' && (
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" /> Step 1/4: Look directly at the Center green dot
                </span>
              )}
              {currentStep === 'left' && (
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <ArrowLeft className="w-3.5 h-3.5" /> Step 2/4: Look at the Left screen edge
                </span>
              )}
              {currentStep === 'right' && (
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <ArrowRight className="w-3.5 h-3.5" /> Step 3/4: Look at the Right screen edge
                </span>
              )}
              {currentStep === 'down' && (
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <ArrowDown className="w-3.5 h-3.5" /> Step 4/4: Look at the Bottom of screen (reading level)
                </span>
              )}
              {currentStep === 'lock' && (
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Locking workspace background & clean desk...
                </span>
              )}
              {currentStep === 'complete' && (
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Workspace & Gaze Profile Locked!
                </span>
              )}
            </div>

            {currentStep !== 'intro' && currentStep !== 'complete' && (
              <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                {progress}%
              </span>
            )}
          </div>
        </div>

        {/* Step Progression Badges */}
        <div className="grid grid-cols-4 gap-2 mt-4 text-[11px] font-mono">
          <div className={`p-2 rounded-lg border text-center transition-colors ${
            currentStep === 'center' ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-bold'
            : currentStep === 'left' || currentStep === 'right' || currentStep === 'down' || currentStep === 'lock' || currentStep === 'complete'
            ? 'bg-stone-800/80 border-emerald-500/40 text-emerald-400'
            : 'bg-stone-800/40 border-stone-700 text-stone-500'
          }`}>
            1. Center
          </div>
          <div className={`p-2 rounded-lg border text-center transition-colors ${
            currentStep === 'left' || currentStep === 'right' ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-bold'
            : currentStep === 'down' || currentStep === 'lock' || currentStep === 'complete'
            ? 'bg-stone-800/80 border-emerald-500/40 text-emerald-400'
            : 'bg-stone-800/40 border-stone-700 text-stone-500'
          }`}>
            2. Left / Right
          </div>
          <div className={`p-2 rounded-lg border text-center transition-colors ${
            currentStep === 'down' ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-bold'
            : currentStep === 'lock' || currentStep === 'complete'
            ? 'bg-stone-800/80 border-emerald-500/40 text-emerald-400'
            : 'bg-stone-800/40 border-stone-700 text-stone-500'
          }`}>
            3. Bottom Screen
          </div>
          <div className={`p-2 rounded-lg border text-center transition-colors ${
            currentStep === 'lock' ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-bold'
            : currentStep === 'complete'
            ? 'bg-stone-800/80 border-emerald-500/40 text-emerald-400'
            : 'bg-stone-800/40 border-stone-700 text-stone-500'
          }`}>
            4. Setup Lock
          </div>
        </div>

        {/* Action Controls */}
        <div className="mt-5 flex items-center justify-between pt-4 border-t border-stone-800">
          <p className="text-[11px] text-stone-400">
            {currentStep === 'intro' ? "Ensure your hands are empty and face is centered before starting." : "Follow the moving target with your eyes."}
          </p>

          <div className="flex items-center gap-2">
            {currentStep === 'intro' ? (
              <button
                type="button"
                onClick={() => setCurrentStep('center')}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Begin 5-Sec Calibration</span>
              </button>
            ) : currentStep === 'complete' ? (
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Calibration Verified
              </div>
            ) : (
              <div className="text-xs text-stone-400 font-mono animate-pulse">
                Calibrating...
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
