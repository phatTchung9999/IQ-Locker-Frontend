"""Build local suggestions from NCES HD2024.zip and CIPCode2020.csv.
Usage: python3 scripts/build-academic-catalog.py HD2024.zip CIPCode2020.csv
No network requests; original public downloads are not bundled.
"""
import csv
import hashlib
import io
import json
import re
import sys
import zipfile
from pathlib import Path

school_file, major_file = map(Path, sys.argv[1:])
states = set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split())
with zipfile.ZipFile(school_file) as archive:
    filename = next(name for name in archive.namelist() if name.lower().endswith('.csv'))
    rows = csv.DictReader(io.StringIO(archive.read(filename).decode('utf-8-sig')))
    schools = [{ 'id': row['UNITID'], 'name': row['INSTNM'].strip(), 'city': row['CITY'].strip(), 'state': row['STABBR'], 'aliases': row.get('IALIAS', '').strip() }
               for row in rows if row['CYACTIVE'] == '1' and row['STABBR'] in states]
with major_file.open(encoding='utf-8-sig', newline='') as source:
    rows = csv.DictReader(source)
    majors = sorted({row['CIPTitle'].strip().rstrip('.') for row in rows
                     if re.fullmatch(r'\d{2}\.\d{4}', row['CIPCode'].strip('="'))
                     and row['Action'].lower() != 'deleted'
                     and row['CIPTitle'].strip().lower().rstrip('.') not in ('undecided', 'undeclared')}, key=str.casefold)
assert len(schools) > 4000 and len(majors) > 1000, 'Incomplete NCES input'
catalog = {'schools': sorted(schools, key=lambda row: (row['name'].casefold(), row['state'], row['id'])), 'majors': majors}
root = Path(__file__).resolve().parents[1]
(root / 'src/data/academic-catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')) + '\n')
metadata = {
    'sources': [
        {'name': 'NCES IPEDS HD2024 institutional directory', 'url': 'https://nces.ed.gov/ipeds/datacenter/data/HD2024.zip', 'sha256': hashlib.sha256(school_file.read_bytes()).hexdigest()},
        {'name': 'NCES CIP 2020 program taxonomy', 'url': 'https://nces.ed.gov/ipeds/cipcode/Files/CIPCode2020.csv', 'sha256': hashlib.sha256(major_file.read_bytes()).hexdigest()},
    ], 'retrieved': '2026-11-29', 'schools': len(schools), 'majors': len(majors),
    'scope': 'Active IPEDS postsecondary institutions in 50 states and DC; not a complete list of all US schools. CIP six-digit programs are general major suggestions, not school-specific offerings.',
}
(root / 'src/data/academic-catalog.sources.json').write_text(json.dumps(metadata, indent=2) + '\n')
print(f'Built {len(schools)} school and {len(majors)} major suggestions')
