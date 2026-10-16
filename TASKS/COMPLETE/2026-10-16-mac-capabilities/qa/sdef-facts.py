# Independent SDEF fact extractor for QA (no Rook code): prints directly declared
# suites (name, description) and xi:include hrefs for each argument path as JSON.
import json, sys
import xml.etree.ElementTree as ET
XI = '{http://www.w3.org/2001/XInclude}include'
out = {}
for path in sys.argv[1:]:
    root = ET.parse(path).getroot()
    out[path] = {
        'suites': [{'name': s.get('name'), **({'description': s.get('description')} if s.get('description') else {})} for s in root.findall('suite')],
        'includes': [i.get('href') for i in root.iter(XI)],
    }
print(json.dumps(out))
