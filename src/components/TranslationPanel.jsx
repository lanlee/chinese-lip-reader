import React from 'react';
import {
  AlertTriangle,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle2,
  X,
} from 'lucide-react';

export default function TranslationPanel({
  bilingual,
  currentResult,
  isProcessing,
  isSpeaking,
  autoSpeak,
  onToggleAutoSpeak,
  voices,
  selectedVoiceURI,
  onSelectVoice,
  speechRate,
  onChangeSpeechRate,
  onReplay,
  onSelectCandidate,
  urgentAcked,
  onAckUrgent,
  errorMessage,
  onDismissError,
}) {
  const isUrgent = Boolean(currentResult?.isSpeech && currentResult?.urgency === 'urgent');
  const isAttention = Boolean(currentResult?.isSpeech && currentResult?.urgency === 'attention');

  return (
    <section
      className={`card hero-output-card ${isUrgent && !urgentAcked ? 'urgent' : ''}`}
      aria-live="polite"
      aria-label="实时中文口型翻译与语音播报"
    >
      {isUrgent && !urgentAcked && (
        <div className="urgent-banner" role="alert">
          <div className="urgent-banner-left">
            <AlertTriangle size={18} />
            <span>
              紧急病床呼叫提醒{bilingual ? ' · Urgent Bedside Alert' : ''}
            </span>
          </div>
          <button
            id="btn-ack-urgent"
            type="button"
            className="urgent-ack-btn"
            onClick={onAckUrgent}
          >
            已知晓
          </button>
        </div>
      )}

      <div className="card-header">
        <h2 className="card-heading">
          <Volume2 size={17} />
          <span>实时口型翻译与播报</span>
          {bilingual && <span className="card-heading-sub">Live Translation &amp; Voice</span>}
        </h2>
        <div className="header-actions">
          <button
            id="btn-toggle-autospeak"
            type="button"
            className={`icon-btn ${autoSpeak ? 'active' : ''}`}
            onClick={onToggleAutoSpeak}
          >
            {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{autoSpeak ? '自动朗读：开' : '自动朗读：关'}</span>
          </button>
        </div>
      </div>

      <div className="output-stage">
        {isProcessing ? (
          <>
            <p className="output-chinese placeholder">正在逐帧分析普通话口型…</p>
            <p className="output-english">
              {bilingual
                ? 'Analyzing high-FPS mouth movements for Mandarin speech…'
                : '请稍候，通常在 1–2 秒内完成并自动播报语音'}
            </p>
          </>
        ) : currentResult?.isSpeech ? (
          <>
            <p id="live-chinese-output" className="output-chinese">
              {currentResult.chinese}
            </p>
            {currentResult.pinyin && (
              <p className="output-pinyin">{currentResult.pinyin}</p>
            )}
            {bilingual && currentResult.english && (
              <p className="output-english">{currentResult.english}</p>
            )}

            <div className="output-meta-row">
              <span
                className={`meta-pill ${
                  isUrgent ? 'urgent' : isAttention ? 'attention' : ''
                }`}
              >
                {isUrgent
                  ? '紧急医疗需求'
                  : isAttention
                  ? '常规护理需求'
                  : '日常沟通'}
              </span>
              <span className="meta-pill">置信度 {currentResult.confidence}%</span>
              {currentResult.meta?.latencyMs && (
                <span className="meta-pill">
                  耗时 {(currentResult.meta.latencyMs / 1000).toFixed(1)}s
                </span>
              )}
              {currentResult.meta?.demo && (
                <span className="meta-pill">模拟演示数据</span>
              )}
              {isSpeaking && (
                <span className="meta-pill" style={{ color: 'var(--accent-text)' }}>
                  正在语音播报…
                </span>
              )}
            </div>

            {currentResult.visemeNotes && (
              <p className="viseme-note">口型依据：{currentResult.visemeNotes}</p>
            )}
          </>
        ) : currentResult && !currentResult.isSpeech ? (
          <>
            <p className="output-chinese placeholder">未检测到清晰说话口型</p>
            <p className="output-english">
              {currentResult.visemeNotes || '可能为呼吸、吞咽或静止动作；请让患者重新缓慢做口型。'}
            </p>
          </>
        ) : (
          <>
            <p className="output-chinese placeholder">等待患者开口，翻译结果将在此大字显示并实时发声</p>
            <p className="output-english">
              {bilingual
                ? 'Waiting for silent Mandarin lip movement. Recognized words will be voiced aloud immediately.'
                : '支持呼吸机气管切开与经口插管场景，识别到紧急需求将自动发出提示音。'}
            </p>
          </>
        )}
      </div>

      {errorMessage && (
        <div className="error-banner" role="alert">
          <span>{errorMessage}</span>
          <button
            type="button"
            className="icon-btn"
            style={{ padding: '4px 6px' }}
            onClick={onDismissError}
            aria-label="关闭错误提示"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {currentResult?.isSpeech && currentResult.alternatives?.length > 0 && (
        <div className="candidates-block">
          <span className="candidates-label">
            <CheckCircle2 size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            近形口型候选（点选即可纠正并立即朗读）
            {bilingual ? ' · Tap to correct & voice' : ''}
          </span>
          <div className="candidates-list">
            {currentResult.alternatives.map((alt, i) => (
              <button
                key={`${alt.chinese}-${i}`}
                type="button"
                className="candidate-chip"
                onClick={() => onSelectCandidate(alt)}
              >
                {alt.chinese}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="voice-bar">
        <button
          id="btn-replay-voice"
          type="button"
          className="btn btn-primary"
          onClick={onReplay}
          disabled={!currentResult?.isSpeech}
        >
          <RotateCcw size={15} />
          <span>重播语音</span>
        </button>

        <select
          id="select-chinese-voice"
          className="voice-select"
          value={selectedVoiceURI}
          onChange={(e) => onSelectVoice(e.target.value)}
          aria-label="选择中文播报语音"
        >
          {voices.length === 0 ? (
            <option value="">系统默认普通话语音 (zh-CN)</option>
          ) : (
            voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))
          )}
        </select>

        <label className="rate-control">
          <span>语速 {speechRate.toFixed(1)}x</span>
          <input
            type="range"
            min="0.7"
            max="1.3"
            step="0.1"
            value={speechRate}
            onChange={(e) => onChangeSpeechRate(Number(e.target.value))}
          />
        </label>
      </div>
    </section>
  );
}
