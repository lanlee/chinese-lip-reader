import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChineseLipReadSystemInstruction,
  buildChineseLipReadUserPrompt,
  inferUrgency,
} from './prompts.js';
import { normalizeLipReadResult, stripDataUrlPrefix } from './lipread.js';

test('inferUrgency detects critical respiratory and medical phrases', () => {
  assert.equal(inferUrgency('喉咙有痰，请帮我吸痰', 'normal'), 'urgent');
  assert.equal(inferUrgency('我喘不上气了', 'normal'), 'urgent');
  assert.equal(inferUrgency('胸口很疼', 'normal'), 'urgent');
  assert.equal(inferUrgency('我想喝点水', 'normal'), 'attention');
  assert.equal(inferUrgency('帮我翻一下身', 'normal'), 'attention');
  assert.equal(inferUrgency('谢谢你们', 'normal'), 'normal');
});

test('normalizeLipReadResult clamps confidence, deduplicates alternatives, and enforces non-speech', () => {
  const silent = normalizeLipReadResult({
    isSpeech: false,
    chinese: '嗯',
    confidence: 80,
    urgency: 'urgent',
  });
  assert.equal(silent.isSpeech, false);
  assert.equal(silent.chinese, '');
  assert.equal(silent.confidence, 0);
  assert.equal(silent.urgency, 'normal');

  const valid = normalizeLipReadResult({
    isSpeech: true,
    chinese: ' 请帮我吸痰 ',
    pinyin: 'qǐng bāng wǒ xī tán',
    english: 'Please help suction',
    confidence: 132,
    urgency: 'normal',
    visemeNotes: '双唇与展唇动作清晰',
    alternatives: [
      { chinese: '请帮我吸痰', pinyin: 'dup', english: 'dup' },
      { chinese: '喉咙有痰', pinyin: 'hóu lóng yǒu tán', english: 'Phlegm in throat' },
    ],
  });
  assert.equal(valid.isSpeech, true);
  assert.equal(valid.chinese, '请帮我吸痰');
  assert.equal(valid.confidence, 100);
  assert.equal(valid.urgency, 'urgent');
  assert.equal(valid.alternatives.length, 1);
  assert.equal(valid.alternatives[0].chinese, '喉咙有痰');
});

test('buildChineseLipReadUserPrompt includes airway mode, kinematics, and custom context', () => {
  const prompt = buildChineseLipReadUserPrompt({
    airwayMode: 'oral_ett',
    customContext: '女儿叫小敏，老伴叫老张',
    recentHistory: [{ chinese: '有点冷' }],
    kinematics: { durationMs: 1850, estimatedSyllables: 4, peakOpenness: 0.42 },
    captureMode: 'video',
  });
  assert.match(prompt, /经口气管插管/);
  assert.match(prompt, /女儿叫小敏/);
  assert.match(prompt, /有点冷/);
  assert.match(prompt, /1\.85 秒/);
  assert.match(prompt, /4 次明显开合波峰/);

  const sys = buildChineseLipReadSystemInstruction();
  assert.match(sys, /普通话/);
});

test('stripDataUrlPrefix removes data URI header safely', () => {
  assert.equal(stripDataUrlPrefix('data:video/webm;base64,AAAA1234'), 'AAAA1234');
  assert.equal(stripDataUrlPrefix('BBBB5678'), 'BBBB5678');
});
