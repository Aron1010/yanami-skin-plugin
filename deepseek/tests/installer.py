"""Exercise the macOS installer using throwaway profiles. Pass old release folders to add upgrade tests."""
from pathlib import Path
import tempfile
import subprocess
import sys
import json
import re
import stat

ROOT=Path(__file__).resolve().parent.parent
CLI=ROOT/'manage.py'

def run(profile,action,*args,cli=CLI,ok=True):
    r=subprocess.run([sys.executable,'-B',str(cli),action,'--profile-dir',str(profile),*args],text=True,capture_output=True)
    assert (r.returncode==0)==ok,(action,r.stdout,r.stderr)
    return r.stdout

def prepare(profile,raw):
    profile.mkdir()
    (profile/'package.json').write_text('{}')
    patch=profile/'cordis.patch.yml'
    if raw is not None:
        patch.write_bytes(raw)
        patch.chmod(0o640)
    return patch

def url(patch):
    return re.search(r'file:[^\s"\']+/index\.js',patch.read_text())[0]

def setting(patch,version='v4'):
    data="studio: '"+json.dumps({'manual':'42','favorites':['42']})+"'" if version=='v4' else 'skin: "05"'
    text=patch.read_text()
    if '  config:\n    skin: "05"' in text:
        text=text.replace('  config:\n    skin: "05"','  config:\n    '+data)
    else:
        text=text.rstrip()+'\n- id: yanami-blue-skin\n  name: '+url(patch)+'\n  config:\n    '+data+'\n'
    patch.write_text(text)

def main():
    with tempfile.TemporaryDirectory(prefix='yanami-v4-test-') as tmp:
        d=Path(tmp).resolve()
        for i,raw in enumerate([None,b'[]\n',b'# init\r\n- id: example\r\n  disabled: !!js "true"\r\n']):
            profile=d/('empty '+str(i))
            patch=prepare(profile,raw)
            baseline=set(profile.iterdir())
            run(profile,'doctor')
            assert set(profile.iterdir())==baseline
            run(profile,'install')
            setting(patch)
            current=patch.read_bytes()
            assert '包豪斯' in run(profile,'status')
            run(profile,'install')
            run(profile,'restore','--dry-run')
            assert patch.read_bytes()==current
            run(profile,'restore')
            assert (patch.read_bytes() if patch.exists() else None)==raw
            if raw is not None: assert stat.S_IMODE(patch.stat().st_mode)==0o640
            assert set(profile.iterdir())==baseline
        profile=d/'normal';patch=prepare(profile,b'- id: unrelated\n')
        run(profile,'install')
        setting(patch)
        patch.write_text(patch.read_text()+'\n# personal edit\n- id: new-setting\n')
        installed=next(profile.glob('.yanami-blue-v4.3.0/build-*/index.js'))
        old=installed.read_bytes()
        installed.write_bytes(old+b'// local change')
        before=patch.read_bytes()
        run(profile,'restore',ok=False)
        assert patch.read_bytes()==before and installed.exists()
        installed.write_bytes(old)
        run(profile,'restore')
        assert 'new-setting' in patch.read_text() and 'personal edit' in patch.read_text() and 'yanami-blue-skin' not in patch.read_text()
        profile=d/'conflict';raw=b'- insert:\n    - id: yanami-blue-skin\n      name: other\n'
        patch=prepare(profile,raw);run(profile,'install',ok=False);assert patch.read_bytes()==raw
        print('PASS preflight, empty/flow/annotated YAML, idempotent install, exact restore, permissions, user edits, conflict and tamper protection')
        for i,folder in enumerate(sys.argv[1:]):
            old=Path(folder).resolve()/'manage.py'
            profile=d/f'legacy-{i}'
            patch=prepare(profile,b'- id: unrelated\n')
            run(profile,'install',cli=old)
            setting(patch,'old')
            previous=patch.read_bytes()
            print(run(profile,'status').strip())
            run(profile,'install')
            assert '雨后放学' in run(profile,'status')
            setting(patch)
            run(profile,'restore')
            assert patch.read_bytes()==previous
            run(profile,'install')
            setting(patch)
            patch.write_text(patch.read_text()+'- id: unrelated2\n')
            run(profile,'restore')
            assert 'studio:' not in patch.read_text() and 'unrelated2' in patch.read_text()
            assert '雨后放学' in run(profile,'status',cli=old)
            print('PASS upgrade, keep selection, restore previous version even with new unrelated settings')

if __name__=='__main__':
    main()
