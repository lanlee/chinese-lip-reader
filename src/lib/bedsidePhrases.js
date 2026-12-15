export const BEDSIDE_PHRASE_GROUPS = [
  {
    id: 'urgent',
    labelZh: '紧急医疗',
    labelEn: 'Urgent',
    phrases: [
      { chinese: '请帮我吸痰', pinyin: 'qǐng bāng wǒ xī tán', english: 'Please suction my airway', urgency: 'urgent' },
      { chinese: '我喘不上气', pinyin: 'wǒ chuǎn bú shàng qì', english: 'I cannot catch my breath', urgency: 'urgent' },
      { chinese: '请叫医生过来', pinyin: 'qǐng jiào yī shēng guò lái', english: 'Please call the doctor', urgency: 'urgent' },
      { chinese: '我这里很疼', pinyin: 'wǒ zhè lǐ hěn téng', english: 'I am in severe pain', urgency: 'urgent' },
    ],
  },
  {
    id: 'care',
    labelZh: '日常护理',
    labelEn: 'Bedside Care',
    phrases: [
      { chinese: '我想喝点水', pinyin: 'wǒ xiǎng hē diǎn shuǐ', english: 'I want some water', urgency: 'attention' },
      { chinese: '帮我润一下嘴唇', pinyin: 'bāng wǒ rùn yí xià zuǐ chún', english: 'Please moisten my lips', urgency: 'attention' },
      { chinese: '帮我翻一下身', pinyin: 'bāng wǒ fān yí xià shēn', english: 'Help me turn over', urgency: 'attention' },
      { chinese: '把床头调高一点', pinyin: 'bǎ chuáng tóu tiáo gāo yì diǎn', english: 'Raise the bed head a bit', urgency: 'attention' },
      { chinese: '我有点冷', pinyin: 'wǒ yǒu diǎn lěng', english: 'I feel cold', urgency: 'attention' },
      { chinese: '我有点热', pinyin: 'wǒ yǒu diǎn rè', english: 'I feel hot', urgency: 'attention' },
      { chinese: '请叫一下护士', pinyin: 'qǐng jiào yí xià hù shì', english: 'Please call the nurse', urgency: 'attention' },
      { chinese: '我想上厕所', pinyin: 'wǒ xiǎng shàng cè suǒ', english: 'I need the restroom', urgency: 'attention' },
    ],
  },
  {
    id: 'social',
    labelZh: '交流回应',
    labelEn: 'Responses',
    phrases: [
      { chinese: '谢谢你们', pinyin: 'xiè xie nǐ men', english: 'Thank you all', urgency: 'normal' },
      { chinese: '我现在好多了', pinyin: 'wǒ xiàn zài hǎo duō le', english: 'I feel much better now', urgency: 'normal' },
      { chinese: '是的，对的', pinyin: 'shì de, duì de', english: 'Yes, that is right', urgency: 'normal' },
      { chinese: '不是，不对', pinyin: 'bú shì, bú duì', english: 'No, not that', urgency: 'normal' },
      { chinese: '我想见家人', pinyin: 'wǒ xiǎng jiàn jiā rén', english: 'I want to see my family', urgency: 'normal' },
      { chinese: '现在几点了', pinyin: 'xiàn zài jǐ diǎn le', english: 'What time is it now?', urgency: 'normal' },
    ],
  },
];

export const AIRWAY_OPTIONS = [
  {
    value: 'tracheostomy',
    labelZh: '气管切开 / 呼吸机',
    labelEn: 'Tracheostomy Ventilator',
    hintZh: '口腔无遮挡，仅做无声口型（最常见恢复期呼吸机场景）',
  },
  {
    value: 'oral_ett',
    labelZh: '经口气管插管',
    labelEn: 'Oral Endotracheal Tube',
    hintZh: '嘴角有管路固定，自动放宽口部裁剪区并补偿唇部受限幅度',
  },
  {
    value: 'niv_mask',
    labelZh: '无创呼吸面罩间隙',
    labelEn: 'NIV Mask / Oxygen',
    hintZh: '适用于透明面罩或间歇摘罩沟通',
  },
  {
    value: 'none',
    labelZh: '普通卧床失声',
    labelEn: 'No Tube / Bedridden',
    hintZh: '适用于术后、声带损伤或体弱无法发声患者',
  },
];
