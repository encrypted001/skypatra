"""Stream the published balanced PhishDataset to the offline URL evaluator."""

import hashlib
import json
import sys
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile


def main():
    source = Path(sys.argv[1])
    expected = "58e4654e5e10587f297a258d7b7374b609752fabe90668917f511223e8655603"
    if hashlib.sha256(source.read_bytes()).hexdigest() != expected:
        raise SystemExit("Unexpected workbook digest")
    with ZipFile(source) as archive:
        strings = ET.fromstring(archive.read("xl/sharedStrings.xml"))
        values = [item.findtext("{*}t") for item in strings]
        sheet = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))
    rows = sheet.findall(".//{*}row")
    if len(rows) != 20001 or values[:2] != ["Labels", "URLs"]:
        raise SystemExit("Unexpected workbook schema")
    totals = {"0": 0, "1": 0}
    for row in rows[1:]:
        label, cell = row
        value = label.findtext("{*}v")
        if value not in totals or cell.get("t") != "s":
            raise SystemExit("Unexpected row")
        totals[value] += 1
        url = values[int(cell.findtext("{*}v"))]
        print(json.dumps({"url": url, "label": value}))
    if totals != {"0": 10000, "1": 10000}:
        raise SystemExit("Unexpected label counts")


if __name__ == "__main__":
    main()
