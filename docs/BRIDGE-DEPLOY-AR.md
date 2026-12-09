# تشغيل جسر DZOverlay داخل استضافة cPanel دون نطاق فرعي

الجسر يعمل تحت مسار على النطاق الرئيسي نفسه:
`https://dzoverly.online/widget` — بشهادة SSL الحالية للنطاق، دون نطاق
فرعي ودون خدمة خارجية. الموقع المنشور لا يستطيع الوصول إلى جسر على
`localhost` إلا إذا كان يعمل على جهاز الزائر نفسه، لذلك يُنشر الجسر
(`local-bridge/`) كتطبيق Node.js دائم داخل الاستضافة، ثم يوضع عنوانه
`https://dzoverly.online/widget` في إعدادات الموقع (حقل «عنوان الجسر»)
فينعكس تلقائيًا في روابط OBS كـ `bridge=`.

اتصال TikTok واحد مشترك لكل اسم مستخدم (غرفة Socket.IO لكل حساب)،
والأحداث حقيقية فقط. تكامل TikTok غير رسمي (`tiktok-live-connector`)
وقد ينقطع بتغيّر بروتوكولات TikTok.

## الخطوات (واحدة واحدة)

1. في cPanel ← **File Manager**: أنشئ مجلدًا للتطبيق مثل
   `dzoverlay-bridge` (خارج `public_html`)، وارفع إليه
   `DZOverlay-bridge-cpanel.zip` وفكّ ضغطه هناك، بحيث تظهر `app.js`
   و`index.js` و`lib/` و`package.json` داخل المجلد مباشرة.
2. في cPanel ← **Setup Node.js App** ← **Create Application**:
   - Node.js version: ‏20 أو أحدث
   - Application mode: ‏Production
   - Application root: مجلد التطبيق (`dzoverlay-bridge`)
   - Application URL: ‏`dzoverly.online` واكتب في خانة المسار `widget`
   - Application startup file: ‏`app.js`
3. أضف متغيرات البيئة:
   - `BASE_PATH=/widget`
   - `TRUST_PROXY=1`
   - `NODE_ENV=production`
4. اضغط **Create**، ثم **Run NPM Install** وانتظر رسالة النجاح، ثم
   **Restart**.
5. افتح `https://dzoverly.online/widget/health` وتأكد من `"ok":true`
   دون تحذير شهادة.
6. في موقع DZOverlay ← الإعدادات ← «عنوان الجسر»: الصق
   `https://dzoverly.online/widget` واحفظ، ثم انسخ روابط OBS من جديد
   إلى OBS أو TikTok Studio.

## ملحوظات

- المسارات تجيب بالبادئة وبدونها معًا (`/widget/health` و`/health`،
  و`/widget/socket.io/` و`/socket.io/`)، فيعمل الجسر سواء مرّرت
  الاستضافة المسار الكامل أو جرّدته.
- عند تحديث الجسر: ارفع الحزمة الجديدة إلى مجلد التطبيق وفكّها فوق
  القديمة، ثم **Run NPM Install** ثم **Restart**.
- الوضع المحلي يبقى يعمل على جهاز البث:
  `cd local-bridge && npm install && npm start` (المنفذ 4000)، لكن من
  موقع منشور HTTPS قد تحظر سياسات المتصفح الوصول إلى localhost؛
  عنوان `/widget` على النطاق الرئيسي هو الحل الموثوق.
