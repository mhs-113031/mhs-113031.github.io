#!/usr/bin/env python3
"""Convert the annual exam result sheets (one Excel file per class) into the file the website reads.

Usage:
  python3 scripts/annual-xlsx-to-json.py <folder> [--year 2026] [--out-dir public/results/exam/2026/final]

Example:
  python3 scripts/annual-xlsx-to-json.py private/results/annual/2026 --year 2026

The folder must contain "Class 6.xlsx", "Class 7.xlsx", ... (the school's result sheet layout:
headers in row 1, starting with Roll and Student Name; the result block ends at "Present / Absent";
Father's Name is taken from the right-hand side, Date of Birth is never published).

Only the Python standard library is used: no Excel, LibreOffice or pip packages needed.
The script prints any inconsistencies it finds in the sheets (blank results, wrong fail counts,
merit order); fix those in Excel and run it again.
"""
import argparse, collections, datetime, json, pathlib, re, sys, zipfile
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}


# ---------- reading .xlsx (cached cell values of the first sheet) ----------
def read_xlsx(path):
    """Return {(row, col): text} for the first worksheet; rows start at 1, columns at 0."""
    z = zipfile.ZipFile(path)
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS):
            shared.append(''.join(t.text or '' for t in si.iter('{%s}t' % NS['m'])))
    rels = ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))
    first = ET.fromstring(z.read('xl/workbook.xml')).find('m:sheets/m:sheet', NS)
    rid = first.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
    target = next(r.get('Target') for r in rels if r.get('Id') == rid)
    sheet = 'xl/' + target.lstrip('/').removeprefix('xl/')
    cells = {}
    for c in ET.fromstring(z.read(sheet)).iter('{%s}c' % NS['m']):
        ref = c.get('r')
        letters = re.match(r'[A-Z]+', ref)[0]
        col = 0
        for ch in letters:
            col = col * 26 + ord(ch) - 64
        v = c.find('m:v', NS)
        t = c.get('t')
        if t == 's':
            val = shared[int(v.text)] if v is not None else ''
        elif t == 'inlineStr':
            val = ''.join(x.text or '' for x in c.iter('{%s}t' % NS['m']))
        else:
            val = v.text if v is not None and v.text is not None else ''
            if t != 'str' and re.fullmatch(r'-?\d+\.0+', val):
                val = val.split('.')[0]          # 52.0 -> 52
        cells[(int(ref[len(letters):]), col - 1)] = re.sub(r'\s+', ' ', val).strip()
    return cells


# ---------- header clean-up ----------
TYPO = [('Resulat', 'Result'), ('Physis', 'Physics'), ('Chemestry', 'Chemistry'),
        ('Pratical', 'Practical'), (' F Result', ' Result'), (' Result (P/F)', ' Result')]


def clean_header(h):
    for a, b in TYPO:
        h = h.replace(a, b)
    # Class 9: "Civics Written + Bio" -> "Civics/Bio Written"
    m = re.match(r'^(\w+) (Written|MCQ|Total|Result) ?\+ ?(.+)$', h)
    if m:
        h = f'{m[1]}/{m[3].strip()} {m[2]}'
    # This column holds agriculture practical (humanities) or higher math practical (science).
    h = h.replace('Agri / Higher Math practical', 'Agri/Higher Math Practical')
    if h.startswith('Final Result'):
        h = 'Result'
    if h in ('Total Number', 'Total Marks'):
        h = 'Total Marks'
    return h


# Columns shown first (the website's summary); subject columns follow in sheet order.
LEAD = ['Class', 'Roll', 'Student Name', "Father's Name", 'Group', 'Result',
        'Merit Position', 'Total Marks', 'Percentage (%)', 'Number of Fail']


def convert(folder):
    files = sorted(folder.glob('Class *.xlsx'), key=lambda f: int(re.search(r'\d+', f.stem)[0]))
    if not files:
        sys.exit(f'No "Class N.xlsx" files in {folder}')
    all_cols, rows, problems = list(LEAD), [], []
    for f in files:
        cls = re.search(r'\d+', f.stem)[0]
        cells = read_xlsx(f)
        width = max(c for _, c in cells) + 1
        head = [cells.get((1, c), '') for c in range(width)]
        if 'Present / Absent' not in head or "Father's Name" not in head:
            sys.exit(f'{f.name}: expected "Present / Absent" and "Father\'s Name" headers in row 1')
        end = head.index('Present / Absent')               # result block ends here
        idx = {}                                            # clean name -> column
        for i, h in enumerate(head[:end]):
            if not h:
                continue                                    # blank spacer column
            c = clean_header(h)
            if c in idx:
                sys.exit(f'{f.name}: two columns are both called "{c}"')
            idx[c] = i
        idx["Father's Name"] = head.index("Father's Name")
        for c in idx:
            if c not in all_cols:
                all_cols.append(c)

        last = max(r for r, _ in cells)
        crows = []
        for r in range(2, last + 1):
            if not cells.get((r, 0)) or not cells.get((r, 1)):
                continue                                    # not a student row
            row = {'Class': cls}
            for c, i in idx.items():
                v = cells.get((r, i), '')
                if c == 'Percentage (%)' and v:
                    v = f'{float(v):.2f}'
                row[c] = v
            crows.append(row)
        rows += crows

        # ---- consistency checks ----
        subj_results = [c for c in idx if c.endswith(' Result') and c not in LEAD and 'Agriculture' not in c]
        rolls = collections.Counter(x['Roll'] for x in crows)
        problems += [f'Class {cls}: roll {r} appears {n} times' for r, n in rolls.items() if n > 1]
        merits = sorted(int(x['Merit Position']) for x in crows if x['Merit Position'].isdigit())
        if merits != list(range(1, len(crows) + 1)):
            problems.append(f'Class {cls}: merit positions are not 1..{len(crows)}')
        for x in crows:
            tag = f'Class {cls} Roll {x["Roll"]}'
            blanks = [c for c in subj_results if not x[c]]
            if blanks:
                problems.append(f'{tag}: blank {", ".join(blanks)}')
            fails = sum(1 for c in subj_results if x[c] == 'ফেল')
            if x['Number of Fail'] and int(x['Number of Fail']) != fails:
                problems.append(f'{tag}: Number of Fail is {x["Number of Fail"]} but {fails} subjects are ফেল')
            if x['Result'] not in ('পাস', 'ফেল'):
                problems.append(f'{tag}: unexpected Result "{x["Result"]}"')
            elif (x['Result'] == 'পাস') != (x['Number of Fail'] == '0'):
                problems.append(f'{tag}: Result {x["Result"]} but Number of Fail {x["Number of Fail"]}')
        # Subject marks must add up to the subject total.
        practical = {'Civics/Bio': 'Biology Practical', 'History/Physics': 'Physics Practical',
                     'Geography/Chem': 'Chemistry Practical', 'Agri/Higher Math': 'Agri/Higher Math Practical'}
        sums = collections.defaultdict(list)
        for c in idx:
            if not c.endswith(' Total') or c in LEAD:
                continue
            base = c[:-len(' Total')]
            if base == 'Bangla':
                parts = ['Bangla 1st Total', 'Bangla 2nd Total']
            elif base == 'English':
                parts = ['English 1st', 'English 2nd']
            else:
                parts = [p for p in (f'{base} Written', f'{base} MCQ', practical.get(base)) if p in idx]
            if not parts:
                continue
            for x in crows:
                try:
                    if abs(sum(float(x[p] or 0) for p in parts) - float(x[c] or 0)) > 1e-9:
                        sums[base].append(x['Roll'])
                except ValueError:
                    sums[base].append(x['Roll'])
        for base, bad in sums.items():
            problems.append(f'Class {cls}: {base} marks do not add up to {base} Total for {len(bad)} student(s) '
                            f'(roll {", ".join(bad[:10])}{" …" if len(bad) > 10 else ""})')

        ordered = sorted((x for x in crows if x['Merit Position'].isdigit()), key=lambda x: int(x['Merit Position']))
        for a, b in zip(ordered, ordered[1:]):
            if a['Result'] == b['Result'] and float(a['Total Marks'] or 0) < float(b['Total Marks'] or 0):
                problems.append(f'Class {cls}: merit {a["Merit Position"]} (roll {a["Roll"]}) has fewer marks than merit {b["Merit Position"]} (roll {b["Roll"]})')

    rows.sort(key=lambda x: (int(x['Class']), int(x['Roll']) if x['Roll'].isdigit() else 0, x['Roll']))
    rows = [{c: x.get(c, '') for c in all_cols} for x in rows]
    return all_cols, rows, problems


def bn_digits(s):
    return str(s).translate(str.maketrans('0123456789', '০১২৩৪৫৬৭৮৯'))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('folder', type=pathlib.Path, help='folder with "Class 6.xlsx", "Class 7.xlsx", ...')
    ap.add_argument('--year', default=str(datetime.date.today().year), help='exam year for the title')
    ap.add_argument('--out-dir', type=pathlib.Path, help='folder for the class files (default public/results/exam/<year>/final): '
                    'one <class>.json per class, the folder of the exam\'s "dir" in catalog.json')
    ap.add_argument('--out', type=pathlib.Path, help='write one file with every class instead (older results without "dir")')
    args = ap.parse_args()
    out_dir = args.out_dir or ROOT / 'public/results/exam' / args.year / 'final'

    columns, rows, problems = convert(args.folder)
    classes = sorted({r['Class'] for r in rows}, key=int)
    lo, hi = classes[0], classes[-1]
    bn_class = {'6': 'ষষ্ঠ', '7': 'সপ্তম', '8': 'অষ্টম', '9': 'নবম', '10': 'দশম'}
    now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=6)))   # Dhaka time
    out = {
        'title': {'en': f'Annual Examination {args.year} Result', 'bn': f'বার্ষিক পরীক্ষা {bn_digits(args.year)}-এর ফলাফল'},
        'subtitle': {'en': f'Class {lo} – {hi}', 'bn': f'{bn_class.get(lo, lo)} – {bn_class.get(hi, hi)} শ্রেণি'},
        'updated': f'{now.day} {now:%B %Y at %H:%M}',
        'columns': columns,
        'rows': rows,
    }
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(f'Wrote {len(rows)} students to {args.out}')
    else:
        out_dir.mkdir(parents=True, exist_ok=True)
        for c in classes:
            part = {**out, 'class': c, 'rows': [r for r in rows if r['Class'] == c]}
            (out_dir / f'{c}.json').write_text(json.dumps(part, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(f'Wrote {len(rows)} students to {out_dir}/: ' + ', '.join(f'{c}.json' for c in classes))
    print('Per class: ' + ', '.join(f'Class {k}: {n}' for k, n in collections.Counter(r['Class'] for r in rows).items()))
    if problems:
        print(f'\n{len(problems)} problem(s) in the sheets - fix them in Excel and run again:')
        for p in problems:
            print('  -', p)
    else:
        print('No problems found in the sheets.')


if __name__ == '__main__':
    main()
