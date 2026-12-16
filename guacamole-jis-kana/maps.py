"""Generate separate QEMU and RDP keymaps. Refuse unexpected source layouts."""
import re,sys,difflib
from pathlib import Path
def edit(kind,s):
    lines=s.splitlines(True)
    if kind=='qemu':
        def indices(k,n):
            return [i for i,l in enumerate(lines) if re.fullmatch(rf'{k}\s+0x{n}',l.split('#')[0].strip(),re.I)]
        if (len(indices('backslash','73'))!=1 or len(indices('backslash','7d'))!=1
            or re.search(r'(?m)^\s*(?:yen|U00A5)\s',s)):
            raise ValueError('unexpected QEMU map')
        i=indices('backslash','7d')[0]
        lines[i]=lines[i].replace('backslash','U00A5',1)
    elif kind=='rdp':
        names=[i for i,l in enumerate(lines) if re.match(r'^name\s+"ja-jp-qwerty"',l)]
        if len(names)!=1: raise ValueError("unexpected name")
        lines[names[0]]='name "ja-jp-kana"\n'
        def rows(code):
            return [i for i,l in enumerate(lines) if re.match(r'^\s*map\s+-shift\s+',l)
                    and re.search(r'\b0x'+code+r'\s*~',l,re.I) and l.rstrip().endswith(chr(92)+'"')]
        if len(rows('7d'))!=1 or len(rows('73'))!=1:
            raise ValueError('unexpected RDP map')
        i=rows('7d')[0]
        l=lines[i].rstrip()
        if '1234567890-^' not in l: raise ValueError(l)
        lines[i]=re.sub(r'\s+0x7d(?=\s*~)','',l,flags=re.I).rstrip('"').rstrip(chr(92))+'"\nmap -shift 0x7D ~ 0x00A5\n'
    else: raise ValueError(kind)
    return ''.join(lines)
if __name__=='__main__':
    kind,source,dest=sys.argv[1:]
    s=Path(source).read_text()
    out=edit(kind,s)
    print(''.join(difflib.unified_diff(s.splitlines(True),out.splitlines(True),source,dest)))
    with open(dest,'x') as f:f.write(out)
