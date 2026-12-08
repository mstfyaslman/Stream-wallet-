/* Stream Shield client-side connection monitor.
 * This static-site module does NOT detect account compromise, data theft,
 * malware, DDoS, or server-side attacks. Those require backend + edge telemetry.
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
      <p>مراقبة اتصال المتصفح والتنبيه عند انقطاع الشبكة أو عودتها.</p></div>
      <span class="ss-state" id="ss-network-state" role="status" aria-live="polite">جارٍ فحص الاتصال…</span>
    </div>
    <div class="ss-grid">
      <div class="ss-item"><strong>اتصال الشبكة</strong><span id="ss-network-detail">جارٍ التحقق من حالة اتصال جهازك.</span></div>
      <div class="ss-item"><strong>الاتصال المشفر</strong><span id="ss-https-detail">جارٍ التحقق من HTTPS.</span></div>
      <div class="ss-item"><strong>حماية الحساب والبيانات</strong><span>تحتاج مراقبة محاولات الدخول وتسريب البيانات إلى خادم آمن وسجلات أمنية؛ هذه الواجهة لا تستطيع رؤيتها وحدها.</span></div>
    </div>
    <div class="ss-alert" id="ss-network-alert" data-visible="false" role="alert"></div>
    <div class="ss-foot">نطاق الحماية الحالي: حالة اتصال المتصفح فقط. فحص الفيروسات، كشف الاختراق، حماية حسابات العملاء والمالك، وفحص المعاملات لم تُفعّل بعد لعدم وجود واجهة خادم أمنية متصلة بهذه النسخة.</div>
  `;
  const main = document.querySelector("main");
  const anchor = main && main.querySelector(".notice");
  if (main) main.insertBefore(root, anchor || null);
  else document.body.appendChild(root);

  const state = root.querySelector("#ss-network-state");
  const detail = root.querySelector("#ss-network-detail");
  const https = root.querySelector("#ss-https-detail");
  const alert = root.querySelector("#ss-network-alert");
  function setAlert(message) {
    alert.textContent = message;
    alert.setAttribute("data-visible", "true");
  }
  function clearAlert() { alert.textContent = ""; alert.setAttribute("data-visible", "false"); }
  let wasOffline = false;
  function update() {
    const online = navigator.onLine;
    state.textContent = online ? "الاتصال متاح من الجهاز" : "انقطاع اتصال الجهاز";
    detail.textContent = online
      ? "المتصفح يبلغ أن الجهاز متصل؛ هذا لا يثبت الوصول إلى خادم المحفظة."
      : "لا يوجد اتصال حسب المتصفح. أوقف أي محاولة دفع أو شحن وانتظر تأكيد حالة العملية من مزود الخدمة.";
    if (!online) {
      wasOffline = true;
      setAlert("تنبيه شبكة: انقطع اتصال جهازك. لا تعاود إرسال عملية مالية معلقة؛ تحقق من حالتها أولاً لتجنب التكرار.");
    } else if (wasOffline) {
      wasOffline = false;
      clearAlert();
      setAlert("عاد اتصال الجهاز. إذا كانت لديك عملية معلقة، تحقق من نتيجتها قبل إعادة المحاولة.");
    }
  }
  https.textContent = location.protocol === "https:"
    ? "HTTPS مستخدم بين المتصفح والموقع؛ لا يعني ذلك أن كل خدمات الخلفية مؤمنة."
    : "الموقع لا يستخدم HTTPS حالياً. لا تدخل أي بيانات حساسة.";
  if (location.protocol !== "https:") setAlert("تحذير أمني: افتح المحفظة عبر رابط HTTPS فقط، ولا تدخل بيانات حساسة.");
  window.addEventListener("offline", update);
  window.addEventListener("online", update);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) update(); });
  update();
})();
