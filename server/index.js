import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  analyzeLipMovement,
  DEMO_SCENARIOS,
  getServerEngineInfo,
} from './lipread.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    const engine = getServerEngineInfo();
    res.json({
      status: 'ok',
      service: 'chinese-lip-reader',
      timestamp: new Date().toISOString(),
      engine,
    });
  });

  app.post('/api/lipread', async (req, res) => {
    try {
      const {
        videoBase64,
        mimeType,
        frames,
        fps,
        model,
        airwayMode,
        customContext,
        recentHistory,
        kinematics,
      } = req.body || {};

      const apiKeyOverride = req.header('x-gemini-api-key') || '';

      const result = await analyzeLipMovement({
        videoBase64,
        mimeType,
        frames,
        fps,
        model,
        airwayMode,
        customContext,
        recentHistory,
        kinematics,
        apiKeyOverride,
      });

      res.json(result);
    } catch (err) {
      const status = err.statusCode || (err.status >= 400 && err.status < 600 ? err.status : 500);
      const message =
        err.userMessage ||
        (err.message && err.message.includes('API_KEY_INVALID')
          ? 'Gemini API 密钥无效，请检查后重试。'
          : err.message || '唇语识别服务暂时不可用，请稍后重试。');

      console.error('[lipread error]', err.message || err);
      res.status(status).json({
        error: err.message || 'LIPREAD_ERROR',
        message,
      });
    }
  });

  let demoCursor = 0;
  const handleDemo = (req, res) => {
    const rawIdx = req.body?.scenarioIndex ?? req.query?.scenarioIndex;
    const requestedIndex = rawIdx !== undefined ? Number(rawIdx) : undefined;
    const idx =
      Number.isInteger(requestedIndex) &&
      requestedIndex >= 0 &&
      requestedIndex < DEMO_SCENARIOS.length
        ? requestedIndex
        : demoCursor++ % DEMO_SCENARIOS.length;

    const scenario = DEMO_SCENARIOS[idx];
    res.json({
      ...scenario,
      meta: {
        model: 'demo-simulator',
        captureMode: 'simulation',
        latencyMs: 320,
        demo: true,
        scenarioIndex: idx,
      },
    });
  };
  app.get('/api/demo', handleDemo);
  app.post('/api/demo', handleDemo);

  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        message: 'LipVoice CN API is running. Run `npm run build` to serve the frontend.',
      });
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const PORT = Number(process.env.PORT) || 8080;
  const app = createApp();
  app.listen(PORT, '0.0.0.0', () => {
    const engine = getServerEngineInfo();
    console.log(
      `[LipVoice CN] Listening on http://0.0.0.0:${PORT} (engine: ${engine.provider}, model: ${engine.defaultModel})`
    );
  });
}
