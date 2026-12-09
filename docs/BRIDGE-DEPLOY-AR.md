# نشر جسر DZOverlay كخدمة HTTPS دائمة

الموقع المنشور (مثل `https://dzoverly.online`) لا يستطيع الوصول إلى جسر على
`localhost` إلا إذا كان يعمل على جهاز الزائر نفسه. الحل: نشر الجسر
(`local-bridge/`) كخدمة دائمة بعنوان HTTPS، ثم وضع عنوانه في إعدادات الموقع
(حقل «عنوان الجسر») فينعكس تلقائيًا في روابط OBS كـ `bridge=`.

الجسر نفسه يتكلم HTTP/WebSocket؛ المنصة أمامه تُنهي HTTPS. اتصال TikTok
واحد مشترك لكل اسم مستخدم (غرفة Socket.IO لكل حساب)، والأحداث حقيقية فقط.
تكامل TikTok غير رسمي (`tiktok-live-connector`) وقد ينقطع بتغيّر بروتوكولات
TikTok.

## الخيار الأول (الأسرع): Render Blueprint من GitHub

1. ارفع المشروع إلى مستودع GitHub (يحتوي `render.yaml` في الجذر).
2. في Render: **New ← Blueprint**، اختر المستودع، ثم **Apply**.
   تُنشأ خدمة `dzoverlay-bridge` من مجلد `local-bridge` تلقائيًا.
3. انتظر انتهاء النشر وافتح `https://<اسم-الخدمة>.onrender.com/health`
   وتأكد من `"ok":true`.
4. في موقع DZOverlay ← الإعدادات ← «عنوان الجسر»: الصق
   `https://<اسم-الخدمة>.onrender.com` واحفظ، ثم انسخ روابط OBS من جديد.

ملحوظة: الخطة المجانية في Render قد تُوقف الخدمة عند الخمول وتعيد تشغيلها
عند أول طلب، فيتأخر أول اتصال.

## الخيار الثاني: cPanel (إن دعمت الاستضافة Node.js)

1. أنشئ نطاقًا فرعيًا مثل `bridge.example.com` وفعّل له شهادة SSL
   (AutoSSL/Let's Encrypt) — بدون شهادة صالحة سيرفض المتصفح الاتصال.
2. ارفع `DZOverlay-bridge-cpanel.zip` إلى مجلد النطاق الفرعي وفكّ ضغطه هناك
   (يحتوي `app.js` و`index.js` و`lib/` و`package.json`/`package-lock.json`).
3. في cPanel ← **Setup Node.js App** ← Create Application:
   - Node.js version: ‏20 أو أحدث
   - Application mode: ‏Production
   - Application root: مجلد النطاق الفرعي
   - Application URL: النطاق الفرعي نفسه
   - Application startup file: ‏`app.js`
4. أضف متغيرات البيئة: `NODE_ENV=production`، و`TRUST_PROXY=1`،
   وعند الحاجة `ALLOWED_ORIGINS=https://dzoverly.online`.
5. **Create** ثم **Run NPM Install** ثم **Restart**.
6. افتح `https://bridge.example.com/health` وتأكد من `"ok":true` دون تحذير
   شهادة، ثم الصق `https://bridge.example.com` في «عنوان الجسر» بالموقع
   وانسخ روابط OBS من جديد.

## الوضع المحلي (يبقى يعمل)

على جهاز البث: `cd local-bridge && npm install && npm start`
(المنفذ 4000). من موقع منشور HTTPS قد تحظر سياسات المتصفح الوصول إلى
localhost؛ الجسر المستضاف HTTPS هو الحل الموثوق لـ OBS/TikTok Studio.
