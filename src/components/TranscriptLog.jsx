import React from 'react';
import { Clock, Download, Trash2, Volume2 } from 'lucide-react';

export default function TranscriptLog({ bilingual, history, onReplayItem, onClearHistory }) {
  const handleExport = () => {
    if (!history.length) return;
    const lines = [
      '唇语心声 (LipVoice CN) — 病床沟通记录',
      `导出时间: ${new Date().toLocaleString('zh-CN')}`,
      '----------------------------------------',
      ...history.map(
        (item) =>
          `[${item.timeLabel}] (${
            item.urgency === 'urgent'
              ? '紧急'
              : item.urgency === 'attention'
              ? '护理'
              : '日常'
          }) ${item.chinese}${item.english ? ` | ${item.english}` : ''}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lipvoice-bedside-log-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="card" aria-label="病床对话记录">
      <div className="card-header">
        <h2 className="card-heading">
          <Clock size={17} />
          <span>沟通记录 ({history.length})</span>
          {bilingual && <span className="card-heading-sub">Session Log</span>}
        </h2>
        <div className="header-actions">
          <button
            id="btn-export-log"
            type="button"
            className="icon-btn"
            onClick={handleExport}
            disabled={history.length === 0}
            title="导出记录供查房医护查看"
          >
            <Download size={14} />
            <span>导出</span>
          </button>
          <button
            id="btn-clear-log"
            type="button"
            className="icon-btn"
            onClick={onClearHistory}
            disabled={history.length === 0}
          >
            <Trash2 size={14} />
            <span>清空</span>
          </button>
        </div>
      </div>

      <div className="log-list">
        {history.length === 0 ? (
          <div className="log-empty">
            暂无识别记录。患者开口或点击短语快播后，将在此自动保存时间轴记录。
          </div>
        ) : (
          history.map((item) => (
            <div key={item.id} className="log-item">
              <div className="log-item-main">
                <span className="log-item-text">{item.chinese}</span>
                <div className="log-item-meta">
                  <span>{item.timeLabel}</span>
                  {item.urgency === 'urgent' && (
                    <span style={{ color: 'var(--urgent-text)', fontWeight: 600 }}>紧急</span>
                  )}
                  {item.source === 'quick' && <span>短语快播</span>}
                  {item.source === 'demo' && <span>模拟测试</span>}
                  {bilingual && item.english && <span>{item.english}</span>}
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onReplayItem(item)}
                title="重新朗读"
                aria-label={`朗读：${item.chinese}`}
              >
                <Volume2 size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
