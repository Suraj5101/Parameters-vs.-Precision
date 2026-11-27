"""Removes folder entries from a .docx (ZIP) so Word/cloud editors open it cleanly.
Usage: python strip_zip_dirs.py <file.docx>"""
import shutil
import sys
import zipfile

src = sys.argv[1]
tmp = src + ".tmp"
with zipfile.ZipFile(src) as zi, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zo:
    for i in zi.infolist():
        if not i.filename.endswith("/"):
            zo.writestr(i, zi.read(i.filename))
shutil.move(tmp, src)
print("cleaned", src)
