import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  FlipHorizontal,
  Play,
  RefreshCw,
  Square,
  Sparkles,
  Activity,
} from 'lucide-react';
import { LipTracker, drawMouthOverlay } from '../lib/lipTracker.js';

function pickSupportedVideoMime() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function CameraStage({
  bilingual,
  airwayMode,
  autoDetect,
  onToggleAutoDetect,
  ladThreshold,
  stillnessMs,
  captureFps,
  isProcessing,
  onCaptureReady,
  onRunDemo,
  onCameraError,
}) {
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const mouthCanvasRef = useRef(null);
  const trackerRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [mirrored, setMirrored] = useState(true);
  const [trackerMode, setTrackerMode] = useState('idle');
  const [faceDetected, setFaceDetected] = useState(false);
  const [activityLevel, setActivityLevel] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  // Refs for real-time recording state machine inside rAF loop
  const isRecordingRef = useRef(false);
  const isProcessingRef = useRef(isProcessing);
  const autoDetectRef = useRef(autoDetect);
  const ladThresholdRef = useRef(ladThreshold);
  const stillnessMsRef = useRef(stillnessMs);
  const airwayModeRef = useRef(airwayMode);
  const mirroredRef = useRef(mirrored);
  const captureFpsRef = useRef(captureFps);

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const framesRef = useRef([]);
  const lastFrameCaptureAtRef = useRef(0);
  const recordStartAtRef = useRef(0);
  const lastActiveAtRef = useRef(0);
  const triggerFramesCountRef = useRef(0);
  const kinematicsRef = useRef({
    peakOpenness: 0,
    estimatedSyllables: 0,
    prevAbovePeak: false,
  });

  useEffect(() => {
    isProcessingRef.current = isProcessing;
  }, [isProcessing]);
  useEffect(() => {
    autoDetectRef.current = autoDetect;
  }, [autoDetect]);
  useEffect(() => {
    ladThresholdRef.current = ladThreshold;
  }, [ladThreshold]);
  useEffect(() => {
    stillnessMsRef.current = stillnessMs;
  }, [stillnessMs]);
  useEffect(() => {
    airwayModeRef.current = airwayMode;
  }, [airwayMode]);
  useEffect(() => {
    mirroredRef.current = mirrored;
  }, [mirrored]);
  useEffect(() => {
    captureFpsRef.current = captureFps;
  }, [captureFps]);

  const stopRecordingAndEmit = useCallback(() => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsRecording(false);

    const durationMs = Math.max(200, Date.now() - recordStartAtRef.current);
    const capturedFrames = framesRef.current.slice(0, 20);
    const kinematics = {
      durationMs,
      peakOpenness: Number(kinematicsRef.current.peakOpenness.toFixed(3)),
      estimatedSyllables: Math.max(1, kinematicsRef.current.estimatedSyllables),
    };

    const recorder = recorderRef.current;
    recorderRef.current = null;

    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = async () => {
        try {
          const mime = recorder.mimeType || 'video/webm';
          const blob = new Blob(chunksRef.current, { type: mime });
          chunksRef.current = [];
          if (blob.size > 2048) {
            const videoBase64 = await blobToBase64(blob);
            onCaptureReady({
              videoBase64,
              mimeType: mime,
              frames: capturedFrames,
              fps: captureFpsRef.current,
              kinematics,
            });
            return;
          }
        } catch (err) {
          console.warn('[CameraStage] Video blob conversion failed, falling back to frames:', err);
        }
        if (capturedFrames.length > 0) {
          onCaptureReady({
            frames: capturedFrames,
            fps: captureFpsRef.current,
            kinematics,
          });
        }
      };
      try {
        recorder.stop();
      } catch {
        if (capturedFrames.length > 0) {
          onCaptureReady({ frames: capturedFrames, fps: captureFpsRef.current, kinematics });
        }
      }
    } else if (capturedFrames.length > 0) {
      onCaptureReady({
        frames: capturedFrames,
        fps: captureFpsRef.current,
        kinematics,
      });
    }
  }, [onCaptureReady]);

  const startRecording = useCallback(() => {
    if (isRecordingRef.current || isProcessingRef.current || !mouthCanvasRef.current) return;

    isRecordingRef.current = true;
    setIsRecording(true);
    setRecordingSec(0);
    recordStartAtRef.current = Date.now();
    lastActiveAtRef.current = Date.now();
    chunksRef.current = [];
    framesRef.current = [];
    lastFrameCaptureAtRef.current = 0;
    kinematicsRef.current = {
      peakOpenness: 0,
      estimatedSyllables: 0,
      prevAbovePeak: false,
    };

    const mouthCanvas = mouthCanvasRef.current;
    const mime = pickSupportedVideoMime();

    if (mime && typeof mouthCanvas.captureStream === 'function') {
      try {
        const canvasStream = mouthCanvas.captureStream(15);
        const recorder = new MediaRecorder(canvasStream, {
          mimeType: mime,
          videoBitsPerSecond: 420_000,
        });
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunksRef.current.push(e.data);
          }
        };
        recorder.start(200);
        recorderRef.current = recorder;
      } catch (err) {
        console.warn('[CameraStage] MediaRecorder init failed, using keyframe mode:', err);
        recorderRef.current = null;
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    isRecordingRef.current = false;
    setIsRecording(false);
    setActivityLevel(0);
    setFaceDetected(false);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (requestedFacing = facingMode) => {
      stopCamera();
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('当前浏览器不支持摄像头访问，请使用 HTTPS 或现代 Chrome / Safari / Edge 浏览器。');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: requestedFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
        setMirrored(requestedFacing === 'user');

        if (!trackerRef.current) {
          trackerRef.current = new LipTracker();
        }
        trackerRef.current.resetSmoothing();
        setTrackerMode('loading');
        trackerRef.current.init().then((mode) => {
          setTrackerMode(mode);
        });
      } catch (err) {
        const msg =
          err?.name === 'NotAllowedError'
            ? '未获得摄像头权限。请在浏览器地址栏允许相机访问，或点击下方「模拟测试」体验完整功能。'
            : err?.name === 'NotFoundError'
            ? '未检测到可用摄像头。请连接摄像头，或点击「模拟测试」体验中文唇语识别与语音播报。'
            : err?.message || '无法启动摄像头。';
        onCameraError && onCameraError(msg);
      }
    },
    [facingMode, onCameraError, stopCamera]
  );

  // Main requestAnimationFrame tracking + ROI cropping + Lip Activity Detection loop
  useEffect(() => {
    if (!cameraActive) return;
    let active = true;

    const tick = (now) => {
      if (!active) return;
      const video = videoRef.current;
      const overlay = overlayCanvasRef.current;
      const mouthCanvas = mouthCanvasRef.current;

      if (video && video.readyState >= 2 && video.videoWidth > 0 && overlay && mouthCanvas) {
        if (overlay.width !== video.clientWidth || overlay.height !== video.clientHeight) {
          overlay.width = Math.max(1, video.clientWidth);
          overlay.height = Math.max(1, video.clientHeight);
        }
        overlay.dataset.videoW = String(video.videoWidth);
        overlay.dataset.videoH = String(video.videoHeight);

        const tracker = trackerRef.current;
        const detection = tracker
          ? tracker.detect(video, now, airwayModeRef.current)
          : null;

        if (detection) {
          setFaceDetected(detection.faceDetected);
          setActivityLevel(detection.activity);

          const oCtx = overlay.getContext('2d');
          drawMouthOverlay(oCtx, detection, overlay.width, overlay.height, {
            mirrored: mirroredRef.current,
            isRecording: isRecordingRef.current,
          });

          // Render stabilized zoomed mouth ROI onto offscreen/PiP 320x240 canvas
          const mCtx = mouthCanvas.getContext('2d');
          const { roi } = detection;
          if (roi && mCtx) {
            mCtx.save();
            mCtx.fillStyle = '#0a0e11';
            mCtx.fillRect(0, 0, mouthCanvas.width, mouthCanvas.height);
            // Slight contrast boost helps Gemini read low-light ICU bedside lips
            mCtx.filter = 'contrast(1.08) brightness(1.04)';
            mCtx.drawImage(
              video,
              roi.x,
              roi.y,
              roi.w,
              roi.h,
              0,
              0,
              mouthCanvas.width,
              mouthCanvas.height
            );
            mCtx.restore();
          }

          const wallNow = Date.now();
          const threshold = ladThresholdRef.current;

          if (isRecordingRef.current) {
            const elapsed = wallNow - recordStartAtRef.current;
            setRecordingSec(elapsed / 1000);

            // Track MAR peaks (approx syllable count)
            if (detection.mar > kinematicsRef.current.peakOpenness) {
              kinematicsRef.current.peakOpenness = detection.mar;
            }
            const isAbove = detection.activity > threshold * 0.95;
            if (isAbove && !kinematicsRef.current.prevAbovePeak) {
              kinematicsRef.current.estimatedSyllables += 1;
            }
            kinematicsRef.current.prevAbovePeak = isAbove;

            if (detection.activity >= threshold * 0.72) {
              lastActiveAtRef.current = wallNow;
            }

            // Sample periodic JPEG keyframes as universal fallback
            const frameInterval = Math.max(110, Math.round(1000 / Math.min(10, captureFpsRef.current)));
            if (
              wallNow - lastFrameCaptureAtRef.current >= frameInterval &&
              framesRef.current.length < 20
            ) {
              lastFrameCaptureAtRef.current = wallNow;
              try {
                framesRef.current.push(mouthCanvas.toDataURL('image/jpeg', 0.8));
              } catch {
                // ignore
              }
            }

            // Auto-stop after stillness timeout or hard 6.5s max utterance length
            const silentDuration = wallNow - lastActiveAtRef.current;
            if (
              (autoDetectRef.current && elapsed > 850 && silentDuration >= stillnessMsRef.current) ||
              elapsed >= 6500
            ) {
              stopRecordingAndEmit();
            }
          } else if (autoDetectRef.current && !isProcessingRef.current && detection.faceDetected) {
            if (detection.activity >= threshold) {
              triggerFramesCountRef.current += 1;
              if (triggerFramesCountRef.current >= 4) {
                triggerFramesCountRef.current = 0;
                startRecording();
              }
            } else {
              triggerFramesCountRef.current = Math.max(0, triggerFramesCountRef.current - 1);
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cameraActive, startRecording, stopRecordingAndEmit]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (trackerRef.current) {
        trackerRef.current.dispose();
        trackerRef.current = null;
      }
    };
  }, [stopCamera]);

  const handleFlipCamera = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (cameraActive) {
      startCamera(next);
    }
  };

  const handleManualToggle = () => {
    if (!cameraActive) return;
    if (isRecording) {
      stopRecordingAndEmit();
    } else {
      startRecording();
    }
  };

  const activityPercent = Math.min(100, Math.round(activityLevel * 100));
  const thresholdPercent = Math.min(95, Math.round(ladThreshold * 100));

  return (
    <section className="card" aria-label="口型采集与追踪窗口">
      <div className="card-header">
        <h2 className="card-heading">
          <Camera size={17} />
          <span>口型实时追踪</span>
          {bilingual && <span className="card-heading-sub">Live Mouth Capture</span>}
        </h2>

        <div className="header-actions">
          {cameraActive && (
            <button
              id="btn-mirror-toggle"
              type="button"
              className={`icon-btn ${mirrored ? 'active' : ''}`}
              onClick={() => setMirrored((m) => !m)}
              title="镜像翻转画面"
            >
              <FlipHorizontal size={15} />
              <span>镜像</span>
            </button>
          )}
          <button
            id="btn-flip-camera"
            type="button"
            className="icon-btn"
            onClick={handleFlipCamera}
            title="切换前后摄像头"
          >
            <RefreshCw size={15} />
            <span>{facingMode === 'user' ? '前置' : '后置'}</span>
          </button>
        </div>
      </div>

      <div className="camera-viewport">
        <video
          ref={videoRef}
          className={`camera-video ${mirrored ? 'mirrored' : ''}`}
          playsInline
          muted
          autoPlay
        />
        <canvas ref={overlayCanvasRef} className="camera-overlay-canvas" />

        {!cameraActive && (
          <div className="camera-placeholder">
            <div className="camera-placeholder-icon">
              <Camera size={28} />
            </div>
            <h2>将镜头对准患者口部（距离约 30–60 厘米）</h2>
            <p>
              系统将自动追踪双唇轮廓、裁切放大口部特写，在检测到患者无声张口时自动录制并实时翻译为普通话语音播报。
              {bilingual && ' Position camera 30–60 cm from the patient’s mouth for live Chinese lip reading.'}
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                id="btn-start-camera-hero"
                type="button"
                className="btn btn-primary"
                onClick={() => startCamera(facingMode)}
              >
                <Camera size={17} />
                <span>开启床旁摄像头</span>
              </button>
              <button
                id="btn-demo-hero"
                type="button"
                className="btn"
                onClick={onRunDemo}
                disabled={isProcessing}
              >
                <Sparkles size={16} />
                <span>模拟呼吸机患者测试</span>
              </button>
            </div>
          </div>
        )}

        {cameraActive && (
          <>
            <div className="camera-hud-top">
              <div
                className={`hud-badge ${
                  isProcessing ? 'processing' : isRecording ? 'recording' : ''
                }`}
              >
                {isRecording && <span className="rec-dot" />}
                <span>
                  {isProcessing
                    ? '正在解析中文口型…'
                    : isRecording
                    ? `正在录制口型 ${recordingSec.toFixed(1)}s`
                    : faceDetected
                    ? autoDetect
                      ? '已锁定口部 · 等待唇动自动触发'
                      : '已锁定口部 · 就绪'
                    : '未检测到人脸，请调整镜头角度'}
                </span>
              </div>

              <div className="hud-badge">
                <span>
                  {trackerMode === 'mediapipe'
                    ? 'MediaPipe 478点追踪'
                    : trackerMode === 'loading'
                    ? '加载口型追踪模型…'
                    : '标准口部框选模式'}
                </span>
              </div>
            </div>

            <div className="mouth-pip" aria-label="口部特写放大预览">
              <div className="mouth-pip-label">
                <span>口部特写 ROI</span>
                <span>{captureFps} FPS</span>
              </div>
              <canvas ref={mouthCanvasRef} width={320} height={240} />
            </div>
          </>
        )}

        {/* Hidden mouth canvas when camera is off so ref stays valid */}
        {!cameraActive && (
          <canvas ref={mouthCanvasRef} width={320} height={240} style={{ display: 'none' }} />
        )}
      </div>

      {/* Lip Activity Detection (LAD) Bar */}
      <div className="lad-bar-section">
        <div className="lad-meta-row">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Activity size={14} />
            <strong>唇动活跃度 (LAD)</strong>
            {bilingual && <span className="card-heading-sub">Lip Activity</span>}
          </span>
          <span>
            当前 {activityPercent}% · 触发阈值 {thresholdPercent}%
          </span>
        </div>
        <div className="lad-meter-track" role="progressbar" aria-valuenow={activityPercent} aria-valuemin={0} aria-valuemax={100}>
          <div
            className={`lad-meter-fill ${activityLevel >= ladThreshold ? 'triggered' : ''}`}
            style={{ width: `${activityPercent}%` }}
          />
          <div className="lad-threshold-marker" style={{ left: `${thresholdPercent}%` }} />
        </div>
      </div>

      {/* Action Controls */}
      <div className="camera-controls">
        {!cameraActive ? (
          <button
            id="btn-start-camera"
            type="button"
            className="btn btn-primary"
            onClick={() => startCamera(facingMode)}
          >
            <Camera size={16} />
            <span>开启摄像头</span>
          </button>
        ) : (
          <button
            id="btn-stop-camera"
            type="button"
            className="btn"
            onClick={stopCamera}
          >
            <CameraOff size={16} />
            <span>停止监测</span>
          </button>
        )}

        <button
          id="btn-manual-record"
          type="button"
          className={`btn ${isRecording ? 'btn-danger' : 'btn-record'}`}
          onClick={handleManualToggle}
          disabled={!cameraActive || isProcessing}
          title="空格键也可快速开始/结束口型录制"
        >
          {isRecording ? <Square size={15} /> : <Play size={15} />}
          <span>{isRecording ? '结束并立即翻译' : '手动录制口型'}</span>
        </button>

        <button
          id="btn-toggle-auto-lad"
          type="button"
          className={`icon-btn ${autoDetect ? 'active' : ''}`}
          onClick={onToggleAutoDetect}
          title="患者张口自动录制，停顿后自动翻译朗读（免触控）"
        >
          <span>{autoDetect ? '免触自动触发：开' : '免触自动触发：关'}</span>
        </button>

        <span className="spacer" />

        <button
          id="btn-run-demo"
          type="button"
          className="btn btn-ghost"
          onClick={onRunDemo}
          disabled={isProcessing}
          title="无摄像头或未填 API 密钥时，模拟呼吸机患者中文口型与语音播报"
        >
          <Sparkles size={15} />
          <span>模拟测试</span>
        </button>
      </div>
    </section>
  );
}
