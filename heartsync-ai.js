/* HeartSync Intelligence | supervised demonstration; no stored history access. */
(() => {
  "use strict";
  const journey = document.querySelector("#parents .hs-parent-journey");
  if (!journey || document.getElementById("hs-ai-report")) return;

  const style = document.createElement("style");
  style.textContent = `
#parents #hs-ai-report {
  grid-column: 1 / -1; box-sizing: border-box; min-width: 0; width: 100%;
  padding: clamp(18px,4vw,40px); text-align: left; color: #292648;
  background: radial-gradient(ellipse at 100% 0%,#DDEAFB,transparent 48%),
              radial-gradient(ellipse at 0% 0%,#EDE1F8,transparent 50%),#FCFAFB;
  border: 1px solid #E0D7F1; border-radius: 24px;
  box-shadow: 0 12px 36px rgba(98,80,180,.07);
}
#parents #hs-ai-report *, #parents #hs-ai-report *::before { box-sizing:border-box; }
#parents #hs-ai-report [hidden] { display:none !important; }
#parents #hs-ai-report .hsa-kicker { color:#6250B4; font-size:12px; font-weight:700; letter-spacing:.12em; }
#parents #hs-ai-report h3 { font-size:clamp(29px,4vw,47px); color:#292648; line-height:1.15; letter-spacing:-.03em; margin:18px 0 12px; }
#parents #hs-ai-report h4 { color:#292648; font-size:17px; margin:0 0 8px; }
#parents #hs-ai-report p { color:#615E78; font-size:14px; line-height:1.7; margin:8px 0; }
#parents #hs-ai-report .hsa-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
#parents #hs-ai-report .hsa-tag { border:1px solid #DDD4EE; color:#6250B4; padding:6px 11px; border-radius:20px; background:#fff; font-size:11px; }
#parents #hs-ai-report .hsa-controls { margin:20px 0; display:grid; gap:12px; }
#parents #hs-ai-report label { color:#413B58; font-size:13px; font-weight:600; display:block; text-align:left; }
#parents #hs-ai-report select, #parents #hs-ai-report input[type=password] {
  display:block; width:100%; max-width:100%; margin:6px 0 0;
  padding:12px; background:white; color:#292648; border:1px solid #D9D0E8;
  font:inherit; font-size:14px; border-radius:11px;
}
#parents #hs-ai-report .hsa-check { display:flex; align-items:flex-start; gap:9px; font-weight:400; line-height:1.6; }
#parents #hs-ai-report input[type=checkbox] { width:18px; height:18px; flex:none; margin:2px 0 0; accent-color:#6250B4; }
#parents #hs-ai-report .hsa-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9px; margin:16px 0 8px; }
#parents #hs-ai-report .hsa-stat { min-width:0; background:#FFFFFFD9; border:1px solid #E5E0ED; border-radius:15px; padding:16px 12px; }
#parents #hs-ai-report .hsa-stat strong { display:block; color:#6250B4; font-size:clamp(26px,4vw,40px); font-variant-numeric:tabular-nums; line-height:1.2; margin-bottom:6px; }
#parents #hs-ai-report .hsa-stat span { color:#615E78; font-size:12px; line-height:1.5; overflow-wrap:anywhere; }
#parents #hs-ai-report .hsa-buttons { display:flex; flex-wrap:wrap; gap:8px; }
#parents #hs-ai-report button {
  appearance:none; border:1px solid #6250B4; background:#6250B4; color:white;
  border-radius:24px; padding:12px 19px; font:inherit; font-size:14px;
  font-weight:600; cursor:pointer; margin:0; min-height:44px; max-width:100%;
  box-shadow:none; transform:none;
}
#parents #hs-ai-report button.hsa-secondary { background:white; color:#6250B4; border-color:#D9D0E8; }
#parents #hs-ai-report button:disabled { opacity:.5; cursor:not-allowed; }
#parents #hs-ai-report :focus-visible { outline:2px solid #6250B4; outline-offset:3px; }
#parents #hs-ai-report .hsa-pane { background:#FFFFFFD9; border:1px solid #E5E0ED; border-radius:16px; padding:16px; margin:12px 0; }
#parents #hs-ai-report #hsa-status { min-height:1.5em; color:#6250B4; overflow-wrap:anywhere; }
#parents #hs-ai-report #hsa-status[data-error=true] { color:#9E324C; }
#parents #hs-ai-report .hsa-trust { border-top:1px solid #DDD4EE; padding-top:13px; font-size:12px; }
#parents #hs-ai-report .hsa-result-text { white-space:pre-wrap; overflow-wrap:anywhere; }
@media(max-width:600px) {
  #parents #hs-ai-report { padding:17px; border-radius:19px; }
  #parents #hs-ai-report .hsa-stat { padding:12px 8px; }
  #parents #hs-ai-report .hsa-stat span { font-size:11px; }
}
`;
  document.head.append(style);

  const panel = document.createElement("section");
  panel.id = "hs-ai-report";
  panel.setAttribute("aria-labelledby", "hsa-title");
  // All markup is fixed. Model-generated text is inserted using textContent only.
  panel.innerHTML = `
    <div class="hsa-head">
      <span class="hsa-kicker">✧ HEARTSYNC INTELLIGENCE</span>
      <span class="hsa-tag"><span class="hs15-en">Supervised AI demo</span><span class="hs15-zh">AI 展覽測試</span></span>
    </div>
    <h3 id="hsa-title"><span class="hs15-en">Every little step matters.</span><span class="hs15-zh">每一小步，都有意義。</span></h3>
    <p><span class="hs15-en">Explore a real AI-generated educational report using fictional examples or your own adult-only test session.</span><span class="hs15-zh">使用虛構示例或成人親自操作的測試練習，體驗真正由 AI 生成的教育報告。</span></p>
    <div class="hsa-controls">
      <label for="hsa-mode"><span class="hs15-en">Report data source</span><span class="hs15-zh">報告資料來源</span>
        <select id="hsa-mode">
          <option value="language"></option><option value="music"></option><option value="live"></option>
        </select>
      </label>
      <div id="hsa-test" class="hsa-pane" hidden>
        <p><span class="hs15-en">Adults only: start a fresh test, open Play, complete a built-in activity, return to Parents, then stop. Counts exist only in this page until it reloads. Stop before children use the device. No previous history is read.</span><span class="hs15-zh">只限成人測試：開始新測試後進入 Play，完成內建學習活動，返回 Parents 並停止。次數只存在本頁記憶體，重新載入即清除。兒童使用裝置前必須停止測試。不讀取過往記錄。</span></p>
        <label class="hsa-check"><input id="hsa-adult" type="checkbox"><span><span class="hs15-en">I confirm that only adults will perform this test; no children's data.</span><span class="hs15-zh">我確認本次只由成人操作測試，不使用任何兒童資料。</span></span></label>
        <div class="hsa-buttons" style="margin-top:10px">
         
<button id="hsa-start"
        type="button"
        class="hsa-secondary">

  <span class="hs15-en">
    Start test &amp; go to Play
  </span>

  <span class="hs15-zh">
    開始測試並前往遊戲
  </span>

</button>          <button id="hsa-stop" type="button" class="hsa-secondary"><span class="hs15-en">Stop test</span><span class="hs15-zh">停止測試</span></button>
          <button id="hsa-reset" type="button" class="hsa-secondary"><span class="hs15-en">Clear test</span><span class="hs15-zh">清除測試</span></button>
        </div>
        <p id="hsa-test-status" aria-live="polite"></p>
      </div>
      <div class="hsa-stats">
        <div class="hsa-stat"><strong id="hsa-words">24</strong><span class="hs15-en">Word practices</span><span class="hs15-zh">單詞練習次數</span></div>
        <div class="hsa-stat"><strong id="hsa-music">8</strong><span class="hs15-en">Music practices</span><span class="hs15-zh">音樂練習次數</span></div>
        <div class="hsa-stat"><strong id="hsa-worlds">4</strong><span class="hs15-en">Themes explored</span><span class="hs15-zh">探索主題</span></div>
      </div>
      
<!-- HeartSync Activity Overview -->

<div class="hsa-pane">

  <div style="display:flex;align-items:center;
              justify-content:space-between;gap:12px;">

    <h4 style="margin:0">
      <span class="hs15-en">Activity mix</span>
      <span class="hs15-zh">學習活動分布</span>
    </h4>

    <strong id="hsa-total"
            style="font-size:28px;color:#6250B4">
      0
    </strong>

  </div>

  <div id="hsa-mix-track"
       role="img"
       style="display:flex;height:14px;
              border-radius:20px;overflow:hidden;
              background:#F0EBF9;margin:16px 0;">

    <div id="hsa-mix-word"
         style="width:0%;background:#A590D7">
    </div>

    <div id="hsa-mix-music"
         style="width:0%;background:#9CC3E7">
    </div>

  </div>

  <div style="display:flex;flex-wrap:wrap;
              justify-content:space-between;
              gap:8px;font-size:12px;color:#615E78;">

    <span>
      <i style="color:#A590D7">●</i>
      <span id="hsa-mix-word-label"></span>
    </span>

    <span>
      <i style="color:#9CC3E7">●</i>
      <span id="hsa-mix-music-label"></span>
    </span>

  </div>

</div>


<!-- ===== HeartSync Learning Themes ===== -->

<div class="hsa-pane">

  <h4>
    <span class="hs15-en">Learning themes</span>
    <span class="hs15-zh">學習主題分布</span>
  </h4>

  <div id="hsa-themes"></div>

</div>

<p id="hsa-source"></p>

<label for="hsa-code">

  <span class="hs15-en">
    Team demo access code (not an account)
  </span>

  <span class="hs15-zh">
    團隊展示通行碼（並非帳戶登入）
  </span>

  <input type="password"
         id="hsa-code"
         maxlength="256"
         autocomplete="off"
         autocapitalize="off"
         spellcheck="false">

</label>

<label class="hsa-check">

  <input id="hsa-consent" type="checkbox">

  <span>

    <span class="hs15-en">
      I agree to send the displayed activity totals
      and theme counts, language and demo source
      to the HeartSync server, OpenRouter and its
      selected model provider for this report.
    </span>

    <span class="hs15-zh">
      我同意將上方活動統計及各主題完成次數、
      語言和示例來源傳送至 HeartSync 伺服器、
      OpenRouter 及其選用的模型服務商生成本次報告。
    </span>

  </span>

</label>      <div class="hsa-buttons">
        <button id="hsa-generate" type="button"><span class="hs15-en">✧ Generate AI report</span><span class="hs15-zh">✧ 生成 AI 學習報告</span></button>
        <button id="hsa-clear" type="button" class="hsa-secondary"><span class="hs15-en">Clear report</span><span class="hs15-zh">清除報告</span></button>
      </div>
      <p id="hsa-status" role="status" aria-live="polite"></p>
    </div>
    <div id="hsa-output" hidden>
   
<div class="hsa-head"
     style="margin:20px 0 12px">

  <h4 style="margin:0">
    <span class="hs15-en">Your learning report</span>
    <span class="hs15-zh">AI 學習報告</span>
  </h4>

  <button id="hsa-print"
          type="button"
          class="hsa-secondary">

    <span class="hs15-en">Print / Save PDF</span>
    <span class="hs15-zh">列印／儲存 PDF</span>

  </button>

</div>

<p id="hsa-generated"></p>
      <div class="hsa-pane"><h4><span class="hs15-en">Learning observations</span><span class="hs15-zh">學習觀察</span></h4><p class="hsa-result-text" id="hsa-observation"></p></div>
      <div class="hsa-pane"><h4><span class="hs15-en">What to try next</span><span class="hs15-zh">下一步學習建議</span></h4><p class="hsa-result-text" id="hsa-next"></p></div>
      <div class="hsa-pane"><h4><span class="hs15-en">Learn together</span><span class="hs15-zh">親子共學建議</span></h4><p class="hsa-result-text" id="hsa-together"></p></div>
      
<details class="hsa-pane">

  <summary style="cursor:pointer;
                  color:#6250B4;
                  font-weight:600">

    <span class="hs15-en">
      Research &amp; Design
    </span>

    <span class="hs15-zh">
      教育研究與設計依據
    </span>

  </summary>

  <p>
    <span class="hs15-en">
      These sources inform our activity design.
      They do not validate HeartSync or the
      individual AI report.
    </span>

    <span class="hs15-zh">
      以下資料為活動設計參考，
      並不代表 HeartSync 或個別 AI
      報告的成效已獲驗證。
    </span>
  </p>

  <p>
    <a href="https://ies.ed.gov/ncee/wwc/PracticeGuide/21"
       target="_blank"
       rel="noopener noreferrer"
       style="color:#6250B4">

      IES (2016; revised 2019) —
      Foundational Reading Skills

    </a>
  </p>

  <p>
    <a href="https://doi.org/10.3389/fpsyg.2015.01777"
       target="_blank"
       rel="noopener noreferrer"
       style="color:#6250B4">

      Gordon et al. (2015) —
      Music Training and Literacy

    </a>
  </p>

  <p>
    <span class="hs15-en">
      Music training evidence is limited;
      practice counts cannot measure
      literacy improvement.
    </span>

    <span class="hs15-zh">
      音樂訓練的成效證據有限；
      完成練習次數不能衡量閱讀能力的進步。
    </span>
  </p>

</details>
    </div>
    <p class="hsa-trust"><span class="hs15-en">AI may make mistakes. This is educational demonstration, not diagnosis or assessment. No names, emails, audio, individual words or stored learning history are sent by this feature. HeartSync does not save these reports. Requests are sent through OpenRouter to its selected provider; technical metadata and applicable retention policies may apply.</span><span class="hs15-zh">AI 可能出錯。此功能僅供教育展示，不作診斷或能力評估。此功能不傳送姓名、電郵、語音、個別單詞或過往學習記錄。HeartSync 不儲存本報告。請求經 OpenRouter 及其選用的模型服務商處理；技術記錄及服務商資料保留政策仍可能適用。</span></p>`;
  document.getElementById("hs18-intelligence")?.remove(); // Replace optional static preview.
  journey.before(panel);

  const $ = id => document.getElementById(id);
  const mode = $("hsa-mode"), code = $("hsa-code"), consent = $("hsa-consent");
  const adult = $("hsa-adult"), language = $("language-select");
  const zh = () => language?.value === "zh";
  const t = (en, cn) => zh() ? cn : en;

const themeLabels = {
  fruits: ["Fruits", "水果"],
  transport: ["Transport", "交通工具"],
  animals: ["Animals", "動物"],
  colors: ["Colours", "顏色"],
  numbers: ["Numbers", "數字"],
  food: ["Food", "食物"],
  shapes: ["Shapes", "形狀"],
  family: ["Family", "家庭"]
};

const samples = {

  language: {
    wordPractices: 24,
    musicPractices: 8,
    worlds: 4,
    themeCounts: {
      fruits: 12,
      animals: 8,
      transport: 6,
      colors: 6
    }
  },

  music: {
    wordPractices: 6,
    musicPractices: 18,
    worlds: 3,
    themeCounts: {
      shapes: 10,
      numbers: 8,
      food: 6
    }
  }

};

const allowedWorlds =
  new Set(Object.keys(themeLabels));

let active = false,
    words = 0,
    music = 0,
    worlds = new Map(),
    busy = false,
    result = null;

let message = [
  "Ready when you are.",
  "準備就緒。",
  false
];

const original =
  window.heartSyncRecordPractice;

if (typeof original === "function") {

  window.heartSyncRecordPractice =
    function (word, world, kind) {

      const value =
        original.apply(this, arguments);

      if (
        active &&
        adult.checked &&
        mode.value === "live" &&
        allowedWorlds.has(world) &&
        ["word", "music"].includes(kind)
      ) {

        if (words + music < 1000) {

          if (kind === "word") words++;
          else music++;

          worlds.set(
            world,
            (worlds.get(world) || 0) + 1
          );

        }

        if (words + music >= 1000)
          active = false;

        render();

      }

      return value;

    };

}

function counts() {

  return mode.value === "live" ? {

    wordPractices: words,
    musicPractices: music,
    worlds: worlds.size,
    themeCounts: Object.fromEntries(worlds)

  } : samples[mode.value];

}
  function clearResult() {
    result = null;
    $("hsa-output").hidden = true;
    ["hsa-observation","hsa-next","hsa-together","hsa-generated"].forEach(id => $(id).textContent = "");
  }
  function say(en, cn, error = false) { message = [en, cn, error]; render(); }

  function render() {
    const live = mode.value === "live";
    const c = counts();
    mode.options[0].textContent = t("Example A — language rhythm","示例 A — 語言節奏");
    mode.options[1].textContent = t("Example B — music rhythm","示例 B — 音樂節奏");
    mode.options[2].textContent = t("Adult-only live practice test","成人即時練習測試");
    mode.disabled = busy;
    $("hsa-test").hidden = !live;
    $("hsa-words").textContent = c.wordPractices;
    $("hsa-music").textContent = c.musicPractices;
    $("hsa-worlds").textContent = c.worlds;
    
// ===== HeartSync Activity Overview =====

const total =
  c.wordPractices + c.musicPractices;

const wordShare = total
  ? c.wordPractices / total * 100
  : 0;

const musicShare = total
  ? 100 - wordShare
  : 0;

$("hsa-total").textContent = t(
  total + " completed",
  total + " 次"
);

$("hsa-mix-word").style.width =
  wordShare + "%";

$("hsa-mix-music").style.width =
  musicShare + "%";

$("hsa-mix-word-label").textContent = t(
  "Words " + Math.round(wordShare) + "%",
  "單詞 " + Math.round(wordShare) + "%"
);

$("hsa-mix-music-label").textContent = t(
  "Music " + Math.round(musicShare) + "%",
  "音樂 " + Math.round(musicShare) + "%"
);

$("hsa-mix-track").setAttribute(
  "aria-label",
  t(
    "Word practices: " + c.wordPractices +
    "; music practices: " + c.musicPractices,
    "單詞練習：" + c.wordPractices +
    "；音樂練習：" + c.musicPractices
  )
);

// ===== End HeartSync Activity Overview =====
    
// ===== HeartSync Learning Themes =====

const themes = $("hsa-themes");

themes.replaceChildren();

const entries = Object.entries(c.themeCounts)
  .sort((a, b) => b[1] - a[1]);

if (!entries.length) {

  themes.textContent = t(
    "No completed activities yet.",
    "暫未完成學習活動。"
  );

}

for (const [key, n] of entries) {

  const row = document.createElement("div");

  row.style.margin = "14px 0";

  const label = document.createElement("p");

  label.textContent =
    t(...themeLabels[key]) + " · " +
    t(n + " practices", n + " 次");

  const track = document.createElement("div");

  track.style.cssText =
    "height:9px;background:#F0EBF9;" +
    "border-radius:10px;overflow:hidden";

  const bar = document.createElement("div");

  bar.style.cssText =
    "height:100%;background:#A590D7;" +
    "border-radius:10px";

  bar.style.width =
    (total ? n / total * 100 : 0) + "%";

  track.append(bar);
  row.append(label, track);
  themes.append(row);

}

// ===== End HeartSync Learning Themes =====
    $("hsa-source").textContent = live ?
      t("Source: current adult test only; completed activities, not individual taps.", "來源：目前成人測試；完成活動次數，並非單次敲擊。") :
      t("Source: fictional example; not an actual learner's record.", "來源：虛構示例，並非真實學習者的記錄。");
    $("hsa-test-status").textContent = typeof original !== "function" ?
      t("Live testing is unavailable on this version.", "此版本暫不支援即時測試。") :
      active ? t("Test running. Go to Play and complete activities.", "測試進行中，請前往 Play 完成學習活動。") :
      t("Test stopped. Counts are temporary.", "測試已停止。次數只暫時保留。");
    $("hsa-start").disabled = busy || active || !adult.checked || typeof original !== "function";
    $("hsa-stop").disabled = busy || !active;
    $("hsa-reset").disabled = busy;
    adult.disabled = busy;
    code.disabled = busy;
    consent.disabled = busy || active;
    $("hsa-generate").disabled = busy || !consent.checked || !code.value ||
      (live && (active || !adult.checked || c.wordPractices + c.musicPractices === 0));
    $("hsa-clear").disabled = busy;
    $("hsa-status").textContent = t(message[0],message[1]);
    $("hsa-status").dataset.error = String(message[2]);
    if (result) {
      $("hsa-generated").textContent = t(
        `AI-generated · ${result.mode === "example" ? "Fictional example" : "Adult test"} · ${result.lang === "zh" ? "Traditional Chinese" : "English"} · ${result.model || "OpenRouter"}`,
        `AI 即時生成 · ${result.mode === "example" ? "虛構示例" : "成人測試"} · ${result.lang === "zh" ? "繁體中文" : "英文"} · ${result.model || "OpenRouter"}`
      );
    }
  }

  function resetTest() { active = false; words = 0; music = 0; worlds.clear(); }
  mode.addEventListener("change", () => {
    resetTest(); adult.checked = false; consent.checked = false; clearResult();
    say("Data source changed. Review the counts.", "已切換資料來源，請確認次數。");
  });
  adult.addEventListener("change", () => {
    if (!adult.checked) { resetTest(); consent.checked = false; clearResult(); }
    render();
  });
  $("hsa-start").addEventListener("click", () => {
    if (busy || !adult.checked || mode.value !== "live" || typeof original !== "function") return;
    resetTest(); active = true; consent.checked = false; clearResult();
    say("Adult test started. Complete activities in Play.", "成人測試已開始，請到 Play 完成活動。");
  
document.querySelector(
  '#hs-main-nav a[href="#play"]'
)?.click();
  });
  $("hsa-stop").addEventListener("click", () => {
    active = false; consent.checked = false;
    say("Test stopped. Review the summary before sending.", "測試已停止，傳送前請確認摘要。");
  });
  $("hsa-reset").addEventListener("click", () => {
    resetTest(); adult.checked = false; consent.checked = false; clearResult();
    say("Temporary counts cleared.", "已清除暫存次數。");
  });
  $("hsa-clear").addEventListener("click", () => {
    clearResult(); code.value = ""; consent.checked = false;
    say("Report cleared.", "已清除報告。");
  });
  
// ===== HeartSync Report Export =====

$("hsa-print").addEventListener("click", () => {

  if (!result || busy) return;

  const report = result;
  const s = report.summary;

  if (!s || ![
    s.wordPractices,
    s.musicPractices,
    s.learningThemesExplored
  ].every(n => Number.isSafeInteger(n) && n >= 0)) {

    say(
      "Report summary unavailable.",
      "未能取得報告摘要。",
      true
    );

    return;
  }

  const chinese = report.lang === "zh";
  const tr = (en, cn) => chinese ? cn : en;

  const win = window.open("", "_blank");

  if (!win) {
    say(
      "Please allow pop-ups for this site.",
      "請允許此網站開啟彈出視窗。",
      true
    );
    return;
  }

  win.opener = null;

  const d = win.document;

  d.title = "HeartSync Intelligence";

  d.documentElement.lang =
    chinese ? "zh-Hant" : "en";

  const css = d.createElement("style");

  css.textContent = `

    @page {
      size: A4;
      margin: 16mm;
    }

    body {
      font: 15px/1.75 Arial, sans-serif;
      color: #292648;
      max-width: 720px;
      margin: 28px auto;
      padding: 0 18px;
      overflow-wrap: anywhere;
    }

    h1 {
      color: #6250B4;
      font-size: 30px;
      line-height: 1.2;
    }

    h2 {
      font-size: 18px;
      margin: 22px 0 8px;
      border-top: 1px solid #DDD4EE;
      padding-top: 15px;
    }

    p {
      white-space: pre-wrap;
    }

    small {
      color: #615E78;
    }

    button {
      border: 0;
      border-radius: 20px;
      background: #6250B4;
      color: white;
      padding: 12px 20px;
      font: inherit;
      cursor: pointer;
    }

    @media print {
      button {
        display: none;
      }

      body {
        margin: 0;
        padding: 0;
        max-width: none;
      }
    }

  `;

  d.head.append(css);

  const add = (tag, value) => {
    const el = d.createElement(tag);
    el.textContent = value;
    d.body.append(el);
    return el;
  };

  const print = add(
    "button",
    tr("Print / Save PDF", "列印／儲存 PDF")
  );

  print.onclick = () => win.print();

  add("small", "HEARTSYNC INTELLIGENCE");

  add("h1", tr(
    "Every little step matters.",
    "每一小步，都有意義。"
  ));

  add("p", report.mode === "example"
    ? tr(
        "Fictional example — not an actual learner record.",
        "虛構示例，並非真實學習記錄。"
      )
    : tr(
        "Adult-only test session.",
        "成人測試練習。"
      )
  );

  add("small",
    "AI model: " +
    (report.model || "OpenRouter")
  );

  add("p",
    tr("Word practices: ", "單詞練習：") +
    s.wordPractices + "\n" +

    tr("Music practices: ", "音樂練習：") +
    s.musicPractices + "\n" +

    tr("Themes explored: ", "探索主題：") +
    s.learningThemesExplored + "\n" +

    tr("Completed practices: ", "完成練習：") +
    (s.wordPractices + s.musicPractices)
  );

  
// ===== Export Learning Themes =====

if (s.themeCounts) {

  add("h2", tr(
    "Learning themes",
    "學習主題分布"
  ));

  for (const [key, n] of
       Object.entries(s.themeCounts)
         .sort((a, b) => b[1] - a[1])) {

    if (!Object.hasOwn(themeLabels, key))
      continue;

    add(
      "p",
      tr(...themeLabels[key]) +
      " · " +
      tr(n + " practices", n + " 次")
    );

  }

}

// ===== End Export Learning Themes =====
  for (const [label, key] of [

    [
      tr("Learning observations", "學習觀察"),
      "observation"
    ],

    [
      tr("What to try next", "下一步學習建議"),
      "nextActivity"
    ],

    [
      tr("Learn together", "親子共學建議"),
      "together"
    ]

  ]) {

    add("h2", label);
    add("p", report.report[key]);

  }

  add("small", tr(

    "AI may make mistakes. Counts show completed activities only, not accuracy or attention. Educational demonstration only; not diagnosis or assessment. Saved copies are stored on your device.",

    "AI 可能出錯。次數僅代表完成活動，並非準確率或專注力。僅供教育展示，不作診斷或能力評估。儲存的副本由你的裝置保存。"

  ));

  
// ===== Research References =====

add("h2", tr(
  "Research & Design",
  "教育研究與設計依據"
));

add("p",
  "IES (2016; revised 2019) — " +
  "Foundational Reading Skills\n" +
  "https://ies.ed.gov/ncee/wwc/PracticeGuide/21"
);

add("p",
  "Gordon et al. (2015) — " +
  "Music Training and Literacy\n" +
  "https://doi.org/10.3389/fpsyg.2015.01777"
);

add("small", tr(

  "These references inform activity design, not validation of HeartSync or this individual AI report.",

  "以上資料為活動設計參考，並不代表 HeartSync 或本次個別 AI 報告的成效已獲驗證。"

));

// ===== End Research References =====
  add("p", "Music Lights Brighter Tomorrows.");

  win.focus();

});

// ===== End HeartSync Report Export =====
  code.addEventListener("input",render);
  consent.addEventListener("change",render);
  language?.addEventListener("change",render);

  $("hsa-generate").addEventListener("click", async () => {
    if (busy || !consent.checked || !code.value || active ||
        (mode.value === "live" && (!adult.checked || words + music === 0))) return;
    const lang = zh() ? "zh" : "en";
    const body = mode.value === "live" ?
      { mode:"adult-test", lang, adultOnly:true, counts:counts() } :
      { mode:"example", lang, scenario:mode.value };
    const demoCode = code.value;
    busy = true; clearResult();
    say("Generating a real AI report…","正在生成真正的 AI 學習報告……");
    try {
      const response = await fetch("/api/learning-report", {
method:"POST", cache:"no-store", credentials:"same-origin",
        headers:{"Content-Type":"application/json","X-HeartSync-Demo-Code":demoCode},
        body:JSON.stringify(body), signal:AbortSignal.timeout(40000)
      });
      let data;
      try { data = await response.json(); } catch { throw new Error("deployment"); }

if (
  response.status === 401 &&
  data?.protection?.vercel_auth_enabled
) {
  throw new Error("preview_protected");
}

if (!response.ok) {
  throw new Error(
    typeof data?.error === "string"
      ? data.error
      : "generation_failed"
  );
}

const expected = body.mode === "example"
  ? samples[body.scenario]
  : body.counts;

const summary = data?.summary;

const returnedThemes =
  summary?.themeCounts;

const correctThemes =
  returnedThemes &&
  typeof returnedThemes === "object" &&
  !Array.isArray(returnedThemes) &&

  Object.keys(returnedThemes).length ===
  Object.keys(expected.themeCounts).length &&

  Object.entries(expected.themeCounts)
    .every(([key, n]) =>
      Object.hasOwn(returnedThemes, key) &&
      returnedThemes[key] === n
    );

if (
  data?.mode !== body.mode ||
  data?.lang !== lang ||
  !summary ||

  summary.wordPractices !==
    expected.wordPractices ||

  summary.musicPractices !==
    expected.musicPractices ||

  summary.learningThemesExplored !==
    expected.worlds ||

  summary.completedPractices !==
    expected.wordPractices +
    expected.musicPractices ||

  !correctThemes
) {
  throw new Error("summary_mismatch");
}

if (
  !data.report ||
  ![
    "observation",
    "nextActivity",
    "together"
  ].every(k =>
    typeof data.report[k] === "string" &&
    data.report[k].trim().length > 0
  )
) {
  throw new Error("generation_failed");
}
      result = data;
      $("hsa-observation").textContent = data.report.observation;
      $("hsa-next").textContent = data.report.nextActivity;
      $("hsa-together").textContent = data.report.together;
      $("hsa-output").hidden = false;
      say("AI report generated. Please review its suggestions.", "AI 報告已生成，請審閱其建議。");
    } catch (err) {
      const errors = {
        not_configured:["AI is not configured on Vercel yet.","Vercel 尚未設定 AI 服務。"],
        access_denied:["Incorrect team demo code.","團隊展示通行碼不正確。"],
        rate_limited:["Demo limit reached. Try again later.","已達展示請求限制，請稍後再試。"],
        api_limit:["Free API limit or provider capacity reached. Try again later.","已達免費 API 額度或模型繁忙，請稍後再試。"],
        api_credit:["OpenRouter returned a credit restriction. Check the account; do not add funds automatically.","OpenRouter 回報額度限制，請檢查帳戶，暫勿自動充值。"],
        api_auth:["OpenRouter API key or permissions need checking.","請檢查 OpenRouter API 金鑰或權限。"],
        model_unavailable:["No compatible free model may be available under the current settings.","目前設定下可能沒有相容的免費模型，請檢查 OpenRouter。"],
        deployment:["The Vercel API is not available. Check deployment.","Vercel API 尚未可用，請檢查部署。"],
    
invalid_request:[
  "The demo summary is invalid.",
  "展示摘要格式不正確。"
],

preview_protected:[
  "Sign in to Vercel to access this protected preview.",
  "此預覽網站需要 Vercel 驗證，請先登入 Vercel。"
],

summary_mismatch:[
  "Report data does not match the selected activities. Check the backend version.",
  "報告摘要與目前練習數據不一致，請檢查後端版本。"
],

TimeoutError:[
  "The AI request timed out. Please try again later.",
  "AI 請求已逾時，請稍後再試。"
]
      };

const msg = errors[err.message] || errors[err.name] || ["Could not generate a report. No report was produced.","未能生成報告，沒有產生任何報告。"];
      say(msg[0], msg[1], true);
    } finally {
      busy = false; code.value = ""; consent.checked = false; render();
    }
  });

  render();
})();
