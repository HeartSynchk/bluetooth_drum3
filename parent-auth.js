
/* ===== HeartSync Parent Authentication (Pilot) ===== */

(() => {

  // ===== Supabase Configuration =====

  const url =
    "https://rolgkvaoqqkoqsldvthj.supabase.co";

  const publishableKey =
 "sb_publishable_iElxtoSbtBm0p_t2uxaAXg_RXwOdBeJ";


  // ===== Interface =====

  const $ = id => document.getElementById(id);

  const panel = $("hs17b-auth");
  const dialog = $("heartsync-login");
  const open = $("open-login-btn");
  const lang = $("language-select");

  if (!panel || !dialog || !open) return;

  const email = $("hs17b-email");
  const code = $("hs17b-code");

  const configured =
    publishableKey.startsWith("sb_publishable_");

  const text = (en, zh) =>
    lang?.value === "zh" ? zh : en;


  // ===== Temporary Session State =====

  let client = null;
  let sdkPromise = null;

  let address = "";
  let view = "email";
  let busy = false;

  let lastSend = 0;
  let expiry = 0;
  let expiryTimer;

  let message = [
    "Team testing only.",
    "目前僅供團隊測試。",
    false
  ];


  function render() {

    $("hs17b-email-form").hidden =
      view !== "email";

    $("hs17b-code-form").hidden =
      view !== "code";

    $("hs17b-signed").hidden =
      view !== "signed";

    $("hs17b-send").disabled =
      busy || !configured;

    [
      "hs17b-verify",
      "hs17b-back",
      "hs17b-logout",
      "hs17b-email",
      "hs17b-code"
    ].forEach(id => {
      $(id).disabled = busy;
    });

    $("hs17b-status").textContent =
      text(message[0], message[1]);

    $("hs17b-status").dataset.error =
      String(message[2]);

    open.textContent = view === "signed"

      ? text("Account", "帳戶")

      : text("Log in", "登入");

  }


  function say(en, zh, error = false) {

    message = [en, zh, error];

    render();

  }


  function focus(id) {

    if (!dialog.hidden) {
      $(id).focus();
    }

  }


  // ===== Load Supabase SDK on demand =====

  function loadSdk() {

    if (window.supabase?.createClient) {

      return Promise.resolve(window.supabase);

    }

    if (!sdkPromise) {

      sdkPromise = new Promise((resolve, reject) => {

        const script =
          document.createElement("script");

        script.src =
          "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0";

        script.async = true;
        script.referrerPolicy = "no-referrer";

        const fail = () => {

          clearTimeout(timer);
          script.remove();

          reject(new Error("SDK unavailable"));

        };

        const timer = setTimeout(fail, 15000);

        script.onerror = fail;

        script.onload = () => {

          clearTimeout(timer);

          if (window.supabase?.createClient) {

            resolve(window.supabase);

          } else {

            fail();

          }

        };

        document.head.append(script);

      }).catch(error => {

        sdkPromise = null;

        throw error;

      });

    }

    return sdkPromise;

  }


  async function getClient() {

    if (!client) {

      const sdk = await loadSdk();

      client = sdk.createClient(
        url,
        publishableKey,
        {
          auth: {

            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false

          }
        }
      );

    }

    return client;

  }


  // ===== Step 1: Request OTP =====

  $("hs17b-email-form").addEventListener(

    "submit",

    async event => {

      event.preventDefault();

      if (
        busy ||
        !configured ||
        view !== "email"
      ) return;

      if (Date.now() - lastSend < 60000) {

        say(

          "Wait at least 60 seconds between requests.",

          "兩次發送要求需相隔至少 60 秒。",

          true

        );

        return;

      }

      const requestedEmail = email.value.trim();

      busy = true;

      say(

        "Requesting a verification code...",

        "正在要求發送驗證碼……"

      );

      try {

        const api = await getClient();

        lastSend = Date.now();

        const { error } =
          await api.auth.signInWithOtp({

            email: requestedEmail,

            options: {
              shouldCreateUser: false
            }

          });

        if (error) throw error;

        address = requestedEmail;

        code.value = "";

        view = "code";

        say(

          "Check your inbox and spam folder. The code is valid for 5 minutes.",

          "請查看收件匣及垃圾郵件資料夾。驗證碼於 5 分鐘內有效。"

        );

      } catch {

        say(

          "Unable to request a code. Check the connection or try again later.",

          "未能要求發送驗證碼，請檢查網絡連線或稍後再試。",

          true

        );

      } finally {

        busy = false;

        render();

        if (view === "code") {
          focus("hs17b-code");
        }

      }

    }

  );


  // ===== Step 2: Verify OTP =====

  $("hs17b-code-form").addEventListener(

    "submit",

    async event => {

      event.preventDefault();

      if (
        busy ||
        view !== "code" ||
        !client
      ) return;

      const token = code.value.trim();

      if (!/^[0-9]{6}$/.test(token)) {

        say(

          "Enter six digits.",

          "請輸入六位數字。",

          true

        );

        return;

      }

      busy = true;

      say(

        "Verifying...",

        "正在驗證……"

      );

      try {

        const { data, error } =
          await client.auth.verifyOtp({

            email: address,
            token,
            type: "email"

          });

        if (
          error ||
          !data?.session ||
          !data?.user
        ) {

          throw error || new Error("No session");

        }

        const serverExpiry =
          Number(data.session.expires_at) * 1000;

        expiry = Math.min(

          Date.now() + 15 * 60 * 1000,

          Number.isFinite(serverExpiry) &&
          serverExpiry > 0

            ? serverExpiry

            : Infinity

        );

        clearTimeout(expiryTimer);

        expiryTimer = setTimeout(

          checkExpiry,

          Math.max(0, expiry - Date.now())

        );

        view = "signed";

        email.value = "";

        say(

          "Email verified. Test session started.",

          "電郵驗證成功，測試登入已啟用。"

        );

      } catch {

        say(

          "Verification failed. The code may be incorrect or expired.",

          "驗證未成功，驗證碼可能不正確或已過期。",

          true

        );

      } finally {

        code.value = "";

        busy = false;

        render();

        focus(

          view === "signed"

            ? "hs17b-logout"

            : "hs17b-code"

        );

      }

    }

  );


  // ===== Change email / resend =====

  $("hs17b-back").addEventListener(

    "click",

    () => {

      if (busy) return;

      code.value = "";

      address = "";

      view = "email";

      say(

        "You may request a new code after 60 seconds.",

        "相隔至少 60 秒後，可重新要求驗證碼。"

      );

      focus("hs17b-email");

    }

  );


  // ===== Sign out =====

  async function logout(expired = false) {

    if (busy || view !== "signed") return;

    busy = true;

    const previous = client;

    client = null;

    expiry = 0;

    clearTimeout(expiryTimer);

    view = "email";

    address = "";

    email.value = "";
    code.value = "";

    say(

      "Ending this session...",

      "正在結束本次登入……"

    );

    try {

      const { error } =
        await previous.auth.signOut({

          scope: "local"

        });

      if (error) throw error;

      if (expired) {

        say(

          "Test session ended. Please sign in again.",

          "測試登入已結束，請重新登入。"

        );

      } else {

        say(

          "Signed out of this session.",

          "已登出本次工作階段。"

        );

      }

    } catch {

      say(

        "Local sign-in cleared; server sign-out could not be confirmed.",

        "本機登入狀態已清除，但未能確認伺服器登出成功。",

        true

      );

    } finally {

      busy = false;

      render();

      focus("hs17b-email");

    }

  }


  // ===== Session Expiry =====

  function checkExpiry() {

    if (

      view === "signed" &&
      expiry &&
      Date.now() >= expiry

    ) {

      logout(true);

    }

  }


  // ===== Events =====

  $("hs17b-logout").addEventListener(

    "click",

    () => logout()

  );

  open.addEventListener(

    "click",

    checkExpiry

  );

  document.addEventListener(

    "visibilitychange",

    checkExpiry

  );

  lang?.addEventListener(

    "change",

    render

  );


  // Clear entered OTP when closing the dialog.

  new MutationObserver(() => {

    if (dialog.hidden) {

      code.value = "";

    }

  }).observe(dialog, {

    attributes: true,

    attributeFilter: ["hidden"]

  });


  // ===== Initialise =====

  open.removeAttribute("data-i18n");

  if (!configured) {

    say(

      "Test login is not configured.",

      "測試登入尚未完成設定。",

      true

    );

  } else {

    render();

  }

})();

/* ===== End HeartSync Parent Authentication ===== */
