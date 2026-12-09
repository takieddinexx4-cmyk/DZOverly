# LIVE-CONNECTION-AUDIT — تدقيق الاتصال الحي

> ملف مشترك: كل عامل يضيف قسمه دون حذف أقسام غيره.

## القسم الخلفي (local-bridge + server) — 2026-12-09

نطاق الفحص: `local-bridge/index.js`، `server/src/{index,normalize,store,security}.ts`،
`server/migrations/001_init.sql`، حزم `local-bridge/package.json` و`server/package.json`.
لم يُمسّ `src/` ولا التصاميم/blueprints في هذا القسم.

### إصدار tiktok-live-connector

- المثبّت والمُعلن: `^2.5.0`، والمثبّت فعليًا في `local-bridge/node_modules` هو `2.5.0`.
- فُحص npm فعليًا (`npm view tiktok-live-connector version dist-tags`): `latest = 2.5.0`
  — أي أن الإصدار ليس ميتًا ولا يحتاج تحديثًا. لم يُغيَّر.
- الحزمة **غير رسمية** (طرف ثالث). لا يوجد API رسمي من TikTok لأحداث LIVE لأطراف
  ثالثة؛ الاتصال باسم مستخدم عام فقط دون كلمة مرور، وقد ينقطع في أي وقت بتغيّر
  TikTok أو خدمة التوقيع (sign service) التي تعتمدها الحزمة. لا يُدّعى غير ذلك.
- أنواع أخطاء الحزمة 2.5.0 المؤكدة من تعريفاتها: `UserOfflineError`،
  `SignatureRateLimitError`، `AuthenticatedWebSocketConnectionError`، `SignAPIError`،
  `InvalidUniqueIdError`، `AlreadyConnectedError`/`AlreadyConnectingError`.
  أحداثها: `chat/member/gift/roomUser/social/like/envelope/follow/share/streamEnd`
  وcontrol: `connected/disconnected/error`.

### أعطال local-bridge قبل الإصلاح

1. **CORS مفتوح `*`** في HTTP وSocket.IO معًا — أي موقع يستطيع قيادة الجسر المحلي.
2. لا endpoints إلا `GET /health`: لا `/status` ولا `/api/connection` ولا
   `/api/diagnostics` ولا `POST /api/connect|disconnect|reconnect`، ولا معالج
   `disconnect_tiktok` في Socket.IO.
3. لا إعادة اتصال ولا backoff ولا heartbeat/status دوري: انقطاع الغرفة = نهاية صامتة
   حتى يعيد العميل الإرسال يدويًا. لا عدّادات أحداث/أخطاء ولا `isLive` ولا
   `connectedAt/lastEventAt/viewers/totalLikes`.
4. مفردات حالة قديمة فقط (`idle/connecting/connected/offline/error`) دون تمييز
   `AUTH_ERROR`/`RATE_LIMITED`/`RECONNECTING`، ورسالة الخطأ نص حر غير مصنّف.
5. سباق اتصال: `connectTikTok` غير مُسلسَل؛ طلبان متزامنان لحسابين مختلفين قد
   يتداخلان (`await dropConnection()` قبل ضبط `currentUsername`)، وفحص
   «superseded» لا يغطي فشل تحميل الحزمة بعد الاستبدال.
6. لا dedupe: إعادة تشغيل الأحداث بعد إعادة اتصال تُبثّ مكررة (لا استعمال
   لمعرّف رسالة TikTok `common.msgId`).
7. **احتساب مزدوج لهدايا streak**: `amount = coins × repeatCount` يُرسل في كل
   خطوة streak (`repeatEnd=false`)، فأي تجميع لاحق يضاعف القيمة. و`giftCoins`
   كان يساوي المجموع لا قيمة الهدية الواحدة، بلا توثيق للمعنى.
8. حدث `envelope` يُعامل كهدية من المرسل بقيمة `envelopeInfo.diamondCount`
   (قيمة صندوق الكنز الكلية) — نسبة قيمة ليست هدية المرسل.
9. لايك مجهول يُنسب لمستخدم فارغ (`username:''`, `userId:''`)، و`userId`
   يُخترع من `username` عند غيابه، و`displayName` يُخترع من `username`.
10. لا `simulated:false` صريح، ولا شكل موحّد مسطّح كامل (حقول اختيارية
    حاضرة بقيم `undefined`)، ونسخة `streamEvent` مضمّنة داخل الحدث نفسه.
11. لا تتبّع `roomUser` (عدد المشاهدين) ولا مجموع اللايكات في الحالة.
12. `PORT` ثابت 4000، ربط على كل الواجهات افتراضيًا، لا `.env.example`،
    لا rate limit، لا إيقاف رشيق (SIGINT/SIGTERM)، تحقق username لا يزيل
    المسافات الداخلية.
13. `streamEnd/disconnected` يتركان `currentUsername` والحالة `offline` دون
    تنظيف مستمعين أو محاولة إعادة.

### أعطال server قبل الإصلاح

1. **PostgreSQL مخطط فقط**: `migrations/001_init.sql` وواجهة `Store` موجودان
   لكن لا `PostgresStore` ولا اعتماد `pg`؛ `DATABASE_URL` لا يفعل شيئًا
   (موثّق بصدق في README أصلًا، لكنه غير مكتمل).
2. لا dedupe بمعرّف الحدث: إعادة إرسال نفس الحدث تُخزَّن وتُبثّ وتُحتسب مجددًا،
   و`accepted` يعدّ المكرر.
3. أحداث `simulated` تختلط بالحقيقية في leaderboard وقائمة الأحداث.
4. لا فصل جلسة/تاريخي: لا `session` period ولا معرّف جلسة.
5. تجميع الداعمين يحتسب خطوات gift streak (`repeatEnd=false`) فيضاعف العملات،
   ويحتسب `member` كمتابعة، ويضيف لايكًا افتراضيًا `amount ?? 1` عند غياب العدد.
6. `normalize` يخترع مستخدم `anonymous` و`gift.count=1` و`gift.coins=0`،
   و`userId` من `username`، ولا يمرّر الحقول الموحّدة المسطّحة
   (`giftName/giftCount/giftCoins/giftImageUrl/likeCount/totalLikeCount/followerCount`)
   ولا `simulated:false` صريحًا.
7. بثّ مزدوج الاسم (`stream_event` + `tiktok_event`) بنفس الحدث دون توثيق أن
   على العميل dedupe بالمعرّف (الواجهة الحالية تستمع للاسمين).
8. CORS الافتراضي لا يشمل `dzoverly.online`؛ في الإنتاج دون `ALLOWED_ORIGINS`
   تُرفض كل الأصول المتصفحية.
9. `RateLimiter`: تنظيف الخريطة لا يحدث إلا بعد تجاوز الحد داخل النافذة،
   فخريطة مفاتيح كثيرة داخل نافذة واحدة تنمو بلا حد عملي.
10. لا `/api/supporters` ولا `/api/diagnostics`، ولا تحقق API من نوع الحدث
    (نوع غير صالح يصبح `custom` بصمت).

### ما نُفّذ (خلفي)

**local-bridge** (أعيد بناؤه بوحدات قابلة للاختبار):
`lib/normalize.js` (حدث موحّد مسطّح + `user/gift` متداخلان للتوافق،
`simulated:false`، حقول اختيارية فقط عند توفرها، لايك مجهول بلا نسبة،
`member→join` مع `rawType`، `envelope` بلا نسبة عملات، تحقق username
بإزالة `@`/مسافات، تصنيف أخطاء OFFLINE/AUTH/RATE_LIMITED/INVALID_USERNAME)،
`lib/supporters.js` (تجميع داعمين من أحداث حقيقية فقط:
session/daily/weekly/monthly/all، dedupe بالمعرّف، streak يُحتسب عند
`repeatEnd` فقط)، `lib/bridge.js` (آلة حالة بالحالات التسع المطلوبة،
`isLive` فقط عند `TIKTOK_CONNECTED` المؤكد، exponential backoff مع jitter
وحد محاولات، offline polling بفاصل طويل، heartbeat/status دوري، dedupe
بـ `common.msgId`، منع اتصال مكرر لنفس الحساب، تنظيف عند تغيير الحساب/
قطع الاتصال، عدّادات received/processed/errors وviewers/totalLikes عند
توفرهما فعليًا)، `index.js` (REST: `GET /health /status /api/connection
/api/diagnostics /api/supporters` و`POST /api/connect /api/disconnect
/api/reconnect`؛ Socket.IO: `connect_tiktok/disconnect_tiktok` →
`connection_status` + `stream_event`، مع `bridge_status/tiktok_event`
كأسماء legacy بنفس الحمولة — على العميل dedupe بالمعرّف؛ CORS allowlist
من `ALLOWED_ORIGINS` وافتراضي localhost + dzoverly.online، rate limit،
ربط `127.0.0.1` افتراضيًا، `.env.example`، إيقاف رشيق، مفتاح توقيع
اختياري من env فقط).

**server**: `normalize.ts` بالشكل الموحّد المسطّح دون قيم مخترعة
و`simulated` صريح دائمًا؛ `store.ts` بواجهة async وdedupe بالمعرّف وفصل
simulated عن الحقيقي وفصل جلسة/تاريخي (`session` period +
`POST /api/session/start`) وعدم احتساب streak/envelope/المجهول؛
`postgres.ts` جديد (`PostgresStore`: معاملة واحدة لحدث+buckets، dedupe
بالمفتاح الأساسي، DDL idempotent مطابق لـ migrations 001+002، اعتماد
`pg` اختياري، fallback ذاكرة عند غياب/تعذر قاعدة البيانات مع إعلان ذلك
في `/health.persistence`)؛ `migrations/002_live_connection.sql`؛
`index.ts` بـ `/api/supporters` (و`/api/leaderboard` alias) و
`/api/diagnostics` وتحقق نوع/منصة وعدّ duplicates دون إعادة بث؛
`security.ts` بأصول افتراضية dzoverly.online (+localhost خارج الإنتاج)
وتنظيف RateLimiter. لا أسرار في الكود؛ `.env.example` محدّث في الطرفين.

### نتائج الاختبار الفعلية (محليًا، دون غرفة TikTok حقيقية)

لم يُتصل بأي غرفة TikTok حقيقية (لا إذن بذلك). كل بيانات الأحداث في
الاختبارات **synthetic موسومة** عبر fake connector / fake pg pool.

- `node --test tests/backend-bridge.test.cjs tests/backend-server.test.cjs`
  → **9/9 ناجحة** (5 bridge: normalize/supporters/HTTP+Socket.IO كامل/
  offline→connected وAUTH بلا إعادة عمياء وRATE_LIMITED وتنظيف تغيير
  الحساب/streamEnd وdrop-reconnect؛ 4 server: normalize/InMemoryStore/
  PostgresStore بـ fake pool/HTTP مع auth وdedupe وفصل simulated).
- `cd server && npm test` (بناء tsc + اختبارات داخلية) → **4/4 ناجحة**.
- عملية bridge حقيقية على `127.0.0.1:4417`: `GET /health /status
  /api/connection /api/diagnostics /api/supporters?period=daily` كلها
  200 بـ `isLive:false` و`state:DISCONNECTED` وconnector `2.5.0`
  `official:false`؛ `POST /api/connect` باسم غير صالح → 400؛
  `POST /api/disconnect` → 200؛ `POST /api/reconnect` بلا اسم معروف →
  400؛ أصل CORS شرير → بلا ترويسة ACAO.
- عملية server حقيقية مع `DATABASE_URL` غير قابل للوصول
  (`127.0.0.1:1`): أقلع بـ fallback ذاكرة وأعلنه
  (`persistence:"memory-fallback (PostgreSQL unavailable)"`) — أي أن
  محاولة `pg` الحقيقية وفشلها والاستمرار دون قاعدة مُتحقق منها فعليًا.

### قيود متبقية بصدق

- **لم يُختبر حيًا**: اتصال غرفة TikTok حقيقية وأحداثها الفعلية (أشكال
  حمولات v2 مأخوذة من تعريفات الحزمة والسلوك السابق)، ولا PostgreSQL
  حقيقي (لا خادم متاح في بيئة الاختبار؛ SQL مُتحقق عبر fake pool فقط —
  يحتاج تشغيلًا على قاعدة حقيقية قبل ادعاء الديمومة إنتاجيًا).
- `tiktok-live-connector` غير رسمي وقد ينقطع بتغيّر TikTok/خدمة التوقيع؛
  قد يلزم `TIKTOK_SIGN_API_KEY` عند rate-limit/auth.
- تجميع داعمي bridge في الذاكرة لعمر العملية؛ الديمومة عبر server+Postgres.
- بثّ الاسمين `stream_event`+`tiktok_event` يفرض dedupe بالمعرّف على
  أي عميل يستمع للاسمين (الواجهة الحالية تفعل عبر EventManager).

## القسم الأمامي (src/ + tests/ + docs/) — 2026-12-09

نطاق الفحص: `src/utils/obsUrl.ts`، `src/hooks/useLiveBridge.ts`، صفحات
`obs/` وOverlays وWidgetLibrary وLiveRoom وEvents وStats وSupporters
وTopRankings و`store`، وكل أزرار النسخ/الاتصال/الاختبار في الصفحات.
لم يُمسّ `local-bridge/` ولا `server/` ولا تصاميم DZ-01..17 ولا blueprints،
ولم تُحذف أي صفحة/ميزة/ودجت.

### أعطال أمامية قبل الإصلاح

1. **زر Connect لم يكن يتصل**: كان يضبط اسم المستخدم و`connectionEnabled`
   فقط؛ لا فحص `/health` ولا Socket.IO ولا انتظار حالة فعلية، وحالة
   `connectionStatus` لم يكن يحدّثها أحد فعليًا من الجسر.
2. **`useLiveBridge` لكل ودجت على حدة**: كل صفحة OBS تفتح سوكتًا خاصًا إلى
   `http://localhost:4000` تلقائيًا حتى من أصل عام (mixed content / Private
   Network Access)، و`connected` تعني سوكت الجسر فقط لا TikTok، ولا
   Disconnect/Reconnect فعليان، ولا حالات العقد العشر.
3. **روابط OBS**: لا تحقق/اختبار/فتح معاينة/فحص اتصال؛ النسخ يبتلع فشل
   الحافظة في عدة صفحات ويُظهر نجاحًا كاذبًا؛ لا حمل لعنوان الجسر المضبوط؛
   رابط المشهد يعتمد على localStorage لوحة التحكم فيفشل في ملف OBS منفصل؛
   مسار ودجت مجهول يسقط إلى لوحة التحكم أو صفحة فارغة.
4. **بيانات وهمية**: داعمون مُبذّرون في Supporters، `DEMO_*` مفعّلة افتراضيًا
   في Stats، قوائم ترتيب مُبذّرة في TopRankings تزيدها أزرار الاختبار،
   قيم افتراضية مخترعة في ObsWidgetView (`counter||100`، 44999، 1240…)،
   تعليقات وطلبات موسيقى مُبذّرة، و`liveStats` أصفار تُعرض كأنها قياس.
5. **محاكاة غير موسومة في البث**: أزرار اختبار Goals/Social/TopRankings/
   LiveRoom/Comments/Actions تبث أحداثًا دون `simulated:true` فتلوّث
   العدّادات والترتيب؛ TTS ينطق تعليقات المحاكاة كأنها حقيقية.
6. لا صفحة Diagnostics، ولا فصل لحالات الموقع/الجسر/TikTok/الأحداث/الودجتات،
   ولا عدّادات/آخر حدث/مدة/أخطاء في اللوحة.

### ما نُفّذ (أمامي)

- **نواة نقية** `src/connection/connectionCore.ts`: تنظيف/تحقق username
  (@/مسافات/رابط ملف)، تطبيع عنوان الجسر، قواعد حلّ الجسر (لا اتصال
  تلقائي بـ localhost من أصل عام دون ضبط صريح؛ الضبط الصريح = إعدادات/
  `VITE_BRIDGE_URL`/`bridge=` في الرابط/ضغط Connect)، تحذير mixed content،
  آلة حالة بالحالات العشر (`Connected` فقط عند `TIKTOK_CONNECTED`)،
  فصل simulated، وتجميع إحصائيات حقيقية فقط (`null` = Not Available).
- **مدير اتصال مركزي** `src/connection/connectionManager.ts` (singleton لكل
  تبويب): فحص `GET /health` ← Socket.IO ← `connect_tiktok {username}` ←
  انتظار `connection_status`؛ منع تكرار الاتصال لنفس الهدف؛
  Disconnect فعلي (`disconnect_tiktok` + `POST /api/disconnect`) وReconnect
  فعلي (`POST /api/reconnect` + دورة جديدة)؛ إعادة محاولة health بتراجع
  لصفحات OBS؛ dedupe/coalesce عبر EventManager؛ أحداث حقيقية ومحاكاة
  منفصلة في العدّادات والتجميع والترتيب؛ توافق خلفي مع `bridge_status`
  و`tiktok_event` القديمين. `useLiveBridge` أعيدت هندسته فوقه مع الحفاظ
  على توقيعه وإضافة حقول الحالة الكاملة.
- **URL Builder مركزي** في `src/utils/obsUrl.ts`: روابط library DZ-01..17
  وclassic وscene وأنواع ودّية (ranking/likes/gifts/followers/supporters/
  comments/goals/overlay…) تحمل `uid+user+settings`، و`bridge=` فقط عند
  ضبط صريح؛ `parseObsUrl`/`validateObsUrl`/`checkObsRoute`/`testObsUrl`
  (تحقق + فحص `/health` دون ادعاء اتصال TikTok)/`copyObsUrl` (حافظة +
  بديل، نجاح صادق)/`openObsPreview`. مكوّن `ObsLinkActions` (نسخ/تحقق/
  اختبار/معاينة/فحص اتصال مع loading وtoast) في كل مواضع النسخ:
  WidgetCard وWidgetLibrary وStudio وLinkScenes وActions وTTS.
  تخطيط المشهد يسافر داخل رابطه (`items=`) فيعمل في ملف OBS منفصل.
  مسارات `/widgets/*` المجهولة تعرض حالة انتظار شفافة لا لوحة تحكم.
- **اللوحة**: زر Connect/Reconnect/Disconnect حقيقي في TopBar مع اسم
  الحالة الفعلي؛ `ConnectionPanel` (حالات منفصلة موقع/جسر/socket/TikTok/
  بث/أحداث/ودجتات + آخر اتصال/حدث/مدة/عدّادات/أخطاء + عنوان جسر قابل
  للضبط يُحفظ ويُحمل في الروابط) في الحساب وLive Room وDiagnostics.
- **بيانات حقيقية فقط**: Supporters وTopRankings وStats (افتراضيًا) و
  Live Room (مراقبة حقيقية: حالة/أحداث/لايكات/متابعون/هدايا/داعمون/
  تعليقات/آخر حدث/عدّادات) وEvents وComments من أحداث الجلسة الحقيقية؛
  المحاكاة موسومة SIMULATED ومنفصلة في كل الأزرار والبث وOBS، ولا تؤثر
  في الإحصائيات/الداعمين/الترتيب؛ غياب المعلومة = Not Available.
  أُزيلت القيم المخترعة من ObsWidgetView وأُضيفت حالة انتظار واضحة
  بخلفية شفافة لصفحات OBS عند غياب اتصال/حدث/username.
- **صفحة Diagnostics** (`#/diagnostics` + رابط تنقّل): فحوصات
  frontend/backend/bridge/socket/connector/username/room/events/
  normalization/broadcast/widget rendering/OBS URL/TikTok Studio/
  database/reconnection بما يمكن من المتصفح، موسومة
  REAL/SYNTHETIC/FIXTURE/N/A؛ الاصطناعي لا يُعتبر دليل اتصال حقيقي،
  وما لا يمكن إثباته (داخل Studio، قاعدة بيانات لا يُبلغ عنها الجسر)
  يُقال N/A صراحة.
- **اختبارات**: `tests/frontend-connection.test.cjs` (7 اختبارات: روابط
  DZ-01..17 وclassic/scene/kinds والتحقق منها، قواعد الجسر/mixed content،
  آلة الحالة، تطبيع عقد `stream_event`، فصل simulated) أُضيفت إلى سكربت
  `npm test` دون كسر الستة الحالية.

### نتائج الاختبار الفعلية (أمامي)

- `npm test`: **13/13** (6 engine سابقة + 7 frontend جديدة).
- `npm run build`: ناجح (تحذير حجم chunk موجود أصلًا).
- `npm run blueprint:validate`: **17/17 OK**.
- لم يُختبر اتصال TikTok حي ولا غرفة حقيقية في هذا القسم؛ الفحوصات
  الحقيقية في Diagnostics تعمل ضد الجسر عند تشغيله من المستخدم.

### قيود متبقية بصدق (أمامي)

- الموصّل غير رسمي (انظر القسم الخلفي)؛ لا اختبار حي مُدّعى.
- صفحة عامة HTTPS لا تستطيع ضمان الوصول إلى `http://localhost:4000`
  (mixed content / Private Network Access تختلف بين OBS وTikTok Studio
  والمتصفحات)؛ الحل المضبوط صراحة في الروابط أو جسر HTTPS أو تشغيل
  محلي — موثّق في `docs/LIVE-CONNECTION.md`.
- إحصائيات الجلسة أمامية فقط (ذاكرة التبويب)؛ الاستمرارية مسؤولية الخلفية.
- BotChat وStreamlabs: إعدادات محلية لا تُرسل فعليًا إلى TikTok/Streamlabs
  (موضّح في واجهتيهما)؛ لا API رسمي لردود بوت دردشة TikTok.
