// --- 藍牙 GATT UUID 設定 (必須與玩具端硬體晶片設定完全一致) ---
const SERVICE_UUID        = '19b10000-e8f2-537e-4f6c-d104768a1214';
const NOTIFY_CHAR_UUID    = '19b10001-e8f2-537e-4f6c-d104768a1214'; // 玩具 -> 網頁
const WRITE_CHAR_UUID     = '19b10002-e8f2-537e-4f6c-d104768a1214'; // 網頁 -> 玩具

let bluetoothDevice = null;
let notifyCharacteristic = null;
let writeCharacteristic = null;


// UI 元件參照
const connectBtn = document.getElementById('connect-btn');
const statusText = document.getElementById('status');
const btnVibrate = document.getElementById('btn-vibrate');
const btnLedRed = document.getElementById('btn-led-red');
const btnLedGreen = document.getElementById('btn-led-green');
const toyButtonDisplay = document.getElementById('toy-button');
const toyTiltDisplay = document.getElementById('toy-tilt');

// --- 步驟 1：Web Bluetooth 雙向連接邏輯 ---
connectBtn.addEventListener('click', async () => {
  try {
    statusText.innerText = '掃描中...';
    
    // 請求藍牙裝置
    bluetoothDevice = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: 'SmartToy' }], // 依玩具藍牙廣播名稱前綴過濾
      optionalServices: [SERVICE_UUID]
    });

    bluetoothDevice.addEventListener('gattserverdisconnected', onDisconnected);

    const server = await bluetoothDevice.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);

    // 取得 Notify 特徵值 (接收數據)
    notifyCharacteristic = await service.getCharacteristic(NOTIFY_CHAR_UUID);
    await notifyCharacteristic.startNotifications();
    notifyCharacteristic.addEventListener('characteristicvaluechanged', handleToyData);

    // 取得 Write 特徵值 (傳送數據)
    writeCharacteristic = await service.getCharacteristic(WRITE_CHAR_UUID);

    // 更新 UI 狀態
    statusText.innerText = '狀態：已連線';
    statusText.className = 'status-connected';
    toggleButtons(true);
    console.log('藍牙雙向連線成功');
  } catch (error) {
    console.error('藍牙連線失敗：', error);
    statusText.innerText = '狀態：連線失敗';
    statusText.className = 'status-disconnected';
  }
});

// 斷線處理
function onDisconnected() {
  statusText.innerText = '狀態：已斷線';
  statusText.className = 'status-disconnected';
  toggleButtons(false);
}

function toggleButtons(enable) {
  btnVibrate.disabled = !enable;
  btnLedRed.disabled = !enable;
  btnLedGreen.disabled = !enable;
}

// --- 步驟 2：接收玩具數據並控制遊戲 (Notify) ---
function handleToyData(event) {
  const dataView = event.target.value;
  const dataType = dataView.getUint8(0); // 第 1 個 Byte 為數據類型

  if (dataType === 0x01) { 
    // 按鈕按下事件
    const btnId = dataView.getUint8(1);
    toyButtonDisplay.innerText = `按鈕 ${btnId} 被按下`;
    playerShoot(); // 觸發遊戲發射射擊
  } else if (dataType === 0x02) { 
    // 傾斜角數據 (Int8: -90 到 +90 度)
    const rollAngle = dataView.getInt8(1);
    toyTiltDisplay.innerText = rollAngle;
    playerX += rollAngle * 0.2; // 依玩具傾斜度移動角色
  }
}

// --- 步驟 3：網頁發送指令給玩具 (Write) ---
async function sendCommand(commandType, param1 = 0, param2 = 0) {
  if (!writeCharacteristic) return;
  try {
    const payload = new Uint8Array([commandType, param1, param2]);
    await writeCharacteristic.writeValue(payload);
  } catch (err) {
    console.error('指令發送失敗：', err);
  }
}

// 綁定 UI 按鈕對玩具的寫入指令
btnVibrate.addEventListener('click', () => sendCommand(0x10, 5)); // 0x10: 震動, 500ms
btnLedRed.addEventListener('click', () => sendCommand(0x20, 255, 0)); // 0x20: LED (R:255, G:0)
btnLedGreen.addEventListener('click', () => sendCommand(0x20, 0, 255)); // 0x20: LED (R:0, G:255)


// --- 步驟 4：HTML5 Canvas 遊戲邏輯 ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let playerX = canvas.width / 2;
let bullets = [];
let hazards = [];

// 點擊 Canvas 備用發射
canvas.addEventListener('click', playerShoot);

function playerShoot() {
  bullets.push({ x: playerX, y: canvas.height - 30 });
}

function gameLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 限制玩家邊界
  if (playerX < 15) playerX = 15;
  if (playerX > canvas.width - 15) playerX = canvas.width - 15;

  // 繪製玩家飛船
  ctx.fillStyle = '#00ffcc';
  ctx.beginPath();
  ctx.arc(playerX, canvas.height - 20, 15, 0, Math.PI * 2);
  ctx.fill();

  // 更新與繪製子彈
  ctx.fillStyle = '#ffff00';
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].y -= 5;
    ctx.fillRect(bullets[i].x - 2, bullets[i].y, 4, 10);
    if (bullets[i].y < 0) bullets.splice(i, 1);
  }

  // 隨機產生障礙物
  if (Math.random() < 0.02) {
    hazards.push({ x: Math.random() * (canvas.width - 20) + 10, y: 0 });
  }

  // 更新與繪製障礙物
  ctx.fillStyle = '#ff4444';
  for (let i = hazards.length - 1; i >= 0; i--) {
    hazards[i].y += 2;
    ctx.beginPath();
    ctx.arc(hazards[i].x, hazards[i].y, 10, 0, Math.PI * 2);
    ctx.fill();

    // 碰撞檢測：飛船撞到障礙物 -> 反饋玩具震動與紅燈
    const dist = Math.hypot(hazards[i].x - playerX, hazards[i].y - (canvas.height - 20));
    if (dist < 25) {
      hazards.splice(i, 1);
      sendCommand(0x10, 3); // 指令：玩具震動 300ms
      sendCommand(0x20, 255, 0); // 指令：玩具閃紅燈
    }
  }

  requestAnimationFrame(gameLoop);
}

gameLoop();


 
// ===== HeartSync 中英文切換功能 =====
(function () {
  const languageSelect = document.getElementById('language-select');

  // 英文和中文對照表
  const translations = {
    en: {
      navHome: 'Home',
      navAbout: 'About Us',
      navPlay: 'Play',
      navParents: 'Parents',
      login: 'Log in',
      loginClose: 'Close',
      loginWelcome: 'Welcome to HeartSync',
      loginIntro: 'Choose how you would like to continue.',
      parentLoginTitle: 'Parent Log In',
      parentLoginIntro: "Parents will be able to manage their child's learning records and settings.",
      parentEmailComing: 'Email Sign In - Coming Soon',
      guestPlayTitle: 'Play as Guest',
      guestPlayIntro: 'Explore music and games without creating an account.',
      guestPlayButton: 'Start Playing',

      welcome: 'WELCOME TO HEARTSYNC',
      slogan: 'Music Lights Brighter Tomorrows',    
      description: 'Learning English through rhythm, light and play.',
      aboutTitle: 'About HeartSync',
      aboutIntro: 'Discover how music, light and play come together in HeartSync.',
   parentsTitle: 'Parents Studio',
      parentsIntro: "Your child's learning journey, all in one place.",
      parentsComing: 'Coming Soon',
      parentsMessage: 'Learning progress and activity records will be available in the future.',
      // ===== Parent-Created Learning =====

parentsMotto: 'Every Word Can Become a Rhythm.',
parentsWelcome: 'Create meaningful learning experiences for your child, one word at a time.',

parentsCreateTitle: 'Create a Learning Word',
parentsCreateDesc: 'Turn English words into personalised pronunciation and rhythm activities.',
parentsCreateButton: '+ Create a Word',

parentsLibraryTitle: 'My Word Library',
parentsLibraryDesc: 'Manage, edit and explore your personalised learning words.',
parentsLibraryButton: 'View My Words',

parentsJourneyTitle: 'Learning Journey',
parentsJourneyDesc: "Discover your child's learning experiences and celebrate their growth.",
      // ===== Create Learning Word =====

parentWordIntro: 'Every word is the beginning of a new adventure.',

parentEnglishWord: 'English Word',
parentSyllables: 'Syllables',

parentSyllablesHint: 'Leave blank for an automatic suggestion, or separate syllables with dots. Capital letters mark the main stress.',

parentGeneratePreview: 'Generate Preview',
parentLearningPreview: 'LEARNING PREVIEW',
parentSaveWord: 'Save to My Word Library',
      parentLibrarySaved: 'Saved to My Word Library!',
      parentLibraryEmptyTitle: 'Every word is a little beginning.',

parentLibraryEmptyDesc: 'Create your first learning word and start growing your collection.',

parentLibraryCountOne: '{n} Saved Word',

parentLibraryCount: '{n} Saved Words',

parentLibraryPlay: '▶ Play',

parentLibraryEdit: 'Edit',
parentLibraryEditTitle: 'Edit Learning Word',

parentLibraryUpdate: 'Update Word',

parentLibraryUpdated: 'Your learning word has been updated!',

parentLibraryEditConflict: 'This word has changed or no longer exists. Please return to your library and open it again.',
parentLibraryDelete: 'Delete',
parentLibraryDeleteConfirm: 'Remove "{word}" from your word library? This action cannot be undone.',

parentLibraryDeleted: '"{word}" has been removed from your word library.',

parentLibraryDeleteConflict: 'This word has changed or no longer exists. Please check your library again.',
parentLibraryLocalNotice: 'Your words are saved in this browser. Clearing website data will remove your library.',

parentLibraryDuplicate: 'This word is already in your library.',

parentLibraryStorageError: 'Unable to access your word library. Please check your browser storage settings.',

parentLibraryInvalid: 'Please check the syllables and mark one main stressed syllable before saving.',
      // ===== Custom Learning Activity =====

parentTryWord: '▶ Try Learning Activity',

parentCustomWorld: 'My Words',

parentReturnToEditor: '← Back to Word Editor',
      parentReturnToLibrary: '← Back to My Word Library',
parentCustomStressRequired: 'Please mark exactly one main stressed syllable using capital letters.',

parentCustomStartFailed: 'Unable to open this learning activity. Please try again.',
parentBeatCountOne: '{n} Beat',
parentBeatCount: '{n} Beats',
parentBeatLabel: 'Beat {n}',

parentWordInvalid: 'Please enter one English word using letters only.',

parentSyllablesInvalid: 'Please enter syllables separated by dots.',

parentSyllablesMismatch: 'The syllables must match the spelling of the English word.',
      // ===== Automatic Syllable Detection =====

parentAutoLoading: 'Looking up pronunciation and syllables…',

parentAutoSuggested: 'Suggested syllables. Please check the pronunciation and edit if needed.',

parentAutoVariant: 'Suggested syllables for one pronunciation. Other pronunciations are possible; please review.',

parentAutoManual: 'The dictionary suggests {n} beat(s), but the written division is uncertain. Please enter the syllables manually.',

parentAutoManualStress: 'The dictionary suggests {n} beat(s), with main stress on beat {s}. Please enter and check the written syllables manually.',

parentAutoManualVariant: 'This word has more than one possible syllable count or stress pattern. Please enter the syllables for your intended pronunciation.',

parentAutoNotFound: 'This word is not in the pronunciation dictionary. You can still enter its syllables manually.',

parentAutoUnavailable: 'The pronunciation dictionary could not be loaded. Please try again or enter syllables manually.',

parentSpeechUnavailable: 'English speech could not be played on this device. Please check your browser speech settings.',
      contactTitle: 'Contact Us',
      contactIntro: "Have a question about HeartSync? We'd love to hear from you!",
      storyTitle: 'Our Story',
      storyPlaceholder: 'Coming Soon',
      
appleSectionTitle: 'Pronunciation & Rhythm',
      appleXinxinName: 'Xinxin',
applePaipaiName: 'Paipai',
vmvTitle: 'Our Vision, Mission & Core Values',

visionTitle: 'Vision',
visionMotto: 'Music Lights Brighter Tomorrows.',
visionPlaceholder: `To build an inclusive society where every child (especially SEN students) can independently self-regulate, build focus, and learn through accessible and tech-enabled music sensory kits, enjoying the joy of confident growth.`,

missionTitle: 'Mission',
missionPlaceholder: `To empower children (especially SEN students) with fun and interactive music sensory kit (LED-programmable instruments & online game platform). HeartSync aims to enable SEN students and children to independently train their focus, impulse control, and emotional well-being without constant adult supervision, while easily integrating music and English vocabulary learning.`,

valuesTitle: 'Core Values',

value1Title: 'Affordability & Accessibility',
value1Body: `Lowering economic and usage barriers, making effective interactive music sensory kits easily accessible to every family, school, and community center.`,

value2Title: 'Self-Directed Empowerment',
value2Body: `Creating instruments and games with zero dependency and clear guidance mechanisms, encouraging children to build focus, confidence, and emotional self-control at their own pace.`,

value3Title: 'Playful & Inclusive Learning',
value3Body: `Combining sensory relaxation interventions with interactive games such as English vocabulary and musical rhythms creates a joyful learning experience suitable for all children.`,

value4Title: 'Child-Centric Safety & Ethical Care',
value4Body: `Adhering to safe and non-toxic hardware design, low-irritation lighting protection modes, and strict personal data privacy protection (anonymization & parental autonomy) establishes a trustworthy product experience.`,


// Sensory Settings
connectionTitle: 'Connect Your HeartSync Drum',
connectionIntro: 'Connect your drum or continue without one.',
enterLearningWorld: '⭐ Enter Learning World',
drumStatusTitle: 'Drum Status',
connectionNoDrum: 'You can continue without a drum.',
connectionHelp: 'Turn on your HeartSync drum, then select Connect Drum.',
connectionConnect: 'Connect Drum',
connectionDemo: 'Try Demo Mode',
connectionNotConnected: 'Not Connected',
connectionConnecting: 'Connecting...',
connectionConnected: 'Drum Connected',
connectionDisconnected: 'Drum Disconnected',
connectionFailed: 'Connection unsuccessful',
connectionUnsupported: 'Web Bluetooth is not supported in this browser.',
connectionLastHit: 'Last Drum Hit: —',
connectionConnectedButton: 'Drum Connected ✓',
sensoryTitle: 'Sensory Settings',
sensoryIntro: 'Make HeartSync comfortable for you.',
screenAppearance: 'Screen Appearance',
screenDescription: 'Choose colours that feel comfortable.',
gentle: 'Gentle',
colourful: 'Colourful',
reduceMotion: 'Reduce Motion',
drumLight: 'Drum Light',
drumLightDescription: 'Adjust the drum lighting.',
brightness: 'Brightness',
soundEffects: 'Sound Effects',
back: 'Back',
continue: 'Continue',
chooseAdventure: 'Choose Your Adventure!',
chooseModeIntro: 'Choose a mode to begin your musical journey.',
learningWorldTitle: 'Choose Your Learning World!',
learningWorldIntro1: 'Every child has their own path to shine.',
learningWorldIntro2: 'Where would you like to explore today?',
worldFruits: 'Fruits',
worldAvailable: '✓ Available',
worldTransport: 'Transport',
worldAnimals: 'Animals',
worldColors: 'Colors',
worldNumbers: 'Numbers',
worldFood: 'Food',
worldShapes: 'Shapes',
worldFamily: 'Family',
// ===== My Words Learning World =====

worldMyWords: 'My Words',

worldMyWordsDesc: 'My personalised learning world',

worldMyWordsLoading: 'My Word Library',

worldMyWordsEmpty: 'Ask your parent to create a learning word.',
      worldMyWordsStorageError: 'Word library unavailable',
      worldMyWordsFinish: 'Finish →',

worldMyWordsFinishTitle: 'Every Little Step Matters!',

worldMyWordsFinishDesc: "You've reached the end of your word journey. Keep exploring, learning and shining at your own pace.",

worldMyWordsFinishEncourage: '⭐ We loved learning with you!',

worldMyWordsAgain: '↻ Explore Again',

worldMyWordsBackMap: '← Back to Learning Map',
worldComingSoon: 'Coming Soon',

appleProgressStart: 'Tap the drum to begin the first beat',
appleProgressFirst: 'First beat: AP',
appleProgressDone: 'Apple practice completed!',
appleEnglishIntro: "Let's listen to how Apple is pronounced!",
appleEnglishBreakdown: 'Apple has two parts: AP and ple. AP is stressed.',
appleRhythmIntro: 'Follow along and tap the drum twice when you are ready!',
appleRhythmFirst: 'Boom! The first beat is done. Next comes ple.',
appleRhythmDone: 'Boom boom! You completed both beats!',
appleStarWelcome: 'Star: Welcome to the Fruit World! We can learn slowly at your own pace.',
appleStarFirst: 'Star: We have started! Take your time with the next beat.',
appleStarDone: 'Star: You completed this practice! Would you like to try again or keep exploring?',
appleStarListen: 'Star: You can listen as many times as you like. There is no rush.',
appleListenAgain: '🔊 Listen Again',
appleWatchRhythm: '▶ ② Watch Rhythm',
appleXinIntro: 'Listen to the word Apple with me!',

applePaipaiIntro: '♩ A quarter note is one beat! Watch me play two beats!',
appleStarIntro: '星星：Welcome to the fruit world! Take your time and learn at your own pace.',
appleHome: 'Home',
appleMap: 'Learning Map',
appleJourney: 'My Journey',
appleFruit: '🍎 Fruits',
appleLevel: 'Level 1 · Easy (Simple Beats)',
appleQuarterNote: 'Quarter Note',
appleOneBeat: '(1 beat)',
appleBeatLabel: 'Beat:',
appleDrumOnly: '🥁 Drum Only',
appleVoiceDrum: '🍎 Voice + Drum',
applePracticeAgain: 'Practice Again',
applePrev: '← Previous',
appleStepListen: '🔊 ① Listen',
appleStepWatch: '♪ ② Watch Rhythm',
appleStepTap: '🥁 ③ Tap',
appleNext: 'Next →',
appleWatchDrumDone: 'Demo complete! Now try tapping twice.',
      appleWatchDrumIntro: "Let's listen to two drum beats!",
appleWatchVoicePreparing: 'Preparing the Apple rhythm demo...',

appleWatchBeatAP: '① AP: Strong beat',
appleWatchBeatPle: '② ple: Soft beat',


appleWatchVoiceDone: 'Demo complete! Now try tapping twice at your own pace.',
      appleAudioError: 'Audio could not be played. Please try again.',
    },

    zh: {
      navHome: '首頁',
      navAbout: '關於我們',
      navPlay: '開始遊戲',
      navParents: '家長專區',
      login: '登入',
      loginClose: '關閉',
      loginWelcome: '歡迎來到 HeartSync',
      loginIntro: '選擇適合你的使用方式。',
      parentLoginTitle: '家長登入',
      parentLoginIntro: '家長登入後，未來可以管理孩子的學習記錄及設定。',
      parentEmailComing: '電郵登入－即將推出',
      guestPlayTitle: '訪客試玩',
      guestPlayIntro: '無需建立帳戶，即可探索音樂與遊戲。',
      guestPlayButton: '開始遊戲',
      welcome: '歡迎來到 HeartSync',
      slogan: '以音樂點亮更好的明天',
      description: '透過節奏、燈光與遊戲，讓英語學習充滿樂趣。',
      aboutTitle: '關於 HeartSync',
      aboutIntro: '探索 HeartSync 如何將音樂、燈光與遊戲結合，讓學習充滿樂趣。',
parentsTitle: '家長學習工作室',
      parentsIntro: '在這裡陪伴孩子的每一步學習旅程。',
      parentsComing: '即將推出',
      parentsMessage: '未來將提供學習進度與活動紀錄，方便家長了解孩子的成長。',
      contactTitle: '聯絡我們',
      contactIntro: '對 HeartSync 有任何疑問嗎？歡迎透過以下方式聯絡我們！',
      // ===== Parent-Created Learning =====

parentsMotto: '讓每一個單詞都能成為節奏。',
parentsWelcome: '從每一個單詞開始，為孩子建立有意義的專屬學習體驗。',

parentsCreateTitle: '建立學習單詞',
parentsCreateDesc: '將英文單詞轉化為個人化的發音、音節及節奏活動。',
parentsCreateButton: '＋ 建立單詞',

parentsLibraryTitle: '我的單詞庫',
parentsLibraryDesc: '管理、編輯及探索自己建立的學習單詞。',
parentsLibraryButton: '查看我的單詞',

parentsJourneyTitle: '學習旅程',
parentsJourneyDesc: '了解孩子的學習體驗，陪伴每一步成長。',
      // ===== Create Learning Word =====

parentWordIntro: '每一個單詞，都是一段新冒險的開始。',

parentEnglishWord: '英文單詞',
parentSyllables: '音節',
parentSyllablesHint: '留空即可自動建議音節，或使用圓點手動分隔音節。大寫字母代表主要重音。',

parentGeneratePreview: '生成學習預覽',
parentLearningPreview: '學習預覽',
parentSaveWord: '儲存至我的單詞庫',
      parentLibrarySaved: '已成功儲存至我的單詞庫！',
      parentLibraryEmptyTitle: '每一個單詞，都是小小的開始。',

parentLibraryEmptyDesc: '建立第一個學習單詞，讓你的專屬單詞庫慢慢成長。',

parentLibraryCountOne: '已儲存 {n} 個單詞',

parentLibraryCount: '已儲存 {n} 個單詞',

parentLibraryPlay: '▶ 開始學習',

parentLibraryEdit: '編輯',
parentLibraryEditTitle: '編輯學習單詞',

parentLibraryUpdate: '更新單詞',

parentLibraryUpdated: '學習單詞已成功更新！',

parentLibraryEditConflict: '這個單詞已被修改或移除，請返回單詞庫重新開啟。',
parentLibraryDelete: '刪除',
      parentLibraryDeleteConfirm: '確定要從單詞庫移除「{word}」嗎？此操作無法復原。',

parentLibraryDeleted: '已從單詞庫移除「{word}」。',

parentLibraryDeleteConflict: '這個單詞已被修改或移除，請重新確認單詞庫。',

parentLibraryLocalNotice: '單詞儲存於此瀏覽器。清除網站資料將會移除單詞庫。',

parentLibraryDuplicate: '這個單詞已經在你的單詞庫中。',

parentLibraryStorageError: '未能存取單詞庫，請檢查瀏覽器的儲存設定。',

parentLibraryInvalid: '儲存前請確認音節，並標示一個主要重音。',
      // ===== Custom Learning Activity =====

parentTryWord: '▶ 試玩學習活動',

parentCustomWorld: '我的單詞',

parentReturnToEditor: '← 返回單詞編輯',
      parentReturnToLibrary: '← 返回我的單詞庫',
      parentCustomStressRequired: '請使用大寫字母標示一個主要重音音節。',

parentCustomStartFailed: '未能開啟學習活動，請再試一次。',

parentBeatCountOne: '{n} 拍',
parentBeatCount: '{n} 拍',
parentBeatLabel: '第 {n} 拍',

parentWordInvalid: '請輸入一個只包含英文字母的單詞。',

parentSyllablesInvalid: '請輸入音節，並使用圓點分隔。',

parentSyllablesMismatch: '音節組合必須與英文單詞的拼寫一致。',
      // ===== Automatic Syllable Detection =====

parentAutoLoading: '正在查找發音及音節……',

parentAutoSuggested: '以上為建議音節，請確認發音，並按需要修正。',

parentAutoVariant: '以上為其中一種發音的音節建議，此詞可能有其他讀法，請確認。',

parentAutoManual: '字典建議為 {n} 拍，但文字分段未能確定，請手動輸入音節。',

parentAutoManualStress: '字典建議為 {n} 拍，主要重音在第 {s} 拍。請手動輸入並確認文字音節。',

parentAutoManualVariant: '這個單詞有不同的音節數或重音讀法，請按所需發音手動輸入音節。',

parentAutoNotFound: '發音字典未收錄此單詞，你仍然可以手動輸入音節。',

parentAutoUnavailable: '未能載入發音字典，請再試一次或手動輸入音節。',

parentSpeechUnavailable: '此裝置暫時無法播放英文發音，請檢查瀏覽器語音設定。',
      storyTitle: '我們的故事',
      storyPlaceholder: '即將推出',
      vmvTitle: '我們的願景、使命與核心價值',
      visionTitle: '願景',
      visionMotto: '以音樂點亮更好的明天。',
      visionPlaceholder: `打造一個包容共享的社會，讓每一位兒童（特別是SEN孩子）都能透過普及且具啟發性的音樂感官科技，獨立進行情緒調節、提升專注力與自主學習，享受自信成長的快樂。`,
      missionTitle: '使命',
      missionPlaceholder: `我們致力於為兒童（特別是SEN孩子）提供趣味豐富的音樂感官輔助套件（LED 燈光程式化樂器與線上遊戲平台）。HeartSync致力於讓 SEN 學生與兒童在無需成人全程陪同的情況下，能夠自主進行專注力、衝動控制與情緒舒緩訓練，同時輕鬆融入音樂與英語單字的趣味學習。`,
      valuesTitle: '核心價值',
      value1Title: '平等普及',
      value1Body: `降低經濟與使用門檻，讓每一個家庭、學校與社區中心皆能輕鬆獲取有效的互動干預工具。`,
      value2Title: '自主賦能',
      value2Body: `打造零依賴、具明確引導機制的樂器與遊戲，鼓勵孩子依據自己的節奏建立專注力、自信心與情緒自控力。`,
      value3Title: '寓教於樂',
      value3Body: `將感官舒緩干預與英文單字、音樂音律等互動遊戲互相結合，打造適合所有孩子一同參與的快樂學習體驗。`,
      value4Title: '安全信任',
      value4Body: `堅持使用安全無毒的硬體設計、低刺激的燈光防護模式，以及嚴格的個人資料隱私保護（匿名化處理與家長自主權），建立值得信任的產品體驗。`,

appleStarIntro: '星星：歡迎來到水果世界！我們可以按照自己的速度慢慢學習。',
appleSectionTitle: '發音與節奏',
appleXinxinName: '心心',
applePaipaiName: '拍拍',
// 感官設定
connectionTitle: '連接你的 HeartSync 電子鼓',
connectionIntro: '連接你的電子鼓，或選擇不使用電子鼓繼續。',
enterLearningWorld: '⭐ 進入學習世界',
drumStatusTitle: '電子鼓連接狀態',
connectionNoDrum: '沒有電子鼓也可以繼續學習。',
connectionHelp: '開啟你的 HeartSync 電子鼓，然後按「連接電子鼓」。',
connectionConnect: '連接電子鼓',
connectionDemo: '試玩模式',
connectionNotConnected: '尚未連接',
connectionConnecting: '正在連接...',
connectionConnected: '電子鼓已連接',
connectionDisconnected: '電子鼓已斷線',
connectionFailed: '連接未成功',
connectionUnsupported: '此瀏覽器不支援 Web Bluetooth。',
connectionLastHit: '上次敲鼓：—',
connectionConnectedButton: '電子鼓已連接 ✓',
sensoryTitle: '感官設定',
sensoryIntro: '打造讓你感到舒適的 HeartSync 體驗。',
screenAppearance: '畫面外觀',
screenDescription: '選擇讓你感到舒適的色彩。',
gentle: '柔和模式',
colourful: '繽紛模式',
reduceMotion: '減少動畫',
drumLight: '鼓燈設定',
drumLightDescription: '調整鼓的燈光效果。',
brightness: '亮度',
soundEffects: '遊戲音效',
back: '返回',
continue: '繼續',
chooseAdventure: '選擇你的音樂冒險！',
chooseModeIntro: '選擇一個模式，開始你的音樂旅程。',
learningWorldTitle: '選擇你的學習世界！',
learningWorldIntro1: '每個孩子都有自己的星軌。',
learningWorldIntro2: '今天想去哪裡探索？',
worldFruits: '水果',
worldAvailable: '✓ 可學習',
worldTransport: '交通工具',
worldAnimals: '動物',
worldColors: '顏色',
worldNumbers: '數字',
worldFood: '食物',
worldShapes: '形狀',
worldFamily: '家庭',
      // ===== My Words Learning World =====

worldMyWords: '我的單詞',

worldMyWordsDesc: '我的專屬學習世界',

worldMyWordsLoading: '我的單詞庫',

worldMyWordsEmpty: '請家長建立第一個學習單詞。',
      worldMyWordsStorageError: '暫時未能讀取單詞庫',
      worldMyWordsFinish: '完成 →',

worldMyWordsFinishTitle: '每一小步，都值得欣賞！',

worldMyWordsFinishDesc: '你已經來到這段單詞旅程的終點。繼續按照自己的速度探索、學習及發光吧！',

worldMyWordsFinishEncourage: '⭐ 很開心能陪伴你一起學習！',

worldMyWordsAgain: '↻ 再次探索',

worldMyWordsBackMap: '← 返回學習地圖',
worldComingSoon: '即將推出',

appleProgressStart: '點擊鼓面，開始第一拍',
appleProgressFirst: '第一拍：AP',
appleProgressDone: 'Apple 練習完成！',
appleEnglishIntro: '我們一起聽聽 Apple 怎麼讀吧！',
appleEnglishBreakdown: 'Apple 分成 AP 和 ple，AP 讀得較重。',
appleRhythmIntro: '準備好就跟著我敲兩下吧！',
appleRhythmFirst: '咚！第一下完成了，接下來是 ple。',
appleRhythmDone: '咚咚！兩下都敲完了！',
appleStarWelcome: '星星：歡迎來到水果世界！我們可以按照自己的速度慢慢學習。',
appleStarFirst: '星星：我們已經開始了！慢慢敲下一下。',
appleStarDone: '星星：你完成了這次練習！想再試一次，還是繼續探索？',
appleStarListen: '星星：可以多聽幾次，不用著急。',

appleListenAgain: '🔊 再聽一次',
appleWatchRhythm: '▶ ② 看節奏',

      
appleHome: '首頁',
appleMap: '學習地圖',
appleJourney: '我的旅程',
appleFruit: '🍎 水果',
appleLevel: '第 1 關 · 簡單節拍',
appleQuarterNote: '四分音符',
appleOneBeat: '（1拍）',
appleBeatLabel: '節拍：',
appleDrumOnly: '🥁 只有鼓聲',
appleVoiceDrum: '🍎 發音＋鼓聲',
applePracticeAgain: '再練習一次',
applePrev: '← 上一個',
appleStepListen: '🔊 ① 聽一聽',
appleStepWatch: '♪ ② 看節奏',
appleStepTap: '🥁 ③ 敲鼓',
appleNext: '下一個 →',

applePaipaiIntro: '♩ 是四分音符，一個代表一拍！先看我敲兩拍！',     
appleXinIntro: '我們一起聽聽 Apple 怎麼讀吧！',

appleWatchDrumDone: '示範完成！現在可以跟著敲兩下。',
      appleWatchDrumIntro: '一起聽聽兩下鼓聲！',
appleWatchVoicePreparing: '準備播放 Apple 節奏示範...',


appleWatchBeatAP: '① AP：重拍',
appleWatchBeatPle: '② ple：輕拍',

appleWatchVoiceDone: '示範完成！現在可以按照自己的速度敲兩下。',
      appleAudioError: '音頻無法播放，請再試一次。',
    }
  };

  
window.heartSyncTranslate = function (key) {
  const currentLanguage = languageSelect ? languageSelect.value : 'en';
  const words = translations[currentLanguage] || translations.en;
  return words[key] !== undefined ? words[key] : key;
};
  
  function changeLanguage(language) {
    const words = translations[language] || translations.en;

    document.querySelectorAll('[data-i18n]').forEach(function (element) {
      const key = element.getAttribute('data-i18n');

      if (words[key] !== undefined) {
        element.textContent = words[key];
      }
    });

    document.documentElement.lang = language === 'zh' ? 'zh-Hant' : 'en';
    if (typeof window.heartSyncRefreshConnectionLanguage === 'function') {
      window.heartSyncRefreshConnectionLanguage();
}
  }
  if (languageSelect) {
    languageSelect.addEventListener('change', function () {
      changeLanguage(languageSelect.value);
    });

    changeLanguage(languageSelect.value);
  }
})();

/* ===== HeartSync 页面切换功能 ===== */
(function () {
  const pageIds = ['home', 'about', 'play', 'parents'];

  function showPage(pageId) {
    if (!pageIds.includes(pageId)) {
      pageId = 'home';
    }

    pageIds.forEach(function (id) {
      const page = document.getElementById(id);

      if (page) {
        page.hidden = (id !== pageId);
      }
    });

    
    // 離開 Play 時，隱藏 Apple 學習頁面
    if (pageId !== "play") {
      window.heartSyncLeaveCustomCourse?.();
      const applePage = document.getElementById("apple-learning");

      if (applePage) {
        applePage.hidden = true;
      }
    }


    window.scrollTo(0, 0);
  }
  
// ===== HeartSync 共用頁面導航 =====

window.heartSyncNavigate = function (pageId) {

  if (!pageIds.includes(pageId)) return;

  if (window.location.hash !== "#" + pageId) {

    window.location.hash = pageId;

  }

  showPage(pageId);

};

// ===== End 共用頁面導航 =====
  document.querySelectorAll('nav a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      const pageId = link.getAttribute('href').substring(1);

      if (pageIds.includes(pageId)) {
        event.preventDefault();
        window.location.hash = pageId;
        showPage(pageId);
      }
    });
  });

  window.addEventListener('hashchange', function () {
    showPage(window.location.hash.substring(1));
  });

  showPage(window.location.hash.substring(1) || 'home');
})();



/* ===== HeartSync Sensory Settings Flow ===== */
(function () {
  const modeSelection = document.getElementById('play-mode-selection');
  const sensorySettings = document.getElementById('sensory-settings');
  const modeLabel = document.getElementById('selected-mode-label');

  const backBtn = document.getElementById('sensory-back-btn');
  const continueBtn = document.getElementById('sensory-start-btn');

  const connectionPage = document.getElementById('drum-connection');
  const connectionModeLabel = document.getElementById('connection-selected-mode');
  const connectionBackBtn = document.getElementById('connection-back-btn');
  const demoBtn = document.getElementById('connection-demo-btn');

  if (!modeSelection || !sensorySettings || !modeLabel ||
      !backBtn || !continueBtn || !connectionPage ||
      !connectionModeLabel || !connectionBackBtn || !demoBtn) {
    console.warn('HeartSync: A page element is missing.');
    return;
  }

  const modes = [
    ['mode1-card', 'Mode 1 — Free Exploration'],
    ['mode2-card', 'Mode 2 — Follow the Light'],
    ['learning-journey-card', 'Mode 2 — Learning Journey']
  ];


let selectedMode = '';

// Translate the selected Play mode
const modeTranslations = {
  'Mode 1 — Free Exploration': '模式一 — 自由探索',
  'Mode 2 — Follow the Light': '模式二 — 燈光引導',
  'Mode 2 — Learning Journey': '模式二 — 學習旅程'
};

function translateModeName(modeName) {
  const languageSelect =
    document.getElementById('language-select');

  const chinese = languageSelect &&
    languageSelect.value === 'zh';

  return chinese
    ? (modeTranslations[modeName] || modeName)
    : modeName;
}

function updateSelectedModeLanguage() {
  if (!selectedMode) return;

  const languageSelect =
    document.getElementById('language-select');

  const chinese = languageSelect &&
    languageSelect.value === 'zh';

  const translatedName = translateModeName(selectedMode);

  const selectedText = chinese
    ? '已選擇：' + translatedName
    : 'Selected: ' + translatedName;

  modeLabel.textContent = selectedText;
  connectionModeLabel.textContent = selectedText;

  const demoModeLabel =
    document.getElementById('demo-mode-label');

  if (demoModeLabel) {
    demoModeLabel.textContent = translatedName;
  }
}

// Update immediately when the visitor changes language
const modeLanguageSelect =
  document.getElementById('language-select');

if (modeLanguageSelect) {
  modeLanguageSelect.addEventListener(
    'change',
    updateSelectedModeLanguage
  );
}

function openSettings(modeName) {

    selectedMode = modeName;
    updateSelectedModeLanguage();

    modeSelection.hidden = true;
    connectionPage.hidden = true;
    sensorySettings.hidden = false;

    sensorySettings.scrollIntoView();
  }

  // Select a game mode
  modes.forEach(function (mode) {
    const card = document.getElementById(mode[0]);
    if (!card) return;

    card.style.cursor = 'pointer';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', 'Choose ' + mode[1]);

    function chooseMode() {
      openSettings(mode[1]);
    }

    card.addEventListener('click', chooseMode);

    card.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        chooseMode();
      }
    });
  });


  // Back: Sensory Settings -> Mode Selection
  backBtn.addEventListener('click', function () {
    sensorySettings.hidden = true;
    connectionPage.hidden = true;

    const worldPage = document.getElementById(
      'learning-world-selection'
    );

    if (worldPage) {
      worldPage.hidden = true;
    }

    modeSelection.hidden = false;
    modeSelection.scrollIntoView();
  });

  // Continue: Sensory Settings -> Next Page
  continueBtn.addEventListener('click', function () {
    const visualMode = document.querySelector(
      'input[name="visual-mode"]:checked'
    );

    const soundEnabled =
      document.getElementById('sensory-sound').checked;

    const reduceMotion =
      document.getElementById('sensory-reduce-motion').checked;

    // Save Sensory Settings
    window.heartSyncSession = {
      ...(window.heartSyncSession || {}),
      mode: selectedMode,
      visual: visualMode ? visualMode.value : 'gentle',
      sound: soundEnabled,
      reduceMotion: reduceMotion
    };

    updateSelectedModeLanguage();
    sensorySettings.hidden = true;

   
    // Hide Learning World until after drum connection
    const worldPage = document.getElementById(
      'learning-world-selection'
    );

    if (worldPage) {
      worldPage.hidden = true;
    }

    // All modes go to Connect Drum first
    connectionPage.hidden = false;
    connectionPage.scrollIntoView();

  });

  // ===== Learning Journey: Continue to Learning World =====

  const learningWorldBtn = document.getElementById(
    'connection-learning-world-btn'
  );

  if (learningWorldBtn) {

    // Show the correct button for each game mode
    continueBtn.addEventListener('click', function () {
      const isLearningJourney =
        selectedMode.includes('Learning Journey');

      learningWorldBtn.hidden = !isLearningJourney;
      demoBtn.hidden = isLearningJourney;
    });

    // Go to Learning World after the drum connection step
    learningWorldBtn.addEventListener('click', function () {
      if (!selectedMode.includes('Learning Journey')) {
        return;
      }

      const worldPage = document.getElementById(
        'learning-world-selection'
      );

      if (!worldPage) {
        console.warn('Learning World page not found.');
        return;
      }

      connectionPage.hidden = true;
      worldPage.hidden = false;
const visualMode = window.heartSyncSession?.visual || 'gentle';

worldPage.querySelectorAll(
  'img[data-gentle-src][data-colourful-src]'
).forEach(function (img) {
  img.src = visualMode === 'colourful'
    ? img.dataset.colourfulSrc
    : img.dataset.gentleSrc;
});
      worldPage.scrollIntoView();
    });
  }

  // ===== End Learning Journey Continue =====

  // Learning World Back -> Sensory Settings
  const worldBackBtn = document.getElementById(
    'world-back-btn'
  );

  if (worldBackBtn) {
    worldBackBtn.addEventListener('click', function () {
      const worldPage = document.getElementById(
        'learning-world-selection'
      );

      if (worldPage) {
        worldPage.hidden = true;
      }

      sensorySettings.hidden = false;
      sensorySettings.scrollIntoView();
    });
  }



  // Back: Connect Drum -> Sensory Settings
  connectionBackBtn.addEventListener('click', function () {
    connectionPage.hidden = true;
    sensorySettings.hidden = false;
    sensorySettings.scrollIntoView();
  });


  // ===== HeartSync Virtual Drum Demo =====

  const demoPage = document.getElementById('heartsync-demo');
  const drumPad = document.getElementById('demo-drum-pad');
  const demoModeLabel = document.getElementById('demo-mode-label');
  const demoFeedback = document.getElementById('demo-feedback');
  const tapCount = document.getElementById('demo-tap-count');
  const resetBtn = document.getElementById('demo-reset-btn');
  const demoBackBtn = document.getElementById('demo-back-btn');

  if (!demoPage || !drumPad || !demoModeLabel ||
      !demoFeedback || !tapCount || !resetBtn || !demoBackBtn) {
    console.warn('HeartSync: Demo elements are missing.');
    return;
  }

  let hits = 0;
  
let firstBeatTime = null;

  let colorIndex = 0;



  const gentleColors = [
    '#D8F4EE',
    '#FFE2DB',
    '#FFF1DD'
  ];

  const colourfulColors = [
    '#FFB5A7',
    '#FFE082',
    '#A7E8D5',
    '#B8C8FF',
    '#E5BEFA'
  ];

  function updateDrumColor() {
    const settings = window.heartSyncSession || {};
    const colourful = settings.visual === 'colourful';

    const colors = colourful
      ? colourfulColors
      : gentleColors;

    drumPad.style.background =
      colors[colorIndex % colors.length];

    drumPad.style.borderColor =
      colourful ? '#E8898A' : '#63C7BE';

    drumPad.style.transition = settings.reduceMotion
      ? 'none'
      : 'background-color 0.2s ease, border-color 0.2s ease';
  }

 
  // ===== HeartSync Mode 1 Free Exploration =====

  const playPage = document.getElementById('play');
  const coursePage = document.getElementById('apple-learning');

  const demoVisible = () =>
    !demoPage.hidden &&
    !playPage.hidden &&
    coursePage?.hidden !== false;

  const freeVisible = () =>
    demoVisible() &&
    window.heartSyncSession?.mode ===
      'Mode 1 — Free Exploration';

  const demoText = (en, zh) =>
    document.getElementById('language-select')
      ?.value === 'zh' ? zh : en;

  // Synchronise physical drum lighting

 
  function syncFreeDrum(pulse = false) {

    if (!freeVisible() || document.hidden) return;

    const { brightness, mode } =
      window.heartSyncReadDrumLight();

    const effect =
      window.heartSyncReadLightEffect?.() || 'R';

    const action = pulse ? 'PULSE' : 'FX';

    window.heartSyncSendDrumCommand?.(
      `${action}:${effect}:${brightness}:${mode}`
    );

  }
  // ===== Sound Effects =====

  let freeAudio = null;

  function armFreeAudio() {

    if (
      !freeVisible() ||
      window.heartSyncSession?.sound !== true
    ) return;

    try {

      const Audio =
        window.AudioContext ||
        window.webkitAudioContext;

      if (!Audio) return;

      freeAudio ||= new Audio();

      if (freeAudio.state === 'suspended')
        freeAudio.resume().catch(() => {});

    } catch {}

  }

  function playFreeSound() {

    if (
      window.heartSyncSession?.sound !== true ||
      freeAudio?.state !== 'running'
    ) return;

    try {

      const oscillator =
        freeAudio.createOscillator();

      const gain = freeAudio.createGain();

      const now = freeAudio.currentTime;

      oscillator.type = 'triangle';

      oscillator.frequency.setValueAtTime(
        180, now
      );

      oscillator.frequency.exponentialRampToValueAtTime(
        85, now + 0.12
      );

      gain.gain.setValueAtTime(0.035, now);

      gain.gain.exponentialRampToValueAtTime(
        0.001, now + 0.14
      );

      oscillator.connect(gain);
      gain.connect(freeAudio.destination);

      oscillator.start(now);
      oscillator.stop(now + 0.15);

    } catch {}

  }

  // ===== Shared Drum Feedback =====

  function tapDrum() {

    if (!demoVisible()) return;

    hits++;
    colorIndex++;

    tapCount.textContent = hits;

    demoFeedback.textContent = demoText(
      'Your own rhythm. ♪',
      '你的專屬節奏。♪'
    );

    updateDrumColor();

    if (freeVisible()) {
  playFreeSound();
}
  }

  function resetDemo() {

    hits = 0;
    colorIndex = 0;

    tapCount.textContent = '0';

    demoFeedback.textContent = demoText(
      'Ready to play!',
      '準備好，一起敲鼓！'
    );

    updateDrumColor();
    syncFreeDrum();

  }

  // ===== Mode Lifecycle =====

  let wasFreeVisible = false;

  function refreshFreeMode() {

    const visible = freeVisible();

    if (visible === wasFreeVisible) return;

    wasFreeVisible = visible;

    if (visible) {

      syncFreeDrum();

    } else if (coursePage?.hidden !== false) {

      window.heartSyncSendDrumCommand?.('FREE');

    }

  }

  demoBtn.addEventListener('click', () => {
    
    if (
      window.heartSyncSession?.mode ===
      'Mode 2 — Follow the Light' &&
      typeof window.heartSyncOpenRhythm === 'function'
    ) {
      window.heartSyncOpenRhythm();
      return;
    }

    demoModeLabel.textContent = translateModeName(
      window.heartSyncSession?.mode ||
      selectedMode ||
      'Mode 1 — Free Exploration'
    );

    connectionPage.hidden = true;
    demoPage.hidden = false;

    armFreeAudio();

    wasFreeVisible = freeVisible();

    resetDemo();
    demoPage.scrollIntoView();

  });

  // Virtual drum

  drumPad.addEventListener('click', () => {

    armFreeAudio();
    tapDrum();

  });

  // Physical BLE drum

  window.addEventListener('heartsync:drum-hit', () => {

if (freeVisible()) tapDrum(true);

  });

  // Keyboard control

  document.addEventListener('keydown', event => {

    if (!demoVisible() || event.key !== ' ') return;

    const target = document.activeElement;

    if (
      target?.isContentEditable ||
      ['BUTTON', 'INPUT', 'TEXTAREA', 'SELECT', 'A']
        .includes(target?.tagName)
    ) return;

    event.preventDefault();

    if (!event.repeat) {

      armFreeAudio();
      tapDrum();

    }

  });

  resetBtn.addEventListener('click', resetDemo);

  demoBackBtn.addEventListener('click', () => {

    demoPage.hidden = true;

    refreshFreeMode();

    connectionPage.hidden = false;
    connectionPage.scrollIntoView();

  });

  const observer =
    new MutationObserver(refreshFreeMode);

  [demoPage, playPage, coursePage]
    .filter(Boolean)
    .forEach(page => observer.observe(page, {
      attributes: true,
      attributeFilter: ['hidden']
    }));

  // ===== HeartSync Mode 1 Sound Garden =====

  const soundGarden = document.createElement('div');

  soundGarden.id = 'hs-free-sounds';

  soundGarden.style.cssText =
    'max-width:520px;margin:20px auto;' +
    'padding:16px;background:#fff;' +
    'border:1px solid #e3d8ed;' +
    'border-radius:18px;color:#55418d;';

  const soundTitle = document.createElement('label');

  soundTitle.htmlFor = 'hs-free-instrument';

  const instrument = document.createElement('select');

  instrument.id = 'hs-free-instrument';

  instrument.style.cssText =
    'display:block;width:100%;margin:10px auto;' +
    'padding:12px;border-radius:12px;' +
    'border:1px solid #cfc3e7;' +
    'color:#55418d;background:#fff;font:inherit;';

  const soundHint = document.createElement('p');

  soundHint.style.cssText =
    'font-size:14px;color:#615e78;margin:8px 0 0;';

  soundGarden.append(
    soundTitle,
    instrument,
    soundHint
  );

  drumPad.before(soundGarden);

  // ===== Instrument Library =====

  const instruments = [

    ['drum','Soft Drum','柔和鼓聲'],

    ['wood','Wooden Notes','木質音色'],

    ['bell','Little Bells','星光鈴聲']

  ];

  function refreshFreeSoundCopy() {

    const chosen = instrument.value || 'drum';

    instrument.replaceChildren(
      ...instruments.map(([v,en,cn]) =>
        new Option(demoText(en,cn),v)
      )
    );

    instrument.value = chosen;

    soundTitle.textContent = demoText(
      'Choose your sound',
      '選擇你的音色'
    );

    const enabled =
      window.heartSyncSession?.sound === true;

    instrument.disabled = !enabled;

    soundHint.textContent = enabled

      ? demoText(
          'Every tap makes a little music.',
          '每一下敲擊，都是一點音樂。'
        )

      : demoText(
          'Sound Effects is off in Sensory Settings.',
          '感官設定中的音效已關閉。'
        );

  }

  instrument.addEventListener(
    'change',
    armFreeAudio
  );

  document.getElementById('language-select')
    ?.addEventListener(
      'change',
      refreshFreeSoundCopy
    );

  // ===== Free Exploration Audio =====

  playFreeSound = function() {

    if(
      window.heartSyncSession?.sound !== true ||
      freeAudio?.state !== 'running'
    ) return;

    try {

      const o = freeAudio.createOscillator();
      const g = freeAudio.createGain();

      const t = freeAudio.currentTime;
      const type = instrument.value;

      const notes = [
        261.63,
        293.66,
        329.63,
        392,
        440
      ];

      const f =
        notes[(hits-1+notes.length)%notes.length];

      const duration =
        type === 'bell' ? .25 : .15;

      o.type =
        type === 'bell' ? 'sine' : 'triangle';

      o.frequency.setValueAtTime(

        type === 'drum'
          ? 180
          : type === 'bell'
            ? f*2
            : f,

        t

      );

      if(type === 'drum') {

        o.frequency.exponentialRampToValueAtTime(
          85,t+.12
        );

      }

      g.gain.setValueAtTime(.001,t);

      g.gain.linearRampToValueAtTime(
        .035,t+.008
      );

      g.gain.exponentialRampToValueAtTime(
        .001,t+duration
      );

      o.connect(g);
      g.connect(freeAudio.destination);

      o.onended = () => {

        o.disconnect();
        g.disconnect();

      };

      o.start(t);
      o.stop(t+duration+.01);

    } catch(error) {

      console.warn('HeartSync sound:',error);

    }

  };

  
  // ===== HeartSync Light Engine: Mode 1 =====

  const originalFreeTap = tapDrum;

  tapDrum = function(physical = false) {

    if (!freeVisible() || document.hidden) return;

    originalFreeTap();

    // Physical hits trigger the ESP32 locally.

    if (!physical) syncFreeDrum(true);

  };

  const freeGardenObserver =
    new MutationObserver(() => {

      if (freeVisible()) {

        refreshFreeSoundCopy();

      }

    });

  [demoPage, playPage, coursePage]
    .filter(Boolean)
    .forEach(el => freeGardenObserver.observe(el, {

      attributes: true,
      attributeFilter: ['hidden']

    }));

  document.addEventListener(
    'visibilitychange',
    () => {

      if (!freeVisible()) return;

      if (document.hidden) {

        window.heartSyncSendDrumCommand?.('FREE');

      } else {

        syncFreeDrum();

      }

    }
  );

  refreshFreeSoundCopy();

  // ===== End HeartSync Mode 1 Sound Garden =====
  // ===== End HeartSync Mode 1 Free Exploration =====

  // ===== End Virtual Drum Demo =====
})();



/* ===== HeartSync Drum Brightness Control ===== */
(function () {
  const slider = document.getElementById('drum-brightness');
  const value = document.getElementById('drum-brightness-value');
  const settings = document.getElementById('sensory-settings');
  const play = document.getElementById('play');

  const lightInputs = document.querySelectorAll(
    'input[name="drum-light-mode"]'
  );

  if (!slider || !value || !settings || !play) return;

  // Web: 0-100%. ESP32 protocol: 0-70.

  window.heartSyncReadDrumLight = function () {

    const raw = Number(slider.value);

    const percent = Number.isFinite(raw)
      ? Math.max(0, Math.min(100, Math.round(raw)))
      : 30;

    const mode = document.querySelector(
      'input[name="drum-light-mode"]:checked'
    )?.value === 'colourful' ? 'C' : 'G';

    return {
      percent,
      brightness: Math.round(percent * 0.7),
      mode
    };

  };

  const visible = () =>
    !play.hidden && !settings.hidden;

  let previewed = false;
  let timer = null;

  function syncLight(preview) {

    const send = window.heartSyncSendDrumCommand;

    if (typeof send !== 'function') return;

    const { brightness, mode } =
      window.heartSyncReadDrumLight();

    previewed = preview;

    send(
      `SYNC:${preview ? 4 : 0}:4:${brightness}:${mode}`
    );

  }

  window.heartSyncApplyDrumLight =
    () => syncLight(visible());

  function updateBrightness() {

    const { percent, mode } =
      window.heartSyncReadDrumLight();

    value.textContent = percent + '%';

    window.heartSyncSession = {
      ...(window.heartSyncSession || {}),
      drumBrightness: percent,
      drumLightMode:
        mode === 'C' ? 'colourful' : 'gentle'
    };

    if (visible() && timer === null) {

      timer = setTimeout(() => {

        timer = null;

        if (visible()) syncLight(true);

      }, 120);

    }

  }

  slider.addEventListener('input', updateBrightness);
  slider.addEventListener('change', updateBrightness);

  lightInputs.forEach(input =>
    input.addEventListener('change', updateBrightness)
  );

  const observer = new MutationObserver(() => {

    if (visible()) {

      syncLight(true);

    } else {

      clearTimeout(timer);
      timer = null;

      if (previewed) {

        previewed = false;

        const inGame = !play.hidden &&
          ['heartsync-demo', 'apple-learning']
          .some(id =>
            document.getElementById(id)?.hidden === false
          );

        if (!inGame) syncLight(false);

      }

    }

  });

  [settings, play].forEach(el =>
    observer.observe(el, {
      attributes: true,
      attributeFilter: ['hidden']
    })
  );

  updateBrightness();

  // ===== HeartSync Light Effect Studio =====

  const studio = document.createElement('div');

  studio.id = 'hs-light-effect-studio';

  studio.style.cssText =
    'margin-top:18px;padding-top:15px;' +
    'border-top:1px solid #e3d8ed';

  studio.innerHTML = `

    <label for="hs-light-effect"
           id="hs-light-effect-label">
    </label>

    <select id="hs-light-effect"
      style="
        display:block;
        width:100%;
        margin:10px 0;
        padding:12px;
        border:1px solid #cfc3e7;
        border-radius:12px;
        font:inherit;
        color:#55418d;
        background:white;
      ">
    </select>

    <button type="button"
      id="hs-light-preview"
      style="
        padding:10px 16px;
        background:#6250b4;
        color:white;
        border:0;
        border-radius:12px;
        cursor:pointer;
      ">
    </button>

    <p id="hs-light-effect-note"
       style="font-size:13px;color:#615e78">
    </p>

    <p id="hs-light-preview-status"
       role="status"
       style="font-size:13px;color:#615e78">
    </p>

  `;

  value.after(studio);

  const effectSelect =
    document.getElementById('hs-light-effect');

  const previewButton =
    document.getElementById('hs-light-preview');

  const previewStatus =
    document.getElementById('hs-light-preview-status');

  const effects = [

    ['R','Ripple','漣漪'],

    ['A','Aurora','極光'],

    ['H','Heartbeat','柔和心跳'],

    ['S','Stardust','星塵'],

    ['C','Comet','流星']

  ];

  const fxText = (en, cn) =>
    document.getElementById('language-select')
      ?.value === 'zh' ? cn : en;

  function refreshEffects() {

    const selected =
      effectSelect.value || 'R';

    effectSelect.replaceChildren(

      ...effects.map(([id,en,cn]) =>
        new Option(fxText(en,cn),id)
      )

    );

    effectSelect.value = selected;

    document.getElementById(
      'hs-light-effect-label'
    ).textContent = fxText(
      'Mode 1 Light Effect',
      '模式一燈光效果'
    );

    previewButton.textContent = fxText(
      'Preview on drum',
      '在實體鼓預覽'
    );

    document.getElementById(
      'hs-light-effect-note'
    ).textContent = fxText(
      'For gentler lighting, choose Heartbeat or reduce brightness. Mode 2 keeps its guided cues.',
      '如想減少燈光移動，可選柔和心跳或降低亮度。模式二保留節拍提示。'
    );

    previewStatus.textContent = '';

  }

  window.heartSyncReadLightEffect = () =>
    effectSelect.value || 'R';

  // ===== Physical Drum Preview =====

  previewButton.addEventListener('click', () => {

    if (!visible()) return;

    const send =
      window.heartSyncSendDrumCommand;

    if (typeof send !== 'function') {

      previewStatus.textContent = fxText(
        'Connect your drum first, then return here.',
        '請先連接實體鼓，再返回這裏。'
      );

      return;

    }

    clearTimeout(timer);

    timer = null;
    previewed = true;

    const {brightness,mode} =
      window.heartSyncReadDrumLight();

    send(
      `PREVIEW:${effectSelect.value}:${brightness}:${mode}`
    );

    previewStatus.textContent = fxText(
      'Look at your drum.',
      '請看看實體鼓。'
    );

  });

  document.getElementById('language-select')
    ?.addEventListener('change',refreshEffects);

  refreshEffects();

  
  // ===== HeartSync Personalised Colour Studio =====

  const colourPanel =
    document.createElement('section');

  colourPanel.id = 'hs-colour-studio';

  colourPanel.style.cssText =
    'margin-bottom:20px;padding-bottom:16px;' +
    'border-bottom:1px solid #e3d8ed;';

  colourPanel.innerHTML = `

    <h4 id="hs-colour-title"
        style="color:#55418d;margin:0 0 12px">
    </h4>

    <div id="hs-colour-grid"
      style="
        display:grid;
        grid-template-columns:
          repeat(auto-fit,minmax(84px,1fr));
        gap:8px;
      ">
    </div>

    <div style="
      display:flex;
      flex-wrap:wrap;
      align-items:center;
      gap:10px;
      margin-top:16px;
    ">

      <label for="hs-custom-colour"
             id="hs-custom-colour-label">
      </label>

      <input type="color"
             id="hs-custom-colour"
             value="#b49aec"
             style="
               width:52px;
               height:40px;
               padding:3px;
               border:1px solid #cfc3e7;
               border-radius:10px;
               background:white;
               cursor:pointer;
             ">

      <button type="button"
              id="hs-custom-colour-btn"
              style="
                border:1px solid #cfc3e7;
                border-radius:12px;
                background:white;
                color:#55418d;
                padding:10px;
                cursor:pointer;
              ">
      </button>

    </div>

    <p id="hs-colour-status"
       role="status"
       style="font-size:14px;color:#55418d">
    </p>

    <p id="hs-colour-note"
       style="font-size:13px;color:#615e78">
    </p>

  `;

  studio.prepend(colourPanel);

  const colourGrid =
    document.getElementById('hs-colour-grid');

  const colourPicker =
    document.getElementById('hs-custom-colour');

  const customColourButton =
    document.getElementById('hs-custom-colour-btn');

  const colourStatus =
    document.getElementById('hs-colour-status');

  // ===== HeartSync Signature Colours =====

  const colourChoices = [

    ['auto','Default','原有配色','#d9c8e8'],

    ['#EE93B5','Rose','櫻花粉','#EE93B5'],

    ['#B49AEC','Lavender','薰衣草紫','#B49AEC'],

    ['#70B9ED','Ocean','海洋藍','#70B9ED'],

    ['#79D4AF','Mint','薄荷綠','#79D4AF'],

    ['#F3CE70','Sunshine','陽光金','#F3CE70'],

    ['#F2AA83','Peach','蜜桃橙','#F2AA83'],

    ['#F6EFE0','Moonlight','月光白','#F6EFE0'],

    [
      'spectrum',
      'Spectrum',
      '星光光譜',
      'linear-gradient(135deg,' +
      '#EE93B5,#B49AEC,#70B9ED,' +
      '#79D4AF,#F3CE70)'
    ]

  ];

  let selectedColour = 'auto';

  // ===== Update Selection =====

  function syncColourUI() {

    colourGrid.querySelectorAll(
      'button[data-colour]'
    ).forEach(button => {

      const active =
        button.dataset.colour===selectedColour;

      button.setAttribute(
        'aria-pressed',
        String(active)
      );

      button.style.borderColor =
        active ? '#8971cd' : '#e3d8ed';

      button.style.background =
        active ? '#eee6f8' : '#ffffff';

    });

    customColourButton.setAttribute(
      'aria-pressed',
      String(selectedColour==='custom')
    );

    customColourButton.style.background =
      selectedColour==='custom'
        ? '#eee6f8'
        : '#ffffff';

    const item = colourChoices.find(
      c => c[0]===selectedColour
    );

    const name = selectedColour==='custom'
      ? fxText('Custom','自訂') +
        ' ' + colourPicker.value.toUpperCase()
      : item
        ? fxText(item[1],item[2])
        : '';

    colourStatus.textContent =
      fxText('Selected: ','已選擇：') + name;

  }

  function chooseColour(next) {

    selectedColour = next;

    syncColourUI();

    // Reuse the physical drum brightness preview.

    updateBrightness();

  }

  // ===== Render Colour Swatches =====

  function renderColourStudio() {

    document.getElementById(
      'hs-colour-title'
    ).textContent = fxText(
      'Choose your colour',
      '選擇你的燈光顏色'
    );

    document.getElementById(
      'hs-custom-colour-label'
    ).textContent = fxText(
      'Custom Colour',
      '自訂顏色'
    );

    customColourButton.textContent = fxText(
      'Use this colour',
      '使用此顏色'
    );

    document.getElementById(
      'hs-colour-note'
    ).textContent = fxText(
      'Default follows Gentle or Colourful. ' +
      'A selected colour overrides that palette ' +
      'on the physical drum. Connect the drum ' +
      'to preview it here.',
      '原有配色跟隨 Gentle 或 Colourful。' +
      '選擇指定顏色後，實體鼓會使用該顏色。' +
      '連接實體鼓後可在這裏預覽。'
    );

    colourGrid.replaceChildren();

    colourChoices.forEach(
      ([key,en,cn,paint]) => {

        const button =
          document.createElement('button');

        button.type = 'button';

        button.dataset.colour = key;

        button.style.cssText =
          'display:flex;flex-direction:column;' +
          'align-items:center;gap:8px;' +
          'padding:12px 5px;' +
          'min-height:82px;' +
          'border:2px solid #e3d8ed;' +
          'border-radius:14px;' +
          'background:white;color:#55418d;' +
          'font:inherit;font-size:12px;' +
          'cursor:pointer;';

        const swatch =
          document.createElement('span');

        swatch.style.cssText =
          'display:block;width:34px;' +
          'height:34px;border-radius:50%;' +
          'border:1px solid #55418d22;';

        swatch.style.background = paint;

        swatch.setAttribute(
          'aria-hidden','true'
        );

        const label =
          document.createElement('span');

        label.textContent = fxText(en,cn);

        button.append(swatch,label);

        button.onclick =
          () => chooseColour(key);

        colourGrid.append(button);

      }
    );

    syncColourUI();

  }

  colourPicker.addEventListener(
    'input',
    () => chooseColour('custom')
  );

  customColourButton.onclick =
    () => chooseColour('custom');

  // ===== Compact BLE RGB Encoding =====

  function encodeColour(hex) {

    const bytes = hex.slice(1)
      .match(/../g)
      .map(x => parseInt(x,16));

    return btoa(
      String.fromCharCode(...bytes)
    )
      .replace(/\+/g,'-')
      .replace(/\//g,'_');

  }

  // ===== Apply Colour to Every Game Mode =====

  window.heartSyncColourCommand =
    function(command) {

      if (selectedColour==='auto') {

        return command;

      }

      const lightCommand =
        /^(SYNC:\d+:\d+:\d+|(?:FX|PULSE|PREVIEW):[RAHSC]:\d+):[GC]$/;

      if (!lightCommand.test(command)) {

        return command;

      }

      const token =
        selectedColour==='spectrum'

          ? 'C'

          : encodeColour(

              selectedColour==='custom'
                ? colourPicker.value
                : selectedColour

            );

      return command.slice(0,-1)+token;

    };

  document.getElementById('language-select')
    ?.addEventListener(
      'change',
      renderColourStudio
    );

  renderColourStudio();

  // ===== End HeartSync Personalised Colour Studio =====
  // ===== End HeartSync Light Effect Studio =====
})();

/* ===== HeartSync Screen Appearance ===== */
(function () {
  const playPage = document.getElementById('play');
  const visualInputs = document.querySelectorAll(
    '#sensory-settings input[name="visual-mode"]'
  );

  const reduceMotionInput = document.getElementById(
    'sensory-reduce-motion'
  );

  if (!playPage || !visualInputs.length ||
      !reduceMotionInput) {
    return;
  }

  // Add colours for the two screen themes
  const style = document.createElement('style');


  style.textContent = `
    /* ===== Colourful: Main Background ===== */

    #play.hs-colourful #sensory-settings,
    #play.hs-colourful #drum-connection,
    #play.hs-colourful #heartsync-demo {
      background: #FFF1EA !important;
    }

    /* Screen Appearance: Soft Pink */
    #play.hs-colourful
    #sensory-settings > div > div:nth-child(1) {
      background: #FFE9F0 !important;
      border: 2px solid #F5B3C9 !important;
    }

    /* Drum Light: Cream Yellow */
    #play.hs-colourful
    #sensory-settings > div > div:nth-child(2) {
      background: #FFF3CA !important;
      border: 2px solid #F0D16B !important;
    }

    /* Sound Effects: Mint Green */
    #play.hs-colourful
    #sensory-settings > div > div:nth-child(3) {
      background: #DFF8EE !important;
      border: 2px solid #9DDDC6 !important;
    }

    /* Colourful: Radio Buttons and Checkboxes */
    #play.hs-colourful
    #sensory-settings input[type="radio"],
    #play.hs-colourful
    #sensory-settings input[type="checkbox"] {
      accent-color: #DE7797;
    }

    /* Colourful: Brightness Slider */
    #play.hs-colourful #drum-brightness {
      accent-color: #E88A9D !important;
    }

    /* Colourful: Continue Buttons */
    #play.hs-colourful #sensory-start-btn,
    #play.hs-colourful #connection-demo-btn {
      background: #F087A2 !important;
      color: white !important;
    }

    /* Keep animations gentle */
    #play.hs-soft-motion #sensory-settings,
    #play.hs-soft-motion #drum-connection,
    #play.hs-soft-motion #heartsync-demo,
    #play.hs-soft-motion #sensory-settings > div > div {
      transition:
        background-color 0.25s ease,
        border-color 0.25s ease;
    }

    /* Respect reduced motion preferences */
    @media (prefers-reduced-motion: reduce) {
      #play.hs-soft-motion #sensory-settings,
      #play.hs-soft-motion #drum-connection,
      #play.hs-soft-motion #heartsync-demo,
      #play.hs-soft-motion #sensory-settings > div > div {
        transition: none;
      }
    }
  `;


  document.head.appendChild(style);

  function updateScreenAppearance() {
    const selected = document.querySelector(
      '#sensory-settings input[name="visual-mode"]:checked'
    );

    const visual = selected
      ? selected.value
      : 'gentle';

    const reduceMotion = reduceMotionInput.checked;

    // Switch colours immediately
    playPage.classList.toggle(
      'hs-colourful',
      visual === 'colourful'
    );

    // Allow soft transitions only when appropriate
    playPage.classList.toggle(
      'hs-soft-motion',
      !reduceMotion
    );

    // Remember settings without deleting other options
    window.heartSyncSession = {
      ...(window.heartSyncSession || {}),
      visual: visual,
      reduceMotion: reduceMotion
    };
  }

  // Update immediately when the visitor changes settings
  visualInputs.forEach(function (input) {
    input.addEventListener(
      'change',
      updateScreenAppearance
    );
  });

  reduceMotionInput.addEventListener(
    'change',
    updateScreenAppearance
  );

  // Apply the default settings
  updateScreenAppearance();
})();


/* ===== HeartSync Login Dialog ===== */
(function () {
  const openBtn = document.getElementById('open-login-btn');
  const dialog = document.getElementById('heartsync-login');
  const closeBtn = document.getElementById('login-close-btn');
  const guestBtn = document.getElementById('guest-play-btn');

  if (!openBtn || !dialog || !closeBtn || !guestBtn) {
    console.warn('HeartSync: Login elements are missing.');
    return;
  }

  let previousFocus = null;

  function openLogin() {
    previousFocus = document.activeElement;

    dialog.hidden = false;
    closeBtn.focus();
  }

  function closeLogin() {
    dialog.hidden = true;

    if (previousFocus && previousFocus.focus) {
      previousFocus.focus();
    }
  }

  // Open Login
  openBtn.addEventListener('click', openLogin);

  // Close Login
  closeBtn.addEventListener('click', closeLogin);

  // Close when clicking outside the white dialog
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) {
      closeLogin();
    }
  });

  // Escape key closes the dialog
  document.addEventListener('keydown', function (event) {
    if (!dialog.hidden && event.key === 'Escape') {
      closeLogin();
    }
  });

  // Keep keyboard focus within the dialog
  dialog.addEventListener('keydown', function (event) {
    if (event.key !== 'Tab') return;

    const focusable = Array.from(
      dialog.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled])'
      )
    ).filter(function (element) {
      return element.getClientRects().length > 0;
    });

    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey &&
               document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  // Guest Play: go directly to the Play page
  guestBtn.addEventListener('click', function () {
    dialog.hidden = true;

    // Use HeartSync's existing page navigation
    window.location.hash = 'play';

    const playPage = document.getElementById('play');

    if (playPage) {
      playPage.scrollIntoView();
    }
  });

})();


/* ===== HeartSync ESP32 BLE Drum Connection ===== */
(function () {
  const connectButton =
    document.getElementById('connection-connect-btn');

  const statusDisplay =
    document.getElementById('drum-connection-status');

  const hitDisplay =
    document.getElementById('drum-last-hit');

  if (!connectButton || !statusDisplay || !hitDisplay) {
    console.warn('HeartSync: Drum connection elements missing.');
    return;
  }

  const SERVICE_UUID =
    '4fafc201-1fb5-459e-8fcc-c5c9c331914b';

  const HIT_UUID =
    'beb5483e-36e1-4688-b7f5-ea07361b26a8';

  let drumDevice = null;
  let connecting = false;
  const decoder = new TextDecoder();


let currentStatusKey = 'connectionNotConnected';
let lastDrumHit = null;

function setStatus(statusKey) {
  currentStatusKey = statusKey;
  statusDisplay.textContent =
    window.heartSyncTranslate(statusKey);
}

window.heartSyncRefreshConnectionLanguage = function () {
  statusDisplay.textContent =
    window.heartSyncTranslate(currentStatusKey);

  connectButton.textContent = window.heartSyncTranslate(
    currentStatusKey === 'connectionConnected'
      ? 'connectionConnectedButton'
      : 'connectionConnect'
  );
hitDisplay.textContent =
  window.heartSyncTranslate('connectionLastHit').replace('—', lastDrumHit === null ? '—' : lastDrumHit);
};


  function onDrumDisconnected() {
    window.heartSyncSendDrumCommand = null;
    setStatus('connectionDisconnected');
    connectButton.textContent =
      window.heartSyncTranslate('connectionConnect');
  }

  function onDrumHit(event) {
    const value = event.target.value;

    const bytes = new Uint8Array(
      value.buffer,
      value.byteOffset,
      value.byteLength
    );

    const message = decoder.decode(bytes);

    if (!/^HIT:\d+$/.test(message)) {
      console.log('HeartSync BLE data:', message);
      return;
    }

lastDrumHit = message;
hitDisplay.textContent =
  window.heartSyncTranslate('connectionLastHit').replace('—', message);
    console.log('HeartSync received:', message);
    
    // 將實體鼓敲擊通知 Apple 遊戲
    window.dispatchEvent(
      new CustomEvent("heartsync:drum-hit")
    );

  }

  connectButton.addEventListener('click', async function () {
    if (connecting) return;

    if (!navigator.bluetooth) {
      setStatus('connectionUnsupported');
      return;
    }

    connecting = true;
    connectButton.disabled = true;
    setStatus('connectionConnecting');


    try {
      drumDevice = await navigator.bluetooth.requestDevice({
        filters: [{ name: 'HeartSync_Drum' }],
        optionalServices: [SERVICE_UUID]
      });

      drumDevice.addEventListener(
        'gattserverdisconnected',
        onDrumDisconnected
      );

      const server = await drumDevice.gatt.connect();
      const service =
        await server.getPrimaryService(SERVICE_UUID);

      const hitCharacteristic =
        await service.getCharacteristic(HIT_UUID);

      hitCharacteristic.addEventListener(
        'characteristicvaluechanged',
        onDrumHit
      );

      await hitCharacteristic.startNotifications();
      
     // ===== HeartSync 通用 BLE 指令 =====

let writeQueue = Promise.resolve();

const encoder = new TextEncoder();

const sendDrumCommand = (command) => {
  
  command =
    window.heartSyncColourCommand?.(command)
    || command;

  writeQueue = writeQueue.then(async () => {

    if (
      window.heartSyncSendDrumCommand !== sendDrumCommand ||
      !drumDevice?.gatt?.connected
    ) return;

    await hitCharacteristic.writeValueWithResponse(
      encoder.encode(command)
    );

  }).catch(error => {

    console.error(
      "HeartSync BLE command failed:",
      command,
      error
    );

  });

  return writeQueue;
};

window.heartSyncSendDrumCommand = sendDrumCommand;
      
window.heartSyncApplyDrumLight?.();

window.heartSyncResetPhysicalDrum = () =>
  sendDrumCommand("RESET");

      setStatus('connectionConnected');
      connectButton.textContent =
        window.heartSyncTranslate('connectionConnectedButton');


    } catch (error) {
      console.error('HeartSync BLE connection error:', error);

      setStatus('connectionFailed');

      connectButton.textContent =
        window.heartSyncTranslate('connectionConnect');


    } finally {
      connecting = false;
      connectButton.disabled = false;
    }
  });
})();
/* ===== End HeartSync ESP32 BLE Connection ===== */



/* HeartSync Learning World V3 - Visual Mode Images */
(() => {
  function updateLearningWorldImages() {
    const selectedMode =
      document.querySelector('input[name="visual-mode"]:checked')?.value
      || "gentle";

    document.querySelectorAll(
      "#learning-world-selection img[data-gentle-src][data-colourful-src]"
    ).forEach((img) => {
      img.src = selectedMode === "colourful"
        ? img.dataset.colourfulSrc
        : img.dataset.gentleSrc;
    });
  }

  document.querySelectorAll(
    'input[name="visual-mode"]'
  ).forEach((radio) => {
    radio.addEventListener("change", updateLearningWorldImages);
  });

  updateLearningWorldImages();
})();


/* ===== HeartSync Apple Learning Journey ===== */
(function () {
  const applePage = document.getElementById("apple-learning");
  const worldPage = document.getElementById(
    "learning-world-selection"
  );
  const fruitsBtn = document.getElementById("world-fruits-btn");

  if (!applePage || !worldPage || !fruitsBtn) return;

  const drum = document.getElementById("hs-apple-drum");
  
  // ===== Apple 網頁 LED 燈環 =====

const APPLE_LED_COUNT = 46;

// ===== HeartSync Word Rhythm Settings =====

const WORD_RHYTHMS = {
  apple: {
    word: "Apple",
    meaning: "蘋果",
    beats: 2,
    syllables: ["AP", "ple"],
    stressIndex: 0,
    musicLevel: 1
  },

  grape: {
    word: "Grape",
    meaning: "葡萄",
    beats: 1,
    syllables: ["GRAPE"],
    stressIndex: 0,
    musicLevel: 1
  },

banana: {
  word: "Banana",
  meaning: "香蕉",
  beats: 3,
  syllables: ["ba", "NA", "na"],
  stressIndex: 1,
  musicLevel: 1
},

peach: {
  word: "Peach",
  meaning: "桃",
  beats: 1,
  syllables: ["PEACH"],
  stressIndex: 0,
  musicLevel: 2,
  restBeats: 1
},

strawberry: {
  word: "Strawberry",
  meaning: "士多啤梨",
  beats: 3,
  syllables: ["STRAW", "ber", "ry"],
  stressIndex: 0,
  musicLevel: 2,
  restBeats: 1
},

pear: {
  word: "Pear",
  meaning: "梨",
  beats: 1,
  syllables: ["PEAR"],
  stressIndex: 0,
  musicLevel: 3,
  rhythmPattern: [1, 0.5, 0.5]
},

pineapple: {
  word: "Pineapple",
  meaning: "菠蘿",
  beats: 3,
  syllables: ["PINE", "ap", "ple"],
  stressIndex: 0,
  musicLevel: 3,
  rhythmPattern: [0.5, 0.5, 1]
},

watermelon: {
  word: "Watermelon",
  meaning: "西瓜",
  beats: 4,
  syllables: ["WA", "ter", "mel", "on"],
  stressIndex: 0,
  musicLevel: 3,
  rhythmPattern: [0.5, 0.5, 0.5, 0.5]
}
};

// 目前仍然教 Apple

let currentWord = "apple";

function getCurrentWordData() {
  return WORD_RHYTHMS[currentWord];
}

let musicMode = false;

function getCurrentPracticeData() {
  const d = getCurrentWordData();

  if (!musicMode || d.musicLevel !== 3) {
    return d;
  }

  return {
    ...d,
    syllables: d.rhythmPattern.map(
      beat => beat === 1 ? "♩" : "♪"
    ),
    stressIndex: -1
  };
}

function getCurrentTotalBeats() {
  return getCurrentPracticeData().syllables.length;
}

  const svgNS = "http://www.w3.org/2000/svg";

  const ledRing = document.createElementNS(svgNS, "svg");
  ledRing.setAttribute("viewBox", "0 0 300 300");
  ledRing.setAttribute("aria-hidden", "true");
  ledRing.classList.add("hs-apple-led-ring");

  const ledDots = [];

  for (let i = 0; i < APPLE_LED_COUNT; i++) {
    const angle =
      (i / APPLE_LED_COUNT) * Math.PI * 2 - Math.PI / 2;

    const dot = document.createElementNS(svgNS, "circle");

    dot.setAttribute("cx", 150 + 133 * Math.cos(angle));
    dot.setAttribute("cy", 150 + 133 * Math.sin(angle));
    dot.setAttribute("r", 4.7);

    ledRing.appendChild(dot);
    ledDots.push(dot);
  }

  drum.appendChild(ledRing);

  

  // ===== HeartSync 通用單字 LED 燈環 =====
  function updateWordLedRing(completedBeats, totalBeats) {

  const total = Math.max(1, totalBeats);

  const completed = Math.min(
    Math.max(completedBeats, 0),
    total
  );

  const numberToLight = Math.round(
    APPLE_LED_COUNT * completed / total
  );

  // 更新網頁 LED

  ledDots.forEach(function (dot, index) {

    dot.classList.toggle(
      "is-on",
      index < numberToLight
    );

  });

  // ===== 同步實體鼓燈光 =====

  if (visible()) {

  
const { brightness, mode: lightMode } =
  window.heartSyncReadDrumLight();

    window.heartSyncSendDrumCommand?.(
      `SYNC:${completed}:${total}:${brightness}:${lightMode}`
    );

  }
}
  // Apple 保留原本的呼叫方式
function updateAppleLedRing(totalBeats = getCurrentTotalBeats()) {
    updateWordLedRing(hits, totalBeats);
  }
  // ===== End 通用 LED 燈環 =====


 
  
  const ap = document.getElementById("hs-apple-ap");
  const ple = document.getElementById("hs-apple-ple");
  // ===== HeartSync 通用單字顯示 =====

function renderCurrentWord() {
  const data = getCurrentPracticeData();

  const container = applePage.querySelector(
    ".hs-apple-syllables"
  );

  container.replaceChildren();

  data.syllables.forEach((syllable, index) => {
    let span;

    if (currentWord === "apple") {
      span = index === 0 ? ap : ple;
    } else {
      span = document.createElement("span");

      span.style.background =
        index === data.stressIndex
          ? "#FFE0E5"
          : "#F8EBDD";

      span.style.color =
        index === data.stressIndex
          ? "#A94358"
          : "#70534B";
    }

    span.textContent = syllable;
    span.classList.remove("is-active");

    container.appendChild(span);
  });

  // 自動更新節奏知識卡
  const beatCard = applePage.querySelector(
    ".hs-apple-beat-pill"
  );

  const label = beatCard.querySelector(
    "[data-i18n]"
  );

  beatCard.replaceChildren(label);

  data.syllables.forEach((syllable, index) => {
    beatCard.append(
      index === 0 ? " " : " - "
    );

    if (index === data.stressIndex) {
      const strong = document.createElement("strong");
      strong.textContent = syllable;
      beatCard.appendChild(strong);
    } else {
      beatCard.append(syllable);
    }
  });
}

// ===== End 通用單字顯示 =====
  const progress = document.getElementById("hs-apple-progress");
  const star = document.getElementById("hs-apple-star");
  const english = document.getElementById(
    "hs-apple-english-line"
  );
  const rhythm = document.getElementById(
    "hs-apple-rhythm-line"
  );


let hits = 0;
let lightTimer;
let demoTimers = [];
  
const appleRhythmAudio = new Audio(
  "assets/audio/apple-pronunciation.mp3"
);

appleRhythmAudio.preload = "auto";


let appleAudioContext = null;

// 準備節拍聲音
function prepareAppleAudio() {
  if (window.heartSyncSession?.sound !== true) return;

  const AudioClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioClass) return;

  if (!appleAudioContext) {
    appleAudioContext = new AudioClass();
  }

  if (appleAudioContext.state === "suspended") {
    appleAudioContext.resume().catch(console.warn);
  }
}

// 播放輕柔節拍聲
function playAppleBeat(strong) {
  if (
    window.heartSyncSession?.sound !== true ||
    !appleAudioContext
  ) return;

  const ctx = appleAudioContext;
  const oscillator = ctx.createOscillator();
  const volume = ctx.createGain();
  const now = ctx.currentTime;

  oscillator.type = "sine";

 
oscillator.frequency.setValueAtTime(
  strong ? 260 : 580, now
);

oscillator.frequency.exponentialRampToValueAtTime(
  strong ? 150 : 420, now + 0.15
);


  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(
    strong ? 0.18 : 0.07,
    now + 0.01
  );
  volume.gain.exponentialRampToValueAtTime(
    0.0001,
    now + 0.17
  );

  oscillator.connect(volume);
  volume.connect(ctx.destination);

  oscillator.start(now);
oscillator.stop(now + 0.20);
}

// ===== HeartSync 通用學習流程 =====

// ===== HeartSync 八大學習世界 =====

const WORLD_COURSES = {
  fruits: {
    key: "worldFruits", icon: "🍎",
    words: ["apple", "grape", "banana", "peach", "strawberry", "pear", "pineapple", "watermelon"]
  },

  transport: {
    key: "worldTransport", icon: "🚂",
    entries: [
      ["Car", "汽車", "CAR", 0, "🚗"],
      ["Taxi", "的士", "TAX i", 0, "🚕"],
      ["Bicycle", "單車", "BI cy cle", 0, "🚲"],
      ["Bus", "巴士", "BUS", 0, "🚌"],
      ["Airplane", "飛機", "AIR plane", 0, "✈️"],
      ["Train", "火車", "TRAIN", 0, "🚆"],
      ["Boat", "船", "BOAT", 0, "⛵"],
      ["Helicopter", "直升機", "HEL i cop ter", 0, "🚁"]
    ]
  },

  animals: {
    key: "worldAnimals", icon: "🐰",
    entries: [
      ["Cat", "貓", "CAT", 0, "🐱"],
      ["Rabbit", "兔子", "RAB bit", 0, "🐰"],
      ["Elephant", "大象", "EL e phant", 0, "🐘"],
      ["Dog", "狗", "DOG", 0, "🐶"],
      ["Monkey", "猴子", "MON key", 0, "🐵"],
      ["Duck", "鴨", "DUCK", 0, "🦆"],
      ["Tiger", "老虎", "TI ger", 0, "🐯"],
      ["Butterfly", "蝴蝶", "BUT ter fly", 0, "🦋"]
    ]
  },

  colors: {
    key: "worldColors", icon: "🌈",
    entries: [
      ["Red", "紅色", "RED", 0, "#DF5959"],
      ["Yellow", "黃色", "YEL low", 0, "#F0CD55"],
      ["Purple", "紫色", "PUR ple", 0, "#A385C5"],
      ["Blue", "藍色", "BLUE", 0, "#5596DB"],
      ["Orange", "橙色", "OR ange", 0, "#EF9B48"],
      ["Green", "綠色", "GREEN", 0, "#6BA879"],
      ["Pink", "粉紅色", "PINK", 0, "#EBA0BB"],
      ["Brown", "啡色", "BROWN", 0, "#96674C"]
    ]
  },

  numbers: {
    key: "worldNumbers", icon: "🔢",
    entries: [
      ["One", "一", "ONE", 0, "1"],
      ["Two", "二", "TWO", 0, "2"],
      ["Three", "三", "THREE", 0, "3"],
      ["Four", "四", "FOUR", 0, "4"],
      ["Five", "五", "FIVE", 0, "5"],
      ["Six", "六", "SIX", 0, "6"],
      ["Seven", "七", "SEV en", 0, "7"],
      ["Eight", "八", "EIGHT", 0, "8"]
    ]
  },

  food: {
    key: "worldFood", icon: "🍞",
    entries: [
      ["Rice", "飯", "RICE", 0, "🍚"],
      ["Sandwich", "三文治", "SAND wich", 0, "🥪"],
      ["Noodles", "麵條", "NOO dles", 0, "🍜"],
      ["Bread", "麵包", "BREAD", 0, "🍞"],
      ["Pizza", "薄餅", "PIZ za", 0, "🍕"],
      ["Milk", "牛奶", "MILK", 0, "🥛"],
      ["Egg", "雞蛋", "EGG", 0, "🥚"],
      ["Soup", "湯", "SOUP", 0, "🥣"]
    ]
  },

  shapes: {
    key: "worldShapes", icon: "🔺",
    entries: [
      ["Square", "正方形", "SQUARE", 0, "■"],
      ["Circle", "圓形", "CIR cle", 0, "●"],
      ["Triangle", "三角形", "TRI an gle", 0, "▲"],
      ["Star", "星形", "STAR", 0, "★"],
      ["Heart", "心形", "HEART", 0, "♥"],
      ["Oval", "橢圓形", "O val", 0, "ellipse"],
      ["Diamond", "菱形", "DIA mond", 0, "◆"],
      ["Rectangle", "長方形", "REC tan gle", 0, "rectangle"]
    ]
  },

  family: {
    key: "worldFamily", icon: "🏡",
    entries: [
      ["Mother", "媽媽", "MOTH er", 0, "👩"],
      ["Father", "爸爸", "FATH er", 0, "👨"],
      ["Baby", "嬰兒", "BA by", 0, "👶"],
      ["Sister", "姊妹", "SIS ter", 0, "👧"],
      ["Brother", "兄弟", "BROTH er", 0, "👦"],
      ["Grandma", "祖母／外婆", "GRAND ma", 0, "👵"],
      ["Grandpa", "祖父／外公", "GRAND pa", 0, "👴"],
      ["Family", "家庭", "FAM i ly", 0, "👪"]
    ]
  }
};

// ===== 自動建立音樂課程 =====

const COURSE_PATTERNS = [
  [1, 0.5, 0.5],
  [0.5, 0.5, 1],
  [0.5, 0.5, 0.5, 0.5]
];

for (const [id, course] of Object.entries(WORLD_COURSES)) {
  if (!course.entries) continue;

  course.words = course.entries.map((entry, i) => {
    const [word, meaning, syllables, stressIndex, symbol] = entry;

    const key = id + "-" + word.toLowerCase();
    const parts = syllables.split(" ");

    const musicLevel = i < 3 ? 1 : i < 5 ? 2 : 3;

    WORD_RHYTHMS[key] = {
      word,
      meaning,
      syllables: parts,
      stressIndex,
      symbol,
      beats: parts.length,
      musicLevel,

      ...(musicLevel === 2
        ? { restBeats: 1 }
        : {}),

      ...(musicLevel === 3
        ? { rhythmPattern: COURSE_PATTERNS[i - 5] }
        : {})
    };

    return key;
  });
}

let currentWorld = "fruits";

let wordOrder = WORLD_COURSES.fruits.words;
// ===== HeartSync 自訂單詞課程資料 =====

function createCustomRhythm(data) {

  const word = String(data?.word ?? "").trim();

  if (
    !/^[A-Za-z]{1,60}$/.test(word) ||
    !Array.isArray(data?.syllables) ||
    !data.syllables.length
  ) return null;


  const syllables = data.syllables.map(part =>
    String(part).trim()
  );


  // ===== 確認音節拼寫 =====

  if (
    syllables.some(
      part => !/^[A-Za-z]+$/.test(part)
    ) ||
    syllables.join("").toLowerCase() !==
      word.toLowerCase()
  ) return null;


  // ===== 確認主要重音 =====

  const stressed = syllables.map((part, index) =>
    part === part.toUpperCase() ? index : -1
  ).filter(index => index !== -1);


  if (
    syllables.length > 1 &&
    stressed.length !== 1
  ) return null;


  if (syllables.length === 1) {

    syllables[0] = syllables[0].toUpperCase();

  }


  // ===== 生成共用課程資料 =====

  return {

    word,

    meaning: "",

    beats: syllables.length,

    syllables,

    stressIndex: syllables.length === 1
      ? 0
      : stressed[0],

    musicLevel: 1,

    custom: true

  };

}


// ===== 保留家長單一單詞試玩功能 =====

window.heartSyncRegisterCustomWord = function (data) {

  const rhythm = createCustomRhythm(data);

  if (!rhythm) return null;


  const key = "custom-preview";

  WORD_RHYTHMS[key] = rhythm;


  WORLD_COURSES.custom = {

    key: "parentCustomWorld",

    icon: "📚",

    words: [key]

  };


  return "custom";

};

// ===== End 自訂單詞課程資料 =====
const wordImage = document.getElementById("hs-apple-image");
const wordPrev = applePage.querySelector(".hs-step-prev");
const wordNext = applePage.querySelector(".hs-step-next");

const wordPanda = document.getElementById("hs-apple-paipai");
const wordXin = document.getElementById("hs-apple-xinxin");
const wordStar = document.getElementById("hs-apple-xingxing");

const mascotFolder = "assets/mascots/";

let appleDialogueState = "welcome";
let demoToken = 0;
let demoMode = "";
let demoBeat = -1;
let demoDone = "";
let poseTimers = [];

function appleText(key) {
  return window.heartSyncTranslate(key);
}

function appleStarText(key) {
  return appleText(key)
    .replace(/^(?:星星|Star)\s*[:：]\s*/i, "");
}

function zh() {
  return document.getElementById("language-select")
    ?.value === "zh";
}

function visible() {
  return !applePage.hidden &&
    !applePage.classList.contains("hs-memory-open") &&
    !document.getElementById("play").hidden;
}

function parts() {
  return applePage.querySelectorAll(
    ".hs-apple-syllables span"
  );
}

// ===== 通用語音 =====

function speakWord(text, lang = "en-US", onEnd) {
  if (!("speechSynthesis" in window)) return false;

  const voice = new SpeechSynthesisUtterance(text);

  voice.lang = lang;
  voice.rate = 0.85;

  if (onEnd) {
    voice.onend = voice.onerror = onEnd;
  }

  speechSynthesis.speak(voice);
  return true;
}

// ===== 通用角色動畫 =====

function pose(element, file) {
  element.src = mascotFolder + file;
}

function clearPoses() {
  poseTimers.forEach(clearTimeout);
  poseTimers = [];
}

function reduced() {
  return applePage.classList.contains("hs-apple-reduced") ||
    window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    )?.matches;
}

function actualPoses(animate = false) {
  clearPoses();

  const done = hits >= getCurrentTotalBeats();

  pose(
    wordXin,
    done
      ? "XinXin_04_finish.png"
      : "XinXin_01_ready.png"
  );

  pose(
    wordPanda,
    !hits
      ? "01_ready.png"
      : done && (!animate || reduced())
        ? "04_finish.png"
        : hits % 2
          ? "02_left_tap_AP.png"
          : "03_right_tap_ple.png"
  );

  pose(
    wordStar,
    !hits
      ? "xingxing01_ready.png"
      : done
        ? animate && !reduced()
          ? "xingxing03_cheer.png"
          : "xingxing04_finish.png"
        : "xingxing02_encourage.png"
  );

  if (done && animate && !reduced()) {
    poseTimers.push(setTimeout(() => {
      pose(wordPanda, "04_finish.png");
    }, 800));

    poseTimers.push(setTimeout(() => {
      pose(wordStar, "xingxing04_finish.png");
    }, 1800));
  }
}

// ===== 停止節奏示範 =====
// ===== HeartSync 單字發音同步時間 =====

const WORD_VOICE_CUES = {
  // Fruits
  grape: [0.15],
  banana: [0.12, 0.25, 0.45],
  peach: [0.16],
  strawberry: [0.29, 0.51, 0.64],
  pear: [0.16],
  pineapple: [0.15, 0.38, 0.60],
  watermelon: [0.18, 0.32, 0.47, 0.64],

  // Transport
  "transport-car": [0.20],
  "transport-taxi": [0.17, 0.46],
  "transport-bicycle": [0.12, 0.42, 0.57],
  "transport-bus": [0.13],
  "transport-airplane": [0.11, 0.44],
  "transport-train": [0.20],
  "transport-boat": [0.13],
  "transport-helicopter": [0.15, 0.32, 0.50, 0.83],

  // Animals
  "animals-cat": [0.19],
  "animals-rabbit": [0.15, 0.38],
  "animals-elephant": [0.11, 0.31, 0.50],
  "animals-dog": [0.12],
  "animals-monkey": [0.16, 0.43],
  "animals-duck": [0.12],
  "animals-tiger": [0.16, 0.40],
  "animals-butterfly": [0.12, 0.26, 0.49],

  // Colors
  "colors-red": [0.15],
  "colors-yellow": [0.15, 0.33],
  "colors-purple": [0.15, 0.37],
  "colors-blue": [0.16],
  "colors-orange": [0.11, 0.31],
  "colors-green": [0.16],
  "colors-pink": [0.16],
  "colors-brown": [0.19],

  // Numbers
  "numbers-one": [0.17],
  "numbers-two": [0.19],
  "numbers-three": [0.19],
  "numbers-four": [0.22],
  "numbers-five": [0.22],
  "numbers-six": [0.24],
  "numbers-seven": [0.22, 0.38],
  "numbers-eight": [0.11],

  // Food
  "food-rice": [0.15],
  "food-sandwich": [0.23, 0.56],
  "food-noodles": [0.15, 0.32],
  "food-bread": [0.17],
  "food-pizza": [0.16, 0.45],
  "food-milk": [0.16],
  "food-egg": [0.10],
  "food-soup": [0.23],

  // Shapes
  "shapes-square": [0.33],
  "shapes-circle": [0.23, 0.46],
  "shapes-triangle": [0.17, 0.36, 0.61],
  "shapes-star": [0.31],
  "shapes-heart": [0.15],
  "shapes-oval": [0.11, 0.31],
  "shapes-diamond": [0.12, 0.36],
  "shapes-rectangle": [0.14, 0.39, 0.63],

  // Family
  "family-mother": [0.16, 0.32],
  "family-father": [0.21, 0.43],
  "family-baby": [0.13, 0.35],
  "family-sister": [0.23, 0.49],
  "family-brother": [0.15, 0.33],
  "family-grandma": [0.13, 0.43],
  "family-grandpa": [0.15, 0.47],
  "family-family": [0.22, 0.43, 0.58]
};

const wordRhythmAudio = new Audio();

wordRhythmAudio.preload = "auto";
function stopAppleDemo() {
  demoToken++;
    wordRhythmAudio.onended = null;
  wordRhythmAudio.onerror = null;
  wordRhythmAudio.pause();

  if (wordRhythmAudio.readyState > 0) {
    wordRhythmAudio.currentTime = 0;
  }

  demoMode = demoDone = "";
  demoBeat = -1;

  appleRhythmAudio.onended = null;
  appleRhythmAudio.pause();
  appleRhythmAudio.currentTime = 0;

  demoTimers.forEach(clearTimeout);
  demoTimers = [];

  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }

  parts().forEach((span, i) => {
    span.classList.toggle("is-active", i < hits);
  });
}

// ===== 通用中英文角色對白 =====
function quarterRestSVG(size = 32) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg"
         width="${size * 0.42}"
         height="${size}"
         viewBox="0 0 15 36"
         style="vertical-align:middle;"
         aria-hidden="true">
      <path fill="currentColor"
        d="M6.07 2 12.85 10.26
        Q10.73 12.77 9.59 14.59
        Q8.44 16.41 8.44 18.28
        Q8.44 19.84 9.46 21.56
        Q10.48 23.28 12.68 25.9
        L12 26.84
        Q10.14 25.65 8.53 25.65
        Q6.15 25.65 6.15 28.32
        Q6.15 31 8.27 33.19
        L7.72 34
        Q2 30 2 26.37
        Q2 22.85 5.9 22.85
        Q7.17 22.85 9.21 23.83
        L2.68 15.05
        Q6.96 11.28 6.96 8.02
        Q6.96 5.43 4.25 2Z"/>
    </svg>`;
}
  function refreshMusicLevel() {
  const d = getCurrentWordData();

  const level = applePage.querySelector(
    ".hs-apple-level"
  );

  const icon = applePage.querySelector(
    ".hs-apple-note-icon"
  );

  const title = applePage.querySelector(
    '[data-i18n="appleQuarterNote"]'
  );

  const duration = applePage.querySelector(
    '[data-i18n="appleOneBeat"]'
  );

if (d.musicLevel === 3) {

  level.textContent = zh()
    ? "第 3 關 · 創造節奏"
    : "Level 3 · Create a Rhythm";

  icon.textContent = musicMode ? "♪" : "♩";

  title.textContent = musicMode
    ? zh()
      ? "四分及八分音符"
      : "Quarter & Eighth Notes"
    : appleText("appleQuarterNote");

  duration.textContent = musicMode
    ? "♩ = 1 · ♪ = ½"
    : appleText("appleOneBeat");

} else if (d.musicLevel === 2) {

    level.textContent = zh()
      ? "第 2 關 · 感受停頓"
      : "Level 2 · Feel the Pause";

  icon.innerHTML = quarterRestSVG(34);

    title.textContent = zh()
      ? "四分休止符"
      : "Quarter Rest";

    duration.textContent = zh()
      ? "（停一拍）"
      : "(1 beat of silence)";

  } else {

    level.textContent = appleText("appleLevel");
    icon.textContent = "♩";
    title.textContent = appleText("appleQuarterNote");
    duration.textContent = appleText("appleOneBeat");

  }
}
function refreshAppleText() {
  refreshMusicLevel();

  const d = getCurrentPracticeData();
  const n = getCurrentTotalBeats();

  const done = hits >= n;
  const isApple = currentWord === "apple";
  const reading = appleDialogueState === "listen";
  const list = d.syllables.join(" · ");

  english.textContent = isApple
    ? appleText(
        reading || hits && !done
          ? "appleEnglishBreakdown"
          : "appleXinIntro"
      )
    : zh()
      ? `${d.word}（${d.meaning}）有 ${n} 個音節：${list}。` +
        (n > 1
          ? `${d.syllables[d.stressIndex]} 讀得較重。`
          : "")
      : `${d.word} has ${n} ${n === 1 ? "syllable" : "syllables"}: ${list}.` +
        (n > 1
          ? ` ${d.syllables[d.stressIndex]} is stressed.`
          : "");

  rhythm.textContent = isApple
    ? appleText(
        done
          ? "appleRhythmDone"
          : hits
            ? "appleRhythmFirst"
            : "applePaipaiIntro"
      )
    : done
      ? zh()
        ? `你敲完 ${n} 拍了！`
        : `You played ${n} ${n === 1 ? "beat" : "beats"}!`
      : hits
        ? zh()
          ? `下一拍是 ${d.syllables[hits]}。`
          : `Next is ${d.syllables[hits]}.`
        : zh()
          ? `♩ 四分音符代表一拍！先看我敲 ${n} 拍！`
          : `♩ A quarter note is one beat! Watch me play ${n} ${n === 1 ? "beat" : "beats"}!`;

  star.textContent = appleStarText(
    reading
      ? "appleStarListen"
      : done
        ? "appleStarDone"
        : hits
          ? "appleStarFirst"
          : "appleStarIntro"
  );

  progress.textContent = isApple
    ? appleText(
        done
          ? "appleProgressDone"
          : hits
            ? "appleProgressFirst"
            : "appleProgressStart"
      )
    : done
      ? zh()
        ? `${d.word} 練習完成！`
        : `${d.word} practice completed!`
      : hits
        ? zh()
          ? `第 ${hits} 拍：${d.syllables[hits - 1]}`
          : `Beat ${hits}: ${d.syllables[hits - 1]}`
        : appleText("appleProgressStart");

  if (demoMode) {
    progress.textContent = demoBeat < 0
      ? zh()
        ? "準備節奏示範..."
        : "Get ready for the rhythm demo..."
      : isApple
        ? appleText(
            demoBeat === 0
              ? "appleWatchBeatAP"
              : "appleWatchBeatPle"
          )
        : zh()
          ? `第 ${demoBeat + 1} 拍：${d.syllables[demoBeat]}`
          : `Beat ${demoBeat + 1}: ${d.syllables[demoBeat]}`;

  } else if (demoDone && !hits) {
    progress.textContent = isApple
      ? appleText(
          demoDone === "drum"
            ? "appleWatchDrumDone"
            : "appleWatchVoiceDone"
        )
      : zh()
        ? `示範完成！按照自己的速度敲 ${n} 下吧。`
        : `Demo complete! Try ${n} ${n === 1 ? "tap" : "taps"} at your own pace.`;
  }

  // ===== 休止符教學提示 =====

const restCard = applePage.querySelector(
  ".hs-word-rest"
);

const restButton = document.getElementById(
  "hs-apple-note-audio"
);

if (restButton) {
  restButton.textContent = d.restBeats
    ? zh()
      ? "🔊 聽休止符介紹"
      : "🔊 Hear the Rest"
    : zh()
      ? "🔊 聽音符介紹"
      : "🔊 Hear the Note";
}

if (d.restBeats) {
  const resting =
    !!demoMode && demoBeat === n;

  if (restCard) {
    restCard.querySelector(
      ".hs-word-rest-label"
    ).textContent = zh() ? "休止" : "Rest";

    restCard.classList.toggle(
      "is-active", resting
    );
  }

  if (resting) {

    progress.textContent = zh()
      ? "安靜一拍，不用敲鼓。"
      : "Rest for one beat. No tapping.";

    rhythm.textContent = zh()
      ? "休止符代表音樂中的停頓。"
      : "A rest is a moment of silence.";

    star.textContent = zh()
      ? "享受這安靜的一拍吧！"
      : "Enjoy this quiet moment!";

  } else if (demoMode === "practice-rest") {

    rhythm.textContent = zh()
      ? "接下來安靜一拍吧！"
      : "Now enjoy one quiet beat!";

  } else if (demoMode || hits === 0) {

    rhythm.textContent = zh()
      ? `先敲 ${n} 下，再安靜一拍！`
      : `Tap ${n} ${n === 1 ? "time" : "times"}, then rest for one beat!`;

  } else if (done) {

    rhythm.textContent = zh()
      ? "做得好！停頓也是音樂的一部分。"
      : "Well done! Silence is part of music too!";
  }
}
  // ===== Level 3 音樂挑戰 =====

const musicSwitch = document.getElementById(
  "hs-music-mode"
);

if (musicSwitch) {
  musicSwitch.style.display =
    d.musicLevel === 3 ? "block" : "none";

  musicSwitch.textContent = musicMode
    ? zh() ? "返回單字練習" : "Back to Word"
    : zh() ? "♪ 音樂挑戰" : "♪ Music Challenge";
}

if (d.musicLevel === 3 && musicMode) {
  const original = getCurrentWordData();

  english.textContent = zh()
    ? `${original.word} 的音節：${original.syllables.join(" · ")}。`
    : `${original.word}: ${original.syllables.join(" · ")}.`;

  rhythm.textContent = done && !demoMode
    ? zh()
      ? "你完成音樂挑戰了！"
      : "You completed the music challenge!"
    : zh()
      ? "四分音符一拍，八分音符半拍！"
      : "A quarter note gets one beat. An eighth note gets half a beat!";

  if (demoMode && demoBeat >= 0) {
    progress.textContent = zh()
      ? `第 ${demoBeat + 1} 個音符：${d.syllables[demoBeat]}`
      : `Note ${demoBeat + 1}: ${d.syllables[demoBeat]}`;

  } else if (done && !demoMode) {
    progress.textContent = zh()
      ? "音樂挑戰完成！"
      : "Music challenge completed!";

  } else if (hits && !demoMode) {
    progress.textContent =
      `${hits} / ${n}`;
  }

  if (restButton) {
    restButton.textContent = zh()
      ? "🔊 聽音符介紹"
      : "🔊 Hear the Notes";
  }
}
const course = WORLD_COURSES[currentWorld];

// ===== 自動判斷自訂課程返回位置 =====

const customReturnKey =

  document.getElementById(
    "hs-parent-library-panel"
  )?.hidden === false

    ? "parentReturnToLibrary"

    : "parentReturnToEditor";


document.getElementById("apple-back").textContent =

  currentWorld === "custom"

    ? appleText(customReturnKey)

    : course.icon + " " + appleText(course.key);


const mapButton = applePage.querySelector(
  '[data-i18n="appleMap"]'
);

if (mapButton) {

  mapButton.textContent =
    currentWorld === "custom"
      ? appleText(customReturnKey)
      : appleText("appleMap");

}

if (
  currentWorld !== "fruits" &&
  !hits && !reading && !demoMode
) {
  star.textContent = zh()
    ? "慢慢來，按照自己的速度學習。"
    : "Take your time and learn at your own pace.";
}

  // ===== HeartSync 自訂單詞角色對白 =====

if (d.custom) {

  // ===== 心心：英文音節及主要重音 =====

  english.textContent = zh()

    ? `${d.word} 有 ${n} 個音節：${list}。` +
      (n > 1
        ? `${d.syllables[d.stressIndex]} 讀得較重。`
        : "")

    : `${d.word} has ${n} ${n === 1 ? "syllable" : "syllables"}: ${list}.` +
      (n > 1
        ? ` ${d.syllables[d.stressIndex]} is stressed.`
        : "");


  // ===== 星星：陪伴式學習鼓勵 =====

  if (demoMode) {

    star.textContent = zh()
      ? "一起看看拍拍怎樣演奏這個單詞吧！"
      : "Let's watch Paipai play the rhythm!";

  } else if (done) {

    star.textContent = zh()
      ? `你完成了 ${d.word} 的節奏練習！每一步都值得欣賞。`
      : `You played the rhythm of ${d.word}! Every little step matters.`;

  } else if (demoDone) {

    star.textContent = zh()
      ? "現在輪到你了，按照自己的速度慢慢敲吧！"
      : "It's your turn now. Play at your own pace!";

  } else if (reading) {

    star.textContent = zh()
      ? "你可以多聽幾次，不用着急。"
      : "Listen as many times as you like. There is no rush.";

  } else if (hits > 0) {

    star.textContent = zh()
      ? "很好呀！準備好時，再敲下一拍。"
      : "Lovely! Tap the next beat when you are ready.";

  } else {

    star.textContent = zh()
      ? "慢慢來，每一拍都是成長的一小步！"
      : "Take your time. Every beat is a little step forward!";

  }

}

// ===== End 自訂單詞角色對白 =====
const label = applePage.querySelector(
  '[data-i18n="appleVoiceDrum"]'
);

const voiceRadio = applePage.querySelector(
  'input[name="hs-apple-sound"][value="both"]'
);

// ===== 自訂單詞發音及節奏模式 =====

const canSync =
  currentWord === "apple" ||
  !!WORD_VOICE_CUES[currentWord];

const canSpeakThenDrum =
  d.custom &&
  "speechSynthesis" in window &&
  "SpeechSynthesisUtterance" in window;

const canVoice =
  canSync || canSpeakThenDrum;


voiceRadio.disabled = !canVoice;


if (!canVoice && voiceRadio.checked) {

  applePage.querySelector(
    'input[name="hs-apple-sound"][value="drum"]'
  ).checked = true;

}


// ===== 自動更新模式名稱 =====

if (d.custom) {

  label.textContent = canSpeakThenDrum

    ? zh()
      ? "🔊 先發音 → 再敲鼓"
      : "🔊 Voice → Drum"

    : zh()
      ? "此裝置不支援英文語音"
      : "Voice unavailable";

} else {

  label.textContent = canSync

    ? appleText("appleVoiceDrum").replace(
        "🍎",
        ({ grape: "🍇", banana: "🍌" })[currentWord]
          || course.icon
      )

    : zh()
      ? "發音＋鼓聲（準備中）"
      : "Voice + Drum (Soon)";

}

// ===== End 自訂單詞發音及節奏模式 =====
}

// ===== 通用水果圖片 =====

function coursePicture(d, review = false) {
  if (d.picture) return d.picture;
  // ===== HeartSync 自訂單詞文字學習卡 =====

if (d.custom) {

  const colourful =
    window.heartSyncSession?.visual === "colourful";

  const background = colourful
    ? "#FFE4D6"
    : "#FFF8EF";

  const accent = colourful
    ? "#B85B78"
    : "#A4677C";

  const word = String(d.word ?? "");

  const lines = word.match(/.{1,16}/g) || [""];

  const longest = Math.max(
    1,
    ...lines.map(line => line.length)
  );

  const fontSize = Math.min(
    48,
    Math.floor(280 / longest)
  );

  const lineHeight = fontSize * 1.3;

  const wordLabels = lines.map((line, index) => {

    const y = 185 +
      (index - (lines.length - 1) / 2) *
      lineHeight;

    return `
      <text x="180" y="${y}"
        text-anchor="middle"
        font-size="${fontSize}"
        font-weight="bold"
        fill="#633F4E">
        ${line}
      </text>`;

  }).join("");


  const svg = `

    <svg xmlns="http://www.w3.org/2000/svg"
         viewBox="0 0 360 300"
         font-family="Arial, sans-serif">

      <rect width="360"
            height="300"
            rx="28"
            fill="${background}"/>

      <rect x="12"
            y="12"
            width="336"
            height="276"
            rx="22"
            fill="none"
            stroke="${accent}"
            stroke-opacity="0.2"
            stroke-width="2"/>

      <g transform="translate(130 38)">

        <path
          d="M50 18
             Q30 3 8 13
             L8 48
             Q30 39 50 54
             Q70 39 92 48
             L92 13
             Q70 3 50 18Z"
          fill="#FFFFFF"
          stroke="${accent}"
          stroke-width="2.5"
          stroke-linejoin="round"/>

        <path
          d="M50 18 V54
             M17 23 Q31 18 41 26
             M17 31 Q31 26 41 34
             M59 26 Q69 18 83 23
             M59 34 Q69 26 83 31"
          fill="none"
          stroke="${accent}"
          stroke-width="2"
          stroke-linecap="round"/>

      </g>

      ${wordLabels}

      <text x="180"
            y="266"
            text-anchor="middle"
            font-size="13"
            letter-spacing="3"
            fill="${accent}">
        HEARTSYNC
      </text>

    </svg>`;

  return "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(svg);

}

// ===== End 自訂單詞文字學習卡 =====

  // ===== HeartSync 自訂單詞文字學習卡 =====

if (d.custom) {

  const colourful =
    window.heartSyncSession?.visual === "colourful";

  const background = colourful
    ? "#FFE4D6"
    : "#FFF8EF";

  const accent = colourful
    ? "#B85B78"
    : "#A4677C";

  const word = String(d.word ?? "");

  const lines = word.match(/.{1,16}/g) || [""];

  const longest = Math.max(
    1,
    ...lines.map(line => line.length)
  );

  const fontSize = Math.min(
    48,
    Math.floor(280 / longest)
  );

  const lineHeight = fontSize * 1.3;

  const wordLabels = lines.map((line, index) => {

    const y = 185 +
      (index - (lines.length - 1) / 2) *
      lineHeight;

    return `
      <text x="180" y="${y}"
        text-anchor="middle"
        font-size="${fontSize}"
        font-weight="bold"
        fill="#633F4E">
        ${line}
      </text>`;

  }).join("");


  const svg = `

    <svg xmlns="http://www.w3.org/2000/svg"
         viewBox="0 0 360 300"
         font-family="Arial, sans-serif">

      <rect width="360"
            height="300"
            rx="28"
            fill="${background}"/>

      <rect x="12"
            y="12"
            width="336"
            height="276"
            rx="22"
            fill="none"
            stroke="${accent}"
            stroke-opacity="0.2"
            stroke-width="2"/>

      <g transform="translate(130 38)">

        <path
          d="M50 18
             Q30 3 8 13
             L8 48
             Q30 39 50 54
             Q70 39 92 48
             L92 13
             Q70 3 50 18Z"
          fill="#FFFFFF"
          stroke="${accent}"
          stroke-width="2.5"
          stroke-linejoin="round"/>

        <path
          d="M50 18 V54
             M17 23 Q31 18 41 26
             M17 31 Q31 26 41 34
             M59 26 Q69 18 83 23
             M59 34 Q69 26 83 31"
          fill="none"
          stroke="${accent}"
          stroke-width="2"
          stroke-linecap="round"/>

      </g>

      ${wordLabels}

      <text x="180"
            y="266"
            text-anchor="middle"
            font-size="13"
            letter-spacing="3"
            fill="${accent}">
        HEARTSYNC
      </text>

    </svg>`;

  return "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(svg);

}

// ===== End 自訂單詞文字學習卡 =====
  // ===== 正式雙模式學習圖片 =====

  if (d.symbol && !review) {
    const visual =
      window.heartSyncSession?.visual === "colourful"
        ? "colourful"
        : "gentle";

   
    const word = d.word.toLowerCase();

    const transportWords = [
      "car",
      "taxi",
      "bus",
      "boat",
      "train",
      "helicopter"
    ];

    const folder = transportWords.includes(word)
      ? "assets/HeartSync_Missing_12_Transport/"
      : "assets/";

    return folder + word + "-" + visual + ".jpg";
  }

  if (!d.symbol) return d.word + ".jpg";

  let art;

  if (d.symbol.startsWith("#")) {

    art = `<circle cx="160" cy="135" r="88"
      fill="${d.symbol}"/>`;

  } else if (d.symbol === "ellipse") {

    art = `<ellipse cx="160" cy="135"
      rx="105" ry="65" fill="#78A99A"/>`;

  } else if (d.symbol === "rectangle") {

    art = `<rect x="55" y="75"
      width="210" height="120" fill="#78A99A"/>`;

  } else {

    art = `<text x="160" y="180"
      text-anchor="middle" font-size="120"
      fill="#78A99A">${d.symbol}</text>`;
  }

  const labels = review ? "" : `
    <text x="160" y="265"
      text-anchor="middle" font-size="36"
      font-weight="bold" fill="#795449">
      ${d.word}
    </text>

    <text x="160" y="305"
      text-anchor="middle" font-size="23"
      fill="#795449">
      ${d.meaning}
    </text>`;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 320 ${review ? 280 : 340}"
      font-family="Apple Color Emoji, Segoe UI Emoji, sans-serif">

      <rect width="320" height="340"
        rx="24" fill="#FFF8EF"/>

      ${art}
      ${labels}

    </svg>`;

  return "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(svg);
}
function renderWordPicture() {
  const d = getCurrentWordData();

  const visual =
    window.heartSyncSession?.visual || "gentle";

  if (currentWord === "apple") {

    wordImage.src = visual === "colourful"
      ? wordImage.dataset.colourfulSrc
      : wordImage.dataset.gentleSrc;

  } else {

    wordImage.src = coursePicture(d);

  }

  wordImage.alt = d.word + " " + d.meaning;
}
function resetApple() {
  stopAppleDemo();

  hits = 0;
  appleDialogueState = "welcome";

  clearTimeout(lightTimer);
  drum.classList.remove("is-hit");

  renderCurrentWord();
if (getCurrentWordData().restBeats) {
  const rest = document.createElement("div");

  rest.className = "hs-word-rest";

  rest.innerHTML =
    quarterRestSVG(26) +
    '<b class="hs-word-rest-label"></b>';

  applePage.querySelector(
    ".hs-apple-syllables"
  ).appendChild(rest);
}

  const row = applePage.querySelector(
    ".hs-apple-syllables"
  );

  row.style.removeProperty("gap");

  if (currentWord !== "apple") {
    row.style.setProperty("gap", "10px", "important");

    parts().forEach(s => {
      s.style.setProperty(
        "min-width", "62px", "important"
      );
      s.style.setProperty(
        "padding", "6px 10px", "important"
      );
      s.style.setProperty(
        "font-size", "25px", "important"
      );
    });
  }

  renderWordPicture();
  updateAppleLedRing();
  actualPoses();
  refreshAppleText();

// ===== 自動調整課程進度 =====

const i = wordOrder.indexOf(currentWord);

const totalWords = wordOrder.length;

const dotContainer = applePage.querySelector(
  ".hs-apple-dots"
);

const positionLabel = applePage.querySelector(
  ".hs-apple-progress-track strong"
);


// ===== 大量單詞使用精簡進度條 =====

const compactProgress =

  currentWorld === "mywords" &&

  totalWords > 8;


dotContainer.classList.toggle(

  "hs-word-position-bar",

  compactProgress

);


if (compactProgress) {

  dotContainer.replaceChildren();


  const percentage =

    ((i + 1) / totalWords) * 100;


  dotContainer.style.setProperty(

    "--hs-word-position",

    `${percentage}%`

  );


} else {


  // ===== 保留原有圓點進度 =====

  dotContainer.style.removeProperty(
    "--hs-word-position"
  );


  if (
    dotContainer.children.length !== totalWords
  ) {

    dotContainer.replaceChildren();

    wordOrder.forEach(() => {

      const dot = document.createElement("span");

      dotContainer.appendChild(dot);

    });

  }


  const dots =
    dotContainer.querySelectorAll("span");


  dots.forEach((dot, j) => {

    dot.classList.toggle("is-current", i === j);

  });

}


// ===== 更新目前學習位置 =====

positionLabel.textContent =
  `${i + 1} / ${totalWords}`;


// ===== 上一個及下一個 =====

wordPrev.disabled = i === 0;


// ===== My Words 最後一個單詞 =====

const isMyWordsLast =

  currentWorld === "mywords" &&

  i === totalWords - 1;


const nextKey = isMyWordsLast

  ? "worldMyWordsFinish"

  : "appleNext";


wordNext.dataset.i18n = nextKey;

wordNext.textContent = appleText(nextKey);


wordNext.disabled =

  currentWorld === "custom" &&

  i === totalWords - 1;


wordPrev.title = wordNext.title = "";
}

function changeWord(step) {

  const i = wordOrder.indexOf(currentWord) + step;

  if (!wordOrder[i]) return;

  currentWord = wordOrder[i];

  musicMode = false;

  resetApple();
}

// ===== 通用敲鼓 =====

function tapApple() {
  if (!visible() || hits >= getCurrentTotalBeats()) {
    return;
  }

  stopAppleDemo();


  hits++;

  if (
    hits === getCurrentTotalBeats() &&
    currentWorld !== "custom"
  ) {

    journeyPracticed.add(currentWord);
    window.heartSyncRecordPractice?.(
      getCurrentWordData().word,
      currentWorld,
      musicMode ? "music" : "word"
    );

  }

  updateAppleLedRing();

  parts().forEach((s, i) => {
    s.classList.toggle("is-active", i < hits);
  });

  clearTimeout(lightTimer);
  drum.classList.remove("is-hit");

  if (!reduced()) {
    void drum.offsetWidth;

    drum.classList.add("is-hit");

    lightTimer = setTimeout(() => {
      drum.classList.remove("is-hit");
    }, 400);
  }

  appleDialogueState =
    hits >= getCurrentTotalBeats()
      ? "done"
      : "first";

if (
  getCurrentWordData().restBeats &&
  hits === getCurrentTotalBeats()
) {
  clearPoses();

  demoMode = "practice-rest";
  demoBeat = hits - 1;

  const token = demoToken;

  pose(
    wordPanda,
    hits % 2
      ? "02_left_tap_AP.png"
      : "03_right_tap_ple.png"
  );

  refreshAppleText();

  demoTimers.push(setTimeout(() => {
    if (token === demoToken && visible()) {
      showRestBeat();
    }
  }, 800));

  demoTimers.push(setTimeout(() => {
    if (token === demoToken && visible()) {
      stopAppleDemo();
      refreshAppleText();
      actualPoses(true);
    }
  }, 1600));

  return;
}

refreshAppleText();
actualPoses(true);
}

// ===== 通用 Watch Rhythm =====

function finishDemo(mode) {
  stopAppleDemo();

  demoDone = mode;

  actualPoses();
  refreshAppleText();
}

function showDemoBeat(i) {
  demoBeat = i;

  parts().forEach((s, j) => {
    s.classList.toggle("is-active", i === j);
  });

  pose(
    wordPanda,
    i % 2
      ? "03_right_tap_ple.png"
      : "02_left_tap_AP.png"
  );

  pose(
    wordStar,
    i % 2
      ? "xingxing03_cheer.png"
      : "xingxing02_encourage.png"
  );

  playAppleBeat(
  i === getCurrentPracticeData().stressIndex
  );

  refreshAppleText();
}
function showRestBeat() {
  demoBeat = getCurrentTotalBeats();

  if (demoMode !== "practice-rest") {
    parts().forEach(s => {
      s.classList.remove("is-active");
    });
  }

  pose(wordPanda, "01_ready.png");
  pose(wordStar, "xingxing02_encourage.png");

  refreshAppleText();
}
function watchCurrentWord() {
  if (!visible()) return;

  stopAppleDemo();
  actualPoses();
  prepareAppleAudio();

  const mode = applePage.querySelector(
    'input[name="hs-apple-sound"]:checked'
  )?.value || "drum";

  demoMode = mode;

  const token = demoToken;

  parts().forEach(s => {
    s.classList.remove("is-active");
  });

  refreshAppleText();

  const valid = () =>
    token === demoToken && visible();

  let started = false;

 function spacedBeats() {
  if (started || !valid()) return;

  started = true;

  const d = getCurrentPracticeData();

  const pattern = musicMode
    ? d.rhythmPattern
    : d.syllables.map(() => 1);

  let delay = 100;

  pattern.forEach((duration, i) => {
    demoTimers.push(setTimeout(() => {
      if (valid()) showDemoBeat(i);
    }, delay));

    delay += duration * 800;
  });

  if (d.restBeats) {
    demoTimers.push(setTimeout(() => {
      if (valid()) showRestBeat();
    }, delay));

    delay += d.restBeats * 800;
  }

  demoTimers.push(setTimeout(() => {
    if (valid()) finishDemo(mode);
  }, delay + (musicMode || d.restBeats ? 0 : 200)));
}

  if (
    mode === "drum" ||
    window.heartSyncSession?.sound !== true
  ) {
    spacedBeats();

  } else if (currentWord === "apple") {

    // 保留原本 Apple MP3 的時間
    function sync() {
      if (!valid() || appleRhythmAudio.paused) {
        return;
      }

      const t = appleRhythmAudio.currentTime;

      if (t >= 0.10 && demoBeat < 0) {
        showDemoBeat(0);
      }

      if (t >= 0.32 && demoBeat < 1) {
        showDemoBeat(1);
      }

      if (t >= 0.63) {
        parts().forEach(s => {
          s.classList.remove("is-active");
        });
      }

      requestAnimationFrame(sync);
    }

    appleRhythmAudio.onended = () => {
      if (valid()) finishDemo(mode);
    };

    appleRhythmAudio.play()
      .then(sync)
      .catch(() => {
        if (valid()) {
          stopAppleDemo();
          actualPoses();
          refreshAppleText();

          progress.textContent =
            appleText("appleAudioError");
        }
      });

  } else if (!musicMode && WORD_VOICE_CUES[currentWord]) {

    // 其他水果：發音與鼓聲同步
    const d = getCurrentWordData();
    const cues = WORD_VOICE_CUES[currentWord];
    const audio = wordRhythmAudio;

    let nextBeat = 0;
    let finished = false;

    function fail() {
      if (!valid() || finished) return;

      finished = true;

      stopAppleDemo();
      actualPoses();
      refreshAppleText();

      progress.textContent =
        appleText("appleAudioError");
    }

    function syncVoiceAndDrum() {
      if (!valid() || finished || audio.paused) return;

      while (
        nextBeat < cues.length &&
        audio.currentTime >= cues[nextBeat]
      ) {
        showDemoBeat(nextBeat);
        nextBeat++;
      }

      requestAnimationFrame(syncVoiceAndDrum);
    }

audio.src = (currentWorld === "fruits"
  ? "assets/audio/HeartSync_Synced_Fruit_Audio/"
  : "assets/audio/HeartSync_56_Synced_WAV/") +
  d.word.toLowerCase() + "-pronunciation.wav";

    audio.onerror = fail;

    audio.onended = () => {
      if (!valid() || finished) return;

      finished = true;

      if (d.restBeats) {
        showRestBeat();

        demoTimers.push(setTimeout(() => {
          if (valid()) finishDemo(mode);
        }, d.restBeats * 800));

      } else {
        finishDemo(mode);
      }
    };

    audio.play()
      .then(syncVoiceAndDrum)
      .catch(fail);

  } else {

    // 獨立音樂挑戰：保留原有節奏示範
    if (
      !speakWord(
        getCurrentWordData().word,
        "en-US",
        spacedBeats
      )
    ) {
      spacedBeats();
    }

    demoTimers.push(setTimeout(() => {
      if (valid() && !started) {
        speechSynthesis.cancel();
        spacedBeats();
      }
    }, 5000));
  }
}

// ===== 水果學習導航 =====

// ===== 通用學習世界入口 =====

  // ===== HeartSync My Words 課程完成控制 =====

const myWordsFinishPanel =
  document.getElementById("hs-mywords-finish");


// ===== 隱藏完成畫面 =====

function hideMyWordsFinish() {

  if (myWordsFinishPanel) {

    myWordsFinishPanel.hidden = true;

  }

}


// ===== 顯示完成畫面 =====

function showMyWordsFinish() {

  if (
    !myWordsFinishPanel ||
    currentWorld !== "mywords" ||
    !visible() ||
    currentWord !== wordOrder[wordOrder.length - 1]
  ) return;


  stopAppleDemo();

  clearPoses();


  applePage.hidden = true;

  worldPage.hidden = true;

  myWordsFinishPanel.hidden = false;


  myWordsFinishPanel.scrollIntoView();

  document.getElementById(
    "hs-mywords-finish-title"
  )?.focus({ preventScroll: true });

}


// ===== 再次探索 =====

document.getElementById(
  "hs-mywords-finish-again"
)?.addEventListener("click", () => {

  if (
    !myWordsFinishPanel ||
    myWordsFinishPanel.hidden ||
    currentWorld !== "mywords"
  ) return;

  openCourse("mywords");

});


// ===== 返回學習地圖 =====

document.getElementById(
  "hs-mywords-finish-back"
)?.addEventListener("click", () => {

  if (
    !myWordsFinishPanel ||
    myWordsFinishPanel.hidden
  ) return;


  hideMyWordsFinish();

  applePage.hidden = true;

  worldPage.hidden = false;

  window.heartSyncRefreshMyWords?.();

  worldPage.scrollIntoView();


  const button = document.getElementById(
    "world-mywords-btn"
  );

  if (button && !button.disabled) {

    button.focus({ preventScroll: true });

  } else {

    document.getElementById(
      "world-back-btn"
    )?.focus({ preventScroll: true });

  }

});

// ===== End My Words 課程完成控制 =====
function openCourse(id) {
  hideMyWordsFinish();
  if (!memoryPanel.hidden) {
    closeMemoryAdventure();
  }
journeyPracticed.clear();
  currentWorld = id;

  wordOrder = WORLD_COURSES[id].words;

  currentWord = wordOrder[0];

  musicMode = false;

  worldPage.hidden = true;
  applePage.hidden = false;

  applePage.classList.toggle(
    "hs-apple-reduced",
    !!window.heartSyncSession?.reduceMotion
  );

  resetApple();
  applePage.scrollIntoView();
}

 // ===== HeartSync 自訂課程啟動接口 =====

const customPlayPanelIds = [
  "play-mode-selection",
  "sensory-settings",
  "drum-connection",
  "heartsync-demo",
  "learning-world-selection"
];


function setCustomPlayPanels(previewOpen) {

  customPlayPanelIds.forEach(id => {

    const panel = document.getElementById(id);

    if (panel) {

      panel.hidden =
        previewOpen ||
        id !== "play-mode-selection";

    }

  });

}


// ===== 開啟自訂課程 =====

window.heartSyncOpenCustomCourse = function (data) {

  if (
    typeof window.heartSyncNavigate !== "function"
  ) return false;


  const worldId =
    window.heartSyncRegisterCustomWord(data);

  if (!worldId) return false;


  // 保留原有感官設定

  window.heartSyncSession = {

    ...(window.heartSyncSession || {}),

    sound:
      document.getElementById("sensory-sound")
        ?.checked === true

  };


  // 進入共用學習頁面

  window.heartSyncNavigate("play");

  setCustomPlayPanels(true);

  openCourse(worldId);

  return true;

};


// ===== 離開自訂課程 =====

window.heartSyncLeaveCustomCourse = function () {
// ===== 離開 My Words 學習世界 =====

if (currentWorld === "mywords") {
  hideMyWordsFinish();

  applePage.hidden = true;

  worldPage.hidden = false;

  return;

}
  if (currentWorld !== "custom") return;

  applePage.hidden = true;

  setCustomPlayPanels(false);


  // 恢復原有學習世界設定

  currentWorld = "fruits";

  wordOrder = WORLD_COURSES.fruits.words;

  currentWord = wordOrder[0];

  musicMode = false;

  resetApple();

};

// ===== End 自訂課程啟動接口 =====
  // ===== HeartSync My Words 多單詞學習世界 =====

window.heartSyncOpenMyWordsWorld = function () {

  if (
    worldPage.hidden ||
    document.getElementById("play").hidden
  ) return false;


  // ===== 讀取家長的單詞庫 =====

  const savedWords =
    window.heartSyncReadWordLibrary();


  if (
    !Array.isArray(savedWords) ||
    !savedWords.length
  ) return false;


  // ===== 生成所有單詞的課程資料 =====

  const entries = savedWords.map((item, index) => ({

    key: `mywords-${index}`,

    rhythm: createCustomRhythm(item)

  }));


  // ===== 確認所有單詞資料有效 =====

  if (entries.some(entry => !entry.rhythm)) {

    return false;

  }


  // ===== 清除上一次生成的課程 =====

  (WORLD_COURSES.mywords?.words ?? [])
    .forEach(key => {

      delete WORD_RHYTHMS[key];

    });


  // ===== 建立最新課程 =====

  entries.forEach(entry => {

    WORD_RHYTHMS[entry.key] = entry.rhythm;

  });


  WORLD_COURSES.mywords = {

    key: "worldMyWords",

    icon: "📚",

    words: entries.map(entry => entry.key)

  };


  // ===== 進入共用互動學習系統 =====

  try {

    openCourse("mywords");

    return true;

  } catch (error) {

    applePage.hidden = true;

    worldPage.hidden = false;

    throw error;

  }

};

// ===== End My Words 多單詞學習世界 =====
for (const id of Object.keys(WORLD_COURSES)) {

  const btn = document.getElementById(
    "world-" + id + "-btn"
  );

  if (!btn) continue;

  btn.disabled = false;

  const badge = btn.querySelector(
    '[data-i18n="worldComingSoon"]'
  );

  if (badge) {
    badge.dataset.i18n = "worldAvailable";
    badge.textContent = appleText("worldAvailable");
  }

  btn.addEventListener("click", () => {
    openCourse(id);
  });
}

wordPrev.addEventListener("click", () => {
  changeWord(-1);
});

wordNext.addEventListener("click", () => {

  // ===== My Words 專屬導航 =====

  if (currentWorld === "mywords") {

    if (
      currentWord === wordOrder[wordOrder.length - 1]
    ) {

      showMyWordsFinish();

    } else {

      changeWord(1);

    }

    return;

  }


  // ===== 家長單一單詞試玩 =====

  if (currentWorld === "custom") {

    changeWord(1);

    return;

  }



  // ===== HeartSync Level Milestones =====

  advanceJourney();

});

document.getElementById("apple-back")
  .addEventListener("click", () => {

    stopAppleDemo();

    clearPoses();


    // ===== 自訂課程返回家長編輯介面 =====

    if (currentWorld === "custom") {

      window.heartSyncNavigate("parents");

      return;

    }


    // ===== 保留原有學習世界導航 =====

    applePage.hidden = true;

    worldPage.hidden = false;

    worldPage.scrollIntoView();

  });

// ===== 心心英文發音 =====

document.getElementById("hs-apple-listen")
  .addEventListener("click", () => {
    stopAppleDemo();
    actualPoses();

    appleDialogueState = "listen";

    refreshAppleText();

    if (speakWord(getCurrentWordData().word)) {

      pose(wordXin, "XinXin_02_listen.png");

      if (!reduced()) {
        poseTimers.push(setTimeout(() => {
          pose(wordXin, "XinXin_03_speak.png");
        }, 600));
      }

      poseTimers.push(setTimeout(() => {
        actualPoses();
      }, 2100));
    }
  });

document.getElementById("hs-apple-watch")
  .addEventListener("click", watchCurrentWord);

drum.addEventListener("click", tapApple);

// ===== Practice Again =====

document.getElementById("hs-apple-reset")
  .addEventListener("click", () => {

    resetApple();

  });

// ===== 全部課程共用實體鼓 =====
window.addEventListener(
  "heartsync:drum-hit",
  tapApple
);

// ===== 拍拍音符介紹 =====

const noteButton = document.createElement("button");

noteButton.type = "button";
noteButton.id = "hs-apple-note-audio";

noteButton.style.cssText =
  "display:block;margin:5px auto 0;" +
  "padding:5px 12px;border-radius:12px;" +
  "border:1px solid #E8C9A6;" +
  "background:#FFF9F0;color:#76503D;" +
  "font-size:13px;cursor:pointer;";

applePage.querySelector(".hs-apple-beat-card")
  .appendChild(noteButton);

  const musicButton = document.createElement("button");

musicButton.type = "button";
musicButton.id = "hs-music-mode";
musicButton.style.cssText =
  noteButton.style.cssText +
  "background:#E5EFDF;color:#52754C;" +
  "margin-top:10px;display:none;";

noteButton.after(musicButton);

musicButton.addEventListener("click", () => {
  musicMode = !musicMode;
  resetApple();
});
function updateLanguage() {
  noteButton.textContent = zh()
    ? "🔊 聽音符介紹"
    : "🔊 Hear the Note";

  refreshAppleText();
}

noteButton.addEventListener("click", () => {
  stopAppleDemo();
  actualPoses();
  refreshAppleText();

  const d = getCurrentWordData();
  const n = getCurrentTotalBeats();
  if (d.musicLevel === 3 && musicMode) {
  speakWord(
    zh()
      ? "四分音符代表一拍，八分音符代表半拍。兩個八分音符合起來就是一拍！"
      : "A quarter note gets one beat. An eighth note gets half a beat. Two eighth notes together make one beat!",
    zh() ? "zh-TW" : "en-US"
  );

  return;
}
  if (d.restBeats) {
  speakWord(
    zh()
      ? "這是四分休止符！代表安靜一拍，不需要敲鼓。停頓也是音樂的一部分。"
      : "This is a quarter rest! It means one beat of silence. We do not tap the drum. Silence is part of music too!",
    zh() ? "zh-TW" : "en-US"
  );

  return;
}

  speakWord(
    zh()
      ? `這是四分音符！一個四分音符代表一拍。${d.word} 有 ${n} 個音節，我們練習 ${n} 拍！`
      : `This is a quarter note! It gets one beat. ${d.word} has ${n} ${n === 1 ? "syllable" : "syllables"}. Let's practice ${n} ${n === 1 ? "beat" : "beats"}!`,
    zh() ? "zh-TW" : "en-US"
  );
});

document.getElementById("language-select")
  .addEventListener("change", updateLanguage);

new MutationObserver(() => {

  if (!visible()) {

    stopAppleDemo();
    clearPoses();

    window.heartSyncSendDrumCommand?.("FREE");

  } else {

    updateAppleLedRing();

  }

}).observe(applePage, {

  attributes: true,
  attributeFilter: ["hidden", "class"]

});


// ===== HeartSync Journey Milestones & Memory Adventure =====

const journeyPracticed = new Set();

const memoryPanel = document.createElement("section");
memoryPanel.className = "hs-memory-panel";
memoryPanel.hidden = true;

memoryPanel.innerHTML = `
  <style>
    #hs-journey-milestone .hs-level-strip {
      display:flex;
      justify-content:center;
      flex-wrap:wrap;
      gap:8px;
      margin:18px auto;
    }

    #hs-journey-milestone .hs-level-strip span {
      padding:8px 14px;
      border-radius:20px;
      background:#F4E9DB;
    }

    #hs-journey-milestone .hs-level-strip .current {
      background:#F5DFA3;
      font-weight:bold;
    }

    #hs-journey-milestone .hs-journey-primary,
    #memory-confirm {
      background:#E5EFDF;
      color:#52754C;
    }

    #memory-options .is-selected {
      outline:3px solid #8971CD;
      outline-offset:2px;
    }

    #memory-drum-pad {
      min-width:130px;
      min-height:110px;
      border-radius:50%;
      border:5px solid #C8B5DF;
      background:#F2E8FA;
      color:#55418D;
    }

    #memory-taps {
      font-size:24px;
      font-weight:bold;
    }

    .hs-memory-panel button:disabled {
      opacity:.55;
      cursor:default;
    }
  </style>

  <div id="hs-journey-milestone" hidden>

    <div id="hs-level-strip"
         class="hs-level-strip"></div>

    <img class="memory-mascot"
         src="assets/mascots/xingxing04_finish.png"
         alt="">

    <h2 id="hs-milestone-title"
        tabindex="-1"></h2>

    <h3 id="hs-milestone-praise"></h3>
    <p id="hs-milestone-detail"></p>

    <h3 id="hs-milestone-next-title"></h3>
    <p id="hs-milestone-next-copy"></p>

    <button type="button"
            id="hs-milestone-continue"
            class="hs-journey-primary"></button>

    <button type="button"
            id="hs-milestone-review"></button>

    <button type="button"
            id="hs-milestone-finish"></button>

  </div>

  <div id="hs-memory-quiz" hidden>

    <h2 id="memory-title" tabindex="-1"></h2>
    <p id="memory-position"></p>

    <img id="memory-host"
         class="memory-mascot" alt="">

    <h3 id="memory-question"></h3>

    <button type="button"
            id="memory-listen"></button>

    <button type="button"
            id="memory-hint"></button>

    <div id="memory-options"></div>

    <p id="memory-drum-guide"></p>

    <button type="button"
            id="memory-drum-pad"></button>

    <p id="memory-taps"></p>

    <button type="button"
            id="memory-clear"></button>

    <button type="button"
            id="memory-confirm"></button>

    <div class="memory-guide">

      <img src="assets/mascots/xingxing01_ready.png"
           alt="">

      <p id="memory-feedback"
         role="status"></p>

    </div>

    <button type="button"
            id="memory-next"></button>

    <button type="button"
            id="memory-back"></button>

  </div>
`;

applePage.appendChild(memoryPanel);

const mem = id =>
  memoryPanel.querySelector("#" + id);

const say = (en, cn) => zh() ? cn : en;

let journeyStage = "";
let milestoneLevel = 1;
let milestoneNext = null;

let memoryQuestions = [];
let memoryIndex = 0;
let memorySelected = -1;
let memoryTaps = 0;
let memoryAnswered = false;
let memoryTried = false;
let memoryHint = false;

// ===== Level Names =====

const levelNames = [

  ["Simple Beats","簡單節拍"],

  ["Feel the Pause","感受停頓"],

  ["Create a Rhythm","創造節奏"]

];

function levelName(n) {

  return say(
    "Level " + n + " · " + levelNames[n-1][0],
    "第 " + n + " 關 · " + levelNames[n-1][1]
  );

}

// ===== Physical Drum Control =====

function quizVisible() {

  return journeyStage === "quiz" &&
    !memoryPanel.hidden &&
    !applePage.hidden &&
    !document.getElementById("play").hidden &&
    !document.hidden;

}

function quizLight(n = 0, total = 4) {

  const light =
    window.heartSyncReadDrumLight?.();

  if (!light) return;

  window.heartSyncSendDrumCommand?.(
    `SYNC:${Math.min(n,total)}:${total}:${light.brightness}:${light.mode}`
  );

}

// ===== Journey Screen Management =====

function showJourneyStage(stage) {

  stopAppleDemo();
  clearPoses();

  journeyStage = stage;

  applePage.classList.add("hs-memory-open");

  memoryPanel.hidden = false;

  mem("hs-journey-milestone").hidden =
    stage !== "break";

  mem("hs-memory-quiz").hidden =
    stage !== "quiz";

  window.heartSyncSendDrumCommand?.("FREE");

}

function closeMemoryAdventure() {

  journeyStage = "";

  memoryPanel.hidden = true;

  applePage.classList.remove("hs-memory-open");

  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }

  window.heartSyncSendDrumCommand?.("FREE");

}

function finishJourney() {

  closeMemoryAdventure();

  applePage.hidden = true;
  worldPage.hidden = false;

  worldPage.scrollIntoView();

  document.getElementById(
    "world-" + currentWorld + "-btn"
  )?.focus({preventScroll:true});

}

// ===== Level Transition =====

function advanceJourney() {

  const i = wordOrder.indexOf(currentWord);

  const next = wordOrder[i+1];

  const level = getCurrentWordData().musicLevel;

  if (
    next &&
    WORD_RHYTHMS[next].musicLevel === level
  ) {

    changeWord(1);

    return;

  }

  milestoneLevel = level;

  milestoneNext = next || null;

  showJourneyStage("break");

  renderMilestone();

  memoryPanel.scrollIntoView();

  mem("hs-milestone-title")
    .focus({preventScroll:true});

}

// ===== Gentle Celebration =====

function renderMilestone() {

  const level = milestoneLevel;

  const words = wordOrder.filter(
    k => WORD_RHYTHMS[k].musicLevel === level
  );

  const complete = words.every(
    k => journeyPracticed.has(k)
  );

  const strip = mem("hs-level-strip");

  strip.replaceChildren(
    ...[1,2,3].map(n => {

      const node =
        document.createElement("span");

      node.textContent = say(
        "Level " + n,
        "第 " + n + " 關"
      );

      if (n === level) {
        node.className = "current";
      }

      return node;

    })
  );

  mem("hs-milestone-title").textContent = complete

    ? say(
        "Level " + level + " complete!",
        "第 " + level + " 關練習完成！"
      )

    : say(
        "Level " + level + " · Time for a break",
        "第 " + level + " 關 · 休息一下"
      );

  mem("hs-milestone-praise").textContent = [

    say(
      "Great work!",
      "做得好！"
    ),

    say(
      "Wonderful exploring!",
      "很棒的探索！"
    ),

    say(
      "Look how far you've come!",
      "看看你已走了多遠！"
    )

  ][level-1];

  mem("hs-milestone-detail").textContent = say(
    "Every attempt matters. Take your time.",
    "每一次嘗試都值得肯定，慢慢來就好。"
  );

  mem("hs-milestone-next-title").textContent =
    milestoneNext

      ? levelName(
          WORD_RHYTHMS[milestoneNext].musicLevel
        )

      : say(
          "Memory Adventure · Optional",
          "記憶大冒險 · 自願參加"
        );

  mem("hs-milestone-next-copy").textContent =
    milestoneNext

      ? say(
          "Ready for a new discovery?",
          "準備好探索下一關了嗎？"
        )

      : say(
          "Try a little word and rhythm challenge, or finish for now.",
          "可以試試單詞與節奏小挑戰，也可以現在結束。"
        );

  mem("hs-milestone-continue").textContent =
    milestoneNext

      ? say(
          "Continue to Level " +
          WORD_RHYTHMS[milestoneNext].musicLevel,

          "進入第 " +
          WORD_RHYTHMS[milestoneNext].musicLevel +
          " 關"
        )

      : say(
          "Try Memory Adventure",
          "試玩記憶大冒險"
        );

  mem("hs-milestone-review").textContent = say(
    "Practise this level again",
    "重練這一關"
  );

  mem("hs-milestone-finish").textContent = say(
    "Finish for now",
    "今天先到這裏"
  );

}

// ===== Continue or Review =====

function goToJourneyWord(key) {

  closeMemoryAdventure();

  currentWord = key;

  musicMode = false;

  resetApple();

  applePage.scrollIntoView();

}

mem("hs-milestone-continue").onclick = () => {

  if (milestoneNext) {

    goToJourneyWord(milestoneNext);

  } else {

    openMemoryAdventure();

  }

};

mem("hs-milestone-review").onclick = () => {

  const key = wordOrder.find(
    k => WORD_RHYTHMS[k].musicLevel === milestoneLevel
  );

  if (key) goToJourneyWord(key);

};

mem("hs-milestone-finish").onclick =
  finishJourney;

// ===== Optional Memory Adventure =====

function shuffleMemory(items) {

  const list = [...items];

  for (let i=list.length-1;i>0;i--) {

    const j = Math.floor(
      Math.random()*(i+1)
    );

    [list[i],list[j]] = [list[j],list[i]];

  }

  return list;

}

function resetMemoryAnswer() {

  memorySelected = -1;
  memoryTaps = 0;
  memoryAnswered = false;
  memoryTried = false;
  memoryHint = false;

  quizLight();

}

function openMemoryAdventure() {

  // One real drum-count question from each level.

  const tapKeys = new Set(

    [1,2,3].map(level =>

      wordOrder.filter(
        k => WORD_RHYTHMS[k].musicLevel === level
      )

      .sort((a,b) =>
        WORD_RHYTHMS[b].syllables.length -
        WORD_RHYTHMS[a].syllables.length
      )[0]

    )

  );

  memoryQuestions =
    shuffleMemory(wordOrder).map(word =>

      tapKeys.has(word)

        ? {

            type:"tap",
            word,
            answer:WORD_RHYTHMS[word].syllables.length

          }

        : {

            type:"word",
            answer:word,

            options:shuffleMemory([

              word,

              ...shuffleMemory(
                wordOrder.filter(k=>k!==word)
              ).slice(0,2)

            ])

          }

    );

  // Original music knowledge questions

  memoryQuestions.push(

    {
      en:"Which note lasts one beat?",
      zh:"哪個音符代表一拍？",
      answer:"♩",
      options:["♩","♪","rest"]
    },

    {
      en:"Which note lasts half a beat?",
      zh:"哪個音符代表半拍？",
      answer:"♪",
      options:["♩","♪","rest"]
    },

    {
      en:"Which symbol means one beat of silence?",
      zh:"哪個符號代表安靜一拍？",
      answer:"rest",
      options:["♩","♪","rest"]
    },

    {
      en:"Which rhythm lasts two beats?",
      zh:"哪個節奏合起來是兩拍？",
      answer:"♩ ♪ ♪",
      options:["♩","♩ ♪ ♪","♪ ♪"]
    }

  );

  memoryIndex = 0;

  showJourneyStage("quiz");

  resetMemoryAnswer();

  renderMemory();

  memoryPanel.scrollIntoView();

  mem("memory-title")
    .focus({preventScroll:true});

}

// ===== Render Current Question =====

function renderMemory() {

  const q = memoryQuestions[memoryIndex];

  const tap = q?.type === "tap";

  const word = q?.type === "word";

  mem("memory-title").textContent =

    appleText(WORLD_COURSES[currentWorld].key) +

    say(" Memory Adventure","記憶大冒險");

  mem("memory-position").textContent = q

    ? `${memoryIndex+1} / ${memoryQuestions.length}`

    : "✦";

  mem("memory-host").src = mascotFolder +

    (!q

      ? "xingxing04_finish.png"

      : tap

        ? "01_ready.png"

        : "XinXin_01_ready.png");

  mem("memory-question").textContent = !q

    ? say(
        "Thank you for exploring!",
        "謝謝你的探索！"
      )

    : tap

      ? say(
          "Tap once for each syllable: ",
          "每個音節敲一下："
        ) + WORD_RHYTHMS[q.word].word

      : word

        ? say(
            "Listen and choose the matching picture.",
            "聽一聽，找出相應圖片。"
          )

        : say(q.en,q.zh);

  mem("memory-listen").hidden = !(tap || word);

  mem("memory-hint").hidden = !word;

  mem("memory-listen").textContent = say(
    "🔊 Listen",
    "🔊 聽一聽"
  );

  mem("memory-hint").textContent = say(
    "Show the word",
    "看看單字"
  );

  mem("memory-back").textContent = say(
    "Finish for now",
    "今天先到這裏"
  );

  const options = mem("memory-options");

  options.replaceChildren();

  (q?.options || []).forEach((value,i) => {

    const button =
      document.createElement("button");

    button.type = "button";
    button.className = "memory-option";

    if (word) {

      const img = document.createElement("img");

      img.src = coursePicture(
        WORD_RHYTHMS[value],true
      );

      img.alt = WORD_RHYTHMS[value].word;

      const picture =
        document.createElement("div");

      picture.className = "memory-picture";

      picture.append(img);

      button.append(picture);

    } else if (value === "rest") {

      button.innerHTML = quarterRestSVG(48);

      button.setAttribute(
        "aria-label",
        say("Quarter Rest","四分休止符")
      );

    } else {

      button.textContent = value;

    }

    button.onclick = () =>
      selectMemoryOption(i);

    options.append(button);

  });

  updateMemoryAnswer();

}

// ===== Answer and Drum Interface =====

function updateMemoryAnswer() {

  const q = memoryQuestions[memoryIndex];

  const tap = q?.type === "tap";

  mem("memory-drum-guide").textContent = !q

    ? ""

    : tap

      ? say(
          "Tap the real or on-screen drum, then confirm.",
          "敲實體鼓或網頁鼓，完成後按確認。"
        )

      : say(
          "Tap the drum to cycle through choices, or select on screen.",
          "敲鼓切換選項，或直接點選圖片／音符，再按確認。"
        );

  mem("memory-drum-pad").hidden = !q;

  mem("memory-drum-pad").textContent = tap

    ? say("🥁 Tap","🥁 敲鼓")

    : say("🥁 Next choice","🥁 下一個選項");

  mem("memory-drum-pad").disabled =
    memoryAnswered;

  mem("memory-taps").textContent = !q

    ? ""

    : tap

      ? say("Taps: ","敲擊次數：") + memoryTaps

      : memorySelected < 0

        ? say("Choose an answer","請選擇答案")

        : say("Choice ","選項 ") +
          (memorySelected+1);

  mem("memory-clear").hidden = !tap;

  mem("memory-clear").disabled =
    memoryAnswered;

  mem("memory-clear").textContent = say(
    "Reset taps",
    "重設敲擊"
  );

  mem("memory-confirm").hidden = !q;

  mem("memory-confirm").disabled =
    memoryAnswered ||

    (tap
      ? memoryTaps === 0
      : memorySelected < 0);

  mem("memory-confirm").textContent =
    say("Confirm","確認");

  mem("memory-next").hidden = !q;

  mem("memory-next").textContent =
    memoryAnswered

      ? say("Next","下一題")

      : say("Skip / Next","跳過／下一題");

  [...mem("memory-options").children]
    .forEach((button,i) => {

      const selected = i === memorySelected;

      button.classList.toggle(
        "is-selected",selected
      );

      button.classList.toggle(
        "is-match",selected && memoryAnswered
      );

      button.setAttribute(
        "aria-pressed",String(selected)
      );

      button.disabled = memoryAnswered;

    });

  mem("memory-hint").textContent =

    q?.type === "word" && memoryHint

      ? WORD_RHYTHMS[q.answer].word

      : say("Show the word","看看單字");

  mem("memory-feedback").textContent = !q

    ? say(
        "Every attempt is worth celebrating.",
        "每一次嘗試都值得肯定。"
      )

    : memoryAnswered

      ? say(
          "Well done!",
          "做得好！"
        )

      : memoryTried

        ? say(
            "Try again, or move on.",
            "可以再試，也可以跳過。"
          )

        : say(
            "Take your time.",
            "慢慢來就好。"
          );

}

// ===== Select an Answer =====

function selectMemoryOption(i) {

  if (!quizVisible() || memoryAnswered) return;

  const q = memoryQuestions[memoryIndex];

  if (!q?.options || !q.options[i]) return;

  memorySelected = i;

  memoryTried = false;

  quizLight(i+1,q.options.length);

  updateMemoryAnswer();

}

// ===== Real and Virtual Drum Input =====

function memoryDrumHit() {

  if (!quizVisible() || memoryAnswered) return;

  const q = memoryQuestions[memoryIndex];

  if (!q) return;

  if (q.type === "tap") {

    memoryTaps = Math.min(20,memoryTaps+1);

    memoryTried = false;

    quizLight(memoryTaps,4);

    updateMemoryAnswer();

  } else {

    selectMemoryOption(
      (memorySelected+1)%q.options.length
    );

  }

}

window.addEventListener(
  "heartsync:drum-hit",
  memoryDrumHit
);

mem("memory-drum-pad").onclick =
  memoryDrumHit;

// ===== Reset and Confirm =====

mem("memory-clear").onclick = () => {

  if (!quizVisible() || memoryAnswered) return;

  resetMemoryAnswer();

  updateMemoryAnswer();

};

mem("memory-confirm").onclick = () => {

  if (!quizVisible() || memoryAnswered) return;

  const q = memoryQuestions[memoryIndex];

  if (!q) return;

  const tap = q.type === "tap";

  if (tap ? !memoryTaps : memorySelected < 0) {
    return;
  }

  memoryAnswered = tap

    ? memoryTaps === q.answer

    : q.options[memorySelected] === q.answer;

  memoryTried = !memoryAnswered;

  if (!memoryAnswered && tap) {

    memoryTaps = 0;

  }

  quizLight();

  updateMemoryAnswer();

};

// ===== Optional Listening =====

mem("memory-listen").onclick = () => {

  if (!quizVisible()) return;

  const q = memoryQuestions[memoryIndex];

  const key = q?.type === "tap"

    ? q.word

    : q?.type === "word"

      ? q.answer

      : null;

  if (!key) return;

  if ("speechSynthesis" in window) {

    speechSynthesis.cancel();

  }

  if (!speakWord(WORD_RHYTHMS[key].word)) {

    memoryHint = true;

    updateMemoryAnswer();

  }

};

mem("memory-hint").onclick = () => {

  memoryHint = true;

  updateMemoryAnswer();

};

// ===== Next, Skip and Finish =====

mem("memory-next").onclick = () => {

  if (!quizVisible()) return;

  if ("speechSynthesis" in window) {

    speechSynthesis.cancel();

  }

  memoryIndex++;

  resetMemoryAnswer();

  renderMemory();

};

mem("memory-back").onclick =
  finishJourney;

// ===== Bilingual Interface =====

document.getElementById("language-select")
  .addEventListener("change", () => {

    if (memoryPanel.hidden) return;

    if (journeyStage === "break") {

      renderMilestone();

    } else if (journeyStage === "quiz") {

      renderMemory();

    }

  });

// ===== Navigation Cleanup =====

new MutationObserver(() => {

  if (applePage.hidden && !memoryPanel.hidden) {

    closeMemoryAdventure();

  }

}).observe(applePage,{

  attributes:true,
  attributeFilter:["hidden"]

});

document.addEventListener(
  "visibilitychange", () => {

    if (document.hidden && !memoryPanel.hidden) {

      window.heartSyncSendDrumCommand?.("FREE");

      if ("speechSynthesis" in window) {

        speechSynthesis.cancel();

      }

    }

  }
);

// ===== End HeartSync Journey Milestones & Memory Adventure =====
  
// ===== HeartSync Journey Progress V1 =====

const journeyProgress =
  document.createElement('section');

journeyProgress.id = 'hs-journey-progress';
journeyProgress.hidden = true;

journeyProgress.innerHTML = `

  <style>

    #hs-journey-progress[hidden],
    #apple-learning.hs-memory-open
    #hs-journey-progress {
      display:none!important;
    }

    #hs-journey-progress {
      display:grid;
      grid-template-columns:
        repeat(3,minmax(0,1fr));
      gap:8px;
      margin:0 0 12px;
      text-align:left;
      color:#795449;
    }

    #hs-journey-progress .jp-level {
      min-width:0;
      padding:10px 12px;
      border:2px solid #E9D9C8;
      border-radius:16px;
      background:#FFFCF8;
      overflow-wrap:anywhere;
    }

    #hs-journey-progress .jp-level.done {
      background:#EAF1E4;
    }

    #hs-journey-progress .jp-level.current {
      border-color:#C8A96C;
      background:#F9EACB;
    }

    #hs-journey-progress .jp-name {
      display:block;
      font-weight:700;
      font-size:clamp(12px,2vw,16px);
    }

    #hs-journey-progress .jp-count {
      display:block;
      font-size:12px;
      margin-top:5px;
    }

    #hs-journey-progress progress {
      display:block;
      width:100%;
      height:6px;
      margin:8px 0 0;
      accent-color:#79956D;
    }

    @media(max-width:480px) {

      #hs-journey-progress {
        gap:5px;
      }

      #hs-journey-progress .jp-level {
        padding:8px 6px;
      }

    }

  </style>

`;

applePage.querySelector(
  '.hs-apple-top'
).after(journeyProgress);

// ===== Create Three Level Cards =====

const journeyCards = [1,2,3].map(level => {

  const card =
    document.createElement('div');

  card.className = 'jp-level';

  card.innerHTML = `

    <strong class="jp-name"></strong>

    <progress value="0"
              max="1"></progress>

    <span class="jp-count"></span>

  `;

  journeyProgress.append(card);

  return card;

});

// ===== Update Learning Journey Progress =====

function updateJourneyProgress() {

  const builtIn =
    Object.hasOwn(WORLD_COURSES,currentWorld);

  journeyProgress.hidden = !builtIn;

  if (!builtIn) return;

  const level =
    getCurrentWordData().musicLevel;

  journeyProgress.setAttribute(
    'aria-label',
    say('Journey progress','學習旅程進度')
  );

  journeyCards.forEach((card,index) => {

    const n = index+1;

    const words = wordOrder.filter(k =>
      WORD_RHYTHMS[k].musicLevel === n
    );

    const count = words.filter(k =>
      journeyPracticed.has(k)
    ).length;

    const current = n === level;

    const done =
      words.length>0 &&
      count===words.length;

    card.classList.toggle(
      'current',current
    );

    card.classList.toggle(
      'done',done
    );

    if(current) {

      card.setAttribute(
        'aria-current','step'
      );

    } else {

      card.removeAttribute(
        'aria-current'
      );

    }

    card.querySelector(
      '.jp-name'
    ).textContent =

      levelName(n) +

      (
        current

          ? say(' · Now',' · 目前')

          : done
            ? ' ✓'
            : ''
      );

    const bar =
      card.querySelector('progress');

    bar.max = Math.max(1,words.length);

    bar.value = count;

    bar.setAttribute(
      'aria-label',
      levelName(n)
    );

    card.querySelector(
      '.jp-count'
    ).textContent =

      `${count}/${words.length} ` +

      say('practised','已練習');

  });

  // ===== Clear Next Step Labels =====

  const next =
    wordOrder[wordOrder.indexOf(currentWord)+1];

  wordNext.removeAttribute('data-i18n');

  wordNext.textContent = !next

    ? say(
        'Journey summary →',
        '旅程小結 →'
      )

    : WORD_RHYTHMS[next].musicLevel !== level

      ? say(
          `Level ${level} summary →`,
          `第 ${level} 關小結 →`
        )

      : say(
          'Next word →',
          '下一個單詞 →'
        );

}

// ===== Connect Existing Learning Functions =====

const hs25Refresh = refreshAppleText;

refreshAppleText = function(...args) {

  hs25Refresh(...args);

  updateJourneyProgress();

};

const hs25Reset = resetApple;

resetApple = function(...args) {

  hs25Reset(...args);

  updateJourneyProgress();

};

// ===== Optional Quiz Keyboard Support =====

document.addEventListener(
  'keydown',
  event => {

    if(
      !quizVisible() ||
      memoryAnswered ||
      event.key !== ' ' ||
      event.repeat ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    ) return;

    const target = event.target;

    if(
      target?.isContentEditable ||
      target?.closest?.(
        'button,input,textarea,select,a'
      )
    ) return;

    if(!memoryQuestions[memoryIndex]) return;

    event.preventDefault();

    memoryDrumHit();

  }
);

// ===== Update Accessible Drum Instructions =====

const hs25MemoryAnswer =
  updateMemoryAnswer;

updateMemoryAnswer = function(...args) {

  hs25MemoryAnswer(...args);

  if(memoryQuestions[memoryIndex]) {

    mem('memory-drum-guide').textContent +=

      say(
        ' You can also press Space outside the buttons.',
        ' 也可以在非按鈕區域按空白鍵。'
      );

  }

};

updateJourneyProgress();

// ===== End HeartSync Journey Progress V1 =====
updateLanguage();

})();

// ===== End HeartSync 通用學習流程 =====

// ===== HeartSync Parent-Created Learning V1 =====

(function () {

  const parents = document.getElementById("parents");

  if (!parents) return;

  const hero = parents.querySelector(".hs-parents-hero");

  const grid = parents.querySelector(".hs-parents-grid");

  const createBtn =
    document.getElementById("hs-parent-create-btn");

  const createPanel =
    document.getElementById("hs-parent-create-panel");

  const backBtn =
    document.getElementById("hs-parent-create-back");

  const form =
    document.getElementById("hs-parent-word-form");

  const wordInput =
    document.getElementById("hs-parent-word-input");

  const syllablesInput =
    document.getElementById("hs-parent-syllables-input");
  const meaningInput =
  document.getElementById("hs-parent-meaning-input");

const previewMeaning =
  document.getElementById("hs-parent-preview-meaning");

  const message =
    document.getElementById("hs-parent-word-message");

  const preview =
    document.getElementById("hs-parent-word-preview");

  const previewWord =
    document.getElementById("hs-parent-preview-word");

  const previewSyllables =
    document.getElementById("hs-parent-preview-syllables");

  const previewBeats =
    document.getElementById("hs-parent-preview-beats");

  const previewNotes =
    document.getElementById("hs-parent-preview-notes");

  const languageSelect =
    document.getElementById("language-select");


  // ===== 確認頁面元素 =====

  if (
    !hero ||
    !grid ||
    !createBtn ||
    !createPanel ||
    !backBtn ||
    !form ||
    !wordInput ||
    !syllablesInput ||
    !meaningInput ||
!previewMeaning ||
    !message ||
    !preview ||
    !previewWord ||
    !previewSyllables ||
    !previewBeats ||
    !previewNotes
  ) return;


  let previewData = null;

  let messageKey = "";
let messageParams = {};

let dictionaryPromise = null;

let requestId = 0;


// ===== 中英文翻譯 =====

function t(key) {

  return window.heartSyncTranslate?.(key) ?? key;

}


function showMessage(key, params = {}) {

  messageKey = key;

  messageParams = params;

  let content = key ? t(key) : "";

  for (const [name, value] of Object.entries(params)) {

    content = content.replaceAll(
      "{" + name + "}",
      String(value)
    );

  }

  message.textContent = content;

message.style.color = [
    "parentAutoLoading",
    "parentAutoSuggested",
    "parentAutoVariant",
"parentLibrarySaved",
"parentLibraryUpdated"
].includes(key) ? "#587C63" : "";

}


// ===== 讀取 HeartSync 英文發音字典 =====

function loadDictionary() {

  if (!dictionaryPromise) {

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      12000
    );

    dictionaryPromise = fetch(
      "./heartsync-word-dictionary.json",
      { signal: controller.signal }
    )

    .then(response => {

      if (!response.ok) {
        throw new Error("Dictionary unavailable");
      }

      return response.json();

    })

    .then(data => {

      if (
        data.version !== 1 ||
        !data.words ||
        typeof data.words !== "object"
      ) {
        throw new Error("Invalid dictionary");
      }

      return data.words;

    })

    .catch(error => {

      dictionaryPromise = null;

      throw error;

    })

    .finally(() => clearTimeout(timeout));

  }

  return dictionaryPromise;

}

  // ===== 開啟自訂單詞頁面 =====
// ===== HeartSync 自訂單詞英文發音 =====

const listenBtn =
  document.getElementById("hs-parent-preview-listen");

const speechSupported =
  "speechSynthesis" in window &&
  "SpeechSynthesisUtterance" in window;

let activeSpeech = null;


// ===== 停止英文發音 =====

function stopParentSpeech() {

  if (activeSpeech) {

    activeSpeech = null;

    window.speechSynthesis.cancel();

  }

}


// ===== 播放英文發音 =====

if (listenBtn) {

  listenBtn.addEventListener("click", () => {

    if (
      !previewData ||
      !speechSupported ||
      parents.hidden ||
      createPanel.hidden
    ) return;

    stopParentSpeech();

    try {

      const speech =
        new SpeechSynthesisUtterance(
          previewData.word
        );

      speech.lang = "en-US";

      speech.rate = 0.85;

      speech.pitch = 1;

      speech.volume = 1;


      // ===== 優先選擇英文語音 =====

      const voices =
        window.speechSynthesis.getVoices();

      const englishVoice =

        voices.find(voice =>
          /^en-US$/i.test(voice.lang) &&
          voice.localService
        )

        ||

        voices.find(voice =>
          /^en-US$/i.test(voice.lang)
        );

      if (englishVoice) {

        speech.voice = englishVoice;

      }


      activeSpeech = speech;


      speech.onend = () => {

        if (activeSpeech === speech) {

          activeSpeech = null;

        }

      };


      speech.onerror = (event) => {

        if (activeSpeech !== speech) return;

        activeSpeech = null;

        if (
          event.error !== "canceled" &&
          event.error !== "interrupted"
        ) {

          showMessage("parentSpeechUnavailable");

        }

      };


      window.speechSynthesis.speak(speech);

    } catch (error) {

      activeSpeech = null;

      showMessage("parentSpeechUnavailable");

    }

  });

}

// ===== End 自訂單詞英文發音 =====
  createBtn.addEventListener("click", () => {

    hero.hidden = true;

    grid.hidden = true;

    createPanel.hidden = false;

    window.scrollTo(0, 0);

    wordInput.focus();

  });


  // ===== 返回家長專區 =====

  backBtn.addEventListener("click", () => {
    // ===== 編輯模式返回個人單詞庫 =====

if (editingLibraryWord) {

  editingLibraryWord = null;

  wordInput.value = "";

  syllablesInput.value = "";

  invalidatePreview();


  createPanel.hidden = true;

  hero.hidden = true;

  grid.hidden = true;

  libraryPanel.hidden = false;


  renderParentLibrary();

  window.scrollTo(0, 0);

  libraryBack.focus();

  return;

}

    createPanel.hidden = true;

    hero.hidden = false;

    grid.hidden = false;

    window.scrollTo(0, 0);

    createBtn.focus();

  });


  // ===== 顯示學習預覽 =====
// ===== HeartSync 試玩自訂學習課程 =====

const tryBtn =
  document.getElementById("hs-parent-try-word");


if (tryBtn) {

  tryBtn.addEventListener("click", () => {

    if (
      !previewData ||
      parents.hidden ||
      createPanel.hidden
    ) return;


    // ===== 確認主要重音 =====

    const syllables = previewData.syllables;

    const stressCount = syllables.filter(
      part => part === part.toUpperCase()
    ).length;


    if (
      syllables.length > 1 &&
      stressCount !== 1
    ) {

      showMessage("parentCustomStressRequired");

      message.scrollIntoView({
        block: "nearest"
      });

      return;

    }


    stopParentSpeech();


    // ===== 開啟互動學習課程 =====

    try {

      const opened =
        window.heartSyncOpenCustomCourse?.(
          previewData
        );

      if (!opened) {

        showMessage("parentCustomStartFailed");

      }

    } catch (error) {

      console.error(
        "HeartSync custom course:",
        error
      );

      window.heartSyncNavigate?.("parents");

      showMessage("parentCustomStartFailed");

    }

  });

}

// ===== End 試玩自訂學習課程 =====
  // ===== HeartSync My Word Library V1 =====

const LIBRARY_KEY =
  "heartsync-word-library-v1";

const saveBtn =
  document.getElementById("hs-parent-save-word");
  // ===== 目前正在編輯的單詞 =====

let editingLibraryWord = null;


function validLibraryWord(item) {

  if (
    !item ||
    typeof item.word !== "string" ||
    !/^[A-Za-z]{1,60}$/.test(item.word) ||
    !Array.isArray(item.syllables) ||
    !item.syllables.length
  ) return false;

  const parts = item.syllables;

  return parts.every(part =>
    typeof part === "string" &&
    /^[A-Za-z]+$/.test(part)
  ) &&

    parts.join("").toLowerCase() ===
      item.word.toLowerCase() &&

    parts.filter(
      part => part === part.toUpperCase()
    ).length === 1 &&

    item.totalBeats === parts.length;

}


// ===== 讀取個人單詞庫 =====

function readParentWordLibrary() {

  const raw = localStorage.getItem(LIBRARY_KEY);

  if (raw === null) return [];

  const words = JSON.parse(raw);

  if (
    !Array.isArray(words) ||
    !words.every(validLibraryWord)
  ) {

    throw new Error("Invalid word library");

  }

  return words;

}

window.heartSyncReadWordLibrary =
  readParentWordLibrary;


// ===== 儲存自訂單詞 =====

if (saveBtn) {

  saveBtn.addEventListener("click", () => {

    if (
      !previewData ||
      parents.hidden ||
      createPanel.hidden
    ) return;

    const syllables = [...previewData.syllables];

    if (syllables.length === 1) {

      syllables[0] = syllables[0].toUpperCase();

    }

    const item = {

      word: previewData.word,

      syllables,

      totalBeats: syllables.length,

      createdAt: new Date().toISOString()

    };


    if (!validLibraryWord(item)) {

      showMessage("parentLibraryInvalid");

      message.scrollIntoView({
        block: "nearest"
      });

      return;

    }


    try {

      const words = readParentWordLibrary();
// ===== 更新已儲存的單詞 =====

if (editingLibraryWord) {

  const editIndex = words.findIndex(saved =>

    saved.word.toLowerCase() ===

      editingLibraryWord.word.toLowerCase()

  );


  // ===== 保護原有資料 =====

  if (

    editIndex === -1 ||

    JSON.stringify(words[editIndex]) !==
      JSON.stringify(editingLibraryWord)

  ) {

    showMessage("parentLibraryEditConflict");

  } else if (

    words.some((saved, index) =>

      index !== editIndex &&

      saved.word.toLowerCase() ===
        item.word.toLowerCase()

    )

  ) {

    showMessage("parentLibraryDuplicate");

  } else {


    // ===== 更新原有紀錄 =====

    const updated = {

      ...words[editIndex],

      ...item,

      createdAt:
        words[editIndex].createdAt ??
        item.createdAt,

      updatedAt: new Date().toISOString()

    };


    words[editIndex] = updated;


    localStorage.setItem(

      LIBRARY_KEY,

      JSON.stringify(words)

    );


    editingLibraryWord = updated;

    showMessage("parentLibraryUpdated");

  }


  message.scrollIntoView({

    block: "nearest"

  });

  return;

}

// ===== End 更新已儲存的單詞 =====
      if (words.some(saved =>

        saved.word.toLowerCase() ===
          item.word.toLowerCase()

      )) {

        showMessage("parentLibraryDuplicate");

      } else {

        words.push(item);

        localStorage.setItem(
          LIBRARY_KEY,
          JSON.stringify(words)
        );

        showMessage("parentLibrarySaved");

      }

    } catch (error) {

      console.error(
        "HeartSync word library:",
        error
      );

      showMessage("parentLibraryStorageError");

    }

    message.scrollIntoView({
      block: "nearest"
    });

  });

}

// ===== End HeartSync My Word Library V1 =====
  // ===== HeartSync My Word Library Display =====

const libraryBtn =
  document.getElementById("hs-parent-library-btn");

const libraryPanel =
  document.getElementById("hs-parent-library-panel");

const libraryBack =
  document.getElementById("hs-parent-library-back");

const libraryAdd =
  document.getElementById("hs-parent-library-add");

const libraryCount =
  document.getElementById("hs-parent-library-count");

const libraryList =
  document.getElementById("hs-parent-library-list");

const libraryEmpty =
  document.getElementById("hs-parent-library-empty");

const libraryMessage =
  document.getElementById("hs-parent-library-message");


// ===== 生成單詞卡片 =====

function createLibraryCard(item) {

  const card = document.createElement("article");

  card.className = "hs-library-card";


  // ===== 單詞及拍數 =====

  const heading = document.createElement("div");

  heading.className =
    "hs-library-card-heading";

  const title = document.createElement("h3");

  title.textContent = item.word;


  const beats = document.createElement("span");

  beats.className = "hs-library-beats";

  beats.textContent = t(

    item.totalBeats === 1

      ? "parentBeatCountOne"

      : "parentBeatCount"

  ).replace("{n}", item.totalBeats);


  heading.append(title, beats);

  card.appendChild(heading);


  // ===== 音節及主要重音 =====

  const syllableRow =
    document.createElement("div");

  syllableRow.className =
    "hs-library-syllables";


  item.syllables.forEach(part => {

    const span = document.createElement("span");

    span.className = "hs-parent-syllable";

    span.textContent = part;

    if (part === part.toUpperCase()) {

      span.classList.add("is-stressed");

    }

    syllableRow.appendChild(span);

  });


  card.appendChild(syllableRow);


  // ===== 操作按鈕 =====

  const actions = document.createElement("div");

  actions.className = "hs-library-actions";


  const playBtn = document.createElement("button");

  playBtn.type = "button";

  playBtn.className = "hs-library-play";

  playBtn.textContent = t("parentLibraryPlay");


  const editBtn = document.createElement("button");

  editBtn.type = "button";

  editBtn.className = "hs-library-edit";

  editBtn.textContent = t("parentLibraryEdit");

// ===== 編輯已儲存的單詞 =====

editBtn.addEventListener("click", () => {

  if (parents.hidden || libraryPanel.hidden) return;

  invalidatePreview();


  // ===== 記錄原有單詞資料 =====

  editingLibraryWord = {

    ...item,

    syllables: [...item.syllables]

  };


  // ===== 自動填入原有內容 =====

  wordInput.value = item.word;

  syllablesInput.value =
    item.syllables.join(" · ");


  previewData = {

    word: item.word,

    syllables: [...item.syllables],

    totalBeats: item.totalBeats

  };


  // ===== 開啟編輯介面 =====

  libraryPanel.hidden = true;

  createBtn.click();

  renderPreview();

});


  const deleteBtn = document.createElement("button");

  deleteBtn.type = "button";

  deleteBtn.className = "hs-library-delete";

  deleteBtn.textContent = t("parentLibraryDelete");

// ===== 刪除已儲存的單詞 =====

deleteBtn.addEventListener("click", () => {

  if (parents.hidden || libraryPanel.hidden) return;


  // ===== 刪除前確認 =====

  const confirmed = window.confirm(

    t("parentLibraryDeleteConfirm")
      .replace("{word}", item.word)

  );

  if (!confirmed) return;


  try {

    const words = readParentWordLibrary();


    // ===== 尋找原有單詞 =====

    const index = words.findIndex(saved =>

      saved.word.toLowerCase() ===
        item.word.toLowerCase()

    );


    // ===== 防止誤刪已修改的資料 =====

    if (

      index === -1 ||

      JSON.stringify(words[index]) !==
        JSON.stringify(item)

    ) {

      renderParentLibrary();

      libraryMessage.textContent =
        t("parentLibraryDeleteConflict");

      libraryAdd.focus();

      return;

    }


    // ===== 移除指定單詞 =====

    words.splice(index, 1);


    // ===== 更新瀏覽器儲存資料 =====

    localStorage.setItem(

      LIBRARY_KEY,

      JSON.stringify(words)

    );


  } catch (error) {

    console.error(
      "HeartSync delete word:",
      error
    );

    libraryMessage.textContent =
      t("parentLibraryStorageError");

    return;

  }


  // ===== 更新單詞庫畫面 =====

  renderParentLibrary();

  libraryMessage.textContent =
    t("parentLibraryDeleted")
      .replace("{word}", item.word);

  libraryAdd.focus();

});

// ===== End 刪除已儲存的單詞 =====


  // ===== 開啟已儲存單詞的學習課程 =====

  playBtn.addEventListener("click", () => {

    if (parents.hidden || libraryPanel.hidden) return;

    libraryMessage.textContent = "";

    stopParentSpeech();


    try {

      const opened =
        window.heartSyncOpenCustomCourse?.(item);

      if (!opened) {

        libraryMessage.textContent =
          t("parentCustomStartFailed");

      }

    } catch (error) {

      console.error(
        "HeartSync library activity:",
        error
      );

      window.heartSyncNavigate?.("parents");

      libraryMessage.textContent =
        t("parentCustomStartFailed");

    }

  });


  actions.append(playBtn, editBtn, deleteBtn);

  card.appendChild(actions);

  return card;

}


// ===== 讀取及顯示個人單詞庫 =====

function renderParentLibrary() {

  libraryList.replaceChildren();

  libraryMessage.textContent = "";

  libraryEmpty.hidden = true;

  libraryCount.textContent = "";


  try {

    const words = readParentWordLibrary();


    libraryCount.textContent = t(

      words.length === 1

        ? "parentLibraryCountOne"

        : "parentLibraryCount"

    ).replace("{n}", words.length);


    // ===== 沒有已儲存單詞 =====

    if (!words.length) {

      libraryEmpty.hidden = false;

      return;

    }


    // ===== 自動生成所有單詞卡片 =====

    words.forEach(item => {

      libraryList.appendChild(
        createLibraryCard(item)
      );

    });


  } catch (error) {

    console.error(
      "HeartSync read library:",
      error
    );

    libraryMessage.textContent =
      t("parentLibraryStorageError");

  }

}


// ===== 開啟及關閉單詞庫 =====

if (
  libraryBtn &&
  libraryPanel &&
  libraryBack &&
  libraryAdd &&
  libraryCount &&
  libraryList &&
  libraryEmpty &&
  libraryMessage
) {


  // ===== 開啟 My Word Library =====

  libraryBtn.addEventListener("click", () => {

    stopParentSpeech();

    hero.hidden = true;

    grid.hidden = true;

    createPanel.hidden = true;

    libraryPanel.hidden = false;

    renderParentLibrary();

    window.scrollTo(0, 0);

    libraryBack.focus();

  });


  // ===== 返回家長專區 =====

  libraryBack.addEventListener("click", () => {

    libraryPanel.hidden = true;

    hero.hidden = false;

    grid.hidden = false;

    window.scrollTo(0, 0);

    libraryBtn.focus();

  });


  // ===== 建立新單詞 =====

  libraryAdd.addEventListener("click", () => {

    libraryPanel.hidden = true;

    wordInput.value = "";

    syllablesInput.value = "";

    invalidatePreview();

    createBtn.click();

  });


  // ===== 中英文切換 =====

  languageSelect?.addEventListener("change", () => {

    if (!libraryPanel.hidden) {

      renderParentLibrary();

    }

  });


  // ===== 同步其他分頁的單詞庫更新 =====

  window.addEventListener("storage", event => {

    if (
      (event.key === LIBRARY_KEY || event.key === null) &&
      !libraryPanel.hidden
    ) {

      renderParentLibrary();

    }

  });


  // ===== 正式啟用單詞庫按鈕 =====

  libraryBtn.disabled = false;

}

// ===== End HeartSync My Word Library Display =====
  function renderPreview() {
   // ===== 自動切換建立及編輯模式 =====

const editing = editingLibraryWord !== null;

const editorTitle = document.getElementById(
  "hs-parent-create-title"
);

const titleKey = editing

  ? "parentLibraryEditTitle"

  : "parentsCreateTitle";


if (editorTitle) {

  editorTitle.dataset.i18n = titleKey;

  editorTitle.textContent = t(titleKey);

}


const backKey = editing

  ? "parentReturnToLibrary"

  : "back";

backBtn.dataset.i18n = backKey;

backBtn.textContent = t(backKey);


if (saveBtn) {

  const saveKey = editing

    ? "parentLibraryUpdate"

    : "parentSaveWord";

  saveBtn.dataset.i18n = saveKey;

  saveBtn.textContent = t(saveKey);

  saveBtn.disabled = !previewData;

}
    if (tryBtn) {

  tryBtn.disabled = !previewData;

}
    if (listenBtn) {

  listenBtn.disabled =
    !previewData || !speechSupported;

}

    if (!previewData) {

      preview.hidden = true;

      return;

    }


const {
  word,
  meaning = "",
  syllables
} = previewData;

previewWord.textContent = word;

previewMeaning.textContent = meaning;

previewMeaning.hidden = !meaning;
    previewSyllables.replaceChildren();

    previewNotes.replaceChildren();


    // ===== 音節及重音 =====

    syllables.forEach((part) => {

      const chip = document.createElement("span");

      chip.className = "hs-parent-syllable";

      chip.textContent = part;

      if (part === part.toUpperCase()) {

        chip.classList.add("is-stressed");

      }

      previewSyllables.appendChild(chip);

    });


    // ===== 計算總拍數 =====

    const beats = syllables.length;

    previewBeats.textContent = t(
      beats === 1
        ? "parentBeatCountOne"
        : "parentBeatCount"
    ).replace("{n}", beats);


    // ===== 生成四分音符 =====

    syllables.forEach((part, index) => {

      const note = document.createElement("div");

      note.className = "hs-parent-note";

      const symbol = document.createElement("span");

      symbol.className = "hs-parent-note-symbol";

      symbol.textContent = "♩";

      const label = document.createElement("span");

      label.className = "hs-parent-note-label";

      label.textContent = t(
        "parentBeatLabel"
      ).replace("{n}", index + 1);

      note.appendChild(symbol);

      note.appendChild(label);

      previewNotes.appendChild(note);

    });

    preview.hidden = false;

  }


 // ===== 生成自訂單詞 =====

form.addEventListener("submit", async (event) => {

  event.preventDefault();

  const thisRequest = ++requestId;

  showMessage("");

stopParentSpeech();

previewData = null;

renderPreview();

  const word = wordInput.value.trim();
const meaning = meaningInput.value.trim();

if (!meaning) {
  showMessage("請輸入中文詞義！");
  meaningInput.focus();
  return;
}

  // ===== 檢查英文單詞 =====

  if (!/^[A-Za-z]+$/.test(word)) {

    showMessage("parentWordInvalid");

    return;

  }


  // ===== 自動識別音節及重音 =====

  let syllableText = syllablesInput.value.trim();

  let autoKey = "";

  if (!syllableText) {

    showMessage("parentAutoLoading");

    let words;

    try {

      words = await loadDictionary();

    } catch (error) {

      if (
        thisRequest === requestId &&
        !parents.hidden &&
        !createPanel.hidden
      ) {
        showMessage("parentAutoUnavailable");
      }

      return;

    }

    if (
      thisRequest !== requestId ||
      parents.hidden ||
      createPanel.hidden
    ) return;


    const lookup = word.toLowerCase();

    const entry =
      Object.prototype.hasOwnProperty.call(
        words,
        lookup
      ) ? words[lookup] : null;


    // ===== 字典未收錄 =====

    if (!entry) {

      showMessage("parentAutoNotFound");

      return;

    }


    // ===== 取得音節及重音資料 =====

    const [
      count,
      stress,
      suggestion,
      alternative
    ] = entry;


    // ===== 無法確定文字分段 =====

    if (!suggestion) {

      showMessage(
        alternative
          ? "parentAutoManualVariant"
          : stress
            ? "parentAutoManualStress"
            : "parentAutoManual",

        { n: count, s: stress }
      );

      return;

    }


    // ===== 自動填入音節 =====

    syllableText = suggestion;

    syllablesInput.value = suggestion;

    autoKey = alternative
      ? "parentAutoVariant"
      : "parentAutoSuggested";

  }


  const syllables = syllableText

    .split(/[·.]/)

    .map(part => part.trim());


  // ===== 檢查音節格式 =====

  if (
    !syllables.length ||
    syllables.some(
      part => !/^[A-Za-z]+$/.test(part)
    )
  ) {

    showMessage("parentSyllablesInvalid");

    return;

  }


  // ===== 確認拼寫一致 =====

  if (
    syllables.join("").toLowerCase() !==
    word.toLowerCase()
  ) {

    showMessage("parentSyllablesMismatch");

    return;

  }


  // ===== 建立學習資料 =====

  previewData = {

    word: word,

    syllables: syllables,

    totalBeats: syllables.length

  };

  renderPreview();

  if (autoKey) {

    showMessage(autoKey);

  }

});


// ===== 修改內容後清除舊預覽 =====

function invalidatePreview() {

  requestId++;

  stopParentSpeech();

  previewData = null;

  renderPreview();

  showMessage("");

}

// 更換單詞時清除舊音節

wordInput.addEventListener("input", () => {

  syllablesInput.value = "";

  invalidatePreview();

});


// 保留家長手動修正音節功能

syllablesInput.addEventListener(
  "input",
  invalidatePreview
);


// ===== 語言切換時更新預覽 =====

languageSelect?.addEventListener("change", () => {

  showMessage(messageKey, messageParams);

  renderPreview();

});


// ===== 離開頁面時取消舊查詢 =====

const panelObserver = new MutationObserver(() => {

  if (parents.hidden || createPanel.hidden) {

    requestId++;
    stopParentSpeech();

    if (messageKey === "parentAutoLoading") {

      showMessage("");

    }

  }

});

panelObserver.observe(parents, {
  attributes: true,
  attributeFilter: ["hidden"]
});

panelObserver.observe(createPanel, {
  attributes: true,
  attributeFilter: ["hidden"]
});


// ===== 正式啟用建立單詞按鈕 =====

createBtn.disabled = false;

})();

// ===== End HeartSync Parent-Created Learning V1 =====

// ===== HeartSync My Words World V1 =====

(function () {

  const worldPage = document.getElementById(
    "learning-world-selection"
  );

  const playPage =
    document.getElementById("play");

  const button =
    document.getElementById("world-mywords-btn");

  const status =
    document.getElementById("hs-mywords-status");


  if (
    !worldPage ||
    !playPage ||
    !button ||
    !status
  ) return;


  // ===== 提示訊息 =====

  function showStatus(key) {

    status.textContent = key
      ? (window.heartSyncTranslate?.(key) ?? key)
      : "";

    status.hidden = !key;

    if (key) {

      status.dataset.i18n = key;

    } else {

      status.removeAttribute("data-i18n");

    }

  }


  // ===== 確認學習功能已準備完成 =====

  function refreshMyWordsWorld() {

    button.disabled =

      typeof window.heartSyncReadWordLibrary
        !== "function" ||

      typeof window.heartSyncOpenMyWordsWorld
        !== "function" ||

      typeof window.heartSyncNavigate
        !== "function";


    showStatus(

      button.disabled
        ? "parentCustomStartFailed"
        : ""

    );

  }


  window.heartSyncRefreshMyWords =
    refreshMyWordsWorld;


  // ===== 點擊 My Words 橫幅 =====

  button.addEventListener("click", () => {

    if (
      button.disabled ||
      worldPage.hidden ||
      playPage.hidden
    ) return;


    showStatus("");

    let words;


    // ===== 讀取個人單詞庫 =====

    try {

      words =
        window.heartSyncReadWordLibrary();

    } catch (error) {

      console.error(
        "HeartSync My Words library:",
        error
      );

      showStatus("worldMyWordsStorageError");

      return;

    }


    try {


      // ===== 尚未建立任何單詞 =====

      if (words.length === 0) {

        const editor = document.getElementById(
          "hs-parent-create-panel"
        );

        const libraryBtn = document.getElementById(
          "hs-parent-library-btn"
        );


        if (
          !editor ||
          (
            editor.hidden &&
            (!libraryBtn || libraryBtn.disabled)
          )
        ) {

          showStatus("parentCustomStartFailed");

          return;

        }


        window.heartSyncNavigate("parents");


        // 保留尚未完成的編輯內容

        if (editor.hidden) {

          libraryBtn.click();

        }

        return;

      }


      // ===== 開啟個人化學習世界 =====

      if (!window.heartSyncOpenMyWordsWorld()) {

        showStatus("parentCustomStartFailed");

      }


    } catch (error) {

      console.error(
        "HeartSync My Words activity:",
        error
      );

      showStatus("parentCustomStartFailed");

    }

  });


  // ===== 返回網站時重新確認 =====

  window.addEventListener(
    "pageshow",
    refreshMyWordsWorld
  );


  // ===== 正式啟用橫幅 =====

  refreshMyWordsWorld();

})();

// ===== End HeartSync My Words World V1 =====


// ===== HeartSync Learning Journey V1 =====

(function () {

  const card = document.querySelector(
    "#parents .hs-parent-journey"
  );

  if (
    !card ||
    !document.getElementById("hs-journey-list")
  ) return;

  const key = "heartsync-learning-journey-v1";

  const $ = id => document.getElementById(id);

  const worlds = {
    fruits: ["Fruits", "水果"],
    transport: ["Transport", "交通工具"],
    animals: ["Animals", "動物"],
    colors: ["Colors", "顏色"],
    numbers: ["Numbers", "數字"],
    food: ["Food", "食物"],
    shapes: ["Shapes", "形狀"],
    family: ["Family", "家庭"],
    mywords: ["My Words", "我的單詞"]
  };

  const zh = () =>
    $("language-select")?.value === "zh";

  const text = (en, cn) => zh() ? cn : en;

  const set = (id, value) => {
    $(id).textContent = value;
  };

  const list = $("hs-journey-list");

  let writeFailed = false;


// ===== HeartSync Learning History Privacy =====

const recordingKey =
  "heartsync-learning-recording-v1";

const recordingToggle =
  $("hs17-save-history");

const recordingStatus =
  $("hs17-save-status");

let recordingBlocked = false;


function recordingEnabled() {

  return Boolean(recordingToggle) &&

    !recordingBlocked &&

    localStorage.getItem(recordingKey) === "on";

}


function renderRecordingPreference() {

  if (!recordingToggle || !recordingStatus) return;

  try {

    const enabled =
      localStorage.getItem(recordingKey) === "on";

    recordingToggle.checked = enabled;
    recordingToggle.disabled = false;

    recordingStatus.textContent = recordingBlocked

      ? text(
          "Setting update failed. Recording is paused in this tab; other tabs may keep their previous setting.",
          "未能更新設定。此分頁已暫停記錄，其他分頁可能仍沿用先前設定。"
        )

      : enabled

        ? text(
            "Recording is on.",
            "學習記錄已啟用。"
          )

        : text(
            "Recording is off.",
            "學習記錄已關閉。"
          );

  } catch (error) {

    recordingToggle.checked = false;
    recordingToggle.disabled = true;

    recordingStatus.textContent = text(
      "Storage unavailable. New practices will not be saved.",
      "暫時無法使用瀏覽器儲存，不會儲存新的練習。"
    );

  }

}


recordingToggle?.addEventListener("change", () => {

  try {

    if (recordingToggle.checked) {

      localStorage.setItem(recordingKey, "on");

    } else {

      localStorage.removeItem(recordingKey);

    }

    recordingBlocked = false;

  } catch (error) {

    recordingBlocked = true;

  }

  render();

});

// ===== End HeartSync Learning History Privacy =====
  // ===== 驗證學習資料 =====

  const valid = r =>
    r &&
    typeof r.word === "string" &&
    r.word.length > 0 &&
    r.word.length <= 60 &&
    Object.prototype.hasOwnProperty.call(
      worlds, r.world
    ) &&
    ["word", "music"].includes(r.kind) &&
    Number.isSafeInteger(r.count) &&
    r.count > 0 &&
    typeof r.last === "string" &&
    Number.isFinite(Date.parse(r.last));


  // ===== 讀取學習記錄 =====

  function read() {

    const raw = localStorage.getItem(key);

    const rows = raw === null
      ? []
      : JSON.parse(raw);

    if (
      !Array.isArray(rows) ||
      !rows.every(valid)
    ) {
      throw new Error("Invalid learning history");
    }

    return rows;

  }


// ===== Parents Studio: local activity summary =====

function renderStudio(rows) {

  if (!$("hs15-overview")) return;

  const available = Array.isArray(rows);

  let wordCount = 0;
  let musicCount = 0;
  let last = null;

  if (available) {

    rows.forEach(r => {

      if (r.kind === "word") {
        wordCount += r.count;
      }

      if (r.kind === "music") {
        musicCount += r.count;
      }

      if (
        !last ||
        Date.parse(r.last) > Date.parse(last)
      ) {
        last = r.last;
      }

    });

  }

  const total = wordCount + musicCount;

  set(
    "hs15-word-count",
    available ? wordCount : "—"
  );

  set(
    "hs15-music-count",
    available ? musicCount : "—"
  );

  $("hs15-word-bar").style.width = total
    ? `${100 * wordCount / total}%`
    : "0%";

  $("hs15-music-bar").style.width = total
    ? `${100 * musicCount / total}%`
    : "0%";

  set(

    "hs15-last",

    last

      ? new Date(last).toLocaleDateString(
          zh() ? "zh-HK" : "en-GB"
        )

      : available

        ? text("No record yet", "暫未有記錄")

        : text("Unavailable", "暫無法讀取")

  );

}
  
// ===== HeartSync Learning Timeline =====

const timelineLimit = 300;


function collectEvents(rows) {

  const events = [];

  rows.forEach(row => {

    if (row.recent === undefined) return;

    if (
      !Array.isArray(row.recent) ||
      row.recent.length > row.count ||
      !row.recent.every(at =>
        typeof at === "string" &&
        Number.isFinite(Date.parse(at))
      )
    ) {
      throw new Error("Invalid detailed history");
    }

    row.recent.forEach(at => {
      events.push({ row, at });
    });

  });

  return events.sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at)
  );

}


function keepRecentEvents(rows) {

  const recent =
    collectEvents(rows).slice(0, timelineLimit);

  rows.forEach(row => delete row.recent);

  recent.forEach(({ row, at }) => {

    (row.recent ??= []).push(at);

  });

}


function localDay(date) {

  return [

    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate()

  ].join("-");

}


function renderTimeline(rows) {

  const chart = $("hs16-chart");
  const history = $("hs16-list");

  if (!chart || !history) return;

  chart.replaceChildren();
  history.replaceChildren();

  try {

    if (!Array.isArray(rows)) {
      throw new Error("History unavailable");
    }

    const events = collectEvents(rows);

    const locale =
      zh() ? "zh-HK" : "en-GB";

    const now = new Date();


    // ===== Last seven calendar days =====

    const days = Array.from(
      { length: 7 },
      (_, i) => {

        const date = new Date(now);

        date.setDate(
          now.getDate() - (6 - i)
        );

        return {
          date,
          key: localDay(date),
          count: 0
        };

      }
    );

    const byDay = new Map(
      days.map(day => [day.key, day])
    );

    events.forEach(({ at }) => {

      const day = byDay.get(
        localDay(new Date(at))
      );

      if (day) day.count++;

    });

    const peak = Math.max(
      1, ...days.map(d => d.count)
    );


    // ===== Render chart =====

    days.forEach(day => {

      const item = document.createElement("div");
      item.className = "hs16-day";

      const count = document.createElement("strong");
      count.textContent = day.count;

      const track = document.createElement("div");
      track.className = "hs16-track";

      track.setAttribute("aria-hidden", "true");

      const fill = document.createElement("div");
      fill.className = "hs16-fill";

      fill.style.height =
        `${100 * day.count / peak}%`;

      const label = document.createElement("span");

      label.textContent = day.date.toLocaleDateString(

        locale,

        {
          month: "numeric",
          day: "numeric"
        }

      );

      track.append(fill);

      item.append(count, track, label);

      chart.append(item);

    });


    const total = days.reduce(
      (n, d) => n + d.count, 0
    );

    set("hs16-status", text(

      `${total} retained records in the last 7 days`,

      `最近 7 天保留了 ${total} 次詳細練習記錄`

    ));


    // ===== Recent completed activities =====

    if (!events.length) {

      history.textContent = text(

        "No detailed practice recorded yet.",

        "暫未有逐次練習記錄。"

      );

    }

    events.slice(0, 20).forEach(({ row, at }) => {

      const item = document.createElement("div");
      item.className = "hs16-item";

      const title = document.createElement("strong");

      title.textContent = row.word;

      const sub = document.createElement("small");

      sub.textContent =

        worlds[row.world][zh() ? 1 : 0] + " · " +

        (row.kind === "music"

          ? text("Music practice", "音樂練習")

          : text("Word practice", "單詞練習")) +

        " · " +

        new Date(at).toLocaleString(locale, {

          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"

        });

      item.append(title, sub);

      history.append(item);

    });


  } catch (error) {

    chart.replaceChildren();
    history.replaceChildren();

    set("hs16-status", text(

      "Detailed history is unavailable.",

      "暫時無法讀取逐次練習記錄。"

    ));

  }

}

// ===== End HeartSync Learning Timeline =====

  // ===== 顯示家長學習記錄 =====

  function render() {
renderRecordingPreference();
    set(
      "hs-journey-words-label",
      text("Words practised", "已練習單詞")
    );

    set(
      "hs-journey-practices-label",
     text("Completed practices", "已完成練習")
    );

    set(
      "hs-journey-worlds-label",
      text("Worlds explored", "已練習主題")
    );

    set(
      "hs-journey-open",
      text("View learning history", "查看學習記錄")
    );

    set(
      "hs-journey-clear",
      text("Clear learning history", "清除學習記錄")
    );

    list.replaceChildren();

    try {

      const rows = read();
renderStudio(rows);
renderTimeline(rows);
      const wordRows = rows.filter(
        r => r.kind === "word"
      );

      set(
        "hs-journey-words",
        new Set(
          wordRows.map(r => r.word.toLowerCase())
        ).size
      );

      set(
        "hs-journey-practices",
        rows.reduce((n, r) => n + r.count, 0)
      );

      set(
        "hs-journey-worlds",
        new Set(rows.map(r => r.world)).size
      );


      // 尚未有學習記錄

      if (!rows.length) {

        list.textContent = text(
          "No practice recorded yet. Every little step matters.",
          "暫時未有練習記錄。每一小步都值得珍惜。"
        );

      }


      // 顯示最近 20 項單詞及音樂練習

      rows.sort(
        (a, b) =>
          Date.parse(b.last) - Date.parse(a.last)
      ).slice(0, 20).forEach(r => {

        const row = document.createElement("div");

        row.className = "hs-journey-row";

        const info = document.createElement("div");

        const title = document.createElement("strong");

        title.textContent = r.word;

        const sub = document.createElement("small");

        sub.textContent =
          worlds[r.world][zh() ? 1 : 0] +
          " · " +
          (
            r.kind === "music"
              ? text("Music practice", "音樂練習")
              : text("Word practice", "單詞練習")
          ) +
          " · " +
          new Date(r.last).toLocaleDateString(
            zh() ? "zh-HK" : "en-GB"
          );

        const count = document.createElement("span");

        count.textContent = "× " + r.count;

        info.append(title, sub);

        row.append(info, count);

        list.append(row);

      });


      // 資料儲存說明

      set(
        "hs-journey-notice",
        writeFailed
          ? text(
              "Unable to save the latest practice.",
              "未能儲存最近一次練習。"
            )
          : text(
"Learning history is stored in this browser. Practice counts do not measure accuracy or mastery.",
"學習記錄儲存在此瀏覽器。練習次數不代表準確度或掌握程度。"
            )
      );

    } catch (error) {
renderStudio(null);
renderTimeline(null);
      ["words", "practices", "worlds"].forEach(
        id => set("hs-journey-" + id, "—")
      );

      list.textContent = text(
        "Learning history is unavailable.",
        "暫時無法讀取學習記錄。"
      );

      set(
        "hs-journey-notice",
        text(
          "Please check browser storage.",
          "請檢查瀏覽器儲存設定。"
        )
      );

    }

  }


  // ===== 儲存完成的練習 =====

  window.heartSyncRecordPractice = function (
    word, world, kind
  ) {

    try {
if (!recordingEnabled()) return;
      const record = {
        word,
        world,
        kind,
        count: 1,
        last: new Date().toISOString()
      };

      if (!valid(record)) return;

const rows = read();

collectEvents(rows);

const existing = rows.find(
        r =>
          r.word.toLowerCase() ===
            word.toLowerCase() &&
          r.world === world &&
          r.kind === kind
      );


if (existing) {

  existing.count++;
  existing.last = record.last;

  (existing.recent ??= []).push(record.last);

} else {

  record.recent = [record.last];

  rows.push(record);

}

keepRecentEvents(rows);

      localStorage.setItem(
        key,
        JSON.stringify(rows)
      );

      writeFailed = false;

    } catch (error) {

      writeFailed = true;

    }

    render();

  };


  // ===== 清除學習記錄 =====

  $("hs-journey-clear").addEventListener(
    "click",
    () => {

      const confirmed = window.confirm(
        text(
          "Clear learning history on this browser? Your saved words will be kept.",
          "確定清除此瀏覽器的學習記錄？已儲存單詞將保留。"
        )
      );

      if (!confirmed) return;

      try {

        localStorage.removeItem(key);

        writeFailed = false;

      } catch (error) {

        writeFailed = true;

      }

      render();

    }
  );


  // ===== 中英文及資料同步 =====

  $("language-select")?.addEventListener(
    "change",
    render
  );

  $("hs-journey-details").addEventListener(
    "toggle",
    render
  );
  
window.addEventListener("hashchange", () => {

  if (location.hash === "#parents") {
    render();
  }

});

  window.addEventListener("storage", event => {


if (
  event.key === key ||
  event.key === recordingKey ||
  event.key === null
) render();

  });

  render();

})();

// ===== End HeartSync Learning Journey V1 =====




// ===== HeartSync 3.0 Chapter Motion =====

(() => {

  "use strict";

  function initChapterMotion() {

    const home =
      document.getElementById("home");

    if (!home) return;


    const track =
      home.querySelector(".hs3-scroll-track");

    const number =
      home.querySelector(".hsad-big-number");

    const star =
      home.querySelector(".hsad-star-visual");


    if (!track || !number || !star) return;


    const reduce =
      window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      );


    let frame = 0;


    const clamp = n =>
      Math.max(0, Math.min(1, n));


    const ease = n => {

      const t = clamp(n);

      return t * t * (3 - 2 * t);

    };


    // Connect with the previous scroll system.

    function render() {

      frame = 0;


      const active =

        !home.hidden &&

        track.classList.contains(
          "hs3-is-moving"
        ) &&

        !reduce.matches;


      home.classList.toggle(
        "hs4-motion-active",
        active
      );


      if (!active) return;


      const vh =
        Math.max(1, window.innerHeight);


      const nr =
        number.parentElement
          .getBoundingClientRect();


      const sr =
        star.getBoundingClientRect();


      // Statistics reveal.

      const p = ease(
        (vh - nr.top) / (vh * .65)
      );


      number.style.setProperty(
        "--hs4-number-scale",
        (0.94 + 0.06 * p).toFixed(4)
      );


      number.style.setProperty(
        "--hs4-number-y",
        `${14 * (1 - p)}px`
      );


      // Golden star parallax.

      const q = clamp(
        (vh - sr.top) /
        (vh + sr.height)
      );


      star.style.setProperty(
        "--hs4-star-y",
        `${24 * (.5 - q)}px`
      );


      star.style.setProperty(
        "--hs4-star-rotation",
        `${-4 + 8 * q}deg`
      );


      star.style.setProperty(
        "--hs4-star-scale",
        (
          1 + .035 *
          Math.sin(Math.PI * q)
        ).toFixed(4)
      );

    }


    function schedule() {

      if (!frame) {

        frame =
          requestAnimationFrame(render);

      }

    }


    // Efficient scroll updates.

    window.addEventListener(
      "scroll",
      schedule,
      { passive: true }
    );


    window.addEventListener(
      "resize",
      schedule,
      { passive: true }
    );


    window.addEventListener(
      "hashchange",
      schedule
    );


    // Respect system motion preferences.

    if (reduce.addEventListener) {

      reduce.addEventListener(
        "change",
        schedule
      );

    } else {

      reduce.addListener(schedule);

    }


    // Synchronise with the existing motion button.

    if ("MutationObserver" in window) {

      const observer =
        new MutationObserver(schedule);


      observer.observe(track, {

        attributes: true,

        attributeFilter: ["class"]

      });


      observer.observe(home, {

        attributes: true,

        attributeFilter: ["hidden"]

      });

    }


    schedule();

  }


  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initChapterMotion,
      { once: true }
    );

  } else {

    initChapterMotion();

  }

})();

// ===== End HeartSync 3.0 Chapter Motion =====

// ===== HeartSync 3.0 Touch the Light =====

(() => {

  const section =
    document.getElementById("hs-light");

  const button =
    document.getElementById("hs7-tap");

  if (!section || !button) return;

  const dots =
    section.querySelectorAll(".hs7-dots i");

  const status =
    section.querySelector(".hs7-status");

  const language =
    document.getElementById("language-select");

  const reduce = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  let tone = 0;

  button.disabled = false;

  button.addEventListener("click", () => {

    tone = (tone + 1) % dots.length;

    section.dataset.tone = String(tone);

    dots.forEach((dot, i) => {

      dot.classList.toggle(
        "active",
        i === tone
      );

    });

    const manualReduce = document.querySelector(
      '[data-hsb-motion][aria-pressed="true"]'
    );

    button.classList.remove("hs7-lit");

    if (!reduce.matches && !manualReduce) {

      void button.offsetWidth;

      button.classList.add("hs7-lit");

    }

    const en = [
      "Lilac",
      "Coral",
      "Blue",
      "Gold",
      "Teal"
    ];

    const zh = [
      "星光紫",
      "珊瑚粉",
      "柔藍",
      "淡金",
      "共融青"
    ];

    status.textContent = language?.value === "zh"

      ? `燈光：${zh[tone]}`

      : `Light: ${en[tone]}`;

  });

})();

// ===== End HeartSync 3.0 Touch the Light =====

// ===== HeartSync 3.0 Language Meets Rhythm =====

(() => {

  const section =
    document.getElementById("hs-rhythm");

  if (!section) return;

  const buttons = [
    ...section.querySelectorAll(".hs8-syllable")
  ];

  const statusEn =
    section.querySelector(".hs8-status .hsad-en");

  const statusZh =
    section.querySelector(".hs8-status .hsad-zh");

  const language =
    document.getElementById("language-select");

  const syllables = ["ba", "NA", "na"];


  function updateLabels() {

    const chinese = language?.value === "zh";

    buttons.forEach((button, i) => {

      button.setAttribute(

        "aria-label",

        chinese

          ? `${syllables[i]}，第 ${i + 1} 拍${i === 1 ? "，重讀音節" : ""}`

          : `${syllables[i]}, beat ${i + 1}${i === 1 ? ", stressed syllable" : ""}`

      );

    });

  }


  buttons.forEach((button, i) => {

    button.disabled = false;

    button.addEventListener("click", () => {

      section.dataset.active = String(i);

      buttons[1]
        .querySelector(".hs8-letter")
        .textContent = "NA";

      buttons.forEach((item, j) => {

        item.setAttribute(
          "aria-pressed",
          String(i === j)
        );

      });

      statusEn.textContent =
        `Beat ${i + 1} of 3${i === 1 ? " · Stressed syllable" : ""}`;

      statusZh.textContent =
        `第 ${i + 1} 拍，共 3 拍${i === 1 ? " · 重讀音節" : ""}`;

    });

  });

  updateLabels();

  language?.addEventListener(
    "change",
    updateLabels
  );

})();

// ===== End HeartSync 3.0 Language Meets Rhythm =====

// ===== HeartSync 3.0 Trust Navigation =====

(() => {

  const trust =
    document.getElementById("hs10-trust");

  const about =
    document.getElementById("about");

  if (!trust || !about) return;


  function revealTrust() {

    requestAnimationFrame(() => {

      if (about.hidden) return;

      trust.focus({ preventScroll: true });

      const header =
        document.querySelector("body > header");

      const position = header

        ? getComputedStyle(header).position

        : "";

      const offset =

        position === "sticky" ||
        position === "fixed"

          ? header.getBoundingClientRect().height

          : 0;

      window.scrollTo({

        top: Math.max(
          0,
          window.scrollY +
          trust.getBoundingClientRect().top -
          offset - 20
        ),

        behavior: "instant"

      });

    });

  }


  document.querySelectorAll(
    "[data-hs10-open]"
  ).forEach(link => {

    link.addEventListener("click", event => {

      if (
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      ) return;

      if (
        typeof window.heartSyncNavigate
        !== "function"
      ) return;

      event.preventDefault();

      if (window.location.hash !== "#about") {

        window.addEventListener(
          "hashchange",
          () => {

            if (window.location.hash === "#about") {
              revealTrust();
            }

          },
          { once: true }
        );

        window.heartSyncNavigate("about");

      } else {

        window.heartSyncNavigate("about");

        revealTrust();

      }

    });

  });

})();

// ===== End HeartSync 3.0 Trust Navigation =====

// ===== HeartSync 3.0 Global Footer =====

(() => {

  const footer =
    document.getElementById("hs12-footer");

  const language =
    document.getElementById("language-select");

  if (!footer) return;

  let pending = null;


  function reveal(item) {

    if (!item.target) return;

    requestAnimationFrame(() => {

      if (location.hash !== "#" + item.page) return;

      const page =
        document.getElementById(item.page);

      if (!page || page.hidden) return;

      const target =

        page.querySelector(item.target) ||

        (item.page === "about" &&
         page.querySelector("#hs10-trust"));

      if (!target) return;


      const header =
        document.querySelector("body > header");

      const position = header

        ? getComputedStyle(header).position

        : "";

      const offset =

        header &&
        ["sticky", "fixed"].includes(position)

          ? header.getBoundingClientRect().height

          : 0;


      target.setAttribute("tabindex", "-1");

      target.focus({
        preventScroll: true
      });

      window.scrollTo({

        top: Math.max(

          0,

          scrollY +
          target.getBoundingClientRect().top -
          offset - 20

        ),

        behavior: "instant"

      });

    });

  }


  window.addEventListener("hashchange", () => {

    const item = pending;

    pending = null;

    if (
      item &&
      location.hash === "#" + item.page
    ) {
      reveal(item);
    }

  });


  footer.querySelectorAll(
    "a[data-hs12-page]"
  ).forEach(link => {

    link.addEventListener("click", event => {

      if (
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      ) return;

      if (
        typeof window.heartSyncNavigate
        !== "function"
      ) return;

      event.preventDefault();

      const item = {

        page: link.dataset.hs12Page,

        target: link.dataset.hs12Target

      };

      const samePage =
        location.hash === "#" + item.page;

      pending = samePage ? null : item;

      window.heartSyncNavigate(item.page);

      if (samePage) reveal(item);

    });

  });


  // Use the existing bilingual system.

  const buttons =
    footer.querySelectorAll("[data-hs12-lang]");


  function syncLanguage() {

    buttons.forEach(button => {

      button.setAttribute(

        "aria-pressed",

        String(
          button.dataset.hs12Lang ===
          language?.value
        )

      );

    });

  }


  buttons.forEach(button => {

    button.disabled = !language;

    button.addEventListener("click", () => {

      if (!language) return;

      language.value =
        button.dataset.hs12Lang;

      language.dispatchEvent(

        new Event("change", {
          bubbles: true
        })

      );

    });

  });


  language?.addEventListener(
    "change",
    syncLanguage
  );

  syncLanguage();

})();

// ===== End HeartSync 3.0 Global Footer =====



/* ===== HeartSync Mode 2: Follow the Light ===== */
(() => {

  const $ = id => document.getElementById(id);
  const play = $('play');
  const connection = $('drum-connection');
  const demo = $('heartsync-demo');
  const course = $('apple-learning');

  const zh = () =>
    $('language-select')?.value === 'zh';

  const tr = (en, cn) => zh() ? cn : en;

  // ===== Rhythm Library =====

  const patterns = [
    {
      en: 'Steady Beat',
      cn: '穩定四拍',
      bpm: 70,
      max: 80,
      slots: [[1,1],[1,1],[1,1],[1,1]]
    },
    {
      en: 'Waltz',
      cn: '三拍子',
      bpm: 68,
      max: 80,
      slots: [[1,2],[1,1],[1,1]]
    },
    {
      en: 'Syllable Rhythm',
      cn: '一長兩短',
      bpm: 65,
      max: 68,
      slots: [[.5,1],[.25,1],[.25,1],[1,0]]
    },
    {
      en: 'Tap & Rest',
      cn: '敲擊與休止',
      bpm: 72,
      max: 80,
      slots: [[1,1],[1,1],[1,2],[1,0]]
    }
  ];

  
  // ===== Music Library =====

  const melodyBars = bars => bars.map(bar =>
    bar.map(([note, length = 1]) =>
      [length, note ? 1 : 0, note]
    )
  );

  patterns.push(
    {
      en: 'Twinkle, Twinkle, Little Star',
      cn: '小星星',
      bpm: 70,
      max: 80,
      music: true,

      bars: melodyBars([
        [[60],[60],[67],[67]],
        [[69],[69],[67,2]],
        [[65],[65],[64],[64]],
        [[62],[62],[60,2]],

        [[67],[67],[65],[65]],
        [[64],[64],[62,2]],
        [[67],[67],[65],[65]],
        [[64],[64],[62,2]],

        [[60],[60],[67],[67]],
        [[69],[69],[67,2]],
        [[65],[65],[64],[64]],
        [[62],[62],[60,2]]
      ])
    },
    {
      en: 'Ode to Joy - opening theme',
      cn: '歡樂頌（開首主題）',
      bpm: 72,
      max: 80,
      music: true,

      bars: melodyBars([
        [[64],[64],[65],[67]],
        [[67],[65],[64],[62]],
        [[60],[60],[62],[64]],
        [[64,1.5],[62,.5],[62,2]],

        [[64],[64],[65],[67]],
        [[67],[65],[64],[62]],
        [[60],[60],[62],[64]],
        [[62,1.5],[60,.5],[60,2]]
      ])
    }
  );

  
  // ===== HeartSync Extended Music Library =====

  patterns.push(
    {
      en: 'Canon in D - opening theme',
      cn: 'D 大調卡農（開首主題）',
      bpm: 68,
      max: 80,
      music: true,

      bars: melodyBars([
        [[66,2],[64,2]],
        [[62,2],[61,2]],
        [[59,2],[57,2]],
        [[59,2],[61,2]],

        [[62,2],[61,2]],
        [[59,2],[57,2]],
        [[55,2],[54,2]],
        [[55,2],[52,2]]
      ])
    },
    {
      en: "Brahms' Lullaby",
      cn: '布拉姆斯搖籃曲',
      bpm: 66,
      max: 76,
      music: true,
      pickup: true,

      bars: melodyBars([
        [[64,.5],[64,.5]],

        [[67,1.5],[64,.5],[64,1]],
        [[67,1],[0,1],[64,.5],[67,.5]],

        [[72,1],[71,1.5],[69,.5]],
        [[69,1],[67,1],[62,.5],[64,.5]],

        [[65,1],[62,1],[62,.5],[64,.5]],
        [[65,1],[0,1],[62,.5],[65,.5]],

        [[71,.5],[69,.5],[67,1],[71,1]],
        [[72,1],[0,2]]
      ])
    }
  );

  // ===== End Extended Music Library =====
  const barsFor = p => p.bars ||
    Array.from({length:4}, () => p.slots);

  // ===== Game Interface =====

  const panel = document.createElement('section');

  panel.id = 'hs-rhythm-game';
  panel.hidden = true;

  panel.innerHTML = `
    <style>
      #hs-rhythm-game[hidden] {
        display:none!important;
      }

      #hs-rhythm-game {
        padding:clamp(18px,4vw,36px);
        border:1px solid #ded7eb;
        border-radius:24px;
        background:#f5f1fa;
        color:#292648;
        text-align:center;
        margin:20px 0;
        box-sizing:border-box;
      }

      #hs-rhythm-game h2 {
        color:#292648;
        margin:8px 0;
        font-size:clamp(25px,4vw,36px);
      }

      #hs-rhythm-game button,
      #hs-rhythm-game select {
        font:inherit;
        border-radius:14px;
        padding:12px 18px;
        cursor:pointer;
        border:1px solid #cfc3e7;
        background:white;
        color:#55418d;
        max-width:100%;
        margin:5px;
      }

      #hs-rhythm-game button:disabled {
        opacity:.55;
        cursor:default;
      }

      #hs-rhythm-game #hs-rhythm-start {
        background:#6250b4;
        color:white;
      }

      #hs-rhythm-game #hs-rhythm-track {
        display:flex;
        gap:6px;
        max-width:520px;
        margin:20px auto;
      }

      #hs-rhythm-game .rh-slot {
        min-width:0;
        border:2px solid #cbbfdd;
        background:white;
        border-radius:12px;
        padding:12px 3px;
        font-weight:bold;
        box-sizing:border-box;
      }

      #hs-rhythm-game .rh-slot.active {
        background:#ded2f3;
        border-color:#6250b4;
        outline:2px solid #6250b4;
      }

      #hs-rhythm-game .rh-slot.rest {
        border-style:dashed;
      }

      #hs-rhythm-game #hs-rhythm-pad {
        display:block;
        width:min(230px,70vw);
        aspect-ratio:1;
        border-radius:50%;
        border:8px solid #c8b6e4;
        background:#fffaf3;
        font-size:30px;
        margin:18px auto;
        touch-action:manipulation;
      }

      #hs-rhythm-game #hs-rhythm-pad.cue {
        background:#e3d8f5;
        border-color:#8971cd;
      }

      #play.hs-colourful
      #hs-rhythm-game
      #hs-rhythm-pad.cue {
        background:#ffe0a6;
        border-color:#b87536;
      }
    </style>

    <small>HEARTSYNC · MODE 2</small>

    <h2 id="hs-rhythm-title"></h2>
    <p id="hs-rhythm-intro"></p>

    <label for="hs-rhythm-pattern"
           id="hs-rhythm-label"></label>

    <select id="hs-rhythm-pattern"></select>

    <div style="margin:12px auto;max-width:400px">

      <label for="hs-rhythm-bpm">
        Tempo · BPM
      </label>

      <br>

      <input id="hs-rhythm-bpm"
             type="range"
             min="65"
             max="80"
             step="1"
             value="70"
             style="width:90%;accent-color:#6250b4">

      <output id="hs-rhythm-speed">70 BPM</output>

    </div>

    <div id="hs-rhythm-track"></div>

    <p id="hs-rhythm-cue"
       style="font-weight:bold;min-height:1.5em">
    </p>

    <button id="hs-rhythm-pad"
            type="button"
            disabled>
    </button>

    <p id="hs-rhythm-result"
       role="status"
       aria-live="polite"
       style="min-height:1.5em">
    </p>

    <button id="hs-rhythm-watch"
            type="button"></button>

    <button id="hs-rhythm-start"
            type="button"></button>

    <button id="hs-rhythm-stop"
            type="button"
            disabled></button>

    <button id="hs-rhythm-back"
            type="button"></button>
  `;

  demo.after(panel);

  const select = $('hs-rhythm-pattern');
  const tempo = $('hs-rhythm-bpm');
  const track = $('hs-rhythm-track');
  const pad = $('hs-rhythm-pad');
  const cue = $('hs-rhythm-cue');
  const result = $('hs-rhythm-result');
  const watch = $('hs-rhythm-watch');
  const start = $('hs-rhythm-start');
  const stop = $('hs-rhythm-stop');

  let run = null;
  let frame = 0;
  let audio = null;

  const visible = () =>
    !panel.hidden &&
    !play.hidden &&
    course.hidden;

  const pattern = () =>
    patterns[Number(select.value) || 0];

  // ===== Bilingual Interface =====


  function language() {

    const selected = select.value || '0';

    const groups = [
      [false, tr('Rhythm Library','節奏庫')],
      [true, tr('Music Library','音樂庫')]
    ];

    select.replaceChildren(
      ...groups.map(([music,label]) => {

        const group =
          document.createElement('optgroup');

        group.label = label;

        patterns.forEach((p,i) => {

          if(Boolean(p.music) === music) {

            group.append(
              new Option(tr(p.en,p.cn),i)
            );

          }

        });

        return group;

      })
    );

    select.value = selected;

    $('hs-rhythm-title').textContent =
      tr('Follow the Light','燈光引導');

    $('hs-rhythm-intro').textContent = tr(
      'Choose a rhythm or melody. Listen and watch first, then tap at each note onset. Sound Effects controls all playback.',
      '選擇節奏或旋律。先聆聽與觀看，再於每個音符開始時敲鼓。音效開關控制所有聲音。'
    );

    $('hs-rhythm-label').textContent =
      tr('Choose an activity','選擇活動');

    watch.textContent =
      tr('Listen & Watch','聆聽及觀看');

    start.textContent =
      tr('Start Practice','開始跟拍');

    stop.textContent =
      tr('Stop','停止');

    $('hs-rhythm-back').textContent =
      tr('Back','返回');

    pad.textContent =
      tr('🥁 TAP','🥁 敲鼓');

  }


  // ===== Physical Drum Lighting =====

  function led(n,total=4) {

    const light =
      window.heartSyncReadDrumLight();

    window.heartSyncSendDrumCommand?.(
      `SYNC:${n}:${total}:${light.brightness}:${light.mode}`
    );

  }


  // ===== Rhythm and Music Selection =====

  function drawTrack(slots) {

    track.replaceChildren(
      ...slots.map(([length,kind,note]) => {

        const node =
          document.createElement('span');

        node.className =
          'rh-slot' + (!kind ? ' rest' : '');

        node.style.flex = `${length} 1 0`;

        node.textContent =
          !kind ? '○' :
          kind === 2 ? '◆' : '●';

        return node;

      })
    );

  }

  function updatePattern(resetTempo=false) {

    const p = pattern();

    tempo.max = p.max;

    if(resetTempo) tempo.value = p.bpm;

    $('hs-rhythm-speed').textContent =
      tempo.value + ' BPM';

    drawTrack(barsFor(p)[0]);

    cue.textContent = tr(
      'Ready when you are.',
      '準備好就可以開始。'
    );

    result.textContent = '';

  }

  // ===== Melody and Rhythm Audio =====

  const voices = new Set();

  function sound(s) {

    if(
      window.heartSyncSession?.sound !== true ||
      audio?.state !== 'running'
    ) return;

    try {

      const o = audio.createOscillator();
      const g = audio.createGain();

      const t = audio.currentTime;

      const duration = s.note
        ? (s.end-s.at)/1000 * .9
        : .10;

      o.type = s.note ? 'triangle' : 'sine';

      o.frequency.value = s.note
        ? 440 * Math.pow(2,(s.note-69)/12)
        : s.kind === 2 ? 480 : 320;

      g.gain.setValueAtTime(.001,t);

      g.gain.linearRampToValueAtTime(
        .035,t+.012
      );

      g.gain.exponentialRampToValueAtTime(
        .001,t+duration
      );

      o.connect(g);
      g.connect(audio.destination);

      const voice = {o,g};

      voices.add(voice);

      o.onended = () => {

        voices.delete(voice);

        o.disconnect();
        g.disconnect();

      };

      o.start(t);
      o.stop(t+duration+.01);

    } catch(error) {

      console.warn('HeartSync audio:',error);

    }

  }

  // Stop all remaining notes

  function stopSound() {

    for(const {o,g} of voices) {

      try {

        const t = audio.currentTime;

        g.gain.cancelScheduledValues(t);

        g.gain.setTargetAtTime(
          .001,t,.005
        );

        o.stop(t+.025);

      } catch {}

    }

    voices.clear();

  }

  // ===== Activity Controls =====

  function controls(active,practice=false) {

    select.disabled =
    tempo.disabled =
    watch.disabled =
    start.disabled = active;

    stop.disabled = !active;

    pad.disabled = !active || !practice;

  }

  // ===== Finish or Stop Activity =====

  function finish(
    completed=false,
    clearLight=true
  ) {

    const old = run;

    run = null;

    cancelAnimationFrame(frame);

    stopSound();

    pad.classList.remove('cue');

    [...track.children].forEach(n =>
      n.classList.remove('active')
    );

    controls(false);

    if(clearLight) led(0);

    cue.textContent = completed
      ? tr('Well done!','做得好！')
      : tr(
          'Ready when you are.',
          '準備好就可以開始。'
        );

    result.textContent = completed

      ? old?.practice

        ? tr(
            `Activity finished · ${old.matched.size} matched taps.`,
            `完成活動 · 配合了 ${old.matched.size} 次敲擊。`
          )

        : tr(
            'Ready to try?',
            '想試試嗎？'
          )

      : '';

  }

  // ===== Shared BPM Clock =====

  function tick(now) {

    if(!run) return;

    if(!visible() || document.hidden) {

      finish();
      return;

    }

    const t = now-run.startAt;

    if(t < 0) {

      cue.textContent =
        tr('Get ready · ','準備 · ') +
        Math.ceil(-t/run.beat);

    } else if(t >= run.duration) {

      finish(true);
      return;

    } else {

      const i = run.steps.findIndex(
        s => t >= s.at && t < s.end
      );

      if(i !== -1 && i !== run.current) {

        run.current = i;

        const s = run.steps[i];

        // Display the current musical bar

        if(run.currentBar !== s.bar) {

          run.currentBar = s.bar;

          drawTrack(run.bars[s.bar-1]);

        }

        [...track.children].forEach((n,k) =>
          n.classList.toggle(
            'active',
            k === s.slot
          )
        );

        pad.classList.toggle(
          'cue',
          !!s.kind
        );

        cue.textContent =

          (
            s.kind
              ? tr('Tap','敲擊')
              : tr('Rest','休止')
          )

          + tr(' · Bar ',' · 小節 ')

          + s.bar

          + '/'

          + run.bars.length;

        // Physical light follows the melody

        led(
          s.kind ? s.progress : 0,
          s.targets
        );

        // Play the corresponding musical note

        if(s.kind) sound(s);

      }

    }

    frame = requestAnimationFrame(tick);

  }

  // ===== Start Selected Activity =====

  function begin(practice) {

    if(!visible() || run) return;

    if(window.heartSyncSession?.sound === true) {

      try {

        const Audio =
          window.AudioContext ||
          window.webkitAudioContext;

        if(Audio) {

          audio ||= new Audio();

          audio.resume().catch(()=>{});

        }

      } catch {}

    }

    const p = pattern();

    const bars = barsFor(p);

    const beat =
      60000/Number(tempo.value);

    const steps = [];

    let offset = 0;

    bars.forEach((slots,bar) => {

      const targets = Math.max(
        1,
        slots.filter(s=>s[1]).length
      );

      let progress = 0;

      slots.forEach(
        ([length,kind,note],slot) => {

          if(kind) progress++;

          const end =
            offset + length*beat;

          steps.push({

            at:offset,
            end,
            slot,
            kind,
            note,

            bar:bar+1,
            progress,
            targets

          });

          offset = end;

        }
      );

    });

    result.textContent = '';

    drawTrack(bars[0]);

    run = {

      practice,
      beat,
      steps,
      bars,

      duration:offset,

      startAt:
        performance.now()+2*beat,

      current:-1,
      currentBar:0,

      matched:new Set()

    };

    controls(true,practice);

    led(0,steps[0].targets);

    frame = requestAnimationFrame(tick);

  }


  // ===== Physical and Virtual Drum Hits =====

  function hit() {

    if(!visible() || !run?.practice) return;

    const elapsed =
      performance.now() - run.startAt;

    const i = run.steps.findIndex(s =>
      s.kind &&
      elapsed >= s.at &&
      elapsed < Math.min(s.end,s.at+320)
    );

    if(i >= 0 && !run.matched.has(i)) {

      run.matched.add(i);

      result.textContent = tr(
        'Keep going at your own pace.',
        '按自己的步調繼續。'
      );

    }

  }

  // ===== Open and Exit Mode 2 =====

  window.heartSyncOpenRhythm = () => {

    if(run) finish();

    connection.hidden = true;
    demo.hidden = true;
    panel.hidden = false;

    language();
    updatePattern(true);
    controls(false);
    led(0);

    panel.scrollIntoView({
      behavior:'instant'
    });

  };

  function back() {

    finish();

    panel.hidden = true;

    connection.hidden = false;

    if(!play.hidden) {

      connection.scrollIntoView({
        behavior:'instant'
      });

    }

  }

  watch.onclick = () => begin(false);
  start.onclick = () => begin(true);

  stop.onclick = () => finish();

  $('hs-rhythm-back').onclick = back;

  select.onchange = () => updatePattern(true);

  tempo.oninput = () =>
    $('hs-rhythm-speed').textContent =
    tempo.value + ' BPM';

  pad.onclick = hit;

  window.addEventListener(
    'heartsync:drum-hit',
    hit
  );

  // Keyboard input

  document.addEventListener('keydown',e => {

    if(
      !visible() ||
      !run?.practice ||
      e.key !== ' ' ||
      e.repeat ||
      e.target?.isContentEditable ||
      ['INPUT','SELECT','BUTTON','TEXTAREA','A']
        .includes(e.target?.tagName)
    ) return;

    e.preventDefault();

    hit();

  });

  $('language-select')?.addEventListener(
    'change',
    language
  );

  // Stop when leaving the game

  document.addEventListener(
    'visibilitychange',
    () => {

      if(document.hidden && run) {
        finish();
      }

    }
  );

  new MutationObserver(() => {

    if(!panel.hidden && !course.hidden) {

      panel.hidden = true;
      finish(false,false);

    } else if(!panel.hidden && play.hidden) {

      back();

    } else if(panel.hidden && run) {

      finish(false,course.hidden);

    }

  }).observe(play,{
    attributes:true,
    subtree:true,
    attributeFilter:['hidden']
  });

  language();
  updatePattern(true);

  // ===== HeartSync Activity Cards =====

  const library = document.createElement('div');
  library.id = 'hs-activity-library';
  select.after(library);

  const libraryStyle =
    document.createElement('style');

  libraryStyle.textContent = `

    #hs-rhythm-pattern[hidden],
    #hs-rhythm-label[hidden] {
      display:none!important;
    }

    #hs-activity-library {
      text-align:left;
      max-width:850px;
      margin:24px auto;
    }

    #hs-activity-library h3 {
      color:#55418d;
      font-size:17px;
      margin:20px 0 10px;
    }

    #hs-activity-library .hs-library-grid {
      display:grid;
      grid-template-columns:
        repeat(auto-fit,minmax(min(100%,175px),1fr));
      gap:12px;
    }

    #hs-rhythm-game .hs-library-card {
      display:flex;
      flex-direction:column;
      align-items:flex-start;
      text-align:left;
      gap:8px;
      width:100%;
      min-height:126px;
      margin:0;
      padding:14px;
      background:#fff;
      color:#292648;
      border:2px solid #e5ddeb;
      border-radius:18px;
      white-space:normal;
      overflow-wrap:anywhere;
    }

    #hs-rhythm-game
    .hs-library-card[aria-pressed="true"] {
      background:#f0e9fa;
      border-color:#8971cd;
    }

    #hs-rhythm-game
    .hs-library-card:focus-visible {
      outline:3px solid #6250b4;
      outline-offset:3px;
    }

    #hs-rhythm-game
    .hs-library-card:disabled {
      cursor:default;
      opacity:.65;
    }

    #hs-activity-library .hs-library-icon {
      display:grid;
      place-items:center;
      min-width:44px;
      height:40px;
      padding:0 8px;
      border-radius:12px;
      background:#eee7f7;
      color:#6250b4;
      font-size:22px;
    }

    #play.hs-colourful
    #hs-activity-library .hs-library-icon {
      background:var(--hs-card-tint,#eee7f7);
    }

    #hs-activity-library .hs-library-detail {
      color:#615e78;
      font-size:13px;
    }

    #hs-activity-library .hs-library-card strong {
      font-size:15px;
      line-height:1.4;
    }

    @media (max-width:480px) {

      #hs-activity-library .hs-library-grid {
        grid-template-columns:
          repeat(2,minmax(0,1fr));
        gap:8px;
      }

      #hs-rhythm-game .hs-library-card {
        padding:10px;
      }

    }

  `;

  panel.append(libraryStyle);

  const art = [
    ['●','#f7e8be'],
    ['3/4','#e2e9f7'],
    ['♪♫','#e8def7'],
    ['●○','#f4dce3'],
    ['✦','#f8eac9'],
    ['♫','#e7ddf5'],
    ['♬','#deebf6'],
    ['☾','#f1dfe8']
  ];

  // Synchronise selected and disabled states

  function syncCards() {

    library.querySelectorAll(
      'button[data-pattern]'
    ).forEach(button => {

      button.disabled = select.disabled;

      button.setAttribute(
        'aria-pressed',
        String(
          button.dataset.pattern === select.value
        )
      );

    });

  }

  // Render rhythm and music collections

  function renderLibrary() {

    library.replaceChildren();

    for (const music of [false,true]) {

      const heading =
        document.createElement('h3');

      heading.textContent = music
        ? tr('Music Library','音樂庫')
        : tr('Rhythm Library','節奏庫');

      const grid =
        document.createElement('div');

      grid.className = 'hs-library-grid';

      patterns.forEach((p,i) => {

        if(Boolean(p.music) !== music) return;

        const button =
          document.createElement('button');

        button.type = 'button';
        button.className = 'hs-library-card';
        button.dataset.pattern = String(i);

        const [symbol,tint] =
          art[i] || ['♪','#eee7f7'];

        button.style.setProperty(
          '--hs-card-tint',tint
        );

        const icon =
          document.createElement('span');

        icon.className = 'hs-library-icon';

        icon.setAttribute(
          'aria-hidden','true'
        );

        icon.textContent = symbol;

        const name =
          document.createElement('strong');

        name.textContent = tr(p.en,p.cn);

        const detail =
          document.createElement('span');

        detail.className = 'hs-library-detail';

        detail.textContent = p.bpm + ' BPM · ' +
          (
            p.pickup
              ? tr(
                  'Pickup + 8 bars',
                  '弱起＋8 小節'
                )
              : barsFor(p).length +
                tr(' bars',' 小節')
          );

        button.append(icon,name,detail);

        button.onclick = () => {

          if(select.disabled) return;

          select.value = String(i);

          select.dispatchEvent(
            new Event('change')
          );

        };

        grid.append(button);

      });

      library.append(heading,grid);

    }

    syncCards();

  }

  renderLibrary();

  // Keep the existing select as the game engine state

  select.hidden = true;
  $('hs-rhythm-label').hidden = true;

  select.addEventListener(
    'change',
    syncCards
  );

  // Refresh cards after language or activity changes

  new MutationObserver(records => {

    if(records.some(r => r.type === 'childList')) {

      renderLibrary();

    } else {

      syncCards();

    }

  }).observe(select,{

    subtree:true,
    childList:true,
    attributes:true,
    attributeFilter:['disabled']

  });

  // ===== End HeartSync Activity Cards =====
  
  // ===== HeartSync Focused Practice =====

  const practiceView = document.createElement('section');
  practiceView.id = 'hs-practice-view';
  practiceView.hidden = true;

  practiceView.innerHTML = `
    <h3 id="hs-practice-name" tabindex="-1"></h3>
    <p id="hs-practice-guide"></p>

    <div class="hs-progress-card">
      <p id="hs-practice-progress-text"></p>
      <progress id="hs-practice-progress"
                max="100" value="0"></progress>
    </div>

    <p id="hs-practice-legend"></p>
  `;

  const intro = $('hs-rhythm-intro');

  panel.insertBefore(
    practiceView,
    $('hs-rhythm-back')
  );

  const name = $('hs-practice-name');
  const progress = $('hs-practice-progress');
  const barText = $('hs-practice-progress-text');

  practiceView.append(
    tempo.parentElement,
    track,
    cue,
    pad,
    result
  );

  const actions = document.createElement('div');
  actions.className = 'hs-practice-actions';
  actions.append(watch, start, stop);

  const another = document.createElement('button');
  another.type = 'button';

  practiceView.append(actions, another);

  // ===== Practice Design =====

  const focusStyle = document.createElement('style');

  focusStyle.textContent = `

    #hs-activity-library[hidden],
    #hs-practice-view[hidden] {
      display:none!important;
    }

    #hs-practice-view {
      max-width:720px;
      margin:24px auto;
    }

    #hs-practice-name {
      color:#55418d;
      font-size:clamp(22px,4vw,32px);
    }

    #hs-practice-guide,
    #hs-practice-legend {
      color:#615e78;
      line-height:1.6;
    }

    .hs-progress-card {
      padding:16px;
      margin:20px auto;
      background:white;
      border:1px solid #e1d6ed;
      border-radius:18px;
    }

    #hs-practice-progress {
      width:100%;
      height:12px;
      accent-color:#8971cd;
    }

    #hs-practice-view #hs-rhythm-pad {
      width:min(260px,72vw,100%);
      border:10px solid #c7b3e2;
      background:radial-gradient(
        circle,#fffaf2,#f0e4d4
      );
      box-shadow:
        0 8px 0 #b8a3d3,
        0 14px 25px #65508d20;
      color:#6250b4;
    }

    #hs-practice-view
    #hs-rhythm-pad:disabled {
      opacity:1;
    }

    #hs-practice-view
    #hs-rhythm-pad.cue {
      background:#e5d8f6;
      border-color:#8971cd;
    }

    #play.hs-colourful
    #hs-practice-view
    #hs-rhythm-pad.cue {
      background:#ffe6b5;
      border-color:#bc884c;
    }

    .hs-practice-actions {
      display:flex;
      flex-wrap:wrap;
      justify-content:center;
    }

    #hs-practice-view[data-phase="finished"]
    #hs-rhythm-result {
      background:#fff6df;
      color:#6d5428;
      border-radius:16px;
      padding:16px;
    }

    @keyframes hsPracticeWelcome {
      from {opacity:.7;}
      to {opacity:1;}
    }

    @media (prefers-reduced-motion:no-preference) {

      #play.hs-soft-motion
      #hs-practice-view[data-phase="finished"]
      #hs-rhythm-result {
        animation:hsPracticeWelcome .45s ease-out;
      }

    }

  `;

  panel.append(focusStyle);

  let phase = 'idle';
  let completedPractice = false;
  let lastStep = -1;

  // ===== Bilingual Practice Interface =====

  function refreshPracticeCopy() {

    const p = pattern();
    const total = barsFor(p).length;

    name.textContent = tr(p.en,p.cn);

    $('hs-practice-guide').textContent = tr(
      'Listen or watch first. Tap once at each note onset.',
      '先聆聽或觀看，再於每個音符開始時敲一下。'
    );

    $('hs-practice-legend').textContent = tr(
      '● Tap · ◆ Accent · ○ Rest',
      '● 敲擊 · ◆ 重拍 · ○ 休止'
    );

    another.textContent = tr(
      'Choose another activity',
      '選擇其他活動'
    );

    progress.setAttribute(
      'aria-label',
      tr('Activity progress','活動進度')
    );

    practiceView.querySelector(
      'label[for="hs-rhythm-bpm"]'
    ).textContent =
      tr('Tempo · BPM','速度 · BPM');

    if(phase === 'finished') {

      barText.textContent =
        tr('Activity complete','活動完成') +
        ` · ${total}/${total}`;

      cue.textContent =
        tr('Well done!','做得好！');

      result.textContent = completedPractice

        ? tr(
            'Every attempt matters. Play again whenever you like.',
            '每一次嘗試都有意義。想再玩時，隨時都可以。'
          )

        : tr(
            'Ready to try? Take your time.',
            '想試試嗎？慢慢來就好。'
          );

    } else if(run && run.current >= 0) {

      const s = run.steps[run.current];

      barText.textContent =
        tr('Section ','段落 ') +
        `${s.bar}/${total}`;

      cue.textContent = s.kind

        ? (
            run.practice
              ? tr('Tap once','敲一下')
              : tr('Watch the beat','觀看節拍')
          )

        : tr('Rest · Wait','休止 · 等一等');

    } else {

      barText.textContent =
        (
          run
            ? tr('Get ready','準備')
            : tr('Ready','準備就緒')
        ) + ` · 0/${total}`;

      if(!run) {

        cue.textContent = tr(
          'Ready when you are.',
          '準備好就可以開始。'
        );

      }

    }

  }

  function setPracticePhase(next) {

    phase = next;
    practiceView.dataset.phase = next;

    refreshPracticeCopy();

  }

  // ===== Library and Practice Navigation =====

  function showLibrary(focusCard=false) {

    if(run) finish();

    practiceView.hidden = true;
    library.hidden = false;
    intro.hidden = false;

    if(focusCard) {

      library.querySelector(
        '[aria-pressed="true"]'
      )?.focus();

    }

  }

  function showPractice() {

    library.hidden = true;
    intro.hidden = true;
    practiceView.hidden = false;

    progress.value = 0;

    setPracticePhase('idle');

    name.focus({preventScroll:true});

    panel.scrollIntoView({
      behavior:'instant',
      block:'start'
    });

  }

  library.addEventListener('click',event => {

    const card = event.target.closest(
      'button[data-pattern]'
    );

    if(card && !card.disabled && !run) {

      showPractice();

    }

  });

  another.onclick = () => showLibrary(true);

  // ===== Reuse Existing Rhythm Clock =====

  const originalBegin = begin;

  begin = function(practice) {

    if(practiceView.hidden || run) return;

    originalBegin(practice);

    if(!run) return;

    lastStep = -1;
    progress.value = 0;

    setPracticePhase('playing');

  };

  const originalTick = tick;

  tick = function(now) {

    originalTick(now);

    if(!run) return;

    progress.value = Math.max(
      0,
      Math.min(
        100,
        Math.floor(
          100*(now-run.startAt)/run.duration
        )
      )
    );

    if(run.current !== lastStep) {

      lastStep = run.current;

      refreshPracticeCopy();

    }

  };

  // ===== Gentle Completion Feedback =====

  const originalFinish = finish;

  finish = function(
    completed=false,
    clearLight=true
  ) {

    const old = run;

    originalFinish(completed,clearLight);

    completedPractice = Boolean(old?.practice);

    progress.value =
      completed && old ? 100 : 0;

    setPracticePhase(
      completed && old ? 'finished' : 'idle'
    );

  };

  // ===== Open Library First =====

  const originalOpen = window.heartSyncOpenRhythm;

  window.heartSyncOpenRhythm = () => {

    originalOpen();

    showLibrary();

  };

  $('language-select')?.addEventListener(
    'change',
    refreshPracticeCopy
  );

  showLibrary();

  // ===== End HeartSync Focused Practice =====
})();
/* ===== End HeartSync Mode 2 ===== */
