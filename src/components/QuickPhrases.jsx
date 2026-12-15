import React, { useState } from 'react';
import { MessageSquareHeart } from 'lucide-react';
import { BEDSIDE_PHRASE_GROUPS } from '../lib/bedsidePhrases.js';

export default function QuickPhrases({ bilingual, onSpeakPhrase }) {
  const [activeGroupId, setActiveGroupId] = useState('urgent');
  const activeGroup =
    BEDSIDE_PHRASE_GROUPS.find((g) => g.id === activeGroupId) || BEDSIDE_PHRASE_GROUPS[0];

  return (
    <section className="card" aria-label="床旁高频短语快播">
      <div className="card-header">
        <h2 className="card-heading">
          <MessageSquareHeart size={17} />
          <span>病床高频短语快播</span>
          {bilingual && <span className="card-heading-sub">Quick Bedside Voice</span>}
        </h2>
        <div className="phrase-tabs" role="tablist">
          {BEDSIDE_PHRASE_GROUPS.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={group.id === activeGroupId}
              className={`tab-btn ${group.id === activeGroupId ? 'active' : ''}`}
              onClick={() => setActiveGroupId(group.id)}
            >
              {group.labelZh}
            </button>
          ))}
        </div>
      </div>

      <div className="card-body">
        <div className="phrase-grid">
          {activeGroup.phrases.map((phrase) => (
            <button
              key={phrase.chinese}
              type="button"
              className={`phrase-btn ${phrase.urgency === 'urgent' ? 'urgent' : ''}`}
              onClick={() => onSpeakPhrase(phrase)}
            >
              <span className="phrase-zh">{phrase.chinese}</span>
              <span className="phrase-sub">
                {bilingual ? phrase.english : phrase.pinyin}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
