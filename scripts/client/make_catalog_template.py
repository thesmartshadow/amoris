#!/usr/bin/env python3
"""P10a: builds docs/client/amoris-catalog-template.xlsx — the product sheet the client fills in.

Sheets: «التعليمات» (how to fill it), «المنتجات» (the sheet amoris:import-products reads: titles +
empty rows with data validation), «أمثلة» (three example rows, same columns — never imported) and
a hidden «القوائم» (the drop-down lists). Column titles must match
App\\Domain\\Catalog\\Import\\CatalogSheet::COLUMNS — tests/Feature/Ops/CatalogImportTest.php
checks the file against the importer.

    python3 scripts/client/make_catalog_template.py
"""
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(__file__).resolve().parents[2] / "docs/client/amoris-catalog-template.xlsx"
DATA_ROWS = 600  # rows prepared with validation on «المنتجات»

# key, Arabic title, required, width, help (Arabic), example rows
COLUMNS = [
    ("slug", "معرّف العطر (لاتيني)", True, 24, "اسم قصير بالإنجليزي، أحرف صغيرة وشرطات، نفسه لكل أحجام العطر الواحد. يصير رابط صفحة العطر.", ["amoris-noir-edp", "amoris-noir-edp", "velvet-rose-edt"]),
    ("brand_ar", "الماركة بالعربية", True, 16, "اسم الماركة كما يظهر للزبون بالعربية.", ["أموريس", "", "دار الورد"]),
    ("brand_en", "الماركة بالإنجليزية", True, 16, "اسم الماركة بالإنجليزية (يُستعمل للتعرّف على الماركة).", ["AMORIS", "", "Maison Rose"]),
    ("name_ar", "اسم العطر بالعربية", True, 22, "اسم العطر بالعربية.", ["نوار", "", "الوردة المخملية"]),
    ("name_en", "اسم العطر بالإنجليزية", True, 22, "اسم العطر بالإنجليزية.", ["Noir", "", "Velvet Rose"]),
    ("gender", "لمن", True, 11, "اختر من القائمة: رجالي، نسائي، للجنسين.", ["رجالي", "", "نسائي"]),
    ("concentration", "التركيز", True, 15, "اختر من القائمة.", ["أو دو بارفان", "", "أو دو تواليت"]),
    ("size_ml", "الحجم (مل)", True, 10, "رقم صحيح بالمليلتر، مثل 50.", [50, 100, 30]),
    ("sku", "رمز الحجم SKU", True, 18, "رمز فريد لكل حجم: أحرف إنجليزية وأرقام وشرطات، بلا مسافات.", ["AMR-NOIR-50", "AMR-NOIR-100", "MR-VELVET-30"]),
    ("price", "السعر (دينار)", True, 13, "السعر بالدينار العراقي، رقم صحيح بلا كسور (مثل 45000).", [45000, 75000, 28000]),
    ("compare_at_price", "السعر قبل الخصم (دينار)", False, 15, "فقط إن كان على الحجم خصم: السعر القديم (أكبر من السعر).", ["", 85000, ""]),
    ("stock", "الكمية", True, 9, "عدد القطع الموجودة الآن لهذا الحجم.", [12, 8, 20]),
    ("description_ar", "الوصف بالعربية", False, 40, "وصف قصير للعطر (فقرة أو فقرتان).", ["عطر خشبي دافئ بلمسة جلدية، للمساء.", "", "ورد دمشقي ناعم مع مسك أبيض."]),
    ("description_en", "الوصف بالإنجليزية", False, 40, "نفس الوصف بالإنجليزية.", ["A warm woody scent with a leather touch, for the evening.", "", "Soft Damask rose with white musk."]),
    ("family_ar", "العائلة العطرية بالعربية", False, 14, "مثل: خشبي، زهري، شرقي.", ["خشبي", "", "زهري"]),
    ("family_en", "العائلة العطرية بالإنجليزية", False, 14, "مثل: Woody, Floral, Oriental.", ["Woody", "", "Floral"]),
    ("top_ar", "النفحات العليا بالعربية", False, 22, "مفصولة بفاصلة «،».", ["برغموت، فلفل وردي", "", "ليتشي، كمثرى"]),
    ("top_en", "النفحات العليا بالإنجليزية", False, 22, "Separated by commas.", ["Bergamot, Pink pepper", "", "Lychee, Pear"]),
    ("heart_ar", "نفحات القلب بالعربية", False, 22, "مفصولة بفاصلة «،».", ["جلد، بخور", "", "ورد دمشقي، فاوانيا"]),
    ("heart_en", "نفحات القلب بالإنجليزية", False, 22, "Separated by commas.", ["Leather, Incense", "", "Damask rose, Peony"]),
    ("base_ar", "نفحات القاعدة بالعربية", False, 22, "مفصولة بفاصلة «،».", ["عود، عنبر", "", "مسك أبيض، صندل"]),
    ("base_en", "نفحات القاعدة بالإنجليزية", False, 22, "Separated by commas.", ["Oud, Amber", "", "White musk, Sandalwood"]),
    ("images", "الصور (أسماء الملفات)", False, 30, "أسماء ملفات صور العطر كما في مجلد الصور، مفصولة بفاصلة. الأولى هي الصورة الرئيسية. اكتبها في سطر واحد من أسطر العطر.", ["amoris-noir-1.jpg، amoris-noir-2.jpg", "", "velvet-rose-1.jpg"]),
    ("categories", "الأقسام", False, 16, "اختياري: أقسام موجودة في المتجر (مثل: عود)، مفصولة بفاصلة.", ["", "", ""]),
    ("active", "ظاهر في المتجر", False, 12, "نعم أو لا (الفارغ = نعم).", ["نعم", "", "نعم"]),
    ("exclusive", "حصري", False, 9, "نعم أو لا.", ["لا", "", "لا"]),
    ("is_new", "وصل حديثاً", False, 11, "نعم أو لا.", ["نعم", "", "لا"]),
    ("bestseller", "الأكثر مبيعاً", False, 12, "نعم أو لا.", ["لا", "", "نعم"]),
]

GENDERS = ["رجالي", "نسائي", "للجنسين"]
CONCENTRATIONS = ["أو دو بارفان", "بارفان", "إكستريه", "أو دو تواليت", "أو دو كولونيا", "زيت عطري", "أخرى"]
YES_NO = ["نعم", "لا"]

FONT = "Arial"
NAVY = "1F2A44"
INPUT_FILL = PatternFill("solid", fgColor="FFF8E1")  # the cells the client fills in
REQUIRED_FILL = PatternFill("solid", fgColor=NAVY)
OPTIONAL_FILL = PatternFill("solid", fgColor="5B6478")
THIN = Side(style="thin", color="D0D4DC")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)


def title(col):
    _, ar, required, *_ = col
    return f"{ar} *" if required else ar


def header_row(ws):
    for i, col in enumerate(COLUMNS, start=1):
        cell = ws.cell(row=1, column=i, value=title(col))
        cell.font = Font(name=FONT, bold=True, color="FFFFFF", size=11)
        cell.fill = REQUIRED_FILL if col[2] else OPTIONAL_FILL
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = BORDER
        ws.column_dimensions[get_column_letter(i)].width = col[3]
    ws.row_dimensions[1].height = 42
    ws.freeze_panes = "B2"
    ws.sheet_view.rightToLeft = True


def column_letter(key):
    for i, col in enumerate(COLUMNS, start=1):
        if col[0] == key:
            return get_column_letter(i)
    raise KeyError(key)


def add_validation(ws, last_row):
    def rng(key):
        letter = column_letter(key)
        return f"{letter}2:{letter}{last_row}"

    lists = [
        ("gender", "'القوائم'!$A$2:$A$4", "لمن", "اختر: رجالي أو نسائي أو للجنسين."),
        ("concentration", f"'القوائم'!$B$2:$B${len(CONCENTRATIONS) + 1}", "التركيز", "اختر التركيز من القائمة."),
    ]
    for key, formula, head, msg in lists:
        dv = DataValidation(type="list", formula1=formula, allow_blank=True, showErrorMessage=True, errorTitle=head, error=msg)
        dv.add(rng(key))
        ws.add_data_validation(dv)

    yes_no = DataValidation(type="list", formula1="'القوائم'!$C$2:$C$3", allow_blank=True, showErrorMessage=True, errorTitle="نعم / لا", error="اكتب «نعم» أو «لا».")
    for key in ("active", "exclusive", "is_new", "bestseller"):
        yes_no.add(rng(key))
    ws.add_data_validation(yes_no)

    whole = [
        ("size_ml", 1, 10000, "الحجم بالمليلتر: رقم صحيح بين 1 و 10000."),
        ("price", 0, 1000000000, "السعر بالدينار: رقم صحيح بلا كسور."),
        ("compare_at_price", 0, 1000000000, "السعر قبل الخصم بالدينار: رقم صحيح بلا كسور."),
        ("stock", 0, 100000, "الكمية: رقم صحيح بين 0 و 100000."),
    ]
    for key, low, high, msg in whole:
        dv = DataValidation(type="whole", operator="between", formula1=str(low), formula2=str(high), allow_blank=True, showErrorMessage=True, errorTitle="رقم صحيح", error=msg)
        dv.add(rng(key))
        ws.add_data_validation(dv)

    for key, length, msg in (("sku", 64, "رمز الحجم: 64 حرفاً على الأكثر."), ("slug", 160, "معرّف العطر: 160 حرفاً على الأكثر.")):
        dv = DataValidation(type="textLength", operator="lessThanOrEqual", formula1=str(length), allow_blank=True, showErrorMessage=True, errorTitle="طويل جداً", error=msg)
        dv.add(rng(key))
        ws.add_data_validation(dv)


def build():
    wb = Workbook()

    # ── instructions ──────────────────────────────────────────────────────────────────
    guide = wb.active
    guide.title = "التعليمات"
    guide.sheet_view.rightToLeft = True
    guide.column_dimensions["A"].width = 30
    guide.column_dimensions["B"].width = 10
    guide.column_dimensions["C"].width = 80
    lines = [
        ("نموذج منتجات متجر أموريس", None),
        ("", None),
        ("كيف تملأ الملف", "h"),
        ("١. املأ ورقة «المنتجات» فقط. ورقة «أمثلة» للاطلاع ولا تُستورد.", None),
        ("٢. كل سطر = حجم واحد من عطر. عطر بثلاثة أحجام = ثلاثة أسطر، ولها نفس «معرّف العطر».", None),
        ("٣. الأعمدة الكحلية عليها نجمة (*) مطلوبة. الرمادية اختيارية.", None),
        ("٤. معلومات العطر (الاسم، الماركة، الوصف، النفحات، الصور…) تكفي في أول سطر من أسطر العطر.", None),
        ("٥. الأسعار بالدينار العراقي، أرقام صحيحة بلا كسور. تُقبل الأرقام العربية (٤٥٠٠٠) والفواصل (45,000).", None),
        ("٦. رمز الحجم (SKU) فريد لكل حجم ولا يتكرر أبداً. إن لم تكن لديكم رموز، نقترحها: الماركة-العطر-الحجم (AMR-NOIR-50).", None),
        ("٧. لا تغيّر عناوين الأعمدة ولا ترتيب الأوراق.", None),
        ("", None),
        ("الصور", "h"),
        ("ضع صور كل العطور في مجلد واحد، واكتب اسم كل ملف في عمود «الصور» (الأولى = الصورة الرئيسية).", None),
        ("المواصفات: JPG أو PNG أو WebP، أطول جانب 1600 بكسل على الأقل (2000 أفضل)، خلفية بيضاء أو شفافة، نفس الزاوية والإضاءة لكل الزجاجات، 10 ميغابايت للصورة على الأكثر.", None),
        ("أرسل الملف ومجلد الصور مضغوطين (ZIP) معاً.", None),
        ("", None),
        ("ماذا يحدث بعد الإرسال", "h"),
        ("نشغّل «تجربة» أولاً: لا يُكتب شيء، ونرسل لكم تقريراً بالعربي سطراً بسطر بأي خطأ. بعد التصحيح نستورد الملف.", None),
        ("إعادة إرسال الملف نفسه لا تكرّر شيئاً: العطر يُعرف بمعرّفه والحجم برمزه. الأسعار تتحدّث؛ الكميات للأحجام الموجودة لا تتغيّر إلا إذا طلبتم ذلك.", None),
        ("", None),
        ("الأعمدة", "h"),
    ]
    row = 1
    for text, kind in lines:
        cell = guide.cell(row=row, column=1, value=text)
        guide.merge_cells(start_row=row, start_column=1, end_row=row, end_column=3)
        size, bold = (16, True) if row == 1 else ((12, True) if kind == "h" else (11, False))
        cell.font = Font(name=FONT, size=size, bold=bold, color=NAVY if bold else "000000")
        cell.alignment = Alignment(wrap_text=True, vertical="top", horizontal="right")
        # merged A:C ≈ 120 characters a line; the row grows with the text (Excel does not)
        guide.row_dimensions[row].height = 26 if row == 1 else 16 * max(1, -(-len(text) // 110)) + 6
        row += 1

    for col_index, head in enumerate(("العمود", "مطلوب", "كيف يُملأ"), start=1):
        cell = guide.cell(row=row, column=col_index, value=head)
        cell.font = Font(name=FONT, bold=True, color="FFFFFF")
        cell.fill = REQUIRED_FILL
        cell.border = BORDER
    row += 1
    for col in COLUMNS:
        values = (col[1], "نعم" if col[2] else "—", col[4])
        for col_index, value in enumerate(values, start=1):
            cell = guide.cell(row=row, column=col_index, value=value)
            cell.font = Font(name=FONT, size=10)
            cell.alignment = Alignment(wrap_text=True, vertical="top", horizontal="right")
            cell.border = BORDER
        guide.row_dimensions[row].height = 15 * max(1, -(-len(col[4]) // 75)) + 6
        row += 1
    guide.page_setup.orientation = "landscape"
    guide.page_setup.fitToWidth = 1
    guide.page_setup.fitToHeight = 0
    guide.sheet_properties.pageSetUpPr.fitToPage = True

    # ── data sheet ────────────────────────────────────────────────────────────────────
    data = wb.create_sheet("المنتجات")
    header_row(data)
    for r in range(2, DATA_ROWS + 2):
        for c in range(1, len(COLUMNS) + 1):
            cell = data.cell(row=r, column=c)
            cell.fill = INPUT_FILL
            cell.border = BORDER
            cell.font = Font(name=FONT, size=10)
    for key in ("size_ml", "price", "compare_at_price", "stock"):
        letter = column_letter(key)
        for r in range(2, DATA_ROWS + 2):
            data[f"{letter}{r}"].number_format = "#,##0" if key in ("price", "compare_at_price") else "0"
    add_validation(data, DATA_ROWS + 1)

    # ── examples (never imported) ─────────────────────────────────────────────────────
    examples = wb.create_sheet("أمثلة")
    header_row(examples)
    for r in range(3):
        for c, col in enumerate(COLUMNS, start=1):
            value = col[5][r]
            cell = examples.cell(row=r + 2, column=c, value=value if value != "" else None)
            cell.font = Font(name=FONT, size=10, color="0000FF")
            cell.border = BORDER
            if col[0] in ("price", "compare_at_price"):
                cell.number_format = "#,##0"
    # the note sits right of the template's columns: the importer ignores columns it does not know
    note_col = len(COLUMNS) + 2
    note = examples.cell(row=2, column=note_col, value="مثال فقط: عطر «نوار» بحجمين (السطران 2 و 3 لهما نفس المعرّف) وعطر «الوردة المخملية» بحجم واحد. هذه الورقة لا تُستورد.")
    examples.column_dimensions[get_column_letter(note_col)].width = 60
    note.font = Font(name=FONT, size=10, italic=True)
    note.alignment = Alignment(wrap_text=True, horizontal="right", vertical="top")
    add_validation(examples, 4)

    # ── lists for the drop-downs (hidden) ─────────────────────────────────────────────
    lists = wb.create_sheet("القوائم")
    for c, (head, values) in enumerate((("لمن", GENDERS), ("التركيز", CONCENTRATIONS), ("نعم / لا", YES_NO)), start=1):
        lists.cell(row=1, column=c, value=head).font = Font(name=FONT, bold=True)
        for r, value in enumerate(values, start=2):
            lists.cell(row=r, column=c, value=value).font = Font(name=FONT)
    lists.sheet_state = "hidden"

    wb.active = 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    wb.save(OUT)
    print(f"wrote {OUT}")


if __name__ == "__main__":
    build()
