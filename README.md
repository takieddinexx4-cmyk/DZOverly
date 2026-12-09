# DZOverlay — منصة تفاعلية لصنّاع البث المباشر على تيك توك

منصة **DZOverlay** مبنية بـ React + Vite + TypeScript + Tailwind CSS وتعمل مباشرة على **GitHub Pages** دون الحاجة لأي خادم خارجي أو قاعدة بيانات.

## المميزات الرئيسية
- **ربط عبر `@username` فقط** بدون كلمة مرور.
- **3 لغات كاملة بتبديل فوري:** العربية (RTL)، الإنجليزية (LTR)، والفرنسية (LTR).
- **20 ودجت شفاف لـ OBS** عبر `/#/widgets/:type` + ميزة **تجميع الروابط (`/link-scenes`)** لدمج كل الودجتات في رابط OBS واحد (`/#/scene`).
- **القارئ الصوتي (TTS)**، **الإجراءات المتقدمة (5 شاشات)**، **غرفة البث**، **بطاقة الشكر (PNG)**، **بوت الشات**، **مشغل الموسيقى**، **تصنيف الداعمين (CSV)**، و**التحديات**.
- **حفظ محلي تلقائي (`localStorage`)** مع تصدير واستيراد نسخة احتياطية `.json`.

---

## خطوات النشر على GitHub Pages عبر ملف ZIP

1. أنشئ مستودعاً جديداً (**Public**) على GitHub بفرع افتراضي **`main`**.
2. من **Settings → Pages** اختر **Source = GitHub Actions**.
3. **مرة واحدة فقط:** اضغط **Add file → Create new file** وأنشئ الملف بالمسار `.github/workflows/deploy.yml` والصق محتواه ثم اضغط **Commit** (لأن GitHub لا يستخرج ملفات `.github/workflows` من داخل ملفات ZIP لأسباب أمنية).
4. اضغط **Add file → Upload files** وارفع ملف **`DZOverlay-github-ready.zip`** كما هو (دون فك ضغط) ثم اضغط **Commit**، وتابع عملية البناء والنشر تلقائياً من تبويب **Actions**.

---

## تشغيل الجسر المحلي (`local-bridge`) على Windows لربط البث الحقيقي بـ OBS

1. تأكد من تثبيت **Node.js (v18+)** على جهازك.
2. افتح مجلد `local-bridge/` داخل المشروع.
3. انقر مرتين على ملف **`start-windows.bat`** (أو شغّل `npm install && node index.js`).
4. سيعمل الجسر على المنفذ `http://localhost:4000` وسيرسل أحداث تيك توك الحية (`like`, `gift`, `follow`, `chat`, `share`, `roomUser`, `envelope`) مباشرة إلى موقعك وروابط OBS.

---

## Professional engine update (2026-12-09)

- **Widget library rebuilt from zero (2026-12-09 purge):** all old generic
  templates were deleted. Only finished artwork-first DZ-series widgets are
  in `src/widget-library/registry.ts` (DZ-01…DZ-17, 17 designs — series
  complete, roadmap empty) — see `docs/widgets/REBUILD-PLAN.md`. Every
  library card has an explicit «تعديل / Edit» button opening that model
  in the Studio.
- **Real event engine** in `src/engine/`: normalized events, real viewer
  avatars (`AvatarResolver`), dedupe/gift-streak/priority queue, leaderboards,
  labelled simulator. The local bridge now forwards real
  `userId`/`displayName`/`profilePictureUrl` and gift details.
- **Backend** in `server/` (Socket.IO + REST, API-key auth, CORS allowlist).
- Docs: `docs/AUDIT.md`, `docs/INTEGRATIONS.md` (honest capability matrix —
  Twitch/YouTube/Kick need credentials and are not wired yet),
  `docs/DEPLOYMENT.md`, `CHANGELOG.md`.
- Tests: `npm test` and `cd server && npm test`.
