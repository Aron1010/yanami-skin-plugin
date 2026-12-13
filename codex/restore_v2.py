"""One-time, ownership-aware restore of the V2 palette during migration.
No general-purpose config backup, telemetry, or access to chat files.
"""
import contextlib
import fcntl
import json
import os
from pathlib import Path
import re
import sys
import tempfile
try:
    import tomllib
except ImportError:
    from pip._vendor import tomli as tomllib

ROOT=Path.home()/'Library/Application Support/YanamiCodexStudio'
TARGET=Path.home()/'.codex/config.toml'
PACK=Path(__file__).resolve().parent
THEMES=json.loads((PACK/'themes.json').read_bytes())['variants']
MODES=('light','dark')
KEYS=('accent','ink','surface','accentSource')
SCHEME='desktop.appearanceTheme'
def prefix(scheme):
    return 'desktop.appearance'+scheme.title()+'ChromeTheme.'
FIELDS=[SCHEME]+[prefix(mode)+k for mode in MODES for k in KEYS]

def check(k,v):
    if k not in FIELDS:raise ValueError('Unexpected field')
    if v is None:return
    if k==SCHEME:
        if v not in ('system',*MODES):raise ValueError('Unknown appearance')
    elif k.endswith('.accentSource'):
        if v not in ('custom','chatgpt'):raise ValueError('Unknown accent source')
    elif not isinstance(v,str) or not re.fullmatch('#[a-fA-F0-9]{6}',v):
        raise ValueError('Unsupported colour')

def current(doc):
    out={}
    for field in FIELDS:
        d=doc
        for key in field.split('.'):
            if key not in d:d=None;break
            d=d[key]
        check(field,d)
        out[field]=d
    return out

def patch(raw,updates):
    # Fail closed on unusual TOML layouts, duplicates or any unrelated difference.
    expected=tomllib.loads(raw)
    actual=current(expected)
    changes={k:v for k,v in updates.items() if actual[k]!=v}
    for field,value in changes.items():
        check(field,value)
        d=expected
        *sections,k=field.split('.')
        for section in sections:d=d.setdefault(section,{})
        if value is None:d.pop(k,None)
        else:d[k]=value
    lines=raw.splitlines(keepends=True)
    group=None
    headers={}
    for i,line in enumerate(lines):
        if line.lstrip().startswith('['):
            m=re.fullmatch(r'\s*\[([\w.]+)\]\s*(?:#.*)?',line)
            group=m[1] if m else None
            if group:headers[group]=i
            continue
        if not group:continue
        m=re.fullmatch(r'''([ \t]*(\w+)[ \t]*=[ \t]*)(["'])([\w#]+)\3([ \t]*(?:#[^\r\n]*)?)(\r?\n)?''',line)
        if not m:continue
        name=group+'.'+m[2]
        if name not in changes or actual[name]!=m[4]:continue
        value=changes.pop(name)
        if value is None:lines[i]=(m[5]+(m[6] or '')) if m[5].strip() else ''
        else:lines[i]=m[1]+m[3]+value+m[3]+m[5]+(m[6] or '')
    for field,value in changes.items():
        group,k=field.rsplit('.',1)
        if group not in headers or actual[field]!=None or value is None:
            raise ValueError('Unsupported TOML layout')
        i=headers[group]
        lines[i]+=k+' = '+json.dumps(value)+('\r\n' if lines[i].endswith('\r\n') else '\n')
    text=''.join(lines)
    if tomllib.loads(text)!=expected:raise ValueError('Other settings changed')
    return text

def write_atomic(path,data,before=None):
    fd,name=tempfile.mkstemp(dir=path.parent,prefix='.yanami-')
    try:
        with os.fdopen(fd,'wb') as fh:
            if path.exists():os.fchmod(fh.fileno(),path.stat().st_mode&0o777)
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
        if before is not None and path.read_bytes()!=before:raise OSError('Config was edited concurrently')
        os.replace(name,path)
    finally:
        with contextlib.suppress(FileNotFoundError):os.unlink(name)

def transform(data,id,saved):
    doc=tomllib.loads(data)
    now=current(doc)
    baseline=saved.get('base',{})
    last=saved.get('applied',{})
    for d in (baseline,last):
        for k,v in d.items():check(k,v)
    target={}
    if id!='original':
        row=THEMES[id]
        scheme=row['appearance']
        p=prefix(scheme)
        target={SCHEME:scheme,p+'accentSource':'custom'}
        for k in ('ink','accent','surface'):
            target[p+k]=row['tokens']['--yn-'+('canvas' if k=='surface' else k)]
    # Track ownership per field. Manual changes made outside the studio win on restore.
    restore={k:baseline[k] for k,v in last.items() if now[k]==v and k not in target}
    base={k:(baseline[k] if k in last and now[k]==last[k] else now[k]) for k in target}
    result=patch(data,{**restore,**target})
    return result,{'base':base,'applied':target,'theme':id}

def apply(id,root=ROOT,target=TARGET,dry=False):
    if not target.is_file() or target.is_symlink():raise ValueError('No local desktop config')
    store=root/'appearance.json'
    def run():
        previous=store.read_bytes() if store.exists() else b'{}'
        before=target.read_bytes()
        result,saved=transform(before.decode(),id,json.loads(previous))
        if dry:return
        write_atomic(store,json.dumps(saved,sort_keys=True).encode())
        try:
            if result.encode()!=before:write_atomic(target,result.encode(),before)
        except Exception:
            write_atomic(store,previous)
            raise
    if dry:return run()
    root.mkdir(mode=0o700,parents=True,exist_ok=True)
    with (root/'.appearance.lock').open('a') as f:
        fcntl.flock(f,fcntl.LOCK_EX)
        run()

if __name__=='__main__':
    try:
        if sys.argv[1]!='original':raise ValueError('restore only')
        apply('original',dry='--check' in sys.argv)
    except Exception as error:
        print('配色未写入。请检查 Codex 外观设置格式。',type(error).__name__,file=sys.stderr)
        sys.exit(1)
