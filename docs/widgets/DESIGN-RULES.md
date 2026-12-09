# قواعد تصميم ودجتات DZOverlay — Design Rules (Standing Rules)

قواعد ثابتة لكل ودجت قادم، لا تحتاج تذكيرًا في كل مرة.
Standing rules for every future widget — applied by default, no reminder needed.

## 1. عمل فني حقيقي أولًا — Artwork first
التصميم الأساسي إطار فني غني مولّد (3D/لامع/مفصّل) بخلفية شفافة ومساحات
فارغة مقاسة للبيانات، وليس رسمًا برمجيًا مسطّحًا بالكود. الكود يضع الطبقات
الديناميكية فقط: صورة المستخدم الحقيقية، الاسم، النص، الحركة.
The base is a rich generated artwork frame (transparent, with measured
empty zones); code only layers dynamic data on top.

## 2. حجم الخط متناسب دائمًا مع الإطار — Proportional typography ⭐
- كل النصوص (الاسم، النص الفرعي، المعرّف، الشارات، أحرف الأفاتار) تُقاس
  بوحدات من عرض الإطار نفسه: **1 وحدة = 1% من عرض الإطار** (مكافئ `1cqw`،
  يُقاس فعليًا بـ ResizeObserver ليعمل أيضًا حيث لا تُدعم container queries).
- ممنوع حجم خط ثابت بالبكسل أو حد أدنى ثابت يكسر التناسب عند تصغير الودجت
  أو تكبيره في OBS/الاستوديو.
- إعداد حجم الخط في الاستوديو مضاعِف نسبي حول الأساس المتناسب
  (15 = 100%)، وليس بكسلًا مطلقًا.
- الأسماء الطويلة تصغر تلقائيًا لتناسب المساحة الفارغة قبل أي قصّ `…`،
  والأسماء القصيرة تكبر بتوازن حتى لا يبدو البانر فارغًا.

All type scales with frame width (1 unit = 1% of frame width = 1cqw
equivalent, measured). No fixed-px font sizes or fixed floors. Studio font
size is a relative multiplier (15 = 100%). Long names auto-shrink to fit
before truncation; short names scale up modestly.

## 3. لا تشويه للإطار أبدًا — Locked aspect, no distortion
نسبة أبعاد الإطار مقفلة (`aspect-ratio`) والصورة `object-fit: contain`؛
الودجت يكبر ويصغر كوحدة واحدة دون تمديد أو ضغط أو إخلال بالجمالية.
Frame aspect-ratio is locked; artwork is never stretched at any size.

## 4. مناطق نص مقاسة وموضع صحيح — Measured text zones
تُقاس المنطقة الفارغة داخل العمل الفني (x/y بالنسب المئوية)، ويتمركز النص
على مركزها البصري ومركز داخل البانر عموديًا، بعيدًا عن الجواهر والشارات
وخانة الصورة، دون تداخل في أي حالة.
Text zones are measured on the artwork; text sits on the optical centre,
clear of gems/badges/avatar slot.

## 5. أجمل الخطوط حسب اللغة — Script-aware premium fonts
لاتيني: Orbitron/Rajdhani/Exo 2. عربي: Changa/Cairo/Almarai (دون تباعد
أحرف يكسر اتصال الحروف). اختيار تلقائي حسب لغة الاسم، وخط الاستوديو
المختار يُحترم.
Premium display fonts chosen by script; Arabic never letter-spaced.

## 6. صورة حقيقية فقط — Real avatar only
صورة صاحب الحدث الحقيقية دائمًا؛ أحرف أولى فقط عند غيابها. لا تُستبدل
بصورة صاحب البث ولا بصورة عشوائية/مولّدة أبدًا.
Event user's real picture; initials fallback only; never streamer/random.

## 7. تحقق بصري قبل الاعتماد — Visual QA
لقطات من المكوّن الفعلي بثلاثة مقاسات على الأقل (صغير/متوسط/كبير) +
اسم عربي طويل واسم لاتيني طويل، وفحصها بصريًا وتكرار الإصلاح، قبل
الانتقال إلى الودجت التالية. بيانات المحاكاة موسومة SIMULATED دائمًا.
Screenshot QA at ≥3 sizes plus long Arabic/Latin names before approval.

## 8. تحكّم المستخدم في حجم الخط وموضعه — Studio text controls
في الاستوديو (تبويب التخطيط Layout) مجموعة «النص — الحجم والموضع»:
حجم الخط **60%–140%** من الأساس المتناسب مع الإطار، موضع أفقي
**−12%…+12%** من عرض الإطار، موضع عمودي **−18%…+18%** من ارتفاع
الإطار، محاذاة بداية/وسط/نهاية، وزر إعادة ضبط النص. كل القيم نسب من
الإطار نفسه (لا بكسل ثابت)، وتُحدّ داخل المكوّن نفسه: يضيق ممر النص
كلما أُزيح أفقيًا، وتضيق الإزاحة العمودية المسموحة كلما كبر الخط، حتى
يبقى النص داخل منطقته المقاسة دون تشويه الإطار أبدًا. تنتقل القيم إلى
OBS في الرابط (`fs/tx/ty/ta`) فتعمل حتى في متصفح OBS منفصل.
Studio (Layout tab) exposes text size 60%–140% of the frame-proportional
base, X −12%…+12% of frame width, Y −18%…+18% of frame height, alignment
and reset — all frame-relative, clamped in-component (lane narrows with
X shift; allowed Y shift tightens as font grows), carried to OBS via
`fs/tx/ty/ta` URL params.

## 9. حركة وتوهّج متناسقان مع التصميم — Fitted layered animation & glow ⭐
كل تصميم متحرك ومتوهّج بما يناسب فكرته وتناسقه: طبقات متعددة أو طبقة
واحدة حسب التصميم، لا قالب حركة واحد للجميع. الطبقات تتركّب ولا تتنافس:
توهّج خارجي يتنفّس (شدّته من إعداد التوهّج) + لمعة منزلقة داخل البانر +
جسيمات بهوية التصميم + نبض حلقة الصورة + كشف متدرّج للنص (الاسم ثم
النص الفرعي ثم الشارة) فوق حركة الدخول/الخروج. اختيار الاستوديو
(float/pulse/tilt3d/shimmer) يضيف حركة الجسم أو يؤكّد اللمعة دون إلغاء
بقية الطبقات؛ `idle=none` أو إيقاف مؤقت أو `prefers-reduced-motion`
= سكون تام. الأداء: transform/opacity فقط، بلا خصائص تخطيط وبلا فلاتر
ضبابية متحركة، وتنظيف تلقائي عند الإزالة. يُتحقق بصريًا بصورة متحركة
(GIF) قبل الاعتماد.
- **DZ-01 تنين الجليد:** هادئ أنيق — توهّج أزرق بارد يتنفّس ببطء، لمعة
  جليدية، شرارات صقيع تنجرف وتتلألأ، طفو ناعم افتراضيًا.
- **DZ-02 الذهب الملكي:** احتفالي أغنى — توهّج ذهبي دافئ أقوى وأسرع،
  لمعة احتفالية، غبار ذهبي يصعد، انفجار شرارات من جهة الهدية عند
  الدخول، نبض طاقة افتراضيًا.

Every design is animated and glowing in harmony with its idea — multi-
layer or single layer as the design calls for, never one generic motion
template. Layers compose: breathing outer glow (intensity from the glow
setting) + banner shine sweep + identity particles + avatar-ring pulse +
staggered text reveal, over entrance/exit. Studio idle adds body motion
or emphasises shine without cancelling other layers; idle=none, paused,
or prefers-reduced-motion is fully still. Transform/opacity only.
Verified with an animated GIF before approval.

## 10. بصمة متناسقة لعائلة التنبيهات — Harmonized alert footprint ⭐
تنبيهات العائلة الواحدة (متابعة/هدية/ترحيب/VIP…) تشترك في بصمة وارتفاع
متناسقين عند نفس موضع العرض: الارتفاع الافتراضي لأي تنبيه جديد يكون
تقريبًا **1.0–1.15×** ارتفاع DZ-01 عند نفس عرض الحاوية، لا أكبر بكثير
فيهيمن على الشاشة. تُولّد الإطارات الجديدة وتُقصّ بنسبة أبعاد قريبة من
العائلة (DZ-01 ‏1600×340) أو تُطبّع داخل المكوّن بعرض نسبي متمركز
(مثال DZ-02: إطار 1600×521 يُعرض بعرض 74% فيصبح ارتفاعه ‏1.13× DZ-01
بدل 1.53×) مع قفل النسبة ورفع وحدات الخط الأساس عند الحاجة حتى يبقى
النص مقروءًا متناسقًا. مقياس المستخدم في الاستوديو يبقى مضاعِفًا فوق
هذا الأساس.
Same-family alerts share a harmonized footprint: default rendered height
≈1.0–1.15× DZ-01 at the same container width. New frames are generated/
cropped to a comparable aspect or normalized in-component (centred
relative width, aspect locked, base font units raised if needed). User
scale remains a multiplier on top. (DZ-02: 1600×521 at 74% width →
1.13× DZ-01 height instead of 1.53×.)

## 11. محرّك حركة ذكي بملف blueprint لكل تصميم — Blueprint-driven element-aware animation ⭐
الحركة تُصمَّم من تشريح كل تصميم نفسه وفق
`docs/widgets/ANIMATION-ENGINE.md` (Universal Intelligent Animation
Engine): تحليل بصري أولًا، هوية حركة فريدة، عناصر تتحرك مستقلة حول
مفاصلها (أجنحة/تيجان/جواهر/علبة هدية)، idle بثلاث طبقات متكاملة على
الأقل بدورات مستقلة، استجابة مميزة لكل حدث (متابعة/إعجاب مجمّع/
اشتراك فاخر/هدية بمستويات 1–5 من القيمة الحقيقية فقط)، وضوء يسري على
مسار SVG مقاس من هندسة الإطار الفعلية لا مسح مستطيل عام. قبل التنفيذ
يُنتَج ملف مستقل لكل تصميم:
`src/widget-library/flagship/blueprints/<id>/animation-blueprint.json`
(تحليل، شخصية، عناصر بمناطق مقاسة ونقاط ارتكاز، idle، استجابات،
مستويات هدية، متصدرون، توقيت/تسارع/توهج/جسيمات، أولوية، أصول
منفصلة، تنفيذ، أداء) والكود يستهلك قيمه فعليًا. العمل المسطّح يُفصَل
بمحي مضلعات العناصر من alpha القاعدة
(`scripts/make-animation-layers.py`) وعرض كل عنصر نسخة مقصوصة من الأصل
حول ارتكازه. تحترم الحركة شدّة التوهج/الجسيمات/السرعة، وسكون تام عند
`idle=none`/إيقاف/`prefers-reduced-motion`؛ transform/opacity/filter
فقط وهدف 60fps؛ تحقق بصري بـ GIF محاكاة موسوم.
- **DZ-01:** كريستال هادئ — أجنحة حول مفاصلها، جواهر بالتتابع، طاقة
  على القضبان إلى بوابة الصورة.
- **DZ-02:** احتفال ملكي — علبة ترتدّ حول قاعدتها، ضوء معدني على
  الزخارف، تاج/ياقوت، هدية 1–5.
- **DZ-03:** ترحيب قلعة الغسق — سحب parallax، نوافذ بالتتابع، طاقة
  بنفسجية على حافة البانر إلى الصورة.
- **DZ-04:** عرش VIP ملكي — تاجان يُفعَّلان، ياقوت بالتتابع، ضوء معدني
  على القضبان إلى الصورة، ستارة تتمايل.
- **DZ-05:** منصة ماس — أجنحة تتوسع، تاج يتوج البطل، جواهر من الجوانب
  إلى الوسط، احتفال تبدّل #1.
- **DZ-06:** أشرطة ترتيب بلهب كريستالي — لهب يخفق بالتتابع، ضوء على
  القضبان إلى اللهب، تبدّل رتب FLIP وعدّ نقاط، إعادة تلوين بلون واحد.
- **DZ-07:** هدف هدايا بنيون بنفسجي — إيقاع واحد 3.6ث: علبة ترتدّ،
  طاقة على قناة الشريط المقاسة، ميدالية تنبض؛ النسبة داخل الدائرة.
- **DZ-08:** هدف قلب وردي — نبض قلب واحد 1.6ث: القلب الكريستالي
  ينبض، سطح التعبئة يتموّج، الجواهر تتسلسل؛ التعبئة من لايكات/
  اشتراكات حقيقية والمتصدرون بـ likeCount.
- **DZ-09:** عدّاد متابعين بنجمة ماس — تنفّس أجنحة واحد 3.6ث حول
  المفصلين، جواهر تتسلسل نجمة←مفاصل←زوايا؛ الإجمالي من
  followerCount حقيقي أو قيمة ابتدائية + متابعي الجلسة، وعدّ
  صعودي عند تغيّر الإجمالي الحقيقي.
- **DZ-11:** مؤقّت بث بساعة كريستال جليدية — إيقاع واحد 3.6ث: جواهر
  ندف الثلج تتسلسل وشارة LIVE المدمجة في حلقة الساعة تنبض، وعقارب/
  حلقة الثواني تدور بالوقت المنقضي الحقيقي من التركيب + إزاحة مضبوطة.
- **DZ-10:** بطاقة حسابات نيون بنفسجي — إيقاع اجتماعي واحد 4ث: تاج
  يطفو، طاقة على حافة البطاقة، جواهر تتسلسل، وقلب محتوى الحساب
  المضبوط من صاحب البث مع نبض زر المتابعة؛ لا حسابات مخترعة في
  البث، ورموز منصات عامة ديناميكية لا شعارات.
- **DZ-13:** واجهة ألعاب بسماعات أذن قطة سايبربانك بنفسجية — إيقاع
  ألعاب واحد 2.4ث: أذنا القطة تتوهجان بالتتابع ثم تنبض وسادتا الأذن
  معًا كالباس، وطاقة دوائر نيون تسافر على محيط البانر المقاس وحول
  حلقة الصورة؛ الاسم/اللعبة/الحالة مضبوطة من صاحب البث فقط، وحلقة
  الصورة بحرفه الأول لا صورة مشاهد أبدًا.
- **DZ-12:** إبراز تعليق بفقاعة زجاجية نيون وقلب وردي — إيقاع واحد
  3.2ث: الفقاعة تطفو، طاقة على محيط الفقاعة المقاس حول حلقة الصورة
  والذيل، القلب ينبض على نفس النبضة؛ التعليق الحقيقي الأخير فقط
  يُكتب كلمة كلمة مع مؤشر، وبقية الأحداث لا تستبدله.
- **DZ-14:** انضمام عنقاء بأجنحة ريش نارية — نَفَس واحد 3.2ث:
  الجناحان يتوسعان معًا حول مفصلَي الكتف، الرأس يرتفع، تاج اللهب
  يخفق على نفس الإيقاع، والجمرات والطاقة تسافر من الريش إلى حلقة
  صورة المنضم الحقيقي؛ في OBS حدث الانضمام الحقيقي فقط يُظهر صاحبه.

Animation is designed from each artwork's own anatomy per
ANIMATION-ENGINE.md: visual analysis first, unique motion identity,
elements moving independently about their joints, >=3 complementary idle
layers on independent cycles, distinct follow/like(coalesced)/
subscription(premium)/gift(levels 1-5 from real value only) reactions,
and light travelling an SVG path measured from the frame geometry —
never a generic rectangle sweep. Every design gets its own
animation-blueprint.json before implementation and code consumes its
values. Flattened artwork is separated by erasing element polygons from
the base alpha and rendering masked original-artwork duplicates about
their origins. Respects glow/particles/speed; still when idle=none,
paused, or reduced motion; transform/opacity/filter only, 60fps target;
verified with a labelled simulated GIF.
