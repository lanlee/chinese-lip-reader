import React, { useCallback, useEffect, useState } from 'react';
import {
  Languages,
  Moon,
  Sun,
  Settings,
  ShieldCheck,
  MicOff,
  HeartPulse,
} from 'lucide-react';
import CameraStage from './components/CameraStage.jsx';
import TranslationPanel from './components/TranslationPanel.jsx';
import QuickPhrases from './components/QuickPhrases.jsx';
import TranscriptLog from './components/TranscriptLog.jsx';
import SettingsDrawer from './components/SettingsDrawer.jsx';
import { fetchServerHealth, requestDemoLipRead, requestLipRead } from './lib/api.js';
import { getChineseVoices, playSoftChime, speakChinese, stopSpeaking } from './lib/speech.js';

function formatTime(date = new Date()) {
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export default function App() {
  const [theme, setTheme] = useState('bedside'); // 'bedside' | 'daylight'
  const [bilingual, setBilingual] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Server & Engine state
  const [serverEngine, setServerEngine] = useState({ configured: false, provider: 'checking' });
  const [sessionApiKey, setSessionApiKey] = useState(() => {
    try {
      return sessionStorage.getItem('lipvoice_gemini_key') || '';
    } catch {
      return '';
    }
  });
  const [model, setModel] = useState('gemini-2.5-flash');

  // Bedside ICU calibration
  const [airwayMode, setAirwayMode] = useState('tracheostomy');
  const [customContext, setCustomContext] = useState('');
  const [autoDetect, setAutoDetect] = useState(true);
  const [ladThreshold, setLadThreshold] = useState(0.24);
  const [stillnessMs, setStillnessMs] = useState(1100);
  const [captureFps, setCaptureFps] = useState(10);

  // Output & Speech state
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);
  const [urgentAcked, setUrgentAcked] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [history, setHistory] = useState([]);

  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voices, setVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [speechRate, setSpeechRate] = useState(0.95);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Sync theme attribute on root element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Persist session API key only in sessionStorage
  useEffect(() => {
    try {
      if (sessionApiKey) sessionStorage.setItem('lipvoice_gemini_key', sessionApiKey);
      else sessionStorage.removeItem('lipvoice_gemini_key');
    } catch {
      // ignore
    }
  }, [sessionApiKey]);

  // Check backend engine health on mount
  useEffect(() => {
    fetchServerHealth()
      .then((data) => {
        if (data?.engine) {
          setServerEngine(data.engine);
          if (data.engine.defaultModel) {
            setModel(data.engine.defaultModel);
          }
        }
      })
      .catch(() => {
        setServerEngine({ configured: false, provider: 'offline' });
      });
  }, []);

  // Load Chinese Web Speech voices
  useEffect(() => {
    const refreshVoices = () => {
      const zhVoices = getChineseVoices();
      setVoices(zhVoices);
      if (zhVoices.length > 0) {
        setSelectedVoiceURI((prev) =>
          prev && zhVoices.some((v) => v.voiceURI === prev) ? prev : zhVoices[0].voiceURI
        );
      }
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
    return () => {
      stopSpeaking();
    };
  }, []);

  const voiceOut = useCallback(
    (text, urgency = 'normal') => {
      speakChinese(text, {
        voiceURI: selectedVoiceURI,
        rate: speechRate,
        urgent: urgency === 'urgent',
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [selectedVoiceURI, speechRate]
  );

  const commitResult = useCallback(
    (result, source = 'live') => {
      setCurrentResult(result);
      setUrgentAcked(false);
      setErrorMessage('');

      if (result?.isSpeech && result.chinese) {
        const entry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          chinese: result.chinese,
          pinyin: result.pinyin || '',
          english: result.english || '',
          urgency: result.urgency || 'normal',
          confidence: result.confidence || 0,
          source,
          timeLabel: formatTime(),
        };
        setHistory((prev) => [entry, ...prev].slice(0, 60));

        if (autoSpeak) {
          voiceOut(result.chinese, result.urgency);
        } else if (result.urgency === 'urgent') {
          playSoftChime();
        }
      }
    },
    [autoSpeak, voiceOut]
  );

  const handleCaptureReady = useCallback(
    async (capturePayload) => {
      setIsProcessing(true);
      setErrorMessage('');
      try {
        const result = await requestLipRead(
          {
            ...capturePayload,
            model,
            airwayMode,
            customContext,
            recentHistory: history.slice(0, 3).map((h) => h.chinese),
          },
          sessionApiKey
        );
        commitResult(result, 'live');
      } catch (err) {
        setErrorMessage(err?.message || '口型识别失败，请稍后重试。');
        if (err?.status === 401) {
          setSettingsOpen(true);
        }
      } finally {
        setIsProcessing(false);
      }
    },
    [airwayMode, commitResult, customContext, history, model, sessionApiKey]
  );

  const handleRunDemo = useCallback(async () => {
    setIsProcessing(true);
    setErrorMessage('');
    try {
      const result = await requestDemoLipRead();
      commitResult(result, 'demo');
    } catch (err) {
      setErrorMessage(err?.message || '模拟请求失败。');
    } finally {
      setIsProcessing(false);
    }
  }, [commitResult]);

  const handleSelectCandidate = useCallback(
    (candidate) => {
      if (!candidate?.chinese) return;
      const updated = {
        ...(currentResult || {}),
        isSpeech: true,
        chinese: candidate.chinese,
        pinyin: candidate.pinyin || '',
        english: candidate.english || '',
        visemeNotes: '已由家属/医护点选候选词确认',
      };
      setCurrentResult(updated);
      setHistory((prev) => {
        if (prev.length === 0) return prev;
        const [first, ...rest] = prev;
        return [{ ...first, chinese: candidate.chinese, english: candidate.english || '' }, ...rest];
      });
      voiceOut(candidate.chinese, updated.urgency || 'normal');
    },
    [currentResult, voiceOut]
  );

  const handleSpeakQuickPhrase = useCallback(
    (phrase) => {
      const result = {
        isSpeech: true,
        chinese: phrase.chinese,
        pinyin: phrase.pinyin,
        english: phrase.english,
        confidence: 100,
        urgency: phrase.urgency || 'normal',
        visemeNotes: '病床高频短语直接触发播报',
        alternatives: [],
      };
      setCurrentResult(result);
      setUrgentAcked(false);
      setErrorMessage('');
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        chinese: phrase.chinese,
        pinyin: phrase.pinyin,
        english: phrase.english,
        urgency: phrase.urgency || 'normal',
        confidence: 100,
        source: 'quick',
        timeLabel: formatTime(),
      };
      setHistory((prev) => [entry, ...prev].slice(0, 60));
      voiceOut(phrase.chinese, phrase.urgency);
    },
    [voiceOut]
  );

  const engineReady = Boolean(serverEngine.configured || sessionApiKey.trim());

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <HeartPulse size={21} />
          </div>
          <div className="brand-titles">
            <h1 className="brand-title">
              <span>唇语心声</span>
              <span className="brand-en">LipVoice CN</span>
            </h1>
            <p className="brand-subtitle">
              呼吸机与卧床失声患者 · 中文普通话实时唇语翻译与语音播报
            </p>
          </div>
        </div>

        <div className="header-actions">
          <div
            className={`status-chip ${engineReady ? 'ready' : 'warn'}`}
            title={engineReady ? 'Gemini 视觉唇语引擎已就绪' : '未配置密钥，可在设置中填入或使用模拟测试'}
          >
            <span className="status-dot" />
            <span>
              {engineReady
                ? sessionApiKey.trim()
                  ? 'Gemini 会话密钥已就绪'
                  : serverEngine.provider === 'vertex-ai'
                  ? 'Google Cloud Vertex AI 已连接'
                  : 'Gemini AI 引擎已就绪'
                : '未配置密钥 · 支持模拟体验'}
            </span>
          </div>

          <button
            id="btn-toggle-bilingual"
            type="button"
            className={`icon-btn ${bilingual ? 'active' : ''}`}
            onClick={() => setBilingual((b) => !b)}
            title="切换中英双语标注"
          >
            <Languages size={15} />
            <span>{bilingual ? '中英双语' : '纯中文'}</span>
          </button>

          <button
            id="btn-toggle-theme"
            type="button"
            className="icon-btn"
            onClick={() => setTheme((t) => (t === 'bedside' ? 'daylight' : 'bedside'))}
            title="切换病房夜间护眼 / 日间清晰模式"
          >
            {theme === 'bedside' ? <Sun size={15} /> : <Moon size={15} />}
            <span>{theme === 'bedside' ? '日间模式' : '护眼暗色'}</span>
          </button>

          <button
            id="btn-open-settings"
            type="button"
            className="icon-btn"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={15} />
            <span>设置与校准</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <div className="column-stack">
          <CameraStage
            bilingual={bilingual}
            airwayMode={airwayMode}
            autoDetect={autoDetect}
            onToggleAutoDetect={() => setAutoDetect((a) => !a)}
            ladThreshold={ladThreshold}
            stillnessMs={stillnessMs}
            captureFps={captureFps}
            isProcessing={isProcessing}
            onCaptureReady={handleCaptureReady}
            onRunDemo={handleRunDemo}
            onCameraError={(msg) => setErrorMessage(msg)}
          />

          <div className="card">
            <div className="bedside-guide">
              <div className="guide-tips">
                <span className="guide-tip">
                  <MicOff size={14} />
                  <span>全程静音视频采集，不受呼吸机报警声干扰</span>
                </span>
                <span className="guide-tip">
                  <ShieldCheck size={14} />
                  <span>仅截取口部特写片段实时识别，不落盘存储患者影像</span>
                </span>
              </div>
              <span>医疗辅助沟通工具 · 紧急情况请优先联系床旁医护</span>
            </div>
          </div>
        </div>

        <div className="column-stack">
          <TranslationPanel
            bilingual={bilingual}
            currentResult={currentResult}
            isProcessing={isProcessing}
            isSpeaking={isSpeaking}
            autoSpeak={autoSpeak}
            onToggleAutoSpeak={() => setAutoSpeak((s) => !s)}
            voices={voices}
            selectedVoiceURI={selectedVoiceURI}
            onSelectVoice={setSelectedVoiceURI}
            speechRate={speechRate}
            onChangeSpeechRate={setSpeechRate}
            onReplay={() =>
              currentResult?.isSpeech && voiceOut(currentResult.chinese, currentResult.urgency)
            }
            onSelectCandidate={handleSelectCandidate}
            urgentAcked={urgentAcked}
            onAckUrgent={() => setUrgentAcked(true)}
            errorMessage={errorMessage}
            onDismissError={() => setErrorMessage('')}
          />

          <QuickPhrases bilingual={bilingual} onSpeakPhrase={handleSpeakQuickPhrase} />

          <TranscriptLog
            bilingual={bilingual}
            history={history}
            onReplayItem={(item) => voiceOut(item.chinese, item.urgency)}
            onClearHistory={() => setHistory([])}
          />
        </div>
      </main>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        serverEngine={serverEngine}
        sessionApiKey={sessionApiKey}
        onChangeSessionApiKey={setSessionApiKey}
        model={model}
        onChangeModel={setModel}
        airwayMode={airwayMode}
        onChangeAirwayMode={setAirwayMode}
        customContext={customContext}
        onChangeCustomContext={setCustomContext}
        ladThreshold={ladThreshold}
        onChangeLadThreshold={setLadThreshold}
        stillnessMs={stillnessMs}
        onChangeStillnessMs={setStillnessMs}
        captureFps={captureFps}
        onChangeCaptureFps={setCaptureFps}
      />
    </div>
  );
}
