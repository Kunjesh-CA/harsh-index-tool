"""Embed the 4 public series into app/index.html's <script id="csv-data"> block.

Usage (from the app/ folder):
    python scripts/build_data.py [path/to/indices source data.csv]

Reads the NAV CSV (default: data/NAV_File_Article.csv), keeps only the series in
SERIES, renames them to their public display names, and writes rows as
`YYYYMMDD,v1,v2,...` (blank where a series has no value that day). Rows where
none of the series has a value are dropped. Values may use Indian-style thousands
separators ("1,26,025.00"); these are stripped. Any other columns in the file (such
as a pre-computed combo) are ignored: the tool builds its combo itself.

To refresh the data: replace data/NAV_File_Article.csv with the new file (same
column names), run this script, then `npm run publish`.
"""
import csv
import re
import sys
from datetime import datetime
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE = APP_DIR / 'data' / 'NAV_File_Article.csv'

# source column name -> name shown in the tool (this order is the order in the tool)
SERIES = {
    'Nifty 50 TRI': 'Nifty 50 TRI',
    'S&P 500 TRI': 'S&P 500 TRI',
    'Gold': 'Gold',
    'HDFC Liquid Index + ICRA': 'HDFC Liquid Fund',
}


def read_text(path: Path) -> str:
    raw = path.read_bytes()
    try:
        return raw.decode('utf-8-sig')
    except UnicodeDecodeError:
        return raw.decode('cp1252')  # Excel-saved CSVs


def parse_date(s: str) -> str:
    s = s.strip()
    for fmt in ('%Y-%m-%d', '%d-%m-%Y', '%d/%m/%Y', '%Y%m%d'):
        try:
            return datetime.strptime(s[:10], fmt).strftime('%Y%m%d')
        except ValueError:
            pass
    raise ValueError(f'Unrecognised date: {s!r}')


def main() -> None:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    reader = csv.reader(read_text(source).splitlines())
    header = [h.strip() for h in next(reader)]
    missing = [c for c in SERIES if c not in header]
    if missing:
        sys.exit(f'Missing columns in {source}: {missing}')
    date_i = 0
    idx = [header.index(c) for c in SERIES]
    rows = []
    for row in reader:
        if not row or not row[date_i].strip():
            continue
        vals = []
        for i in idx:
            v = row[i].strip().replace(',', '') if i < len(row) else ''
            if v:
                float(v)  # fail loudly on junk
            vals.append(v)
        if any(vals):
            rows.append((parse_date(row[date_i]), vals))

    rows.sort(key=lambda r: r[0])
    lines = ['Date,' + ','.join(SERIES.values())]
    lines += [d + ',' + ','.join(v) for d, v in rows]
    csv_text = '\n'.join(lines)

    html_path = APP_DIR / 'index.html'
    html = html_path.read_text(encoding='utf-8')
    pattern = re.compile(r'(<script id="csv-data" type="text/plain">)[\s\S]*?(</script>)')
    if not pattern.search(html):
        sys.exit('No <script id="csv-data"> block in index.html')
    html = pattern.sub(lambda m: m.group(1) + csv_text + '\n' + m.group(2), html, count=1)
    html_path.write_text(html, encoding='utf-8', newline='\n')

    print(f'Embedded {len(rows)} rows ({rows[0][0]} to {rows[-1][0]}) from {source}')
    for col, name in SERIES.items():
        k = list(SERIES).index(col)
        have = [d for d, v in rows if v[k]]
        print(f'  {name:<18} {have[0]} to {have[-1]}  ({len(have)} values)')


if __name__ == '__main__':
    main()
