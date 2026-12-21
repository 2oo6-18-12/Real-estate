from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

root = Path(__file__).resolve().parent / "source"
root.mkdir(exist_ok=True)
url = "https://archive.ics.uci.edu/static/public/477/real+estate+valuation+data+set.zip"
with urlopen(url, timeout=90) as response, ZipFile(BytesIO(response.read())) as archive:
    name = next(n for n in archive.namelist() if n.endswith(".xlsx"))
    (root / Path(name).name).write_bytes(archive.read(name))
