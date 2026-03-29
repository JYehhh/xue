// ─────────────────────────────────────────────────────────────
//  Xue — Chinese Conversation Practice
//  Stubs: speech-to-text, LLM responses, text-to-speech
// ─────────────────────────────────────────────────────────────

// ── Stub conversation data ───────────────────────────────────
// Each AI response has chinese, pinyin, english, and audio (stub)
const STUB_RESPONSES = [
  {
    chinese: "你好！今天天气怎么样？",
    pinyin:  "Nǐ hǎo! Jīntiān tiānqì zěnme yàng?",
    english: "Hello! How is the weather today?",
  },
  {
    chinese: "我很好，谢谢你。你呢？",
    pinyin:  "Wǒ hěn hǎo, xièxiè nǐ. Nǐ ne?",
    english: "I'm doing well, thank you. And you?",
  },
  {
    chinese: "这个问题很有趣！让我想一想。",
    pinyin:  "Zhège wèntí hěn yǒuqù! Ràng wǒ xiǎng yī xiǎng.",
    english: "That's a very interesting question! Let me think about it.",
  },
  {
    chinese: "对，你说得对。我同意你的看法。",
    pinyin:  "Duì, nǐ shuō de duì. Wǒ tóngyì nǐ de kànfǎ.",
    english: "Yes, you're right. I agree with your view.",
  },
  {
    chinese: "我们可以用中文聊天，这样你能提高你的汉语水平。",
    pinyin:  "Wǒmen kěyǐ yòng zhōngwén liáotiān, zhèyàng nǐ néng tígāo nǐ de hànyǔ shuǐpíng.",
    english: "We can chat in Chinese, that way you can improve your Mandarin level.",
  },
  {
    chinese: "你学习中文多长时间了？",
    pinyin:  "Nǐ xuéxí zhōngwén duō cháng shíjiān le?",
    english: "How long have you been studying Chinese?",
  },
  {
    chinese: "没关系！犯错误是学习的一部分。继续努力！",
    pinyin:  "Méi guānxì! Fàn cuòwù shì xuéxí de yī bùfèn. Jìxù nǔlì!",
    english: "No worries! Making mistakes is part of learning. Keep it up!",
  },
  {
    chinese: "你的发音越来越好了！",
    pinyin:  "Nǐ de fāyīn yuè lái yuè hǎo le!",
    english: "Your pronunciation is getting better and better!",
  },
];

// ── State ─────────────────────────────────────────────────────
let showPinyin   = true;
let showEnglish  = false;
let isRecording  = false;
let responseIndex = 0;
let typingEl     = null;

// ── DOM refs ──────────────────────────────────────────────────
const messagesEl        = document.getElementById('messages');
const micBtn            = document.getElementById('mic-btn');
const micHint           = document.querySelector('.mic-hint');
const transcriptPreview = document.getElementById('transcript-preview');
const transcriptText    = document.getElementById('transcript-text');
const togglePinyin      = document.getElementById('toggle-pinyin');
const toggleEnglish     = document.getElementById('toggle-english');

// ── Toggle visibility ─────────────────────────────────────────
togglePinyin.addEventListener('change', () => {
  showPinyin = togglePinyin.checked;
  refreshAnnotations();
});

toggleEnglish.addEventListener('change', () => {
  showEnglish = toggleEnglish.checked;
  refreshAnnotations();
});

function refreshAnnotations() {
  document.querySelectorAll('.pinyin-text').forEach(el => {
    el.classList.toggle('hidden', !showPinyin);
  });
  document.querySelectorAll('.english-text').forEach(el => {
    el.classList.toggle('hidden', !showEnglish);
  });
}

// ── Render helpers ────────────────────────────────────────────
function addUserMessage(text) {
  const group = document.createElement('div');
  group.className = 'msg-group user';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;

  group.appendChild(bubble);
  messagesEl.appendChild(group);
  scrollBottom();
}

function showTyping() {
  const group = document.createElement('div');
  group.className = 'msg-group ai';

  const indicator = document.createElement('div');
  indicator.className = 'typing-indicator';
  [1,2,3].forEach(() => {
    const dot = document.createElement('div');
    dot.className = 'typing-dot';
    indicator.appendChild(dot);
  });

  group.appendChild(indicator);
  messagesEl.appendChild(group);
  scrollBottom();
  typingEl = group;
}

function removeTyping() {
  if (typingEl) {
    typingEl.remove();
    typingEl = null;
  }
}

function addAiMessage(response) {
  const group = document.createElement('div');
  group.className = 'msg-group ai';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  // Chinese (always shown)
  const cnEl = document.createElement('div');
  cnEl.className = 'cn-text';
  cnEl.textContent = response.chinese;

  // Pinyin
  const pinyinEl = document.createElement('div');
  pinyinEl.className = 'pinyin-text';
  pinyinEl.textContent = response.pinyin;
  if (!showPinyin) pinyinEl.classList.add('hidden');

  // English
  const engEl = document.createElement('div');
  engEl.className = 'english-text';
  engEl.textContent = response.english;
  if (!showEnglish) engEl.classList.add('hidden');

  bubble.appendChild(cnEl);
  bubble.appendChild(pinyinEl);
  bubble.appendChild(engEl);

  group.appendChild(bubble);
  messagesEl.appendChild(group);
  scrollBottom();

  // Stub: speak the Chinese aloud if Web Speech API is available
  speakChinese(response.chinese);
}

function scrollBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ── Stub: LLM response ────────────────────────────────────────
function getAiResponse() {
  const r = STUB_RESPONSES[responseIndex % STUB_RESPONSES.length];
  responseIndex++;
  return r;
}

// ── Stub: Text-to-speech ──────────────────────────────────────
function speakChinese(text) {
  if (!('speechSynthesis' in window)) return;
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'zh-CN';
  utter.rate = 0.85;
  // Pick a Chinese voice if available
  const voices = window.speechSynthesis.getVoices();
  const cnVoice = voices.find(v => v.lang.startsWith('zh'));
  if (cnVoice) utter.voice = cnVoice;
  window.speechSynthesis.speak(utter);
}

// ── Mic button (stub — backend to be wired in) ────────────────
micBtn.addEventListener('click', () => {
  if (isRecording) {
    isRecording = false;
    micBtn.classList.remove('recording');
    micHint.textContent = 'Push to talk';
    transcriptPreview.classList.add('hidden');
    transcriptText.textContent = '';
    // TODO: stop recording, send audio to backend
  } else {
    isRecording = true;
    micBtn.classList.add('recording');
    micHint.textContent = 'Listening…';
    transcriptPreview.classList.remove('hidden');
    transcriptText.textContent = '…';
    // TODO: start recording, stream to STT → LLM → TTS
  }
});

// ── Boot: opening message ─────────────────────────────────────
function init() {
  // Greeting from teacher after short delay
  setTimeout(() => {
    addAiMessage({
      chinese: "你好！我是你的汉语老师。我们今天开始练习吧！",
      pinyin:  "Nǐ hǎo! Wǒ shì nǐ de hànyǔ lǎoshī. Wǒmen jīntiān kāishǐ liànxí ba!",
      english: "Hello! I'm your Mandarin teacher. Let's start practicing today!",
    });
  }, 600);
}

// Ensure voices are loaded before we might need them
window.speechSynthesis?.getVoices();
window.speechSynthesis?.addEventListener?.('voiceschanged', () => {});

init();
