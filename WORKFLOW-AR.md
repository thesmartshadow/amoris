# سير العمل الكامل — AMORIS مع Claude Code

دورك: **تقرر وتوافق**. Claude Code ينفذ كل شيء: الأوامر، الملفات، git، الاختبارات.
أنت تكتب فقط: أوامر الجلسة (`/clear`, `/model`, `/effort`) + الرسائل الجاهزة أدناه + الموافقة أو الرفض.

---

## القواعد الذهبية (توفير الوقت والتوكن)
1. **مرحلة واحدة = جلسة واحدة.** ابدأ كل مرحلة بـ `/clear`. السياق القديم يأكل التوكن ويشوّش.
2. **لا تلصق البرومبت الطويل.** قل له "نفّذ prompts/PNN…md" — هو يقرؤه من الملف.
3. **النموذج والتفكير حسب الجدول فقط.** Fable للتصميم والـ3D فقط، `max` لا تستخدمه إلا إذا علق في مشكلة تزامن.
4. **الموافقة على الخطة = أهم لحظة.** خطأ في الخطة يكلّف أضعاف خطأ في الكود. خذ دقيقتين لقراءتها، أو أرسلها لي.
5. **إذا امتلأ السياق** (يظهر تحذير أو الجلسة طالت): `/compact keep: current phase, decisions, remaining steps`.
6. **إذا علق** على نفس المشكلة أكثر من محاولتين: قل له `Stop. Summarize the blocker, what you tried, and 2 options. Don't try again.`
7. **طلبات الصلاحية:** إذا سألك عن أمر (npm install، تنزيل متصفح Playwright…) وافق على ما يخص المشروع. ارفض أي شيء يحذف خارج المشروع أو يدفع (push) لم تطلبه.
8. **لا push إلى GitHub** حتى تقرر أنت.

---

## الجدول

| المرحلة | ملف البرومبت | `/model` | `/effort` | بوابة؟ |
|---|---|---|---|---|
| P00 التهيئة | P00-bootstrap.md | `opusplan` | `high` | |
| P01a أساس الهوية | P01a-brand-foundation.md | `opus` | `xhigh` | اختيار الخطوط + اعتماد الشعار |
| P01b اتجاهات التصميم | P01b-design-directions.md | `fable` (أو `opus`) | `xhigh` | ★ اعتماد التصميم |
| P02 البيانات والإعدادات | P02-domain-settings.md | `opus` | `high` | اعتماد المخطط |
| P03 لوحة الإدارة | P03-admin.md | `opusplan` | `high` | |
| P04 الهيكل والرئيسية | P04-store-shell.md | `opus` | `high` | |
| P05 الكتالوج والمنتج | P05-catalog-product.md | `opusplan` | `high` | |
| P06 الحسابات | P06-accounts.md | `sonnet` | `high` | |
| P07 السلة والطلب | P07-checkout.md | `opus` | `xhigh` | ★ مراجعة الكود |
| P08 الحركة و3D | P08-motion-3d.md | `fable` (أو `opus`) | `xhigh` | |
| P09 التحصين | P09-hardening.md | `opus` | `xhigh` | ترتيب الأولويات |
| P10 الإطلاق | P10-e2e-launch.md | `opusplan` | `high` | توقيع نهائي |
| ◆ بوابة الصور | PX-photo-gate.md | `opus` | `high` | عند وصول الصور |

---

## الدورة المعيارية لكل مرحلة (انسخها كما هي)

### 1) بدء المرحلة
```
/clear
/model <من الجدول>
/effort <من الجدول>
```
ثم **Shift+Tab** حتى يظهر plan mode، ثم:
```
Start phase PNN. First: git checkout main && git pull --ff-only (if a remote exists) && git checkout -b phase/NN-<name>.
Then read and execute prompts/PNN-<file>.md exactly. Read only the docs it lists.
Stop at every "wait for approval" point. Be concise in reports: tables and bullets, no repetition.
```

### 2) عند عرض الخطة
- موافق تماماً:
```
Approved. Execute step by step, commit after each step with quality gates green. Don't stop unless blocked or at the next approval point.
```
- موافق مع تعديل:
```
Approved with these changes: 1) ... 2) ... Update the plan accordingly, then execute.
```
- غير مقتنع: انسخ الخطة وأرسلها لي.

### 3) أثناء التنفيذ
- إذا توقف ليسأل: أجب باختصار.
- إذا طلب صلاحية لأمر داخل المشروع: وافق.

### 4) إنهاء المرحلة
```
Phase complete? Show the DoD checklist from docs/PLAN.md with evidence (command output) for each item. List anything not done.
```
ثم اكتب:
```
/code-review
```
ثم:
```
Fix every valid finding from the review (explain any you reject). Then: update docs/PROGRESS.md, merge phase/NN-<name> into main with --no-ff, tag pNN-done, and show git log --oneline -5.
```

---

## نقاط القرار التي تحتاجك أنت
| متى | ماذا تقرر | كيف |
|---|---|---|
| P01a بعد التحليل | زوج الخطوط | أرسل لي اللقطات إن احترت |
| P01a نهاية | الشعار المعاد رسمه مطابق؟ | قارن صورة الـ overlay |
| P01b بعد الاتجاهات | أي اتجاه (أنصح بـ "العلبتان") | أرسل لي اللقطات |
| P01b نهاية | الاعتماد النهائي — **بعدها لا تعديل جذري** | اعرضه على العميل إن أمكن |
| P02 الخطة | مخطط قاعدة البيانات | أرسله لي |
| P07 نهاية | مراجعة diff مسار الدفع والمخزون | أرسله لي |
| P09 بعد التدقيق | ترتيب الإصلاحات | High/Critical أولاً دائماً |

---

## رسائل جاهزة لحالات متكررة
- **التصميم يبدو عادياً/AI:**
```
This looks generic. Run the design-critic agent on the latest screenshots, then fix its top 3 issues. Re-screenshot and show me before/after.
```
- **يريد تخطي اختبار أو خفض صرامة:**
```
No. CLAUDE.md forbids weakening tests or types. Find the root cause.
```
- **خرج عن نطاق المرحلة:**
```
Out of scope for this phase. Revert that part, note it in PROGRESS.md "Later", continue the phase.
```
- **استئناف بعد انقطاع الجلسة:**
```
Resume phase PNN. Read docs/PROGRESS.md and git log --oneline -15, tell me where we are and the next step, then continue.
```
- **تحقق قبل الثقة:**
```
Prove it: run the relevant tests and show output.
```
