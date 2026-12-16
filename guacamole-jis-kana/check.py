from pathlib import Path
import subprocess,tempfile,re
d=Path.cwd()
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['perl',d/'generate.pl',d/'ja_jp_kana.keymap'],cwd=tmp,check=True)
    src=(Path(tmp)/'_generated_keymaps.c').read_text()
    for key,scan in [(165,125),(92,115),(124,125),(95,115)]:
        found=re.findall(r'\.keysym = '+str(key)+r', \.scancode = (\d+),',src)
        if found!=[str(scan)]:raise ValueError((key,found))
        print(key,'->',hex(scan))
