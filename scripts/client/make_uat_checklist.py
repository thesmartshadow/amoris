#!/usr/bin/env python3
"""P10a: builds docs/client/UAT-CHECKLIST-AR.xlsx — the staging acceptance sheet (docs/QA-PLAN.md).

Sheets: «التعليمات», «الحالات» (cases × device/language matrix with drop-downs and a formula that
says whether the minimum coverage is done), «المشكلات» (defect log with severity / status lists),
«الملخص» (exit criteria computed with formulas) and a hidden «القوائم».

    python3 scripts/client/make_uat_checklist.py
"""
from pathlib import Path

from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(__file__).resolve().parents[2] / "docs/client/UAT-CHECKLIST-AR.xlsx"
FONT = "Arial"
NAVY = "1F2A44"
HEAD = PatternFill("solid", fgColor=NAVY)
AREA_FILL = PatternFill("solid", fgColor="EEF0F5")
INPUT = PatternFill("solid", fgColor="FFF8E1")
THIN = Side(style="thin", color="D0D4DC")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

AREAS = {
    "BR": "التصفح والبحث",
    "CA": "السلة",
    "AC": "حساب الزبون",
    "CO": "إتمام الطلب",
    "OR": "طلبات الزبون",
    "AD": "لوحة التحكم (صاحب المتجر)",
    "ST": "الموظفون",
    "ED": "حالات خاصة",
    "EM": "البريد الإلكتروني",
    "PF": "السرعة على 4G",
}

# (id, title, steps, expected)
CASES = [
    ("BR-01", "الصفحة الرئيسية", "افتح الرابط على 4G. انتظر حتى تكتمل.", "يظهر المحتوى بسرعة؛ المشهد ثلاثي الأبعاد أو صورته الثابتة؛ لا شيء مكسور."),
    ("BR-02", "الأقسام", "افتح رجالي ثم نسائي ثم للجنسين.", "تظهر العطور الصحيحة لكل قسم بصورها وأسعارها بالدينار."),
    ("BR-03", "التصفية والترتيب", "صفِّ حسب الماركة والسعر، رتّب بالأقل سعراً، انسخ الرابط وافتحه في نافذة أخرى.", "النتائج صحيحة؛ الرابط يحفظ التصفية نفسها."),
    ("BR-04", "البحث بالعربي", "ابحث: عود، عطور، أموريس، كلمة بهمزة وبلا همزة (أمير/امير).", "تظهر نتائج مناسبة لكل كتابة؛ لا خطأ."),
    ("BR-05", "صفحة العطر", "افتح عطراً بعدة أحجام؛ بدّل الحجم؛ قلّب الصور.", "السعر والكمية يتغيران مع الحجم؛ الصور واضحة؛ النفحات والعطور المشابهة تظهر."),
    ("BR-06", "حجم نافد", "افتح عطراً أحد أحجامه نافد.", "الحجم النافد واضح ولا يُضاف إلى السلة."),
    ("BR-07", "تبديل اللغة", "بدّل إلى English ثم عُد إلى العربية من أي صفحة.", "نفس الصفحة باللغة الأخرى؛ الاتجاه صحيح (يمين/يسار)."),
    ("BR-08", "القائمة والروابط", "افتح القائمة؛ زر السياسات وتواصل معنا وأسفل الصفحة.", "كل الروابط تعمل؛ أرقام الهاتف والعنوان صحيحة."),
    ("CA-01", "إضافة إلى السلة", "أضف حجماً من صفحة العطر، ومن بطاقة العطر (زر «اختر الحجم» يفتح صفحته).", "يظهر تنبيه؛ العدد على أيقونة السلة يزيد."),
    ("CA-02", "تعديل الكمية", "زِد الكمية حتى الحد الأقصى ثم أنقصها.", "لا تتجاوز الحد المسموح ولا الكمية المتوفرة؛ المجموع يتحدث."),
    ("CA-03", "حذف من السلة", "احذف سطراً.", "يُحذف؛ المجموع يتحدث؛ السلة الفارغة تقول ذلك بوضوح."),
    ("CA-04", "سلة الزائر بعد الدخول", "أضف عطراً قبل تسجيل الدخول ثم سجّل الدخول.", "العطر باقٍ في السلة بعد الدخول."),
    ("CA-05", "الأسعار بالدينار", "راجع كل الأسعار في السلة.", "أرقام صحيحة بلا كسور، بالدينار، بنفس طريقة عرض الأرقام المختارة."),
    ("AC-01", "إنشاء حساب", "سجّل حساباً جديداً ببريد حقيقي ورقم عراقي.", "ينجح؛ رسائل الأخطاء بالعربية إن أخطأت."),
    ("AC-02", "تأكيد البريد", "افتح رسالة التأكيد واضغط الرابط.", "تصل الرسالة؛ الرابط يؤكد الحساب."),
    ("AC-03", "الدخول والخروج", "سجّل الخروج ثم الدخول.", "يعمل؛ كلمة مرور خاطئة تعطي رسالة واضحة."),
    ("AC-04", "نسيت كلمة المرور", "اطلب رابط إعادة التعيين وغيّر كلمة المرور.", "تصل الرسالة؛ تعمل كلمة المرور الجديدة."),
    ("AC-05", "الملف الشخصي والعناوين", "عدّل الاسم والهاتف؛ أضف عنوانين واجعل أحدهما افتراضياً؛ احذف واحداً.", "كل التغييرات تُحفظ."),
    ("AC-06", "المفضلة", "أضف عطرين إلى المفضلة ثم افتح صفحة المفضلة.", "يظهران؛ الحذف يعمل."),
    ("AC-07", "هاتف مشترك", "سجّل الخروج ثم اضغط زر الرجوع في المتصفح.", "لا تظهر صفحات الحساب السابقة."),
    ("CO-01", "طلب: أجرة حسب المحافظة", "اطلب إلى محافظة لها أجرة.", "الأجرة الصحيحة تظهر قبل التأكيد وفي الرسالة؛ المجموع صحيح."),
    ("CO-02", "طلب: محافظة بلا أجرة", "اطلب إلى محافظة لم تُحدَّد أجرتها.", "يظهر «تُحدَّد بالهاتف»؛ الطلب يُقبل."),
    ("CO-03", "طلب: أجرة ثابتة", "(بعد تغيير الإعداد إلى أجرة ثابتة) اطلب.", "الأجرة الثابتة تظهر لكل المحافظات."),
    ("CO-04", "طلب: تُحدَّد بالهاتف", "(بعد تغيير الإعداد) اطلب.", "لا أجرة محسوبة؛ نص واضح أنها تُحدَّد بالاتصال."),
    ("CO-05", "عنوان محفوظ وعنوان جديد", "اطلب مرة بعنوان محفوظ ومرة بعنوان جديد مع حفظه.", "كلاهما يعمل؛ العنوان الجديد يُحفظ."),
    ("CO-06", "صفحة نجاح الطلب", "أكمل طلباً.", "رقم الطلب واضح؛ «الدفع نقداً عند الاستلام» واضح."),
    ("CO-07", "رسالة تأكيد الطلب", "افتح بريدك بعد الطلب.", "تصل في «الوارد» خلال دقيقة، بالعربية، بالمبالغ الصحيحة."),
    ("CO-08", "نقرة مزدوجة", "اضغط زر تأكيد الطلب مرتين بسرعة.", "طلب واحد فقط."),
    ("CO-09", "حقول ناقصة", "اترك الهاتف فارغاً أو اكتب رقماً غير عراقي.", "رسالة خطأ بجانب الحقل؛ التركيز ينتقل إليه."),
    ("CO-10", "طلب بالإنجليزية", "أكمل طلباً من الواجهة الإنجليزية.", "كل شيء بالإنجليزية؛ الرسالة بالإنجليزية."),
    ("OR-01", "قائمة الطلبات", "افتح «طلباتي».", "كل الطلبات بحالاتها الصحيحة."),
    ("OR-02", "تفاصيل طلب", "افتح طلباً.", "الأسعار والأجرة والعنوان كما عند الطلب."),
    ("OR-03", "إلغاء طلب جديد", "ألغِ طلباً ما زال جديداً (حسب السياسة).", "يُلغى؛ تعود الكمية إلى المخزن."),
    ("OR-04", "إلغاء غير مسموح", "حاول إلغاء طلب مؤكَّد أو مدفوع.", "لا يظهر زر الإلغاء أو يُرفض برسالة واضحة."),
    ("AD-01", "دخول صاحب المتجر", "ادخل /admin بكلمة المرور ورمز التطبيق.", "يدخل؛ الرمز الخاطئ يُرفض."),
    ("AD-02", "تذكّر هذا الجهاز", "ادخل مع «تذكّر هذا الجهاز»، اخرج، ادخل ثانية.", "لا يُطلب الرمز على نفس الجهاز؛ يُطلب على جهاز آخر."),
    ("AD-03", "إضافة عطر", "أضف عطراً بثلاثة أحجام وصور، وفعّل «ظاهر في المتجر» (العطر الجديد مخفي حتى تُظهره).", "يظهر في المتجر بالأحجام والصور."),
    ("AD-04", "تعديل المخزون", "عدّل كمية حجم مع السبب.", "الكمية الجديدة في المتجر؛ السجل يحفظ السبب."),
    ("AD-05", "تأكيد طلب", "أكّد طلباً جديداً.", "الحالة تتغير؛ الزبون يرى المرحلة الجديدة في «طلباتي» (لا يُرسل بريد عند تغيّر الحالة)."),
    ("AD-06", "مراحل الطلب", "جهّز ثم أكمل الطلب.", "كل مرحلة تُسجَّل في سجل الطلب."),
    ("AD-07", "أجرة التوصيل على الطلب", "حدّد أجرة لطلب «تُحدَّد بالهاتف».", "المجموع يتحدث؛ يظهر للزبون."),
    ("AD-08", "تسجيل الدفع", "سجّل استلام المبلغ؛ (صاحب المتجر) ألغِ التسجيل بسبب.", "الحالة صحيحة؛ السبب في السجل."),
    ("AD-09", "إلغاء من اللوحة", "ألغِ طلباً مؤكَّداً.", "يُلغى؛ تعود الكمية؛ الطلب المدفوع لا يُلغى."),
    ("AD-10", "طباعة الطلب", "اطبع طلباً.", "صفحة طباعة واضحة بالعربية."),
    ("AD-11", "الإعدادات", "غيّر سياسة الإلغاء أو شريط الإعلان.", "يظهر التغيير في المتجر خلال دقيقة؛ يُسجَّل في سجل الإعدادات."),
    ("AD-12", "الرئيسية والبانرات", "رتّب أقسام الرئيسية؛ أخفِ قسماً؛ أضف بانراً.", "الرئيسية تتغير كما رُتّبت."),
    ("AD-13", "الزبائن", "افتح قائمة الزبائن وعناوينهم.", "تظهر؛ لا يمكن تعديل بيانات الزبون الحساسة."),
    ("AD-14", "سجل الحسابات", "افتح «سجل تغييرات الحسابات».", "يظهر الدخول وتغييرات الحماية."),
    ("ST-01", "حساب موظف جديد", "أنشئ حساب موظف (اشتراط تطبيق المصادقة مفعّل افتراضياً).", "يُنشأ؛ الخيار مفعّل."),
    ("ST-02", "أول دخول للموظف", "يدخل الموظف؛ يصله رمز على بريده؛ يربط تطبيقه.", "الرمز يصل؛ بدون الرمز لا يُربط تطبيق."),
    ("ST-03", "صلاحيات الموظف", "يحاول الموظف فتح الإعدادات والمبالغ.", "لا يراها إلا إذا منحته الصلاحية."),
    ("ST-04", "الخروج من كل الأجهزة", "صاحب المتجر يضغط «تسجيل الخروج من كل الأجهزة» لحساب الموظف.", "الموظف يخرج في الصفحة التالية؛ يُطلب الرمز عند الدخول."),
    ("ST-05", "موظف بلا تطبيق", "أوقف الاشتراط لموظف؛ يحاول تغيير بريده بنفسه.", "لا يستطيع تغيير بريده (يطلبه من صاحب المتجر)."),
    ("ED-01", "نفاد أثناء الطلب", "زبونان على آخر قطعة؛ الأول يطلب ثم الثاني.", "الثاني يرى أن الحجم نفد؛ لا كمية سالبة."),
    ("ED-02", "تغيّر السعر أثناء الطلب", "غيّر السعر من اللوحة والزبون في صفحة الدفع.", "الزبون يرى السعر الجديد قبل التأكيد."),
    ("ED-03", "أجرة غير معروفة", "محافظة بلا أجرة في وضع حسب المحافظة.", "«تُحدَّد بالهاتف» في الصفحة والرسالة واللوحة."),
    ("ED-04", "بريد غير مؤكَّد", "(إن كان التأكيد مطلوباً) اطلب ببريد غير مؤكَّد.", "رسالة واضحة مع زر إعادة الإرسال."),
    ("ED-05", "انتهاء الجلسة", "اترك صفحة الدفع مفتوحة ساعتين ثم أكمل.", "رسالة واضحة بالعربية؛ لا صفحة خطأ إنجليزية."),
    ("ED-06", "شبكة ضعيفة", "اقطع الإنترنت لحظة أثناء الإضافة إلى السلة.", "رسالة واضحة؛ لا تكرار."),
    ("ED-07", "أسماء طويلة", "اسم عنوان أو عطر طويل جداً.", "لا يكسر الصفحة."),
    ("ED-08", "الأرقام العربية", "غيّر عرض الأرقام إلى ١٢٣.", "كل الأسعار والكميات بالأرقام العربية."),
    ("EM-01", "رسالة الطلب للزبون", "افحص Gmail وOutlook.", "في «الوارد»، المرسل اسم المتجر، المحتوى صحيح."),
    ("EM-02", "تنبيه طلب جديد للمتجر", "افحص بريد المتجر.", "يصل خلال دقيقة."),
    ("EM-03", "رسالة تأكيد البريد", "سجّل حساباً ببريد Outlook.", "في «الوارد»."),
    ("EM-04", "رسالة إعادة كلمة المرور", "اطلبها ببريد Gmail.", "في «الوارد»؛ الرابط يعمل مرة واحدة."),
    ("EM-05", "رمز تفعيل الحماية", "إعداد تطبيق لحساب موظف.", "في «الوارد» خلال دقيقة."),
    ("EM-06", "رسالة الطلب بلغة الزبون", "اطلب من الواجهة الإنجليزية ثم افحص البريد.", "تصل بالإنجليزية، في «الوارد»، بالمبالغ الصحيحة."),
    ("PF-01", "الرئيسية على 4G", "خارج Wi-Fi، افتح الرئيسية ٣ مرات (كاش فارغ أول مرة).", "يظهر المحتوى خلال ٣ ثوانٍ؛ دوّن الأزمنة."),
    ("PF-02", "صفحة العطر على 4G", "افتح صفحة عطر ٣ مرات.", "خلال ٢٫٥ ثانية؛ الصور تظهر تدريجياً."),
    ("PF-03", "استجابة اللمس", "افتح القائمة وورقة التصفية وأغلقهما.", "تستجيب فوراً بلا تأخير ملحوظ."),
    ("PF-04", "قياس ثلاثي الأبعاد ×٣", "افتح الرئيسية مع ?debug=1 ثلاث مرات على هاتف أندرويد.", "تُرسَل القياسات (P08/P09)."),
]

DEVICES = [
    ("AND", "أندرويد"),
    ("IOS", "آيفون"),
    ("DCH", "حاسوب Chrome"),
    ("DSF", "Mac Safari"),
    ("DFF", "حاسوب Firefox"),
]
RESULTS = ["✓", "✗", "—"]
SEVERITIES = ["حاجبة", "كبيرة", "صغيرة"]
STATUSES = ["مفتوحة", "مُصلحة", "مُغلقة"]
YES_NO = ["نعم", "لا"]
LAST = len(CASES) + 1  # last case row on «الحالات»
DEFECT_ROWS = 300


def head(ws, row, values, widths=None):
    for c, value in enumerate(values, start=1):
        cell = ws.cell(row=row, column=c, value=value)
        cell.font = Font(name=FONT, bold=True, color="FFFFFF", size=10)
        cell.fill = HEAD
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = BORDER
        if widths:
            ws.column_dimensions[get_column_letter(c)].width = widths[c - 1]


def body(cell, wrap=True, size=10, color="000000", bold=False):
    cell.font = Font(name=FONT, size=size, color=color, bold=bold)
    cell.alignment = Alignment(wrap_text=wrap, vertical="top", horizontal="right")
    cell.border = BORDER


def build():
    wb = Workbook()

    # ── instructions ──────────────────────────────────────────────────────────────────
    guide = wb.active
    guide.title = "التعليمات"
    guide.sheet_view.rightToLeft = True
    guide.column_dimensions["A"].width = 120
    lines = [
        ("قائمة تجربة متجر أموريس قبل الإطلاق", 16, True),
        ("", 11, False),
        ("١. في ورقة «الحالات»: لكل حالة، نفّذ الخطوات على الجهاز وباللغة المكتوبة في رأس العمود، ثم اختر النتيجة: ✓ نجحت، ✗ فشلت، — لا تنطبق.", 11, False),
        ("٢. الحد الأدنى: كل حالة على أندرويد وآيفون بالعربية؛ حالات «إتمام الطلب» و«طلبات الزبون» على الأجهزة الخمسة بالعربية. عمود «الحد الأدنى» يقول هل اكتمل.", 11, False),
        ("٣. كل ✗ تُكتب في ورقة «المشكلات»: رقم الحالة، الجهاز، ماذا حدث (مع صورة شاشة)، والخطورة.", 11, False),
        ("الخطورة — حاجبة: لا يستطيع الزبون الطلب، أو مبلغ/مخزون/بيانات خطأ، أو ثغرة أمنية، أو لا تُدار الطلبات من اللوحة.", 11, False),
        ("الخطورة — كبيرة: يعمل بصعوبة أو يبدو مكسوراً للزبون (مثل: الرسالة في Spam، أجرة خطأ، صفحة عربية بالإنجليزية، تصميم مكسور على آيفون).", 11, False),
        ("الخطورة — صغيرة: شكلية أو نادرة ولا توقف أحداً.", 11, False),
        ("٤. بعد إصلاح المشكلة يعيد المختبِر الحالة على نفس الجهاز، ثم يغيّر حالة المشكلة إلى «مُغلقة».", 11, False),
        ("٥. ورقة «الملخص» تحسب شروط الإطلاق تلقائياً. الشروط اليدوية (البريد، السرعة، الاستعادة، التوقيع) تُختار هناك بـ نعم/لا.", 11, False),
        ("الخلايا الصفراء فقط للكتابة. لا تغيّر ترتيب الأعمدة.", 11, True),
    ]
    for r, (text, size, bold) in enumerate(lines, start=1):
        cell = guide.cell(row=r, column=1, value=text)
        cell.font = Font(name=FONT, size=size, bold=bold, color=NAVY if bold else "000000")
        cell.alignment = Alignment(wrap_text=True, vertical="top", horizontal="right")
        guide.row_dimensions[r].height = 16 * max(1, -(-len(text) // 120)) + 6

    # ── hidden lists ──────────────────────────────────────────────────────────────────
    lists = wb.create_sheet("القوائم")
    for c, values in enumerate((RESULTS, SEVERITIES, STATUSES, YES_NO, [f"{code} {name}" for code, name in DEVICES]), start=1):
        for r, value in enumerate(values, start=1):
            lists.cell(row=r, column=c, value=value).font = Font(name=FONT)
    lists.sheet_state = "hidden"

    # ── cases ─────────────────────────────────────────────────────────────────────────
    cases = wb.create_sheet("الحالات", 1)
    cases.sheet_view.rightToLeft = True
    matrix = [f"{name} {lang}" for code, name in DEVICES for lang in ("عربي", "EN")]
    headers = ["الرقم", "المجال", "الحالة", "الخطوات", "النتيجة المتوقعة", *matrix, "الحد الأدنى", "ملاحظات"]
    head(cases, 1, headers, [8, 16, 20, 42, 42, *([9] * len(matrix)), 11, 28])
    cases.row_dimensions[1].height = 40
    first_result = 6  # column F
    ar_cols = [get_column_letter(first_result + 2 * i) for i in range(len(DEVICES))]  # F H J L N
    min_col = get_column_letter(first_result + len(matrix))  # P
    for r, (case_id, title, steps, expected) in enumerate(CASES, start=2):
        area = AREAS[case_id[:2]]
        for c, value in enumerate((case_id, area, title, steps, expected), start=1):
            cell = cases.cell(row=r, column=c, value=value)
            body(cell, bold=c == 1)
            if c == 2:
                cell.fill = AREA_FILL
        for c in range(first_result, first_result + len(matrix)):
            cell = cases.cell(row=r, column=c)
            cell.fill = INPUT
            cell.border = BORDER
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.font = Font(name=FONT, size=12)
        all_ar = ",".join(f'{col}{r}<>""' for col in ar_cols)
        and_ios = f'{ar_cols[0]}{r}<>"",{ar_cols[1]}{r}<>""'
        cases[f"{min_col}{r}"] = f'=IF(OR(LEFT(A{r},2)="CO",LEFT(A{r},2)="OR"),IF(AND({all_ar}),"نعم","لا"),IF(AND({and_ios}),"نعم","لا"))'
        body(cases[f"{min_col}{r}"])
        cases[f"{min_col}{r}"].alignment = Alignment(horizontal="center", vertical="center")
        note = cases.cell(row=r, column=first_result + len(matrix) + 1)
        body(note)
        note.fill = INPUT
        cases.row_dimensions[r].height = 15 * max(1, -(-max(len(steps), len(expected)) // 45)) + 8
    cases.freeze_panes = "F2"
    result_range = f"F2:{get_column_letter(first_result + len(matrix) - 1)}{LAST}"
    dv = DataValidation(type="list", formula1=f"'القوائم'!$A$1:$A${len(RESULTS)}", allow_blank=True, showErrorMessage=True, errorTitle="النتيجة", error="اختر ✓ أو ✗ أو —.")
    dv.add(result_range)
    cases.add_data_validation(dv)
    cases.conditional_formatting.add(result_range, CellIsRule(operator="equal", formula=['"✓"'], fill=PatternFill("solid", fgColor="D9EAD3")))
    cases.conditional_formatting.add(result_range, CellIsRule(operator="equal", formula=['"✗"'], fill=PatternFill("solid", fgColor="F4CCCC")))
    cases.conditional_formatting.add(f"{min_col}2:{min_col}{LAST}", CellIsRule(operator="equal", formula=['"لا"'], font=Font(name=FONT, color="9C0006")))

    # ── defects ───────────────────────────────────────────────────────────────────────
    defects = wb.create_sheet("المشكلات", 2)
    defects.sheet_view.rightToLeft = True
    head(defects, 1, ["رقم", "رقم الحالة", "الجهاز", "ماذا حدث (والخطوات)", "الخطورة", "الحالة", "التاريخ", "ملاحظات / الإصلاح"], [6, 11, 16, 50, 10, 10, 12, 36])
    for r in range(2, DEFECT_ROWS + 2):
        defects.cell(row=r, column=1, value=r - 1)
        body(defects.cell(row=r, column=1))
        for c in range(2, 9):
            cell = defects.cell(row=r, column=c)
            body(cell)
            cell.fill = INPUT
        defects.cell(row=r, column=7).number_format = "yyyy-mm-dd"
    for col, values_range, title, msg in (
        ("C", f"'القوائم'!$E$1:$E${len(DEVICES)}", "الجهاز", "اختر الجهاز."),
        ("E", f"'القوائم'!$B$1:$B${len(SEVERITIES)}", "الخطورة", "حاجبة أو كبيرة أو صغيرة."),
        ("F", f"'القوائم'!$C$1:$C${len(STATUSES)}", "الحالة", "مفتوحة أو مُصلحة أو مُغلقة."),
    ):
        dv = DataValidation(type="list", formula1=values_range, allow_blank=True, showErrorMessage=True, errorTitle=title, error=msg)
        dv.add(f"{col}2:{col}{DEFECT_ROWS + 1}")
        defects.add_data_validation(dv)
    dv = DataValidation(type="list", formula1=f"'الحالات'!$A$2:$A${LAST}", allow_blank=True, showErrorMessage=True, errorTitle="رقم الحالة", error="اختر رقم حالة من ورقة «الحالات».")
    dv.add(f"B2:B{DEFECT_ROWS + 1}")
    defects.add_data_validation(dv)
    defects.freeze_panes = "A2"

    # ── summary ───────────────────────────────────────────────────────────────────────
    summary = wb.create_sheet("الملخص", 3)
    summary.sheet_view.rightToLeft = True
    summary.column_dimensions["A"].width = 62
    summary.column_dimensions["B"].width = 18
    summary.column_dimensions["C"].width = 18
    D = f"'المشكلات'!$E$2:$E${DEFECT_ROWS + 1}"
    S = f"'المشكلات'!$F$2:$F${DEFECT_ROWS + 1}"
    C = f"'المشكلات'!$B$2:$B${DEFECT_ROWS + 1}"
    R = f"'الحالات'!${result_range.split(':')[0][0]}$2:${get_column_letter(first_result + len(matrix) - 1)}${LAST}"

    def open_major(pattern):
        return f'COUNTIFS({D},"كبيرة",{S},"<>مُغلقة",{C},"{pattern}")'

    rows = [
        ("العدد", None, None),
        ("عدد الحالات", f"=COUNTA('الحالات'!$A$2:$A${LAST})", None),
        ("حالات اكتمل حدها الأدنى", f"=COUNTIF('الحالات'!${min_col}$2:${min_col}${LAST},\"نعم\")", None),
        ("نتائج ناجحة ✓", f'=COUNTIF({R},"✓")', None),
        ("نتائج فاشلة ✗", f'=COUNTIF({R},"✗")', None),
        ("مشكلات حاجبة مفتوحة", f'=COUNTIFS({D},"حاجبة",{S},"<>مُغلقة")', None),
        ("مشكلات كبيرة مفتوحة (كلها)", f'=COUNTIFS({D},"كبيرة",{S},"<>مُغلقة")', None),
        ("مشكلات كبيرة مفتوحة في الطلب والطلبات (CO، OR، AD-05…AD-09)",
         "=" + "+".join([open_major("CO-*"), open_major("OR-*")] + [open_major(f"AD-0{i}") for i in range(5, 10)]), None),
        ("", None, None),
        ("شروط الإطلاق", "النتيجة", "يُختار يدوياً"),
        ("١. لا مشكلة حاجبة مفتوحة", '=IF(B6=0,"✓ متحقق","✗ غير متحقق")', None),
        ("٢. لا مشكلة كبيرة مفتوحة في الطلب والطلبات", '=IF(B8=0,"✓ متحقق","✗ غير متحقق")', None),
        ("٣. الحد الأدنى من التجربة مكتمل لكل الحالات", '=IF(B3=B2,"✓ متحقق","✗ غير متحقق")', None),
        ("٤. كل رسائل البريد في «الوارد» على Gmail وOutlook", '=IF(C14="نعم","✓ متحقق","✗ غير متحقق")', "INPUT"),
        ("٥. السرعة على 4G ضمن الحد (الرئيسية ≤ ٣ ث، العطر ≤ ٢٫٥ ث)", '=IF(C15="نعم","✓ متحقق","✗ غير متحقق")', "INPUT"),
        ("٦. استعادة نسخة احتياطية من التخزين الحقيقي نجحت على الخادم", '=IF(C16="نعم","✓ متحقق","✗ غير متحقق")', "INPUT"),
        ("٧. موافقة صاحب المتجر", '=IF(C17="نعم","✓ متحقق","✗ غير متحقق")', "INPUT"),
        ("", None, None),
        ("جاهز للإطلاق؟", '=IF(COUNTIF(B11:B17,"✓ متحقق")=7,"نعم — جاهز للإطلاق","ليس بعد")', None),
    ]
    for r, (label, formula, extra) in enumerate(rows, start=1):
        a = summary.cell(row=r, column=1, value=label)
        is_head = label in ("العدد", "شروط الإطلاق", "جاهز للإطلاق؟")
        body(a, bold=is_head, size=11 if is_head else 10)
        if label in ("العدد", "شروط الإطلاق"):
            for c in (1, 2, 3):
                summary.cell(row=r, column=c).fill = HEAD
                summary.cell(row=r, column=c).font = Font(name=FONT, bold=True, color="FFFFFF")
        if formula is not None:
            b = summary.cell(row=r, column=2, value=formula)
            body(b, bold=True)
            b.alignment = Alignment(horizontal="center", vertical="center")
        if extra == "INPUT":
            cell = summary.cell(row=r, column=3)
            body(cell)
            cell.fill = INPUT
            cell.alignment = Alignment(horizontal="center")
        elif extra:
            summary.cell(row=r, column=3, value=extra)
        if label == "":
            for c in (1, 2, 3):
                summary.cell(row=r, column=c).border = Border()
    dv = DataValidation(type="list", formula1=f"'القوائم'!$D$1:$D${len(YES_NO)}", allow_blank=True)
    dv.add("C14:C17")
    summary.add_data_validation(dv)
    summary.conditional_formatting.add("B11:B19", CellIsRule(operator="equal", formula=['"✓ متحقق"'], fill=PatternFill("solid", fgColor="D9EAD3")))
    summary.conditional_formatting.add("B11:B17", CellIsRule(operator="equal", formula=['"✗ غير متحقق"'], fill=PatternFill("solid", fgColor="F4CCCC")))
    summary["A21"] = "التوقيع: ____________________    التاريخ: ____________"
    body(summary["A21"])
    summary["A21"].border = Border()

    wb.active = 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    wb.save(OUT)
    print(f"wrote {OUT} ({len(CASES)} cases)")


if __name__ == "__main__":
    counts = {}
    for case_id, *_ in CASES:
        counts[case_id[:2]] = counts.get(case_id[:2], 0) + 1
    print(counts)
    build()
