/* Stream Shield connectivity resilience for static Cloudflare Pages.
 * Detects browser connectivity and same-origin reachability. It cannot force
 * Android/iOS to switch Wi-Fi/mobile data; that remains OS-controlled.
 */
(() => {
  "use strict";
  if (document.getElementById("stream-shield")) return;

  const root = document.createElement("section");
  root.id = "stream-shield";
  root.setAttribute("aria-labelledby", "stream-shield-title");
  root.innerHTML = `
    <div class="ss-head">
      <div><h2 id="stream-shield-title">🛡️ درع ستريم للحماية</h2>
      <p>مراقبة الشبكة ومحاولة استعادة الاتصال تلقائيًا عبر Wi-Fi أو بيانات الهاتف.</p></div>
      <div class="ss-actions"><button type="button" class="ss-install-app" id="ss-install-app" hidden>تثبيت التطبيق</button><button type="button" class="ss-notify-enable" id="ss-notify-enable">تفعيل إشعارات الهاتف</button><span class="ss-state" id="ss-network-state" role="status" aria-live="polite">جارٍ فحص الاتصال…</span></div>
    </div>
    <div class="ss-grid">
      <div class="ss-item"><strong>اتصال الشبكة</strong><span id="ss-network-detail">جارٍ التحقق من اتصال الجهاز وخادم المحفظة.</span></div>
      <div class="ss-item"><strong>نوع الشبكة</strong><span id="ss-network-type">يُحدده نظام الهاتف؛ التبديل بين الشبكات تلقائي من الجهاز.</span></div>
      <div class="ss-item"><strong>الاتصال المشفر</strong><span id="ss-https-detail">جارٍ التحقق من HTTPS.</span></div>
      <div class="ss-item"><strong>استعادة الاتصال</strong><span id="ss-retry-detail">سيعيد الدرع فحص الاتصال تلقائيًا عند التعذر.</span></div>
      <div class="ss-item"><strong>حماية العمليات</strong><span>لا تعاود إرسال عملية شحن أو دفع معلقة قبل التحقق من نتيجتها؛ منع الخصم المكرر يحتاج دعمًا من خادم الدفع.</span></div>
      <div class="ss-item"><strong>حماية الحساب والبيانات</strong><span>كشف الاختراق وتسريب البيانات يحتاج خادمًا أمنيًا وسجلات مراقبة؛ غير متصل بهذه النسخة التجريبية.</span></div>
    </div>
    <div class="ss-alert" id="ss-network-alert" data-visible="false" role="alert"></div>
    <div class="ss-foot">يعمل الدرع تلقائيًا داخل الصفحة: يراقب Wi-Fi/بيانات الهاتف عبر حالة المتصفح، ويفحص الوصول الفعلي إلى نفس موقع المحفظة، ويعيد المحاولة بتدرج زمني. لا يستطيع إجبار الهاتف على تبديل الشبكة أو منع انقطاع شركة الاتصالات.</div>
  `;
  const main = document.querySelector("main");
  const anchor = main && main.querySelector(".notice");
  if (main) main.insertBefore(root, anchor || null);
  else document.body.appendChild(root);

  const state = root.querySelector("#ss-network-state");
  const detail = root.querySelector("#ss-network-detail");
  const networkType = root.querySelector("#ss-network-type");
  const https = root.querySelector("#ss-https-detail");
  const retryDetail = root.querySelector("#ss-retry-detail");
  const alertBox = root.querySelector("#ss-network-alert");
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const notifyButton = root.querySelector("#ss-notify-enable");
  const installButton = root.querySelector("#ss-install-app");
  let deferredInstallPrompt = null;
  let toastTimer = null;

  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isStandalone) {
    if (isAppleMobile) {
      installButton.hidden = false;
      installButton.addEventListener("click", () => setAlert("لتثبيت Stream Wallet على iPhone/iPad: افتح الموقع في Safari، اضغط مشاركة، ثم «إضافة إلى الشاشة الرئيسية»، وبعدها افتح التطبيق من الأيقونة.", "info"));
    } else {
      window.addEventListener("beforeinstallprompt", (event) => {
        event.preventDefault();
        deferredInstallPrompt = event;
        installButton.hidden = false;
      });
      installButton.addEventListener("click", async () => {
        if (!deferredInstallPrompt) {
          setAlert("افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».", "info");
          return;
        }
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installButton.hidden = true;
      });
    }
  } else {
    installButton.hidden = true;
  }


  let swRegistrationPromise = Promise.resolve(null);
  if ("serviceWorker" in navigator && window.isSecureContext) {
    swRegistrationPromise = navigator.serviceWorker.register("/sw.js", { scope: "/" })
      .then((registration) => {
        registration.update().catch(() => {});
        return registration;
      })
      .catch(() => null);
  }

  async function phoneNotification(title, message) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const registration = await swRegistrationPromise;
      if (registration && "showNotification" in registration) {
        await registration.showNotification(title, {
          body: message,
          icon: "/assets/stream-wallet-icon.svg",
          badge: "/assets/stream-wallet-icon.svg",
          tag: "stream-wallet-network",
          renotify: false,
          data: { url: "/" }
        });
      } else if (!/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        new Notification(title, { body: message, tag: "stream-wallet-network", renotify: false });
      }
    } catch (_) { /* OS or browser may suppress notifications. */ }
  }
  function setAlert(message, kind = "info", sendPhone = false) {
    alertBox.textContent = message;
    alertBox.dataset.kind = kind;
    alertBox.setAttribute("data-visible", "true");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(clearAlert, 4800);
    if (sendPhone) phoneNotification(kind === "offline" ? "Stream Wallet — انقطاع الاتصال" : "Stream Wallet — عودة الاتصال", message);
  }
  function clearAlert() {
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = null;
    alertBox.textContent = "";
    alertBox.setAttribute("data-visible", "false");
  }
  if (!("Notification" in window)) {
    notifyButton.hidden = true;
  } else {
    notifyButton.addEventListener("click", async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          notifyButton.textContent = "إشعارات الهاتف مفعّلة";
          notifyButton.disabled = true;
          const registration = await swRegistrationPromise;
          setAlert(registration
            ? "تم تفعيل الإذن وتجهيز إشعارات الهاتف. قد يتطلب التنبيه بعد إغلاق التطبيق خادم Push."
            : "تم السماح بالإشعارات، لكن تعذر تسجيل خدمة الهاتف. تحقق من HTTPS ودعم المتصفح.", "info");
          await phoneNotification("Stream Wallet", "تم تفعيل إشعارات الاتصال.");
        } else {
          setAlert("لم يتم السماح بإشعارات الهاتف. يمكنك تفعيلها من إعدادات الموقع في المتصفح.", "info");
        }
      } catch (_) {
        setAlert("تعذر تفعيل إشعارات الهاتف من هذا المتصفح.", "info");
      }
    });
    if (Notification.permission === "granted") {
      notifyButton.textContent = "إشعارات الهاتف مفعّلة";
      notifyButton.disabled = true;
    } else if (Notification.permission === "denied") {
      notifyButton.textContent = "الإشعارات محظورة من إعدادات المتصفح";
      notifyButton.disabled = true;
    }
  }
  function showNetworkType() {
    if (!connection) {
      networkType.textContent = "نوع الشبكة غير متاح للمتصفح؛ يعمل الفحص مع Wi-Fi وبيانات الهاتف.";
      return;
    }
    const type = connection.type || connection.effectiveType || "غير محدد";
    const translated = ({ wifi: "Wi-Fi", cellular: "بيانات الهاتف", ethernet: "اتصال سلكي", "4g": "4G", "3g": "3G", "2g": "2G", "slow-2g": "2G بطيئة" })[type] || type;
    networkType.textContent = "الشبكة الحالية حسب الجهاز: " + translated + ". التبديل الفعلي يتحكم فيه نظام الهاتف.";
  }

  let wasDisconnected = false;
  let checking = false;
  let retryDelay = 2000;
  let retryTimer = null;
  let periodicTimer = null;

  function scheduleProbe(delay) {
    if (retryTimer) clearTimeout(retryTimer);
    if (document.hidden) return;
    retryDetail.textContent = "إعادة فحص تلقائية بعد " + Math.ceil(delay / 1000) + " ثانية.";
    retryTimer = setTimeout(probe, delay);
  }

  async function probe() {
    if (checking || document.hidden) return;
    if (!navigator.onLine) {
      markDisconnected("الجهاز لا يعلن وجود اتصال بالإنترنت.");
      scheduleProbe(retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30000);
      return;
    }
    checking = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(location.href, {
        method: "HEAD",
        cache: "no-store",
        credentials: "same-origin",
        redirect: "follow",
        signal: controller.signal
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      markConnected();
      retryDelay = 2000;
      retryDetail.textContent = "الاتصال بالموقع متاح. المراقبة الدورية مستمرة.";
      scheduleProbe(30000);
    } catch (error) {
      markDisconnected("الجهاز متصل ظاهريًا، لكن تعذر الوصول إلى موقع المحفظة الآن.");
      scheduleProbe(retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30000);
    } finally {
      clearTimeout(timeout);
      checking = false;
    }
  }

  function markDisconnected(message) {
    const firstNotice = !wasDisconnected;
    wasDisconnected = true;
    state.textContent = "تعذر الوصول للمحفظة";
    detail.textContent = message;
    if (firstNotice) {
      setAlert("انقطع الاتصال بالمحفظة. نحاول استعادته تلقائيًا. لا تكرر أي شحن أو دفع معلق قبل التحقق من نتيجته.", "offline", true);
    }
  }

  function markConnected() {
    state.textContent = "اتصال المحفظة متاح";
    detail.textContent = "تم الوصول إلى موقع المحفظة بنجاح عبر الاتصال الحالي.";
    if (wasDisconnected) {
      setAlert("عاد الاتصال بالمحفظة. تحقق من أي عملية مالية معلقة قبل إعادة المحاولة.", "online", true);
      wasDisconnected = false;
    } else if (location.protocol === "https:") {
      clearAlert();
    }
  }

  https.textContent = location.protocol === "https:"
    ? "الموقع مفتوح عبر HTTPS؛ تشفير الموقع لا يثبت وحده سلامة كل خدمات الخلفية."
    : "الموقع لا يستخدم HTTPS. لا تدخل بيانات حساسة.";
  if (location.protocol !== "https:") setAlert("تحذير أمني: افتح المحفظة عبر HTTPS فقط، ولا تدخل بيانات حساسة.");
  showNetworkType();
  if (connection && typeof connection.addEventListener === "function") {
    connection.addEventListener("change", () => {
      showNetworkType();
      retryDelay = 2000;
      probe();
    });
  }
  window.addEventListener("offline", () => {
    markDisconnected("انقطع اتصال الجهاز. سيحاول الدرع الفحص مجددًا تلقائيًا.");
    retryDelay = 2000;
    scheduleProbe(retryDelay);
  });
  window.addEventListener("online", () => {
    retryDelay = 2000;
    probe();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      retryDelay = 2000;
      probe();
    } else if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  });

  probe();
})();
