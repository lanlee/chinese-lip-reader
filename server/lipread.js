import { GoogleGenAI, Type } from '@google/genai';
import {
  buildChineseLipReadSystemInstruction,
  buildChineseLipReadUserPrompt,
  inferUrgency,
} from './prompts.js';

export const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

export const LIPREAD_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    isSpeech: {
      type: Type.BOOLEAN,
      description: '画面中是否存在清晰的说话口型；若仅为静止、咳嗽、吞咽、打哈欠则为 false',
    },
    chinese: {
      type: Type.STRING,
      description: '识别出的最可能的简体中文普通话句子或词语；非说话时为空字符串',
    },
    pinyin: {
      type: Type.STRING,
      description: '对应简体中文的带声调拼音',
    },
    english: {
      type: Type.STRING,
      description: '简明的英文翻译，便于双语医护或家属理解',
    },
    confidence: {
      type: Type.INTEGER,
      description: '置信度评分 0-100',
    },
    urgency: {
      type: Type.STRING,
      enum: ['normal', 'attention', 'urgent'],
      description: '临床紧急程度：normal / attention / urgent',
    },
    visemeNotes: {
      type: Type.STRING,
      description: '简短的中文唇形观察说明（15-40字），帮助家属理解识别依据',
    },
    alternatives: {
      type: Type.ARRAY,
      description: '最多3个其他可能相近的中文口型候选表达',
      items: {
        type: Type.OBJECT,
        properties: {
          chinese: { type: Type.STRING },
          pinyin: { type: Type.STRING },
          english: { type: Type.STRING },
        },
        required: ['chinese', 'pinyin', 'english'],
      },
    },
  },
  required: [
    'isSpeech',
    'chinese',
    'pinyin',
    'english',
    'confidence',
    'urgency',
    'visemeNotes',
    'alternatives',
  ],
};

export const DEMO_SCENARIOS = [
  {
    isSpeech: true,
    chinese: '喉咙有痰，请帮我吸痰',
    pinyin: 'hóu lóng yǒu tán, qǐng bāng wǒ xī tán',
    english: 'There is phlegm in my throat, please help suction',
    confidence: 92,
    urgency: 'urgent',
    visemeNotes: '观测到展唇“吸”与明显张口“痰”口型，伴随急促唇动节律',
    alternatives: [
      { chinese: '请帮我吸痰', pinyin: 'qǐng bāng wǒ xī tán', english: 'Please suction my airway' },
      { chinese: '喉咙很不舒服', pinyin: 'hóu lóng hěn bù shū fu', english: 'My throat feels very uncomfortable' },
      { chinese: '我要咳嗽', pinyin: 'wǒ yào ké sou', english: 'I need to cough' },
    ],
  },
  {
    isSpeech: true,
    chinese: '我想喝点水，嘴很干',
    pinyin: 'wǒ xiǎng hē diǎn shuǐ, zuǐ hěn gān',
    english: 'I want some water, my mouth is very dry',
    confidence: 89,
    urgency: 'attention',
    visemeNotes: '双唇先撮圆（我/水）再自然张开（干），共检测到 6 个清晰音节波峰',
    alternatives: [
      { chinese: '我想喝水', pinyin: 'wǒ xiǎng hē shuǐ', english: 'I want to drink water' },
      { chinese: '帮我润一下嘴唇', pinyin: 'bāng wǒ rùn yí xià zuǐ chún', english: 'Please moisten my lips' },
      { chinese: '我有点口渴', pinyin: 'wǒ yǒu diǎn kǒu kě', english: 'I feel a bit thirsty' },
    ],
  },
  {
    isSpeech: true,
    chinese: '有点喘不上气，叫一下医生',
    pinyin: 'yǒu diǎn chuǎn bú shàng qì, jiào yí xià yī shēng',
    english: 'Hard to catch my breath, please call the doctor',
    confidence: 94,
    urgency: 'urgent',
    visemeNotes: '连续张口与展唇（气/医）交替明显，下颌幅度偏大',
    alternatives: [
      { chinese: '我喘不过气', pinyin: 'wǒ chuǎn bú guò qì', english: 'I cannot catch my breath' },
      { chinese: '请叫医生过来', pinyin: 'qǐng jiào yī shēng guò lái', english: 'Please call the doctor over' },
      { chinese: '呼吸机有点紧', pinyin: 'hū xī jī yǒu diǎn jǐn', english: 'The ventilator feels tight' },
    ],
  },
  {
    isSpeech: true,
    chinese: '帮我把床头调高一点',
    pinyin: 'bāng wǒ bǎ chuáng tóu tiáo gāo yì diǎn',
    english: 'Please raise the head of the bed a little',
    confidence: 87,
    urgency: 'attention',
    visemeNotes: '起首双唇紧闭爆破（帮/把）清晰，随后圆唇过渡到开口',
    alternatives: [
      { chinese: '帮我翻一下身', pinyin: 'bāng wǒ fān yí xià shēn', english: 'Help me turn over' },
      { chinese: '把床头放低一点', pinyin: 'bǎ chuáng tóu fàng dī yì diǎn', english: 'Lower the head of the bed' },
      { chinese: '我想坐起来一点', pinyin: 'wǒ xiǎng zuò qǐ lái yì diǎn', english: 'I want to sit up a bit' },
    ],
  },
  {
    isSpeech: true,
    chinese: '谢谢你们，我现在好多了',
    pinyin: 'xiè xie nǐ men, wǒ xiàn zài hǎo duō le',
    english: 'Thank you all, I feel much better now',
    confidence: 91,
    urgency: 'normal',
    visemeNotes: '双音节重复展唇（谢谢）特征明显，收尾口型平缓舒展',
    alternatives: [
      { chinese: '谢谢你，辛苦了', pinyin: 'xiè xie nǐ, xīn kǔ le', english: 'Thank you for your hard work' },
      { chinese: '我现在舒服多了', pinyin: 'wǒ xiàn zài shū fu duō le', english: 'I feel much more comfortable now' },
      { chinese: '我没事，放心吧', pinyin: 'wǒ méi shì, fàng xīn ba', english: 'I am fine, do not worry' },
    ],
  },
];

export function normalizeLipReadResult(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      isSpeech: false,
      chinese: '',
      pinyin: '',
      english: '',
      confidence: 0,
      urgency: 'normal',
      visemeNotes: '未识别到有效说话口型',
      alternatives: [],
    };
  }

  const chinese = typeof raw.chinese === 'string' ? raw.chinese.trim() : '';
  const isSpeech = Boolean(raw.isSpeech) && chinese.length > 0;
  const confidenceRaw = Number(raw.confidence);
  const confidence = Number.isFinite(confidenceRaw)
    ? Math.max(0, Math.min(100, Math.round(confidenceRaw)))
    : isSpeech
    ? 60
    : 0;

  const alternatives = Array.isArray(raw.alternatives)
    ? raw.alternatives
        .filter((a) => a && typeof a.chinese === 'string' && a.chinese.trim() && a.chinese.trim() !== chinese)
        .slice(0, 3)
        .map((a) => ({
          chinese: a.chinese.trim(),
          pinyin: typeof a.pinyin === 'string' ? a.pinyin.trim() : '',
          english: typeof a.english === 'string' ? a.english.trim() : '',
        }))
    : [];

  return {
    isSpeech,
    chinese: isSpeech ? chinese : '',
    pinyin: isSpeech && typeof raw.pinyin === 'string' ? raw.pinyin.trim() : '',
    english: isSpeech && typeof raw.english === 'string' ? raw.english.trim() : '',
    confidence: isSpeech ? confidence : 0,
    urgency: isSpeech ? inferUrgency(chinese, raw.urgency) : 'normal',
    visemeNotes:
      typeof raw.visemeNotes === 'string' && raw.visemeNotes.trim()
        ? raw.visemeNotes.trim()
        : isSpeech
        ? '已完成口型时序解析'
        : '画面未检测到有效说话口型',
    alternatives: isSpeech ? alternatives : [],
  };
}

export function getServerEngineInfo() {
  const useVertexAI = String(process.env.GOOGLE_GENAI_USE_VERTEXAI || '').toLowerCase() === 'true';
  const hasServerKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  const project = process.env.GOOGLE_CLOUD_PROJECT || '';
  const location = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';

  return {
    configured: hasServerKey || (useVertexAI && Boolean(project)),
    provider: useVertexAI && project ? 'vertex-ai' : hasServerKey ? 'gemini-api' : 'unconfigured',
    defaultModel: DEFAULT_GEMINI_MODEL,
    location: useVertexAI ? location : null,
  };
}

function createGenAIClient(overrideApiKey) {
  const trimmedKey = typeof overrideApiKey === 'string' ? overrideApiKey.trim() : '';
  if (trimmedKey) {
    return new GoogleGenAI({ apiKey: trimmedKey });
  }

  const useVertexAI = String(process.env.GOOGLE_GENAI_USE_VERTEXAI || '').toLowerCase() === 'true';
  if (useVertexAI && process.env.GOOGLE_CLOUD_PROJECT) {
    return new GoogleGenAI({
      vertexai: true,
      project: process.env.GOOGLE_CLOUD_PROJECT,
      location: process.env.GOOGLE_CLOUD_LOCATION || 'us-central1',
    });
  }

  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });
  }

  return null;
}

export function stripDataUrlPrefix(base64OrDataUrl = '') {
  const str = String(base64OrDataUrl || '').trim();
  const idx = str.indexOf(',');
  if (str.startsWith('data:') && idx !== -1) {
    return str.slice(idx + 1);
  }
  return str;
}

export async function analyzeLipMovement({
  videoBase64,
  mimeType = 'video/webm',
  frames = [],
  fps = 10,
  model = DEFAULT_GEMINI_MODEL,
  airwayMode = 'tracheostomy',
  customContext = '',
  recentHistory = [],
  kinematics = null,
  apiKeyOverride = '',
}) {
  const startedAt = Date.now();
  const ai = createGenAIClient(apiKeyOverride);

  if (!ai) {
    const err = new Error('NO_API_KEY');
    err.statusCode = 401;
    err.userMessage =
      '尚未配置 Gemini API 密钥或 Vertex AI。请在右上角「设置」中输入您的 Gemini API Key，或在服务端设置 GEMINI_API_KEY 环境变量，或使用「模拟测试」体验完整流程。';
    throw err;
  }

  const parts = [];
  let captureMode = 'video';
  let frameCount = 0;

  const cleanFrames = Array.isArray(frames)
    ? frames
        .filter((f) => f && (typeof f === 'string' || typeof f.data === 'string'))
        .slice(0, 24)
    : [];

  const cleanVideo = stripDataUrlPrefix(videoBase64);

  if (cleanVideo && cleanVideo.length > 200) {
    captureMode = 'video';
    const clampedFps = Math.max(4, Math.min(15, Number(fps) || 10));
    const safeMime =
      typeof mimeType === 'string' && mimeType.startsWith('video/')
        ? mimeType.split(';')[0]
        : 'video/webm';

    parts.push({
      inlineData: {
        data: cleanVideo,
        mimeType: safeMime,
      },
      videoMetadata: {
        fps: clampedFps,
      },
    });
  } else if (cleanFrames.length > 0) {
    captureMode = 'frames';
    frameCount = cleanFrames.length;
    for (const frame of cleanFrames) {
      const raw = typeof frame === 'string' ? frame : frame.data;
      const frameMime =
        typeof frame === 'object' && frame.mimeType ? frame.mimeType : 'image/jpeg';
      parts.push({
        inlineData: {
          data: stripDataUrlPrefix(raw),
          mimeType: frameMime,
        },
      });
    }
  } else {
    const err = new Error('MISSING_MEDIA');
    err.statusCode = 400;
    err.userMessage = '未接收到有效的口部视频或关键帧画面，请重新录制。';
    throw err;
  }

  const userPrompt = buildChineseLipReadUserPrompt({
    airwayMode,
    customContext,
    recentHistory,
    kinematics,
    captureMode,
    frameCount,
  });

  parts.push({ text: userPrompt });

  const safeModel =
    typeof model === 'string' && model.trim() ? model.trim() : DEFAULT_GEMINI_MODEL;

  const response = await ai.models.generateContent({
    model: safeModel,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: buildChineseLipReadSystemInstruction(),
      responseMimeType: 'application/json',
      responseSchema: LIPREAD_RESPONSE_SCHEMA,
      temperature: 0.2,
    },
  });

  const rawText = response.text || '{}';
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
  }

  const result = normalizeLipReadResult(parsed);
  return {
    ...result,
    meta: {
      model: safeModel,
      captureMode,
      latencyMs: Date.now() - startedAt,
      demo: false,
    },
  };
}
