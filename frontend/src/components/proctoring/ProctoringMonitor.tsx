"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { 
  ShieldAlert, ShieldCheck, Camera, CameraOff, Video, AlertTriangle, 
  Smartphone, Eye, Users, ChevronDown, ChevronUp, Bell, Volume2, 
  VolumeX, Maximize2, Minimize2, Mic, MicOff, Lock, RefreshCw, Cpu
} from 'lucide-react';
import { 
  getOrLoadProctoringModel, 
  getCachedProctoringModel, 
  isProctoringModelReady 
} from '@/lib/proctoringModelLoader';
import { verifyProctorFrame } from '@/lib/api';


export interface ProctoringViolation {
  id: string;
  timestamp: string;
  type: 
    | 'mobile_phone' 
    | 'multiple_faces' 
    | 'no_face' 
    | 'tab_switch' 
    | 'screenshot_attempt' 
    | 'window_blur' 
    | 'blind_spot_gaze' 
    | 'camera_tilt'
    | 'audio_leak'
    | 'camera_disconnected';
  category: 'tab_switch' | 'webcam_issue' | 'voice_leak' | 'blind_spot_gaze' | 'security';
  strikeCount: number;
  isPenaltyFlag: boolean;
  reason: string;
  confidence?: number;
}

export interface CategoryStrikeStats {
  tabSwitchStrikes: number;
  webcamStrikes: number;
  voiceStrikes: number;
  gazeStrikes: number;
  tabPenaltyFlags: number;
  webcamPenaltyFlags: number;
  voicePenaltyFlags: number;
  gazePenaltyFlags: number;
  totalPenaltyFlags: number;
}

function computeIoU(b1: [number, number, number, number] | number[], b2: [number, number, number, number] | number[]): number {
  const [x1, y1, w1, h1] = b1;
  const [x2, y2, w2, h2] = b2;
  const ix1 = Math.max(x1, x2);
  const iy1 = Math.max(y1, y2);
  const ix2 = Math.min(x1 + w1, x2 + w2);
  const iy2 = Math.min(y1 + h1, y2 + h2);
  const iw = Math.max(0, ix2 - ix1);
  const ih = Math.max(0, iy2 - iy1);
  const interArea = iw * ih;
  const unionArea = (w1 * h1) + (w2 * h2) - interArea;
  if (unionArea <= 0) return 0;
  return interArea / unionArea;
}

interface QuestionAudioMetadata {
  questionKeywords: string[];
  questionPhrases: string[];
  questionTrigrams: string[];
  rareKeywords: string[];
  optionPhrases: { text: string; phrase: string }[];
  optionKeywordsMap: { text: string; keywords: string[] }[];
}

interface ProctoringMonitorProps {
  onViolation?: (violation: ProctoringViolation) => void;
  onCategoryStrikeChange?: (stats: CategoryStrikeStats) => void;
  onGazeStatusChange?: (status: 'center' | 'downward_lap' | 'away' | 'tilted') => void;
  isActive?: boolean;
  variant?: 'floating' | 'interview' | 'compact';
  title?: string;
  currentQuestionText?: string;
  currentOptions?: string[];
  onBlackoutChange?: (isBlackedOut: boolean) => void;
  onCameraStatusChange?: (isActive: boolean, error?: string | null) => void;
  onModelStatusChange?: (isLoaded: boolean, isLoading: boolean, error?: string | null) => void;
  retryCameraTrigger?: number;
}

const COMMON_STOPWORDS = new Set([
  'what', 'which', 'where', 'when', 'from', 'with', 'this', 'that', 'these',
  'those', 'have', 'been', 'will', 'would', 'could', 'should', 'about', 'there',
  'their', 'output', 'following', 'code', 'function', 'return', 'program', 'given',
  'true', 'false', 'select', 'correct', 'option', 'choose', 'below'
]);

export const ProctoringMonitor: React.FC<ProctoringMonitorProps> = ({
  onViolation,
  onCategoryStrikeChange,
  onGazeStatusChange,
  isActive = true,
  variant = 'floating',
  title = "AI Proctoring Guard",
  currentQuestionText = "",
  currentOptions = [],
  onBlackoutChange,
  onCameraStatusChange,
  onModelStatusChange,
  retryCameraTrigger = 0
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [violations, setViolations] = useState<ProctoringViolation[]>([]);
  const [latestAlert, setLatestAlert] = useState<ProctoringViolation | null>(null);
  const [isAlertVisible, setIsAlertVisible] = useState(false);
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  // Categorized Strike Rule States: 3 Strikes Standard • 10 Gaze Warnings
  const [tabSwitchStrikes, setTabSwitchStrikes] = useState(0);
  const [webcamStrikes, setWebcamStrikes] = useState(0);
  const [voiceStrikes, setVoiceStrikes] = useState(0);
  const [gazeStrikes, setGazeStrikes] = useState(0);

  const tabSwitchStrikesRef = useRef(0);
  const webcamStrikesRef = useRef(0);
  const voiceStrikesRef = useRef(0);
  const gazeStrikesRef = useRef(0);

  // Threat & Telemetry States
  const [phoneDetectedActive, setPhoneDetectedActive] = useState(false);
  const [isBlackoutActive, setIsBlackoutActive] = useState(false);
  const [personStatus, setPersonStatus] = useState<'normal' | 'absent' | 'multiple'>('normal');
  const [gazeStatus, setGazeStatus] = useState<'center' | 'downward_lap' | 'away' | 'tilted'>('center');
  const [audioLeakActive, setAudioLeakActive] = useState(false);

  useEffect(() => {
    onGazeStatusChange?.(gazeStatus);
  }, [gazeStatus, onGazeStatusChange]);

  const cocoModelRef = useRef<any>(null);
  const isAnalyzingRef = useRef(false);
  const lastViolationTimeRef = useRef<Record<string, number>>({});
  const audioCtxRef = useRef<AudioContext | null>(null);
  const consecutiveDownwardFramesRef = useRef(0);
  const consecutiveAwayFramesRef = useRef(0);
  const consecutiveTiltFramesRef = useRef(0);
  const consecutivePhoneHitsRef = useRef(0);
  const consecutiveAbsenceFramesRef = useRef(0);
  const blackoutTimerRef = useRef<NodeJS.Timeout | null>(null);
  const speechRecognitionRef = useRef<any>(null);
  const latestAiDetectionRef = useRef<{ bbox: number[]; label: string; confidence: number; timestamp: number } | null>(null);
  const lastBackendVerificationRef = useRef<number>(0);
  const isVerifyingWithAiRef = useRef<boolean>(false);


  // Play subtle warning tone via Web Audio API
  const playAlertSound = useCallback(() => {
    if (isSoundMuted || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.28);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (_) {}
  }, [isSoundMuted]);

  // Activate Blackout Shield (renders pure pitch-black screen to protect content)
  const triggerBlackout = useCallback((durationMs = 2500) => {
    setIsBlackoutActive(true);
    onBlackoutChange?.(true);

    if (blackoutTimerRef.current) clearTimeout(blackoutTimerRef.current);
    blackoutTimerRef.current = setTimeout(() => {
      // If window is currently blurred or hidden (e.g. Snipping tool active), DO NOT lift blackout
      if (typeof document !== 'undefined' && (!document.hasFocus() || document.hidden)) {
        return;
      }
      setIsBlackoutActive(false);
      onBlackoutChange?.(false);
    }, durationMs);
  }, [onBlackoutChange]);

  // Dispatch violation event with type throttling and categorized 3-strike / 10-gaze rules
  const triggerViolation = useCallback((
    type: ProctoringViolation['type'],
    rawReason: string,
    confidence = 0.85
  ) => {
    const now = Date.now();
    const lastTime = lastViolationTimeRef.current[type] || 0;
    const throttleWindow = type === 'blind_spot_gaze' ? 4500 : 3500;
    if (now - lastTime < throttleWindow) return; // Throttle to prevent spam
    lastViolationTimeRef.current[type] = now;

    // Determine category and increment corresponding strike counter
    let category: ProctoringViolation['category'] = 'security';
    let strikeCount = 1;
    let isPenaltyFlag = false;

    if (type === 'tab_switch' || type === 'window_blur' || type === 'screenshot_attempt') {
      category = 'tab_switch';
      tabSwitchStrikesRef.current += 1;
      strikeCount = tabSwitchStrikesRef.current;
      setTabSwitchStrikes(strikeCount);
      isPenaltyFlag = strikeCount > 3;
    } else if (type === 'blind_spot_gaze') {
      category = 'blind_spot_gaze';
      gazeStrikesRef.current += 1;
      strikeCount = gazeStrikesRef.current;
      setGazeStrikes(strikeCount);
      isPenaltyFlag = strikeCount > 10;
    } else if (type === 'audio_leak') {
      category = 'voice_leak';
      voiceStrikesRef.current += 1;
      strikeCount = voiceStrikesRef.current;
      setVoiceStrikes(strikeCount);
      isPenaltyFlag = strikeCount > 3;
    } else if (type === 'mobile_phone' || type === 'multiple_faces' || type === 'no_face' || type === 'camera_tilt' || type === 'camera_disconnected') {
      category = 'webcam_issue';
      webcamStrikesRef.current += 1;
      strikeCount = webcamStrikesRef.current;
      setWebcamStrikes(strikeCount);
      isPenaltyFlag = strikeCount > 3;
    } else {
      category = 'security';
      strikeCount = 1;
      isPenaltyFlag = false;
    }

    // Compute updated stats
    const stats: CategoryStrikeStats = {
      tabSwitchStrikes: tabSwitchStrikesRef.current,
      webcamStrikes: webcamStrikesRef.current,
      voiceStrikes: voiceStrikesRef.current,
      gazeStrikes: gazeStrikesRef.current,
      tabPenaltyFlags: Math.max(0, tabSwitchStrikesRef.current - 3),
      webcamPenaltyFlags: Math.max(0, webcamStrikesRef.current - 3),
      voicePenaltyFlags: Math.max(0, voiceStrikesRef.current - 3),
      gazePenaltyFlags: Math.max(0, gazeStrikesRef.current - 10),
      totalPenaltyFlags: (
        Math.max(0, tabSwitchStrikesRef.current - 3) +
        Math.max(0, webcamStrikesRef.current - 3) +
        Math.max(0, voiceStrikesRef.current - 3) +
        Math.max(0, gazeStrikesRef.current - 10)
      )
    };

    // Format human-readable strike/flag explanation
    let reason = rawReason;
    if (category === 'blind_spot_gaze') {
      if (strikeCount <= 10) {
        reason = `[Gaze Warning ${strikeCount}/10]: ${rawReason} (10 warnings allowed for thinking/keyboard glances before penalties)`;
      } else {
        const excessFlags = strikeCount - 10;
        reason = `[GAZE PENALTY FLAG #${excessFlags} INCURRED]: ${rawReason} (Downward gaze warning limit exceeded: ${strikeCount} total occurrences. Directly reduces GLI score)`;
      }
    } else if (category !== 'security') {
      if (strikeCount <= 3) {
        reason = `[Strike ${strikeCount}/3 - Warning]: ${rawReason} (3 warnings permitted per category before GLI penalties)`;
      } else {
        const excessFlags = strikeCount - 3;
        reason = `[PENALTY FLAG #${excessFlags} INCURRED]: ${rawReason} (Category threshold exceeded: ${strikeCount} total strikes. Directly reduces GLI score)`;
      }
    }

    const newViolation: ProctoringViolation = {
      id: `${type}_${now}`,
      timestamp: new Date().toLocaleTimeString(),
      type,
      category,
      strikeCount,
      isPenaltyFlag,
      reason,
      confidence
    };

    setViolations(prev => [newViolation, ...prev]);
    setLatestAlert(newViolation);
    setIsAlertVisible(true);
    playAlertSound();

    if (type === 'mobile_phone' || type === 'screenshot_attempt' || type === 'tab_switch') {
      setPhoneDetectedActive(true);
      triggerBlackout(3000);
      setTimeout(() => setPhoneDetectedActive(false), 3000);
    }

    if (type === 'audio_leak') {
      setAudioLeakActive(true);
      setTimeout(() => setAudioLeakActive(false), 3000);
    }

    if (onViolation) {
      onViolation(newViolation);
    }

    if (onCategoryStrikeChange) {
      onCategoryStrikeChange(stats);
    }
  }, [onViolation, onCategoryStrikeChange, playAlertSound, triggerBlackout]);

  // Auto-dismiss alert notification banner
  useEffect(() => {
    if (!isAlertVisible) return;
    const timer = setTimeout(() => setIsAlertVisible(false), 4500);
    return () => clearTimeout(timer);
  }, [isAlertVisible]);

  // Request Webcam & Microphone Stream
  const startCamera = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Webcam and microphone access not supported in this browser");
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 480 },
            height: { ideal: 360 },
            facingMode: 'user'
          },
          audio: true
        });
      } catch (audioErr) {
        // Fallback to video only if microphone access is unavailable
        console.warn("[Proctoring] Microphone access unavailable, continuing with video only:", audioErr);
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 480 },
            height: { ideal: 360 },
            facingMode: 'user'
          },
          audio: false
        });
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(e => console.warn("Video play error:", e));
      }

      // Attach track disconnection and mute listeners
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          setHasPermission(false);
          const err = "Camera feed was disconnected or stopped.";
          setCameraError(err);
          onCameraStatusChange?.(false, err);
          triggerViolation('camera_disconnected', 'Webcam feed was disconnected or turned off during the assessment.');
        };
        videoTrack.onmute = () => {
          setHasPermission(false);
          const err = "Camera feed was muted or turned off.";
          setCameraError(err);
          onCameraStatusChange?.(false, err);
          triggerViolation('camera_disconnected', 'Webcam feed was muted or turned off during the assessment.');
        };
        videoTrack.onunmute = () => {
          setHasPermission(true);
          setCameraError(null);
          onCameraStatusChange?.(true, null);
        };
      }

      // Track microphone disconnection if available
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.onended = () => {
          triggerViolation('audio_leak', 'Microphone hardware was disconnected or disabled during assessment.');
        };
      }

      setHasPermission(true);
      setCameraError(null);
      onCameraStatusChange?.(true, null);
    } catch (err: any) {
      setHasPermission(false);
      const errMsg = err.name === 'NotAllowedError'
        ? "Camera permission denied. Please allow camera access in browser settings."
        : (err.message || "Camera permission denied or camera not found.");
      setCameraError(errMsg);
      onCameraStatusChange?.(false, errMsg);
    }
  }, [onCameraStatusChange, triggerViolation]);

  useEffect(() => {
    if (!isActive) return;

    startCamera();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, [isActive, retryCameraTrigger, startCamera]);

  // Resiliently load AI Vision Neural Network with multi-CDN fallbacks and memory caching
  useEffect(() => {
    if (typeof window === 'undefined' || !isActive) return;
    let isCancelled = false;

    // Check if model was already pre-warmed during pre-assessment check
    const cached = getCachedProctoringModel();
    if (cached) {
      cocoModelRef.current = cached;
      setModelLoaded(true);
      onModelStatusChange?.(true, false, null);
      return;
    }

    onModelStatusChange?.(false, true, null);
    getOrLoadProctoringModel()
      .then(model => {
        if (!isCancelled) {
          cocoModelRef.current = model;
          setModelLoaded(true);
          onModelStatusChange?.(true, false, null);
        }
      })
      .catch(err => {
        if (!isCancelled) {
          console.warn("[Proctoring] AI neural weights offline; hardware CV sensor active:", err);
          setModelLoaded(false);
          onModelStatusChange?.(false, false, err?.message || 'Neural weights offline');
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [isActive, onModelStatusChange]);

  // Extract Question Keywords, Phrases, and Multiple Choice Options for Audio Whisper / Reading / Assistant Leak Detection
  const { 
    questionKeywords, 
    questionPhrases, 
    questionTrigrams,
    rareKeywords,
    optionPhrases,
    optionKeywordsMap
  } = useMemo<QuestionAudioMetadata>((): QuestionAudioMetadata => {
    // 1. Question extraction
    const cleanQ = (currentQuestionText || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ');
    const qTokens = cleanQ
      .split(/\s+/)
      .filter(w => w.length >= 3 && !COMMON_STOPWORDS.has(w));

    const rawQWords = cleanQ.split(/\s+/).filter(w => w.length >= 3);
    const qPhrases: string[] = [];
    for (let i = 0; i < rawQWords.length - 1; i++) {
      if (!COMMON_STOPWORDS.has(rawQWords[i]) || !COMMON_STOPWORDS.has(rawQWords[i + 1])) {
        qPhrases.push(`${rawQWords[i]} ${rawQWords[i + 1]}`);
      }
    }

    const qTrigrams: string[] = [];
    for (let i = 0; i < rawQWords.length - 2; i++) {
      qTrigrams.push(`${rawQWords[i]} ${rawQWords[i + 1]} ${rawQWords[i + 2]}`);
    }

    const rareQ = qTokens.filter(w => w.length >= 5);

    // 2. Options extraction
    const optPhrases: { text: string; phrase: string }[] = [];
    const optKwMap: { text: string; keywords: string[] }[] = [];

    (currentOptions || []).forEach(opt => {
      if (!opt || typeof opt !== 'string') return;
      const cleanOpt = opt
        .toLowerCase()
        .replace(/^[a-d0-9][\).\s\-]+/, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .trim();

      const optWords = cleanOpt.split(/\s+/).filter(w => w.length >= 3);
      const keywords = optWords.filter(w => !COMMON_STOPWORDS.has(w) && w.length >= 3);

      if (keywords.length > 0) {
        optKwMap.push({ text: opt, keywords: Array.from(new Set(keywords)) });
      }

      for (let i = 0; i < optWords.length - 1; i++) {
        optPhrases.push({ text: opt, phrase: `${optWords[i]} ${optWords[i + 1]}` });
        if (i < optWords.length - 2) {
          optPhrases.push({ text: opt, phrase: `${optWords[i]} ${optWords[i + 1]} ${optWords[i + 2]}` });
        }
      }
    });

    return {
      questionKeywords: Array.from(new Set(qTokens)),
      questionPhrases: Array.from(new Set(qPhrases)),
      questionTrigrams: Array.from(new Set(qTrigrams)),
      rareKeywords: Array.from(new Set(rareQ)),
      optionPhrases: optPhrases,
      optionKeywordsMap: optKwMap
    };
  }, [currentQuestionText, currentOptions]);

  // Audio Microphone Speech-to-Text: Detects Assistants Answering Questions, Whispering Answers, or Candidate Leaks
  useEffect(() => {
    if (typeof window === 'undefined' || !isActive) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    let isMounted = true;
    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        if (!isMounted) return;
        let spokenText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          spokenText += ' ' + event.results[i][0].transcript;
        }

        const cleanSpoken = spokenText
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ');
        const spokenWords = cleanSpoken
          .split(/\s+/)
          .filter(Boolean);

        // 0. AI Voice Assistant Activation & Prompt Triggers
        const AI_ASSISTANT_TRIGGERS = [
          'hey siri', 'siri', 'ok google', 'okay google', 'alexa',
          'chatgpt', 'chat gpt', 'copilot', 'gemini',
          'solve this question', 'solve this problem', 'what does this code do',
          'what is the answer to', 'tell me the answer for', 'search for the question',
          'explain this code', 'which of the following is correct',
          'find the correct option'
        ];
        for (const trigger of AI_ASSISTANT_TRIGGERS) {
          if (cleanSpoken.includes(trigger)) {
            triggerViolation(
              'audio_leak',
              `AI Assistant Query Detected: Candidate invoked voice assistant ("${trigger.toUpperCase()}"). Querying outside AI tools via microphone is strictly prohibited.`,
              0.98
            );
            return;
          }
        }

        // 1. Assistant Dictating Answers & Option Choices
        const ASSISTANT_ANSWER_PATTERNS = [
          'option a', 'option b', 'option c', 'option d',
          'option 1', 'option 2', 'option 3', 'option 4',
          'option one', 'option two', 'option three', 'option four',
          'choose a', 'choose b', 'choose c', 'choose d',
          'choose option', 'choose the',
          'select a', 'select b', 'select c', 'select d',
          'select option', 'select the first', 'select the second', 'select the third', 'select the fourth',
          'click a', 'click b', 'click c', 'click d',
          'click on a', 'click on b', 'click on c', 'click on d',
          'mark a', 'mark b', 'mark c', 'mark d', 'mark option',
          'answer is a', 'answer is b', 'answer is c', 'answer is d',
          'the answer is a', 'the answer is b', 'the answer is c', 'the answer is d',
          'the answer is', 'correct answer is', 'correct option is',
          'it is option', 'its option', "it's option",
          'go with a', 'go with b', 'go with c', 'go with d',
          'first option', 'second option', 'third option', 'fourth option',
          'pick a', 'pick b', 'pick c', 'pick d',
          'put option', 'type option'
        ];

        for (const pattern of ASSISTANT_ANSWER_PATTERNS) {
          if (cleanSpoken.includes(pattern)) {
            triggerViolation(
              'audio_leak',
              `Assistant Audio Leak: External assistant answering question verbally ("${pattern.toUpperCase()}"). Human voice assistance strictly prohibited.`,
              0.98
            );
            return;
          }
        }

        // 1. Assistant Verbalizing Option Choices / Text
        for (const item of optionPhrases) {
          if (item.phrase.length >= 6 && cleanSpoken.includes(item.phrase)) {
            triggerViolation(
              'audio_leak',
              `Assistant Audio Leak: Outside assistant speaking answer option ("${item.phrase}"). Outside coaching strictly prohibited.`,
              0.96
            );
            return;
          }
        }

        for (const item of optionKeywordsMap) {
          const matched = item.keywords.filter((kw: string) => spokenWords.includes(kw));
          if (matched.length >= 2 || (matched.length >= 1 && item.keywords.length === 1 && matched[0].length >= 6)) {
            triggerViolation(
              'audio_leak',
              `Assistant Audio Leak: Multiple answer keywords verbalized for option ("${matched.join(', ')}"). Outside voice assistance prohibited.`,
              0.94
            );
            return;
          }
        }

        // 2. Candidate verbally querying external assistant for answers
        const ASSISTANCE_QUERY_PATTERNS = [
          'what is the answer',
          'tell me the answer',
          'tell me answer',
          'give me the answer',
          'give answer',
          'what is option',
          'how to solve',
          'can you answer',
          'what is the correct',
          'which option is correct',
          'solve this for me',
          'answer for this question',
          'whats the answer',
          'tell the answer'
        ];
        for (const pattern of ASSISTANCE_QUERY_PATTERNS) {
          if (cleanSpoken.includes(pattern)) {
            triggerViolation(
              'audio_leak',
              `Audio Alert: Candidate verbally querying external assistant for answer ("${pattern}"). Oral assistance prohibited.`,
              0.98
            );
            return;
          }
        }

        // 3. Candidate spelling out letters (e.g. "s q l" -> "sql" or "p y t h o n")
        const spelledRuns: string[] = [];
        let currRun = '';
        for (const word of spokenWords) {
          if (word.length === 1 && /[a-z]/i.test(word)) {
            currRun += word;
          } else {
            if (currRun.length >= 3) spelledRuns.push(currRun);
            currRun = '';
          }
        }
        if (currRun.length >= 3) spelledRuns.push(currRun);

        for (const spelled of spelledRuns) {
          if (questionKeywords.includes(spelled)) {
            triggerViolation(
              'audio_leak',
              `Audio Alert: Candidate detected spelling out question keyword aloud ("${spelled.toUpperCase()}"). Oral spelling or whispering prohibited.`,
              0.96
            );
            return;
          }
        }

        // 4. Consecutive 3-word question matches (reading question text directly aloud)
        for (const trigram of questionTrigrams) {
          if (trigram.length >= 8 && cleanSpoken.includes(trigram)) {
            triggerViolation(
              'audio_leak',
              `Audio Alert: Candidate reading active question text aloud ("${trigram}"). Whispering or vocalizing questions to assistants/microphone is prohibited.`,
              0.96
            );
            return;
          }
        }

        // 5. 2-word phrase matches from question
        for (const phrase of questionPhrases) {
          if (cleanSpoken.includes(phrase)) {
            triggerViolation(
              'audio_leak',
              `Audio Alert: Candidate reading question phrase aloud ("${phrase}"). Whispering or voice assistance prohibited.`,
              0.95
            );
            return;
          }
        }

        // 6. Rare / specialized terminology match (e.g. "polymorphism", "recursion")
        const rareMatches = rareKeywords.filter((kw: string) => spokenWords.includes(kw));
        if (rareMatches.length >= 1) {
          triggerViolation(
            'audio_leak',
            `Audio Alert: Candidate reading key question terminology aloud ("${rareMatches[0]}"). Speaking into microphone prohibited.`,
            0.92
          );
          return;
        }

        // 7. Multiple general question keywords spoken (>= 2)
        const matches = questionKeywords.filter((kw: string) => spokenWords.includes(kw));
        if (matches.length >= 2) {
          triggerViolation(
            'audio_leak',
            `Audio Alert: Candidate detected reading question keywords aloud ("${matches.slice(0, 3).join(', ')}"). Whispering prohibited.`,
            0.90
          );
        }
      };

      recognition.onerror = () => {};
      recognition.onend = () => {
        // Auto restart speech listener while assessment is active
        if (isMounted && isActive) {
          try { recognition.start(); } catch (_) {}
        }
      };

      recognition.start();
      speechRecognitionRef.current = recognition;
    } catch (_) {}

    return () => {
      isMounted = false;
      if (speechRecognitionRef.current) {
        try { speechRecognitionRef.current.stop(); } catch (_) {}
        speechRecognitionRef.current = null;
      }
    };
  }, [isActive, questionKeywords, questionPhrases, questionTrigrams, rareKeywords, optionPhrases, optionKeywordsMap, triggerViolation]);

  // Low-Light Adaptive Computer Vision Engine (Immediate Out-of-Screen Gaze & Downward Lap Detection)
  const runCanvasHeuristicScan = useCallback((video: HTMLVideoElement, canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const w = 160;
    const h = 120;
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);

    const frame = ctx.getImageData(0, 0, w, h);
    const data = frame.data;
    const len = data.length;

    let skinPixels = 0;
    let totalLuminance = 0;
    let faceTopLuminance = 0;
    let faceBottomLuminance = 0;
    let faceTopSkin = 0;
    let faceBottomSkin = 0;
    let faceLeftSkin = 0;
    let faceRightSkin = 0;
    let facePixelCount = 0;
    let centerSilhouettePixels = 0;

    // Eye band tracking
    let eyeLeftPupilX = -1;
    let eyeLeftMinLum = 255;
    let eyeRightPupilX = -1;
    let eyeRightMinLum = 255;

    const sampledCount = len / 16;

    // First pass: Calculate whole frame ambient luminance
    for (let i = 0; i < len; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      totalLuminance += (0.299 * r + 0.587 * g + 0.114 * b);
    }
    const ambientLum = totalLuminance / sampledCount;
    const isNightVision = ambientLum < 55; // Low-light / dark room adaptation threshold

    // Second pass: Adaptive analysis
    for (let i = 0; i < len; i += 16) {
      const pxIndex = i / 4;
      const py = Math.floor(pxIndex / w);
      const px = pxIndex % w;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b);

      // Light-adaptive & shadow-tolerant skin tone evaluation (works in dim room or backlit webcam)
      const isSkin = isNightVision
        ? (r > 26 && r >= g && r >= b && lum > 10)
        : ((r > 38 && g > 24 && b > 16 && (r - b) >= 4 && (r >= g || Math.abs(r - g) <= 12) && lum > 20) ||
           (r > 55 && g > 35 && b > 20 && r > g && r > b && (r - g) > 8));

      if (isSkin) skinPixels++;

      // Candidate silhouette tracker in frame center for night vision
      if (px > w * 0.20 && px < w * 0.80 && py > h * 0.10 && py < h * 0.90) {
        if (lum > 12 && lum < 140) {
          centerSilhouettePixels++;
        }
      }

      // Upper face quadrant analysis
      if (py > h * 0.14 && py < h * 0.70 && px > w * 0.18 && px < w * 0.82) {
        if (isSkin) {
          facePixelCount++;
          if (py < h * 0.42) {
            faceTopSkin++;
            faceTopLuminance += lum;
          } else {
            faceBottomSkin++;
            faceBottomLuminance += lum;
          }

          if (px < w * 0.50) {
            faceLeftSkin++;
          } else {
            faceRightSkin++;
          }
        }

        // Eye band pupil tracking
        if (py >= h * 0.22 && py <= h * 0.40) {
          if (px >= w * 0.24 && px <= w * 0.48) {
            if (lum < eyeLeftMinLum) {
              eyeLeftMinLum = lum;
              eyeLeftPupilX = px;
            }
          } else if (px >= w * 0.52 && px <= w * 0.76) {
            if (lum < eyeRightMinLum) {
              eyeRightMinLum = lum;
              eyeRightPupilX = px;
            }
          }
        }
      }
    }

    const skinRatio = skinPixels / sampledCount;

    // 1. Presence check with low-light tolerance
    const isCandidatePresent = isNightVision
      ? (skinRatio >= 0.015 || centerSilhouettePixels > 80)
      : (skinRatio >= 0.025 || centerSilhouettePixels > 60);

    if (!isCandidatePresent) {
      consecutiveAbsenceFramesRef.current++;
      const absenceThreshold = isNightVision ? 8 : 4;
      if (consecutiveAbsenceFramesRef.current >= absenceThreshold) {
        setPersonStatus('absent');
        triggerViolation('no_face', 'Candidate absent from camera view or camera obstructed.', 0.82);
      }
    } else {
      consecutiveAbsenceFramesRef.current = 0;
      setPersonStatus('normal');

      // 2. Downward Lap Gaze Detection (looking down towards lap / desk / under desk)
      const isLookingDownAtLap = facePixelCount >= 10 && (
        (faceTopSkin / Math.max(1, faceBottomSkin) < 0.38) ||
        (faceTopLuminance / Math.max(1, faceBottomLuminance) < 0.35 && !isNightVision)
      );

      // 3. Eye Gaze Out of Screen / Looking Away Detection (Yaw rotation or sideways pupil drift)
      const faceYawRatio = faceLeftSkin / Math.max(1, faceRightSkin);
      const isHeadTurnedAway = (faceLeftSkin + faceRightSkin >= 12) && (faceYawRatio > 1.50 || faceYawRatio < 0.62);
      const isPupilsShiftedAway = (
        eyeLeftMinLum < 68 && eyeRightMinLum < 68 && (
          (eyeLeftPupilX > 0 && eyeLeftPupilX < w * 0.32 && eyeRightPupilX > 0 && eyeRightPupilX < w * 0.58) ||
          (eyeLeftPupilX > 0 && eyeLeftPupilX > w * 0.40 && eyeRightPupilX > 0 && eyeRightPupilX > w * 0.68)
        )
      );
      const isLookingAwayFromScreen = isHeadTurnedAway || isPupilsShiftedAway;

      if (isLookingDownAtLap) {
        consecutiveDownwardFramesRef.current++;
        consecutiveAwayFramesRef.current = 0;

        // Instant screen soft-blur trigger: on the 1st frame itself, blur screen to protect test content!
        setGazeStatus('downward_lap');

        // Formal strike after sustained downward gaze (5 frames = ~2.5s)
        if (consecutiveDownwardFramesRef.current >= 5) {
          triggerViolation(
            'blind_spot_gaze',
            'Downward Lap Gaze Detected: Candidate looking down towards lap or desk for > 2.5s. Potential concealed device or notes. Please focus on the screen.',
            0.88
          );
          consecutiveDownwardFramesRef.current = 2; // debounced
        }
      } else if (isLookingAwayFromScreen) {
        consecutiveAwayFramesRef.current++;
        consecutiveDownwardFramesRef.current = 0;

        // Instant screen soft-blur trigger: on the 1st frame itself, blur screen to protect test content!
        setGazeStatus('away');

        // Formal strike after sustained looking away (5 frames = ~2.5s)
        if (consecutiveAwayFramesRef.current >= 5) {
          triggerViolation(
            'blind_spot_gaze',
            'Eye Gaze Out of Screen: Candidate looking away from assessment window (off-screen/sideways) for > 2.5s. Please look directly at the screen.',
            0.88
          );
          consecutiveAwayFramesRef.current = 2; // debounced
        }
      } else {
        consecutiveDownwardFramesRef.current = 0;
        consecutiveAwayFramesRef.current = 0;
        setGazeStatus('center'); // Instantly unblur screen when eyes return!
      }
    }
  }, [triggerViolation]);

  // Deterministic Smartphone Hardware & Photo-Shooting Pose Detector (Runs at 30 FPS on Canvas)
  const scanForHandheldMobileDevice = useCallback((
    video: HTMLVideoElement,
    workCanvas: HTMLCanvasElement,
    vWidth: number,
    vHeight: number
  ): { detected: boolean; confidence: number; label: string; bbox: [number, number, number, number] } | null => {
    const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const w = 160;
    const h = 120;
    workCanvas.width = w;
    workCanvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    const getLum = (x: number, y: number) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return 0;
      const idx = (y * w + x) * 4;
      return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    };

    const isSkin = (x: number, y: number) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return false;
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      return (r > 60 && g > 35 && b > 20 && r > g && r > b && (r - g) > 10);
    };

    // 1. Triple & Dual Lens Camera Island Detector (Supports Vertical, Corner & Tilted Phone Angles)
    interface DarkAperture {
      x: number;
      y: number;
      lum: number;
      surroundLum: number;
    }
    const apertures: DarkAperture[] = [];

    // Comprehensive scan across full camera view including corners and edges
    for (let y = Math.floor(h * 0.08); y < Math.floor(h * 0.98); y += 2) {
      for (let x = Math.floor(w * 0.04); x < Math.floor(w * 0.98); x += 2) {
        const centerLum = getLum(x, y);
        if (centerLum > 68) continue;

        const r = 4;
        const leftLum = getLum(x - r, y);
        const rightLum = getLum(x + r, y);
        const topLum = getLum(x, y - r);
        const botLum = getLum(x, y + r);
        const avgSurround = (leftLum + rightLum + topLum + botLum) / 4;
        const minSurround = Math.min(leftLum, rightLum, topLum, botLum);

        if (avgSurround - centerLum >= 18 && minSurround - centerLum >= 10) {
          const surroundIsSkin = isSkin(x - r, y) && isSkin(x + r, y);
          if (!surroundIsSkin) {
            const exists = apertures.some(a => Math.hypot(a.x - x, a.y - y) < 5);
            if (!exists) {
              apertures.push({ x, y, lum: centerLum, surroundLum: avgSurround });
            }
          }
        }
      }
    }

    // Check for camera lens alignment (vertical or tilted up to 45 degrees)
    for (let i = 0; i < apertures.length; i++) {
      for (let j = 0; j < apertures.length; j++) {
        if (i === j) continue;
        const a1 = apertures[i];
        const a2 = apertures[j];
        if (a2.y <= a1.y) continue;

        const dist12 = Math.hypot(a1.x - a2.x, a2.y - a1.y);
        const dy12 = a2.y - a1.y;
        const dx12 = Math.abs(a1.x - a2.x);

        // Lens pair spacing between 6px and 34px, tilt angle up to 45 deg
        if (dist12 >= 6 && dist12 <= 34 && dy12 >= 3 && dx12 <= dy12 * 1.1) {
          // Look for 3rd lens (triple camera bump)
          for (let k = 0; k < apertures.length; k++) {
            if (k === i || k === j) continue;
            const a3 = apertures[k];
            if (a3.y <= a2.y) continue;

            const dist23 = Math.hypot(a2.x - a3.x, a3.y - a2.y);
            const dy23 = a3.y - a2.y;
            const dx23 = Math.abs(a2.x - a3.x);

            if (dist23 >= 6 && dist23 <= 34 && dy23 >= 3 && dx23 <= dy23 * 1.1) {
              const ratio = dist12 / dist23;
              if (ratio >= 0.50 && ratio <= 1.9) {
                const phoneW = Math.max(38, Math.round(dist12 * 2.8));
                const phoneH = Math.max(76, Math.round(phoneW * 2.0));
                const scaleX = vWidth / w;
                const scaleY = vHeight / h;

                const minX = Math.min(a1.x, a2.x, a3.x);
                const minY = Math.min(a1.y, a2.y, a3.y);
                const boxX = Math.max(0, Math.round((minX - phoneW * 0.4) * scaleX));
                const boxY = Math.max(0, Math.round((minY - 12) * scaleY));
                const boxW = Math.min(vWidth - boxX, Math.round(phoneW * scaleX));
                const boxH = Math.min(vHeight - boxY, Math.round(phoneH * scaleY));

                return {
                  detected: true,
                  confidence: 0.96,
                  label: 'MOBILE PHONE (TRIPLE CAMERA SENSOR)',
                  bbox: [boxX, boxY, boxW, boxH]
                };
              }
            }
          }

          // Dual-lens camera check (e.g. dual camera phone at bottom-right or held in hand)
          if (a1.lum < 52 && a2.lum < 52 && Math.abs(a1.surroundLum - a2.surroundLum) < 32) {
            const phoneW = Math.max(34, Math.round(dist12 * 2.6));
            const phoneH = Math.max(68, Math.round(phoneW * 2.0));
            const scaleX = vWidth / w;
            const scaleY = vHeight / h;

            const minX = Math.min(a1.x, a2.x);
            const minY = Math.min(a1.y, a2.y);
            const boxX = Math.max(0, Math.round((minX - phoneW * 0.4) * scaleX));
            const boxY = Math.max(0, Math.round((minY - 10) * scaleY));
            const boxW = Math.min(vWidth - boxX, Math.round(phoneW * scaleX));
            const boxH = Math.min(vHeight - boxY, Math.round(phoneH * scaleY));

            return {
              detected: true,
              confidence: 0.92,
              label: 'MOBILE PHONE (CAMERA SENSOR IDENTIFIED)',
              bbox: [boxX, boxY, boxW, boxH]
            };
          }
        }
      }
    }

    // 2. Hand-Held Rectangular Phone Slab Occluding Lower Face / Neck or in Corner
    let bestSlab: { x: number; y: number; w: number; h: number; score: number } | null = null;
    for (let boxH = 44; boxH <= 86; boxH += 7) {
      const boxW = Math.round(boxH / 2.0);
      for (let by = Math.floor(h * 0.18); by <= h - boxH - 2; by += 5) {
        for (let bx = Math.floor(w * 0.08); bx <= w - boxW - Math.floor(w * 0.06); bx += 5) {
          let nonSkinCount = 0;
          let colorVariation = 0;
          let firstR = -1, firstG = -1, firstB = -1;
          let fingerTouches = 0;
          let sampleTotal = 0;

          for (let py = by; py < by + boxH; py += 3) {
            for (let px = bx; px < bx + boxW; px += 3) {
              sampleTotal++;
              const idx = (py * w + px) * 4;
              const r = data[idx];
              const g = data[idx + 1];
              const b = data[idx + 2];
              const isSkinPix = (r > 60 && g > 35 && b > 20 && r > g && r > b && (r - g) > 10);

              if (!isSkinPix) {
                nonSkinCount++;
                if (firstR === -1) {
                  firstR = r; firstG = g; firstB = b;
                } else {
                  colorVariation += Math.abs(r - firstR) + Math.abs(g - firstG) + Math.abs(b - firstB);
                }
              }
            }
          }

          // Check if fingers are holding the edges of the vertical slab
          for (let py = by + Math.floor(boxH * 0.35); py < by + boxH; py += 3) {
            if (isSkin(bx - 3, py) || isSkin(bx + boxW + 2, py)) fingerTouches++;
          }
          for (let px = bx; px < bx + boxW; px += 3) {
            if (isSkin(px, by + boxH + 3)) fingerTouches++;
          }

          const nonSkinRatio = nonSkinCount / Math.max(1, sampleTotal);
          const avgDev = nonSkinCount > 1 ? colorVariation / nonSkinCount : 999;

          if (nonSkinRatio >= 0.78 && avgDev < 56 && fingerTouches >= 2) {
            const score = (nonSkinRatio * 100) - (avgDev * 0.4) + (fingerTouches * 2.5);
            if (!bestSlab || score > bestSlab.score) {
              bestSlab = { x: bx, y: by, w: boxW, h: boxH, score };
            }
          }
        }
      }
    }

    if (bestSlab && bestSlab.score >= 68) {
      const scaleX = vWidth / w;
      const scaleY = vHeight / h;
      return {
        detected: true,
        confidence: 0.93,
        label: 'MOBILE PHONE (PHOTO CAPTURE STANCE)',
        bbox: [
          Math.round(bestSlab.x * scaleX),
          Math.round(bestSlab.y * scaleY),
          Math.round(bestSlab.w * scaleX),
          Math.round(bestSlab.h * scaleY)
        ]
      };
    }

    return null;
  }, []);

  // Main Detection Loop (Scans every 500ms)
  useEffect(() => {
    if (!isActive || !hasPermission) return;

    const interval = setInterval(async () => {
      if (isAnalyzingRef.current) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;

      if (!video || video.readyState < 2 || !canvas) return;

      isAnalyzingRef.current = true;

      try {
        const vWidth = video.videoWidth || 320;
        const vHeight = video.videoHeight || 240;

        // Step A: Run the Deterministic Hardware Smartphone Camera & Pose Scanner on canvas
        const hwGadget = scanForHandheldMobileDevice(video, canvas, vWidth, vHeight);

        let rawGadgetDetected = false;
        let gadgetConfidence = 0;
        let gadgetName = 'MOBILE PHONE';

        if (hwGadget) {
          rawGadgetDetected = true;
          gadgetConfidence = hwGadget.confidence;
          gadgetName = hwGadget.label;
        }

        // Step A2: Periodic Neural AI Verification using fine-tuned YOLOv8 (trained on RTX 3050 GPU)
        const nowMs = Date.now();
        if (nowMs - lastBackendVerificationRef.current > 1800 && !isVerifyingWithAiRef.current) {
          lastBackendVerificationRef.current = nowMs;
          isVerifyingWithAiRef.current = true;
          try {
            const frameSnap = canvas.toDataURL('image/jpeg', 0.60);
            verifyProctorFrame({ frame_base64: frameSnap }).then((res) => {
              if (res && res.detected && res.confidence >= 0.38) {
                latestAiDetectionRef.current = {
                  bbox: res.bbox && res.bbox.length === 4 ? res.bbox : [vWidth * 0.45, vHeight * 0.45, vWidth * 0.4, vHeight * 0.5],
                  label: res.label || 'MOBILE PHONE (RTX-TRAINED AI CONFIRMED)',
                  confidence: res.confidence,
                  timestamp: Date.now()
                };
              }
            }).catch(() => {}).finally(() => {
              isVerifyingWithAiRef.current = false;
            });
          } catch {
            isVerifyingWithAiRef.current = false;
          }
        }

        const aiDet = latestAiDetectionRef.current;
        if (aiDet && (nowMs - aiDet.timestamp < 3200)) {
          rawGadgetDetected = true;
          if (aiDet.confidence > gadgetConfidence) {
            gadgetConfidence = aiDet.confidence;
            gadgetName = aiDet.label;
          }
        }


        if (cocoModelRef.current) {
          // Detect candidate objects & gadgets with high sensitivity (minScore: 0.28, maxBoxes: 20)
          const predictions = await cocoModelRef.current.detect(video, 20, 0.28);
          let candidateBox: [number, number, number, number] | null = null;

          // 1. Person Tracking & Deduplication (IoU-based NMS)
          const rawPersonPredictions = predictions
            .filter((p: any) => p.class === 'person' && p.score >= 0.28)
            .sort((a: any, b: any) => b.score - a.score);

          const distinctPersons: any[] = [];
          for (const person of rawPersonPredictions) {
            let isDuplicate = false;
            for (const accepted of distinctPersons) {
              if (computeIoU(person.bbox, accepted.bbox) > 0.50) {
                isDuplicate = true;
                break;
              }
            }
            if (!isDuplicate) {
              distinctPersons.push(person);
            }
          }

          // Candidate is the person with the largest bounding box area in the frame
          if (distinctPersons.length > 0) {
            let maxArea = -1;
            for (const p of distinctPersons) {
              const area = p.bbox[2] * p.bbox[3];
              if (area > maxArea) {
                maxArea = area;
                candidateBox = p.bbox;
              }
            }
          }

          // 2. Gadget & Mobile Electronic Device Identification with Aspect-Ratio & Proximity Filtering
          predictions.forEach((p: any) => {
            const cls = (p.class || '').toLowerCase();
            const score = p.score || 0;
            const [x, y, w, h] = p.bbox;

            // Reject noise dots or background walls spanning entire view
            if (w < 18 || h < 18 || w > vWidth * 0.88 || h > vHeight * 0.88) return;

            // Compute aspect ratio: Phones are oblong rectangles (~1.4 to ~2.6)
            const longSide = Math.max(w, h);
            const shortSide = Math.max(1, Math.min(w, h));
            const aspectRatio = longSide / shortSide;

            let isNearCandidate = false;
            if (candidateBox) {
              const [cx, cy, cw, ch] = candidateBox;
              const phoneCenterX = x + w / 2;
              const phoneCenterY = y + h / 2;
              const candCenterX = cx + cw / 2;
              const candCenterY = cy + ch / 2;
              const dist = Math.hypot(phoneCenterX - candCenterX, phoneCenterY - candCenterY);
              isNearCandidate = dist < Math.max(cw, ch) * 0.90;
            }

            let isGadget = false;
            let label = '';

            if (cls === 'cell phone') {
              // Reject square shapes (aspectRatio < 1.25) like hands, watches, mugs unless extremely high confidence
              if (aspectRatio < 1.25) {
                if (score >= 0.70) {
                  isGadget = true;
                  label = 'MOBILE PHONE';
                }
              } else if (aspectRatio >= 1.35) {
                // High confidence rectangular mobile phone profile
                if (score >= 0.38 || (score >= 0.30 && isNearCandidate)) {
                  isGadget = true;
                  label = 'MOBILE PHONE';
                }
              } else if (score >= 0.48) {
                isGadget = true;
                label = 'MOBILE PHONE';
              }
            } else if (cls === 'remote' && score >= 0.40 && aspectRatio >= 1.4) {
              isGadget = true;
              label = 'REMOTE GADGET';
            } else if (cls === 'camera' && score >= 0.38) {
              isGadget = true;
              label = 'CAMERA DEVICE';
            } else if (cls === 'laptop' && score >= 0.45 && w * h > 5000) {
              isGadget = true;
              label = 'SECONDARY LAPTOP';
            } else if ((cls === 'tv' || cls === 'monitor') && score >= 0.48 && w * h > 8000) {
              isGadget = true;
              label = 'EXTERNAL MONITOR';
            } else if ((cls === 'book' || cls === 'handbag') && isNearCandidate && aspectRatio >= 1.5 && aspectRatio <= 2.8 && score >= 0.35) {
              isGadget = true;
              label = 'MOBILE DEVICE';
            }

            if (isGadget) {
              rawGadgetDetected = true;
              if (score > gadgetConfidence) {
                gadgetConfidence = score;
                gadgetName = label;
              }
            }
          });

          // 3. Canvas Overlay Rendering with Unmirrored Labels
          if (overlayCanvas) {
            const oCtx = overlayCanvas.getContext('2d');
            if (oCtx) {
              overlayCanvas.width = vWidth;
              overlayCanvas.height = vHeight;
              oCtx.clearRect(0, 0, vWidth, vHeight);

              // Render Persons
              distinctPersons.forEach((p: any) => {
                const [x, y, w, h] = p.bbox;
                const isCandidate = candidateBox && (x === candidateBox[0] && y === candidateBox[1]);

                if (isCandidate) {
                  // Verified green candidate reticle
                  oCtx.strokeStyle = '#10b981';
                  oCtx.lineWidth = 1.5;
                  oCtx.setLineDash([4, 4]);
                  oCtx.strokeRect(x, y, w, h);
                  oCtx.setLineDash([]);
                } else {
                  // UNAUTHORIZED HUMAN ASSISTANT detected in frame!
                  oCtx.strokeStyle = '#ef4444';
                  oCtx.lineWidth = 3;
                  oCtx.strokeRect(x, y, w, h);

                  oCtx.fillStyle = 'rgba(239, 68, 68, 0.92)';
                  oCtx.fillRect(x, Math.max(0, y - 22), 220, 22);

                  oCtx.save();
                  oCtx.translate(x + 4, Math.max(14, y - 6));
                  oCtx.fillStyle = '#ffffff';
                  oCtx.font = 'bold 11px monospace';
                  oCtx.fillText(`UNAUTHORIZED ASSISTANT ${(p.score * 100).toFixed(0)}%`, 0, 0);
                  oCtx.restore();
                }
              });

              // Render Prohibited Gadgets (Glowing Red Bounding Box) from Neural Net
              predictions.forEach((p: any) => {
                const cls = (p.class || '').toLowerCase();
                const score = p.score || 0;
                const [x, y, w, h] = p.bbox;
                if (w < 18 || h < 18 || w > vWidth * 0.88 || h > vHeight * 0.88) return;

                const longSide = Math.max(w, h);
                const shortSide = Math.max(1, Math.min(w, h));
                const aspectRatio = longSide / shortSide;

                let isNearCandidate = false;
                if (candidateBox) {
                  const [cx, cy, cw, ch] = candidateBox;
                  const phoneCenterX = x + w / 2;
                  const phoneCenterY = y + h / 2;
                  const candCenterX = cx + cw / 2;
                  const candCenterY = cy + ch / 2;
                  const dist = Math.hypot(phoneCenterX - candCenterX, phoneCenterY - candCenterY);
                  isNearCandidate = dist < Math.max(cw, ch) * 0.90;
                }

                let label = '';
                if (cls === 'cell phone') {
                  if (aspectRatio >= 1.35 && (score >= 0.38 || (score >= 0.30 && isNearCandidate))) label = 'MOBILE PHONE';
                  else if (aspectRatio < 1.25 && score >= 0.70) label = 'MOBILE PHONE';
                  else if (score >= 0.48) label = 'MOBILE PHONE';
                } else if (cls === 'remote' && score >= 0.40 && aspectRatio >= 1.4) label = 'REMOTE GADGET';
                else if (cls === 'camera' && score >= 0.38) label = 'CAMERA DEVICE';
                else if (cls === 'laptop' && score >= 0.45 && w * h > 5000) label = 'SECONDARY LAPTOP';
                else if ((cls === 'tv' || cls === 'monitor') && score >= 0.48 && w * h > 8000) label = 'EXTERNAL MONITOR';
                else if ((cls === 'book' || cls === 'handbag') && isNearCandidate && aspectRatio >= 1.5 && aspectRatio <= 2.8 && score >= 0.35) label = 'MOBILE DEVICE';

                if (label) {
                  oCtx.strokeStyle = '#ef4444';
                  oCtx.lineWidth = 3;
                  oCtx.strokeRect(x, y, w, h);

                  oCtx.fillStyle = 'rgba(239, 68, 68, 0.95)';
                  oCtx.fillRect(x, Math.max(0, y - 22), 195, 22);

                  oCtx.save();
                  oCtx.translate(x + 4, Math.max(14, y - 6));
                  oCtx.fillStyle = '#ffffff';
                  oCtx.font = 'bold 11px monospace';
                  oCtx.fillText(`${label} ${(score * 100).toFixed(0)}%`, 0, 0);
                  oCtx.restore();
                }
              });

              // Render Hardware Phone Detection if Identified by Camera Sensor
              if (hwGadget) {
                const [hx, hy, hw, hh] = hwGadget.bbox;
                oCtx.strokeStyle = '#ef4444';
                oCtx.lineWidth = 3.5;
                oCtx.strokeRect(hx, hy, hw, hh);

                oCtx.fillStyle = 'rgba(239, 68, 68, 0.95)';
                oCtx.fillRect(hx, Math.max(0, hy - 22), 245, 22);

                oCtx.save();
                oCtx.translate(hx + 4, Math.max(14, hy - 6));
                oCtx.fillStyle = '#ffffff';
                oCtx.font = 'bold 11px monospace';
                oCtx.fillText(`${hwGadget.label} ${(hwGadget.confidence * 100).toFixed(0)}%`, 0, 0);
                oCtx.restore();
              }

              // Render RTX-Trained Neural AI Gadget Detection
              if (aiDet && (nowMs - aiDet.timestamp < 3200) && aiDet.bbox && aiDet.bbox.length === 4) {
                const [ax, ay, aw, ah] = aiDet.bbox;
                oCtx.strokeStyle = '#dc2626';
                oCtx.lineWidth = 3.5;
                oCtx.strokeRect(ax, ay, aw, ah);

                oCtx.fillStyle = 'rgba(220, 38, 38, 0.95)';
                oCtx.fillRect(ax, Math.max(0, ay - 24), Math.min(270, vWidth - ax), 22);

                oCtx.save();
                oCtx.translate(ax + 4, Math.max(14, ay - 8));
                oCtx.fillStyle = '#ffffff';
                oCtx.font = 'bold 11px monospace';
                oCtx.fillText(`${aiDet.label} ${(aiDet.confidence * 100).toFixed(0)}%`, 0, 0);
                oCtx.restore();
              }


              // Render RTX-Trained Neural AI Gadget Detection
              if (aiDet && (nowMs - aiDet.timestamp < 3200) && aiDet.bbox && aiDet.bbox.length === 4) {
                const [ax, ay, aw, ah] = aiDet.bbox;
                oCtx.strokeStyle = '#dc2626';
                oCtx.lineWidth = 3.5;
                oCtx.strokeRect(ax, ay, aw, ah);

                oCtx.fillStyle = 'rgba(220, 38, 38, 0.95)';
                oCtx.fillRect(ax, Math.max(0, ay - 24), Math.min(270, vWidth - ax), 22);

                oCtx.save();
                oCtx.translate(ax + 4, Math.max(14, ay - 8));
                oCtx.fillStyle = '#ffffff';
                oCtx.font = 'bold 11px monospace';
                oCtx.fillText(`${aiDet.label} ${(aiDet.confidence * 100).toFixed(0)}%`, 0, 0);
                oCtx.restore();
              }

            }
          }

          // 4. Trigger Gadget Violations with Multi-frame Consensus (Debounce)
          if (rawGadgetDetected) {
            consecutivePhoneHitsRef.current++;
            // Require 2 frames if confidence >= 0.65, or 3 frames if moderate confidence (~1.0 - 1.5s)
            const requiredFrames = gadgetConfidence >= 0.65 ? 2 : 3;
            if (consecutivePhoneHitsRef.current >= requiredFrames) {
              setPhoneDetectedActive(true);
              triggerBlackout(3000);
              triggerViolation(
                'mobile_phone',
                `Prohibited Gadget Detected: ${gadgetName} identified in camera view (${(gadgetConfidence * 100).toFixed(0)}% confidence). Electronic devices strictly prohibited during exam.`,
                gadgetConfidence
              );
            }
          } else {
            consecutivePhoneHitsRef.current = 0;
            setPhoneDetectedActive(false);
          }

          // 5. Trigger Multi-Person / Human Assistant / Absence Violations
          const personCount = distinctPersons.length;
          if (personCount === 0) {
            consecutiveAbsenceFramesRef.current++;
            if (consecutiveAbsenceFramesRef.current >= 3) {
              setPersonStatus('absent');
              triggerViolation('no_face', 'Candidate Absent: No face or person detected in webcam view. Candidate must remain continuously in camera frame.', 0.88);
            }
          } else if (personCount > 1) {
            consecutiveAbsenceFramesRef.current = 0;
            setPersonStatus('multiple');
            triggerViolation(
              'multiple_faces',
              `Human Assistance Detected: Second individual / assistant detected in camera view (${personCount} persons in room). Outside assistance is strictly prohibited.`,
              0.96
            );
          } else {
            consecutiveAbsenceFramesRef.current = 0;
            setPersonStatus('normal');

            // Screen tilt evasion check (laptop screen pushed excessively back)
            if (candidateBox) {
              const [, py, , ph] = candidateBox;
              if (py < vHeight * 0.04 && ph < vHeight * 0.32) {
                consecutiveTiltFramesRef.current++;
                if (consecutiveTiltFramesRef.current >= 4) {
                  setGazeStatus('tilted');
                  triggerViolation('camera_tilt', 'Camera angle tilted too high. Please tilt your screen down so face and hands are clearly visible.', 0.89);
                }
              } else {
                consecutiveTiltFramesRef.current = 0;
              }
            }
          }

          // Execute low-light adapted downside scan
          runCanvasHeuristicScan(video, canvas);
        } else {
          // Fallback Computer Vision Engine: Active when neural weights are downloading or offline
          if (overlayCanvas) {
            const oCtx = overlayCanvas.getContext('2d');
            if (oCtx) {
              overlayCanvas.width = vWidth;
              overlayCanvas.height = vHeight;
              oCtx.clearRect(0, 0, vWidth, vHeight);

              if (hwGadget) {
                const [hx, hy, hw, hh] = hwGadget.bbox;
                oCtx.strokeStyle = '#ef4444';
                oCtx.lineWidth = 3.5;
                oCtx.strokeRect(hx, hy, hw, hh);

                oCtx.fillStyle = 'rgba(239, 68, 68, 0.95)';
                oCtx.fillRect(hx, Math.max(0, hy - 22), 245, 22);

                oCtx.save();
                oCtx.translate(hx + 4, Math.max(14, hy - 6));
                oCtx.fillStyle = '#ffffff';
                oCtx.font = 'bold 11px monospace';
                oCtx.fillText(`${hwGadget.label} ${(hwGadget.confidence * 100).toFixed(0)}%`, 0, 0);
                oCtx.restore();
              }

              // Render RTX-Trained Neural AI Gadget Detection
              if (aiDet && (nowMs - aiDet.timestamp < 3200) && aiDet.bbox && aiDet.bbox.length === 4) {
                const [ax, ay, aw, ah] = aiDet.bbox;
                oCtx.strokeStyle = '#dc2626';
                oCtx.lineWidth = 3.5;
                oCtx.strokeRect(ax, ay, aw, ah);

                oCtx.fillStyle = 'rgba(220, 38, 38, 0.95)';
                oCtx.fillRect(ax, Math.max(0, ay - 24), Math.min(270, vWidth - ax), 22);

                oCtx.save();
                oCtx.translate(ax + 4, Math.max(14, ay - 8));
                oCtx.fillStyle = '#ffffff';
                oCtx.font = 'bold 11px monospace';
                oCtx.fillText(`${aiDet.label} ${(aiDet.confidence * 100).toFixed(0)}%`, 0, 0);
                oCtx.restore();
              }

            }
          }

          if (rawGadgetDetected) {
            consecutivePhoneHitsRef.current++;
            if (consecutivePhoneHitsRef.current >= 2) {
              setPhoneDetectedActive(true);
              triggerBlackout(3000);
              triggerViolation(
                'mobile_phone',
                `Prohibited Gadget Detected: ${gadgetName} identified by hardware camera sensor (${(gadgetConfidence * 100).toFixed(0)}% confidence). Electronic devices strictly prohibited during exam.`,
                gadgetConfidence
              );
            }
          } else {
            consecutivePhoneHitsRef.current = 0;
            setPhoneDetectedActive(false);
          }

          runCanvasHeuristicScan(video, canvas);
        }
      } catch (err) {
        console.warn("[Proctoring] Inference cycle error:", err);
      } finally {
        isAnalyzingRef.current = false;
      }
    }, 500);

    return () => clearInterval(interval);
  }, [isActive, hasPermission, runCanvasHeuristicScan, triggerViolation]);

  // Screen-Capture Interception: Immediately Blacks Out on Capture Keys, Window Blur, or Snipping Tool
  useEffect(() => {
    if (!isActive) return;

    // Window Blur: When candidate switches tabs, opens Snipping Tool (Win+Shift+S), or launches grabber
    // The screen IMMEDIATELY blacks out and STAYS 100% BLACK until window regains focus!
    const handleWindowBlur = () => {
      setIsBlackoutActive(true);
      onBlackoutChange?.(true);
      triggerViolation('window_blur', 'Window focus lost. Secondary application or screen capture tool active.', 0.95);
    };

    // Window Focus: Retain blackout for 1200ms after focus returns so snipping overlays vanish completely
    const handleWindowFocus = () => {
      if (blackoutTimerRef.current) clearTimeout(blackoutTimerRef.current);
      blackoutTimerRef.current = setTimeout(() => {
        if (typeof document !== 'undefined' && document.hasFocus() && !document.hidden) {
          setIsBlackoutActive(false);
          onBlackoutChange?.(false);
        }
      }, 1200);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsBlackoutActive(true);
        onBlackoutChange?.(true);
        triggerViolation('tab_switch', 'Candidate navigated away from examination window or switched browser tabs.', 0.99);
      } else {
        if (blackoutTimerRef.current) clearTimeout(blackoutTimerRef.current);
        blackoutTimerRef.current = setTimeout(() => {
          if (document.hasFocus()) {
            setIsBlackoutActive(false);
            onBlackoutChange?.(false);
          }
        }, 1200);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // PrintScreen Key (standalone or combo)
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault();
        triggerBlackout(4000);
        triggerViolation('screenshot_attempt', 'Screen capture attempted via PrintScreen.', 1.0);
      }
      // Windows Snipping Tool (Meta+Shift+S / Win+Shift+S) / Mac Screenshot (Cmd+Shift+3/4/5)
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'S' || e.key === 's' || e.key === '3' || e.key === '4' || e.key === '5')) {
        e.preventDefault();
        triggerBlackout(4000);
        triggerViolation('screenshot_attempt', 'Screen clipping / capture shortcut detected.', 1.0);
      }
      // Print Dialog (Ctrl+P / Cmd+P)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        triggerBlackout(3500);
        triggerViolation('screenshot_attempt', 'Print / save page shortcut blocked.', 1.0);
      }
      // Devtools inspector (Ctrl+Shift+I / F12)
      if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'C' || e.key === 'c'))) {
        e.preventDefault();
        triggerBlackout(3000);
        triggerViolation('screenshot_attempt', 'Developer inspection shortcut blocked.', 1.0);
      }
      // Copy shortcut (Ctrl+C / Cmd+C)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        triggerBlackout(2000);
      }
    };

    // Clipboard Copy / Cut Interception: Wipe clipboard data and trigger blackout
    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      if (e.clipboardData) {
        e.clipboardData.setData('text/plain', '');
      }
      triggerBlackout(2500);
    };

    // Prevent right-click context menu (inspect / save image)
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    // Prevent dragging question text
    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('copy', handleCopy);
    window.addEventListener('cut', handleCopy);
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('dragstart', handleDragStart);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('copy', handleCopy);
      window.removeEventListener('cut', handleCopy);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('dragstart', handleDragStart);
      if (blackoutTimerRef.current) clearTimeout(blackoutTimerRef.current);
    };
  }, [isActive, triggerBlackout, triggerViolation, onBlackoutChange]);

  const isInterviewMode = variant === 'interview';

  return (
    <>
      {/* Hidden processing canvas */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Global CSS for Print Screen Media Blackout */}
      <style jsx global>{`
        @media print {
          body * {
            display: none !important;
          }
          body {
            background-color: #000000 !important;
            background: #000000 !important;
          }
        }
      `}</style>

      {/* IMMERSIVE ANTI-CAPTURE BLACKOUT SHIELD */}
      {/* Non-disruptive Proctoring: Exam screen remains visible without full-screen blackouts */}

      {/* Global Full-Screen Red Alert Flashing Border */}
      {phoneDetectedActive && (
        <div className="fixed inset-0 pointer-events-none z-50 border-4 border-red-600 animate-pulse bg-red-500/10 transition-all duration-300" />
      )}

      {/* Floating Alert Toast for Proctoring Violations */}
      {isAlertVisible && latestAlert && (
        <div className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm w-full bg-red-950/95 text-white border border-red-500/80 rounded-2xl p-4 shadow-2xl backdrop-blur-md animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-red-600 rounded-xl shrink-0 text-white animate-bounce">
              {latestAlert.type === 'mobile_phone' ? (
                <Smartphone className="w-5 h-5" />
              ) : latestAlert.type === 'audio_leak' ? (
                <Mic className="w-5 h-5" />
              ) : latestAlert.type === 'multiple_faces' ? (
                <Users className="w-5 h-5" />
              ) : (
                <ShieldAlert className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono tracking-wider font-bold uppercase text-red-400 bg-red-900/60 px-2 py-0.5 rounded-full border border-red-700/50">
                  SECURITY VIOLATION #{violations.length}
                </span>
                <span className="text-[10px] font-mono text-stone-400">{latestAlert.timestamp}</span>
              </div>
              <h4 className="font-bold text-xs sm:text-sm text-red-200 mt-1">
                {latestAlert.type === 'mobile_phone'
                  ? 'Mobile Device / Photo Capture Detected!'
                  : latestAlert.type === 'audio_leak'
                  ? 'Audio Leak / Reading Question Aloud!'
                  : latestAlert.type === 'blind_spot_gaze'
                  ? 'Downward Lap Gaze Detected'
                  : latestAlert.type === 'multiple_faces'
                  ? 'Multiple Persons in Environment'
                  : latestAlert.type === 'no_face'
                  ? 'Candidate Out of View'
                  : 'Window Focus Lost'}
              </h4>
              <p className="text-[11px] text-stone-300 mt-0.5 leading-snug">
                {latestAlert.reason}
              </p>
              <p className="text-[10px] text-amber-300/90 font-mono mt-1.5 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-amber-400" />
                This incident is permanently logged in your integrity telemetry.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Proctoring HUD Widget */}
      <div 
        className={
          isInterviewMode
            ? "relative w-full rounded-2xl overflow-hidden bg-stone-900 border border-stone-800 shadow-xl"
            : `fixed bottom-4 right-4 z-40 transition-all duration-300 ${
                isMinimized ? "w-56" : "w-72 sm:w-80"
              } bg-stone-950/95 border ${
                phoneDetectedActive 
                  ? "border-red-500 shadow-red-500/30 ring-2 ring-red-500/50" 
                  : "border-stone-800 shadow-2xl"
              } rounded-2xl overflow-hidden backdrop-blur-md`
        }
      >
        {/* Widget Header */}
        <div className="px-3.5 py-2.5 bg-gradient-to-r from-stone-900 via-stone-900 to-stone-950 border-b border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${
              hasPermission ? (phoneDetectedActive ? 'bg-red-500 animate-ping' : 'bg-emerald-400 animate-pulse') : 'bg-amber-500'
            }`} />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-stone-200 flex items-center gap-1 font-serif">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                {title}
              </span>
              <span className="text-[9px] font-mono text-stone-400">
                {modelLoaded ? 'AI Vision, Audio & Screen Guard Active' : 'Real-time Camera & Mic Guard Active'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsSoundMuted(!isSoundMuted)}
              title={isSoundMuted ? "Unmute Alerts" : "Mute Alerts"}
              className="p-1 rounded-md text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer"
            >
              {isSoundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            {!isInterviewMode && (
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                title={isMinimized ? "Expand Camera" : "Minimize Camera"}
                className="p-1 rounded-md text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer"
              >
                {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Video Stage (hidden when minimized) */}
        {!isMinimized && (
          <div className="relative aspect-4/3 w-full bg-black overflow-hidden group">
            {/* Live Video Feed */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />

            {/* AI Bounding Box Canvas Overlay */}
            <canvas
              ref={overlayCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none -scale-x-100"
            />

            {/* Camera Permission / Error Fallback */}
            {hasPermission === false && (
              <div className="absolute inset-0 bg-stone-950/95 flex flex-col items-center justify-center p-4 text-center z-10">
                <CameraOff className="w-8 h-8 text-red-500 mb-2" />
                <p className="text-xs font-semibold text-stone-200 mb-1">Camera Feed Inactive</p>
                <p className="text-[11px] text-stone-400 mb-3">{cameraError || "Webcam is turned off or access was denied."}</p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Turn On Camera
                </button>
              </div>
            )}

            {/* Live Scanner HUD Reticle & Telemetry Overlay */}
            <div className="absolute inset-0 pointer-events-none p-2.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-black/60 text-emerald-400 border border-emerald-500/30 backdrop-blur-xs flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  LIVE PROCTOR
                </span>
                <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border backdrop-blur-xs ${
                  phoneDetectedActive
                    ? 'bg-red-950/90 text-red-300 border-red-500 font-bold animate-pulse'
                    : personStatus === 'multiple'
                    ? 'bg-red-950/90 text-red-300 border-red-500 font-bold animate-pulse'
                    : audioLeakActive
                    ? 'bg-amber-950/90 text-amber-300 border-amber-500 font-bold animate-pulse'
                    : 'bg-black/70 text-stone-300 border-stone-700'
                }`}>
                  {phoneDetectedActive
                    ? '⚠️ GADGET / PHONE DETECTED'
                    : personStatus === 'multiple'
                    ? '⚠️ ASSISTANT IN FRAME'
                    : audioLeakActive
                    ? '⚠️ ASSISTANT SPEECH DETECTED'
                    : '🛡️ 360° ANTI-CHEAT ACTIVE'}
                </span>
              </div>

              {/* Status footer bar inside video */}
              <div className="flex items-center justify-between text-[10px] font-mono text-stone-300 bg-black/80 px-2 py-1 rounded-md backdrop-blur-xs">
                <div className="flex items-center gap-1.5">
                  <span>
                    {personStatus === 'absent' ? (
                      <span className="text-amber-400 font-bold">Candidate Absent</span>
                    ) : personStatus === 'multiple' ? (
                      <span className="text-red-400 font-bold">Multiple Persons / Assistant Detected!</span>
                    ) : (
                      <span className="text-emerald-400">Candidate In View</span>
                    )}
                  </span>
                  <span className="text-stone-500">•</span>
                  <span>
                    {gazeStatus === 'downward_lap' ? (
                      <span className="text-amber-400 font-bold animate-pulse">👁️ Gaze: Lap ({gazeStrikes}/10)</span>
                    ) : gazeStatus === 'tilted' ? (
                      <span className="text-amber-400 font-bold">⚠️ Screen Tilt</span>
                    ) : (
                      <span className="text-stone-300">👁️ Screen Focus</span>
                    )}
                  </span>
                </div>
                <span className={violations.length > 0 ? "text-amber-400 font-bold" : "text-stone-400"}>
                  Strikes: {violations.length}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 4-Category Strike Meter: 3 Strikes Standard • 10 Gaze Warnings */}
        <div className="grid grid-cols-4 gap-1 px-2 py-2 bg-stone-900 border-t border-stone-800 text-[10px] font-mono text-center">
          <div className={`p-1 rounded border transition-colors ${
            tabSwitchStrikes > 3 
              ? 'bg-red-950/80 border-red-500 text-red-300 font-bold' 
              : tabSwitchStrikes > 0 
              ? 'bg-amber-950/60 border-amber-500/50 text-amber-300' 
              : 'bg-stone-950 border-stone-800 text-stone-400'
          }`}>
            <div className="text-[9px] text-stone-400 uppercase tracking-tighter truncate">Tab</div>
            <div className="mt-0.5">{tabSwitchStrikes}/3 {tabSwitchStrikes > 3 ? `(+${tabSwitchStrikes - 3}F)` : ''}</div>
          </div>

          <div className={`p-1 rounded border transition-colors ${
            webcamStrikes > 3 
              ? 'bg-red-950/80 border-red-500 text-red-300 font-bold' 
              : webcamStrikes > 0 
              ? 'bg-amber-950/60 border-amber-500/50 text-amber-300' 
              : 'bg-stone-950 border-stone-800 text-stone-400'
          }`}>
            <div className="text-[9px] text-stone-400 uppercase tracking-tighter truncate">Gadget/Cam</div>
            <div className="mt-0.5">{webcamStrikes}/3 {webcamStrikes > 3 ? `(+${webcamStrikes - 3}F)` : ''}</div>
          </div>

          <div className={`p-1 rounded border transition-colors ${
            voiceStrikes > 3 
              ? 'bg-red-950/80 border-red-500 text-red-300 font-bold' 
              : voiceStrikes > 0 
              ? 'bg-amber-950/60 border-amber-500/50 text-amber-300' 
              : 'bg-stone-950 border-stone-800 text-stone-400'
          }`}>
            <div className="text-[9px] text-stone-400 uppercase tracking-tighter truncate">Voice/Mic</div>
            <div className="mt-0.5">{voiceStrikes}/3 {voiceStrikes > 3 ? `(+${voiceStrikes - 3}F)` : ''}</div>
          </div>

          <div className={`p-1 rounded border transition-colors ${
            gazeStrikes > 10 
              ? 'bg-red-950/80 border-red-500 text-red-300 font-bold' 
              : gazeStrikes > 0 
              ? 'bg-amber-950/60 border-amber-500/50 text-amber-300' 
              : 'bg-stone-950 border-stone-800 text-stone-400'
          }`}>
            <div className="text-[9px] text-stone-400 uppercase tracking-tighter truncate">Gaze/Screen</div>
            <div className="mt-0.5">{gazeStrikes}/10 {gazeStrikes > 10 ? `(+${gazeStrikes - 10}F)` : ''}</div>
          </div>
        </div>

        {/* Audit Log Drawer Toggle */}
        <div className="px-3 py-2 bg-stone-900/90 border-t border-stone-800 flex items-center justify-between">
          <button
            onClick={() => setShowLogDrawer(!showLogDrawer)}
            className="text-[11px] font-mono text-stone-300 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Audit Trail ({violations.length})</span>
            {showLogDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          
          {(() => {
            const totalPenaltyFlags = (
              Math.max(0, tabSwitchStrikes - 3) +
              Math.max(0, webcamStrikes - 3) +
              Math.max(0, voiceStrikes - 3) +
              Math.max(0, gazeStrikes - 10)
            );
            return (
              <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full ${
                totalPenaltyFlags === 0 
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60' 
                  : 'bg-red-950 text-red-300 border border-red-800/60 font-bold animate-pulse'
              }`}>
                {totalPenaltyFlags === 0 ? 'TRUST HIGH' : `${totalPenaltyFlags} PENALTY FLAGS`}
              </span>
            );
          })()}
        </div>

        {/* Expanded Audit Log Items */}
        {showLogDrawer && (
          <div className="max-h-40 overflow-y-auto p-2.5 bg-black/80 border-t border-stone-800 space-y-1.5 text-[11px] font-mono">
            {violations.length === 0 ? (
              <p className="text-stone-500 text-center py-2">No integrity violations recorded.</p>
            ) : (
              violations.map((v) => (
                <div key={v.id} className="p-1.5 bg-stone-900/90 rounded border border-stone-800 flex items-start gap-2">
                  <span className="text-red-400 font-bold shrink-0">[{v.timestamp}]</span>
                  <div className="flex-1">
                    <p className="text-stone-300 text-[10px] leading-tight">{v.reason}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </>
  );
};
