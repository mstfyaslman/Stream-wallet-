# إضافة وسائل دفع متعددة إلى Stream Wallet دون حذف الملفات الحالية

هذه إضافة مستقلة. لا تستبدل index.html ولا تحذف أو تعيد تصميم أي جزء من المحفظة.

## المزودون المستهدفون
- Paymob: البطاقات والمحافظ الإلكترونية والطرق التي يتيحها حساب التاجر.
- MyFatoorah: البطاقات والطرق المحلية المتاحة وفق البلد والاتفاق.
- Fawry Pay: الدفع بمرجع فوري بعد تفعيل حساب التاجر.
- CIB PayNow: البطاقات عبر Hosted Checkout بعد اعتماد التاجر.
- XPay: وسائل الدفع التي يعتمدها المزود لحساب التاجر.

## الملفات
- payments/methods.json: سجل المزودين.
- payments/payment-panel.html: لوحة عرض مستقلة يمكن إدراجها داخل الصفحة الحالية.
- src/worker-multi-provider.js: Worker API منفصل fail-closed.

## النشر
1. احتفظ بكل ملفات المحفظة الحالية.
2. أدرج محتوى payment-panel.html في موضع مناسب داخل الصفحة الحالية؛ لا تستبدل index.html.
3. انشر src/worker-multi-provider.js كـ Worker منفصل، أو ادمج مساراته مع Worker قائم بعد مراجعة التعارضات.
4. اربط /api/* بخدمة Worker عبر Cloudflare Routes أو Pages Functions/Service Binding وفق إعداد المشروع.
5. اختبر GET /api/payment/methods. يجب أن يعرض المزودين على أنهم غير مفعّلين في هذه النسخة.

## مفاتيح API
أضف الأسرار في Cloudflare Workers & Pages → Settings → Variables and Secrets كـ Secrets، وليس داخل HTML أو JavaScript أو GitHub:
- لكل مزود: PREFIX_API_KEY و PREFIX_API_SECRET و PREFIX_WEBHOOK_SECRET.
- PREFIX_APPROVED=true فقط بعد موافقة مكتوبة من المزود.
- PREFIX_ADAPTER_READY=true فقط بعد تنفيذ موصل المزود واختبار إنشاء الدفع والتحقق من Webhook.

## شرط التحصيل الحقيقي
هذه الإضافة لا تحتوي على موصلات إنتاج مكتملة. يلزم تنفيذ Adapter خاص بكل مزود وفق وثائقه الرسمية، وإنشاء Hosted Checkout من الخادم، والتحقق من توقيع Webhook، ومطابقة المبلغ والعملة والمرجع، ومنع تكرار المعاملة (idempotency). لا تضف رصيدًا اعتمادًا على صفحة العودة أو رسالة المتصفح. Worker يعيد 503 عمدًا حتى لا ينشئ معاملة وهمية.

مراجع رسمية:
- Paymob: https://developers.paymob.com/paymob-docs/developers/checkout-experiences/overview
- MyFatoorah: https://docs.myfatoorah.com/docs/choose-your-payment-integration

لم تُنشأ مفاتيح API أو بيانات تاجر وهمية، ولم يتم إرسال طلب تعاقد أو تفعيل تحصيل حقيقي.
