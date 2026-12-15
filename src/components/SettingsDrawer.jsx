import React from 'react';
import { X, KeyRound, Stethoscope, Sliders } from 'lucide-react';
import { AIRWAY_OPTIONS } from '../lib/bedsidePhrases.js';

export default function SettingsDrawer({
  open,
  onClose,
  serverEngine,
  sessionApiKey,
  onChangeSessionApiKey,
  model,
  onChangeModel,
  airwayMode,
  onChangeAirwayMode,
  customContext,
  onChangeCustomContext,
  ladThreshold,
  onChangeLadThreshold,
  stillnessMs,
  onChangeStillnessMs,
  captureFps,
  onChangeCaptureFps,
}) {
  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="系统设置与呼吸机校准">
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>识别引擎与床旁校准</h2>
          <button id="btn-close-settings" type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
            <span>关闭</span>
          </button>
        </div>

        <div className="drawer-body">
          {/* AI Engine Section */}
          <div className="setting-group">
            <label className="setting-label" htmlFor="input-gemini-key">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <KeyRound size={15} />
                Gemini API 密钥（可选，仅保存在当前浏览器会话）
              </span>
            </label>
            <input
              id="input-gemini-key"
              type="password"
              className="text-input"
              placeholder={
                serverEngine?.configured
                  ? `服务端已配置 (${serverEngine.provider})，留空则直接使用服务端`
                  : '粘贴您的 AI Studio Gemini API Key (AIza...)'
              }
              value={sessionApiKey}
              onChange={(e) => onChangeSessionApiKey(e.target.value)}
              autoComplete="off"
            />
            <p className="setting-hint">
              {serverEngine?.configured
                ? `当前后端已连接 ${serverEngine.provider}，无需手动输入密钥即可直接实时识别。`
                : '服务端尚未配置 GEMINI_API_KEY。您可以在此填入个人密钥立即开始真实口型识别，或部署到 Google Cloud Run 时在环境变量中配置。'}
            </p>
          </div>

          <div className="setting-group">
            <label className="setting-label" htmlFor="select-gemini-model">
              <span>多模态视觉模型</span>
            </label>
            <select
              id="select-gemini-model"
              className="select-input"
              value={model}
              onChange={(e) => onChangeModel(e.target.value)}
            >
              <option value="gemini-2.5-flash">gemini-2.5-flash（推荐 · 低延迟高性价比）</option>
              <option value="gemini-2.5-pro">gemini-2.5-pro（高精度 · 复杂口型增强）</option>
            </select>
          </div>

          {/* Airway & Ventilator Calibration */}
          <div className="setting-group">
            <span className="setting-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Stethoscope size={15} />
                呼吸机与气道状态校准
              </span>
            </span>
            <div className="airway-option-list">
              {AIRWAY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`airway-option ${airwayMode === opt.value ? 'selected' : ''}`}
                  onClick={() => onChangeAirwayMode(opt.value)}
                >
                  <span className="airway-option-title">
                    {opt.labelZh} · {opt.labelEn}
                  </span>
                  <span className="airway-option-desc">{opt.hintZh}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Patient Context */}
          <div className="setting-group">
            <label className="setting-label" htmlFor="textarea-custom-context">
              <span>患者专属词汇与家属称呼（显著提升准确率）</span>
            </label>
            <textarea
              id="textarea-custom-context"
              className="textarea-input"
              rows={3}
              placeholder="例如：老伴叫老张，女儿叫小敏，右肩术后疼痛，平时常说“帮我擦擦汗、看手机、调空调”"
              value={customContext}
              onChange={(e) => onChangeCustomContext(e.target.value)}
            />
          </div>

          {/* LAD Sensitivity & Video FPS */}
          <div className="setting-group">
            <span className="setting-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sliders size={15} />
                唇动检测灵敏度（触发阈值 {Math.round(ladThreshold * 100)}%）
              </span>
            </span>
            <input
              type="range"
              min="0.12"
              max="0.55"
              step="0.02"
              value={ladThreshold}
              onChange={(e) => onChangeLadThreshold(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
            <p className="setting-hint">
              患者体弱、口型幅度很小时请向左调低阈值（更灵敏）；环境抖动大时向右调高。
            </p>
          </div>

          <div className="setting-group">
            <span className="setting-label">
              <span>说完停顿自动结束时长（{(stillnessMs / 1000).toFixed(1)} 秒）</span>
            </span>
            <input
              type="range"
              min="700"
              max="2200"
              step="100"
              value={stillnessMs}
              onChange={(e) => onChangeStillnessMs(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
          </div>

          <div className="setting-group">
            <label className="setting-label" htmlFor="select-capture-fps">
              <span>视频口型采样帧率 (FPS)</span>
            </label>
            <select
              id="select-capture-fps"
              className="select-input"
              value={captureFps}
              onChange={(e) => onChangeCaptureFps(Number(e.target.value))}
            >
              <option value={8}>8 FPS（更省流量）</option>
              <option value={10}>10 FPS（推荐 · 清晰捕捉中文音节）</option>
              <option value={12}>12 FPS（高精细唇形变化）</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
