// MediaPipe FaceLandmarker Mouth Tracker + Lip Activity Detection (LAD)
// Gracefully falls back to center-mouth ROI + pixel motion if WebAssembly/GPU is unavailable.

const OUTER_LIP_INDICES = [
  61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146,
];
const INNER_LIP_INDICES = [
  78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95,
];
const MOTION_KEY_INDICES = [61, 291, 0, 17, 13, 14, 37, 267, 84, 314, 78, 308];

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

function dist2D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export class LipTracker {
  constructor() {
    this.landmarker = null;
    this.mode = 'idle'; // 'loading' | 'mediapipe' | 'fallback' | 'idle'
    this.smoothedRoi = null;
    this.prevLipPoints = null;
    this.baselineMar = 0.08;
    this.lastVideoTime = -1;
    this.prevFallbackFrame = null;
    this.fallbackCanvas = null;
    this.fallbackCtx = null;
  }

  async init() {
    if (this.mode === 'mediapipe' && this.landmarker) return this.mode;
    this.mode = 'loading';
    try {
      const visionModule = await import('@mediapipe/tasks-vision');
      const { FilesetResolver, FaceLandmarker } = visionModule;
      const fileset = await FilesetResolver.forVisionTasks(WASM_CDN);

      try {
        this.landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numFaces: 1,
          minFaceDetectionConfidence: 0.45,
          minFacePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
          outputFaceBlendshapes: false,
        });
      } catch {
        this.landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numFaces: 1,
          minFaceDetectionConfidence: 0.45,
          minFacePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
          outputFaceBlendshapes: false,
        });
      }

      this.mode = 'mediapipe';
      return this.mode;
    } catch (err) {
      console.warn('[LipTracker] Falling back to pixel-motion mouth ROI:', err?.message || err);
      this.mode = 'fallback';
      return this.mode;
    }
  }

  resetSmoothing() {
    this.smoothedRoi = null;
    this.prevLipPoints = null;
    this.prevFallbackFrame = null;
  }

  detect(videoEl, timestampMs, airwayMode = 'tracheostomy') {
    if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
      return null;
    }

    if (this.mode === 'mediapipe' && this.landmarker) {
      if (videoEl.currentTime === this.lastVideoTime) {
        return null;
      }
      this.lastVideoTime = videoEl.currentTime;

      let result;
      try {
        result = this.landmarker.detectForVideo(videoEl, timestampMs);
      } catch {
        return null;
      }

      const landmarks = result?.faceLandmarks?.[0];
      if (!landmarks || landmarks.length < 400) {
        return {
          faceDetected: false,
          mode: 'mediapipe',
          mar: 0,
          velocity: 0,
          activity: 0,
          roi: this.smoothedRoi || this.getDefaultRoi(videoEl.videoWidth, videoEl.videoHeight),
          outerLip: [],
          innerLip: [],
        };
      }

      const leftCorner = landmarks[61];
      const rightCorner = landmarks[291];
      const innerTop = landmarks[13];
      const innerBottom = landmarks[14];
      const outerTop = landmarks[0];
      const outerBottom = landmarks[17];

      const mouthWidth = Math.max(0.015, dist2D(leftCorner, rightCorner));
      const innerHeight = dist2D(innerTop, innerBottom);
      const outerHeight = dist2D(outerTop, outerBottom);
      const mar = innerHeight / mouthWidth;

      // Compute normalized lip velocity across 12 key landmarks relative to mouth width
      const currPoints = MOTION_KEY_INDICES.map((i) => ({
        x: (landmarks[i].x - leftCorner.x) / mouthWidth,
        y: (landmarks[i].y - leftCorner.y) / mouthWidth,
      }));

      let velocity = 0;
      if (this.prevLipPoints && this.prevLipPoints.length === currPoints.length) {
        let totalDisp = 0;
        for (let i = 0; i < currPoints.length; i++) {
          totalDisp += Math.hypot(
            currPoints[i].x - this.prevLipPoints[i].x,
            currPoints[i].y - this.prevLipPoints[i].y
          );
        }
        velocity = totalDisp / currPoints.length;
      }
      this.prevLipPoints = currPoints;

      // Slowly adapt baseline resting MAR when mouth is relatively still
      if (velocity < 0.025) {
        this.baselineMar = this.baselineMar * 0.96 + mar * 0.04;
      }

      const marDelta = Math.max(0, mar - this.baselineMar);
      // Combined Lip Activity score normalized roughly to 0..1
      const rawActivity = Math.min(1, velocity * 10.5 + marDelta * 2.1 + (outerHeight / mouthWidth - 0.32) * 0.5);
      const activity = Math.max(0, Math.min(1, rawActivity));

      // Compute stabilized mouth ROI box in pixel coordinates
      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      const cx = ((leftCorner.x + rightCorner.x) * 0.5) * vw;
      const cy = ((outerTop.y + outerBottom.y) * 0.5) * vh;

      // Extra vertical space in oral_ett mode to keep lips + chin + jaw motion in frame
      const widthScale = airwayMode === 'oral_ett' ? 2.55 : 2.25;
      const roiW = Math.max(120, Math.min(vw * 0.72, mouthWidth * vw * widthScale));
      const roiH = Math.max(90, Math.min(vh * 0.72, roiW * 0.75));
      const yBias = airwayMode === 'oral_ett' ? roiH * 0.04 : roiH * 0.06;

      const targetRoi = {
        x: Math.max(0, Math.min(vw - roiW, cx - roiW / 2)),
        y: Math.max(0, Math.min(vh - roiH, cy - roiH / 2 + yBias)),
        w: roiW,
        h: roiH,
      };

      if (!this.smoothedRoi) {
        this.smoothedRoi = targetRoi;
      } else {
        const alpha = 0.2;
        this.smoothedRoi = {
          x: this.smoothedRoi.x + (targetRoi.x - this.smoothedRoi.x) * alpha,
          y: this.smoothedRoi.y + (targetRoi.y - this.smoothedRoi.y) * alpha,
          w: this.smoothedRoi.w + (targetRoi.w - this.smoothedRoi.w) * alpha,
          h: this.smoothedRoi.h + (targetRoi.h - this.smoothedRoi.h) * alpha,
        };
      }

      return {
        faceDetected: true,
        mode: 'mediapipe',
        mar,
        velocity,
        activity,
        roi: this.smoothedRoi,
        outerLip: OUTER_LIP_INDICES.map((idx) => landmarks[idx]),
        innerLip: INNER_LIP_INDICES.map((idx) => landmarks[idx]),
      };
    }

    // Fallback pixel-motion detection inside centered mouth guide ROI
    return this.detectFallback(videoEl);
  }

  getDefaultRoi(vw, vh) {
    const w = Math.round(vw * 0.42);
    const h = Math.round(w * 0.75);
    return {
      x: Math.round((vw - w) / 2),
      y: Math.round(vh * 0.56 - h / 2),
      w,
      h,
    };
  }

  detectFallback(videoEl) {
    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;
    const roi = this.getDefaultRoi(vw, vh);

    if (!this.fallbackCanvas) {
      this.fallbackCanvas = document.createElement('canvas');
      this.fallbackCanvas.width = 48;
      this.fallbackCanvas.height = 36;
      this.fallbackCtx = this.fallbackCanvas.getContext('2d', { willReadFrequently: true });
    }

    this.fallbackCtx.drawImage(videoEl, roi.x, roi.y, roi.w, roi.h, 0, 0, 48, 36);
    const frame = this.fallbackCtx.getImageData(0, 0, 48, 36).data;

    let diff = 0;
    if (this.prevFallbackFrame) {
      for (let i = 0; i < frame.length; i += 4) {
        diff += Math.abs(frame[i] - this.prevFallbackFrame[i]);
        diff += Math.abs(frame[i + 1] - this.prevFallbackFrame[i + 1]);
      }
      diff /= (frame.length / 4) * 2 * 255;
    }
    this.prevFallbackFrame = new Uint8ClampedArray(frame);

    const activity = Math.max(0, Math.min(1, diff * 14));
    return {
      faceDetected: true,
      mode: 'fallback',
      mar: activity * 0.35,
      velocity: diff,
      activity,
      roi,
      outerLip: [],
      innerLip: [],
    };
  }

  dispose() {
    if (this.landmarker && typeof this.landmarker.close === 'function') {
      try {
        this.landmarker.close();
      } catch {
        // ignore
      }
    }
    this.landmarker = null;
    this.mode = 'idle';
  }
}

export function drawMouthOverlay(ctx, detection, width, height, { mirrored = true, isRecording = false } = {}) {
  ctx.clearRect(0, 0, width, height);
  if (!detection) return;

  ctx.save();
  if (mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  const { roi, outerLip, innerLip, faceDetected } = detection;

  // Draw crisp minimal corner brackets around the tracked mouth ROI
  if (roi) {
    const sx = width / (ctx.canvas.dataset.videoW || width);
    const sy = height / (ctx.canvas.dataset.videoH || height);
    const rx = roi.x * sx;
    const ry = roi.y * sy;
    const rw = roi.w * sx;
    const rh = roi.h * sy;
    const corner = Math.min(18, rw * 0.14);

    ctx.strokeStyle = isRecording
      ? 'rgba(229, 169, 60, 0.95)'
      : faceDetected
      ? 'rgba(46, 168, 156, 0.85)'
      : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = isRecording ? 2.5 : 2;
    ctx.lineCap = 'round';

    const drawCorner = (x1, y1, x2, y2, x3, y3) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    };

    drawCorner(rx, ry + corner, rx, ry, rx + corner, ry);
    drawCorner(rx + rw - corner, ry, rx + rw, ry, rx + rw, ry + corner);
    drawCorner(rx, ry + rh - corner, rx, ry + rh, rx + corner, ry + rh);
    drawCorner(rx + rw - corner, ry + rh, rx + rw, ry + rh, rx + rw, ry + rh - corner);
  }

  // Draw subtle lip contour paths when MediaPipe landmarks are available
  if (faceDetected && outerLip && outerLip.length > 0) {
    ctx.strokeStyle = isRecording ? 'rgba(229, 169, 60, 0.9)' : 'rgba(52, 184, 170, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    outerLip.forEach((pt, idx) => {
      const px = pt.x * width;
      const py = pt.y * height;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();

    if (innerLip && innerLip.length > 0) {
      ctx.strokeStyle = 'rgba(242, 244, 242, 0.72)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      innerLip.forEach((pt, idx) => {
        const px = pt.x * width;
        const py = pt.y * height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
    }
  }

  ctx.restore();
}
