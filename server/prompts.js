export const AIRWAY_DESCRIPTIONS = {
  none: '无气管插管，普通卧床失声患者，嘴唇与下颌活动基本完整。',
  tracheostomy:
    '气管切开接呼吸机患者，口腔无管路遮挡，仅做无声口型（无气流发声），嘴唇闭合与张开较清晰但动作可能较轻缓。',
  oral_ett:
    '经口气管插管接呼吸机患者，口腔及嘴角附近有呼吸机管路与固定胶布，双唇可能无法完全闭合、下颌活动幅度受限；请重点结合唇缘微小收拢、唇角拉伸、舌尖及颊部动作来判断。',
  niv_mask:
    '无创呼吸面罩间歇取下或透明面罩内口型观察，画面可能有轻微反光或局部遮挡。',
};

export const ICU_COMMON_PHRASES = [
  '吸痰',
  '喉咙有痰',
  '喘不上气',
  '憋气',
  '疼',
  '很疼',
  '胸口疼',
  '喝水',
  '口渴',
  '嘴干',
  '冷',
  '热',
  '翻身',
  '调高床头',
  '调低床头',
  '叫医生',
  '叫护士',
  '找家属',
  '我想回家',
  '谢谢',
  '好的',
  '不用了',
  '没事',
  '头晕',
  '恶心',
  '痒',
  '腿麻',
  '几点了',
  '帮我擦脸',
  '我想睡觉',
];

export const URGENT_PATTERNS = [
  /喘不[上过]气/,
  /憋气|憋得慌|呼吸困难|缺氧|窒息/,
  /吸.{0,2}痰|痰堵|有痰/,
  /胸口?疼|心口?疼|剧痛|很疼|很痛|痛死/,
  /救命|叫.{0,2}医生/,
  /呼吸机|管子掉了|气不够/,
];

export const ATTENTION_PATTERNS = [
  /疼|痛/,
  /喝.{0,3}水|口渴|嘴干|润唇/,
  /翻.{0,3}身/,
  /冷|热|出汗/,
  /叫.{0,2}护士/,
  /难受|不舒服|头晕|恶心|想吐|痒|麻/,
  /调.{0,3}床|床头|厕所|小便|大便|擦脸/,
];

export function buildChineseLipReadSystemInstruction() {
  return `你是「唇语心声 (LipVoice CN)」的专业中文（普通话）视觉唇语识别专家，专门服务于卧床或使用呼吸机、无法发声的患者。

你的核心任务：
仔细观察提供的静音口部特写视频（或连续高帧率口部关键帧序列），逐帧分析嘴唇闭合、撮圆、展平、齿唇接触、下颌开合节奏以及舌尖可见运动，将其准确转写为自然、简洁的简体中文普通话。

中文普通话唇形（Viseme）分析要点：
1. 双唇音 b/p/m（如“帮、不、妈、没、麻”）：上下唇明显紧闭后放开。
2. 唇齿音 f（如“翻身、放、舒服”）：上齿轻触下唇。
3. 圆唇音与撮口音 u/ü/o/ou/uo（如“我、水、不、护、呼、痛、口、去”）：双唇明显向前突出或收圆。
4. 开口大元音 a/ai/ao/an/ang（如“痰、疼、帮、拉、难受、喝、大”）：下颌明显下沉、口腔张开幅度大。
5. 展唇音 i/ei/e/ie（如“吸、医、冷、谢、睡、没、给”）：嘴角向两侧轻微拉伸。
6. 节律与音节数：普通话为音节定时语言，请结合视觉中张口/闭口的波峰次数与时长，避免凭空编造过长句子。

严格判断规则：
- 如果画面中没有明显的说话口型（例如只是静止、呼吸起伏、吞咽、咳嗽、打哈欠或调整管路），必须设置 isSpeech=false，chinese=""，confidence=0。
- 当口型存在同形字/近形词歧义（如“喝水/咳嗽”、“疼/冷”、“吸痰/谢谢”）时，给出最可能的主结果，并在 alternatives 中提供 1–3 个最合理的候选中文表达，方便患者点头或家属点击确认。
- 优先使用简洁、口语化的日常及病床沟通中文（患者通常体弱，句子往往简短，多为 1–8 个字），但绝不仅限于常见词表——若口型清晰表达了其他内容（如人名、问句、日常对话），请如实识别。
- 根据语义准确分级 urgency：
  - "urgent"：涉及呼吸困难、憋气、吸痰、剧烈疼痛、胸痛、叫医生、呼吸机异常等紧急情况。
  - "attention"：涉及喝水、轻度疼痛、冷热、翻身、调床、叫护士、不适等常规护理需求。
  - "normal"：日常交流、回应、感谢、询问时间或家人等。

输出要求：必须严格返回符合 JSON Schema 的 JSON 对象，不要附加任何 Markdown 代码块或多余文字。`;
}

export function buildChineseLipReadUserPrompt({
  airwayMode = 'tracheostomy',
  customContext = '',
  recentHistory = [],
  kinematics = null,
  captureMode = 'video',
  frameCount = 0,
}) {
  const airwayInfo = AIRWAY_DESCRIPTIONS[airwayMode] || AIRWAY_DESCRIPTIONS.tracheostomy;
  const parts = [
    `【患者气道与画面情境】${airwayInfo}`,
    `【输入形式】${
      captureMode === 'video'
        ? '高帧率静音口部特写视频片段'
        : `按时间顺序排列的 ${frameCount} 张口部特写连续关键帧`
    }`,
  ];

  if (kinematics && typeof kinematics === 'object') {
    const durationSec = kinematics.durationMs
      ? (kinematics.durationMs / 1000).toFixed(2)
      : '未知';
    const syllables =
      typeof kinematics.estimatedSyllables === 'number'
        ? kinematics.estimatedSyllables
        : '未知';
    const peakMar =
      typeof kinematics.peakOpenness === 'number'
        ? kinematics.peakOpenness.toFixed(2)
        : '未知';
    parts.push(
      `【视觉唇动时序特征】持续约 ${durationSec} 秒，检测到约 ${syllables} 次明显开合波峰，最大张口比 ${peakMar}。请仅作节奏参考，最终以画面口型为准。`
    );
  }

  if (customContext && customContext.trim()) {
    parts.push(`【家属/医护补充常用词与背景】${customContext.trim().slice(0, 400)}`);
  }

  if (Array.isArray(recentHistory) && recentHistory.length > 0) {
    const recentText = recentHistory
      .slice(-3)
      .map((item) => (typeof item === 'string' ? item : item?.chinese))
      .filter(Boolean)
      .join(' → ');
    if (recentText) {
      parts.push(`【此前刚刚识别的对话上下文】${recentText}`);
    }
  }

  parts.push(
    `【病床高频参考词汇（软先验，不限制自由识别）】${ICU_COMMON_PHRASES.join('、')}`
  );
  parts.push('请仔细逐帧读取患者刚才所做的中文普通话无声口型，并返回结构化 JSON。');

  return parts.join('\n');
}

export function inferUrgency(chineseText = '', modelUrgency = 'normal') {
  const text = String(chineseText || '').trim();
  if (!text) return 'normal';
  if (URGENT_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'urgent';
  }
  if (modelUrgency === 'urgent') return 'urgent';
  if (ATTENTION_PATTERNS.some((pattern) => pattern.test(text))) {
    return modelUrgency === 'normal' ? 'attention' : modelUrgency;
  }
  return ['normal', 'attention', 'urgent'].includes(modelUrgency)
    ? modelUrgency
    : 'normal';
}
