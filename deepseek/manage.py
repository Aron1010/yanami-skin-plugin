#!/usr/bin/env python3
"""Install or restore the ten desktop skins in a DeepSeek Harness profile."""
import argparse
import fcntl
import hashlib
import json
import os
import re
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
APP = Path('/Applications/DeepSeek Harness.app/Contents')
MODES = ('dark', 'light', 'auto')
EDITION = '4.3.0'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def readfile(path):
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise ValueError(f'需要普通文件，未改动 {path}')
    return path.read_bytes() if path.exists() else None


def atomic(path, data, mode=0o600):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        temp = Path(tmp.name)
        try:
            os.fchmod(tmp.fileno(), mode)
            tmp.write(data)
            tmp.flush()
            os.fsync(tmp.fileno())
            os.replace(temp, path)
        finally:
            temp.unlink(missing_ok=True)


def write_json(path, obj):
    atomic(path, (json.dumps(obj, indent=2, ensure_ascii=False) + '\n').encode())


def edit(action, raw=b'', old=None, new=None, reference=None):
    env = {**os.environ, 'ELECTRON_RUN_AS_NODE': '1'}
    result = subprocess.run([str(APP / 'MacOS/DeepSeek Harness'),
                             str(HERE/'templates/profile-yaml.cjs'),
                             str(APP/'Resources/app.asar/dsh/package.json')],
                            input=json.dumps(dict(action=action, raw=(raw or b'').decode(), oldURL=old, newURL=new, reference=(reference or b'').decode())).encode(),
                            capture_output=True, timeout=20, env=env)
    if result.returncode:
        lines = result.stderr.decode(errors='replace').splitlines()
        raise ValueError(next((line for line in lines if 'Error:' in line and 'throw ' not in line), 'DeepSeek YAML 解析失败'))
    return result.stdout


def source():
    hashes = json.loads((HERE / 'plugin.sha256.json').read_text())
    files = {}
    for name, expected in hashes.items():
        rel = Path(name)
        if rel.is_absolute() or '..' in rel.parts:
            raise ValueError('插件资源路径无效')
        raw = readfile(HERE / 'plugin' / rel)
        if raw is None or sha(raw) != expected:
            raise ValueError(f'安装源 SHA-256 校验失败：{name}')
        files[name] = raw
    if json.loads(files['package.json']).get('version') != EDITION:
        raise ValueError('安装器和插件版本不一致，请重新解压完整安装包。')
    catalog = json.loads(files['themes.json'])
    rows = catalog['variants']
    art = {'assets/' + row['hero'] for row in rows.values()}
    thumbs = {'assets/' + row['thumb'] for row in rows.values()}
    native = {'assets/' + name for name in catalog['original']['thumbs'].values()}
    expected = art | thumbs | native | {'index.js','client.js','package.json','themes.json','cordis.patch.yml'}
    if (set(rows) != {'05','06','11','12','19','35','39','40','42','45'} or
            len(art) != 10 or len(thumbs) != 10 or len(native) != 2 or set(files) != expected):
        raise ValueError('皮肤安装包不完整')
    return files, hashes


def ensure_store(store):
    if store.is_symlink() or (store.exists() and not store.is_dir()):
        raise ValueError('备份目录不是本地普通目录')


def verify_package(folder, hashes):
    if not folder.is_dir() or folder.is_symlink():
        raise ValueError(f'主题目录缺失或被替换：{folder}')
    observed = {}
    for item in folder.rglob('*'):
        if item.is_symlink():
            raise ValueError(f'检测到非预期的符号链接：{item}')
        if item.is_file():
            observed[item.relative_to(folder).as_posix()] = sha(item.read_bytes())
        elif not item.is_dir():
            raise ValueError(f'检测到无法校验的文件：{item}')
    if observed != hashes:
        raise ValueError(f'已安装主题含有变动，文件全部保留：{folder}')


def verify_backup(store, state):
    backup=readfile(store/'original.yml')
    if (backup is None) != (not state['originalExists']) or (backup is not None and sha(backup)!=state['originalSha256']):
        raise ValueError('原始配置备份 SHA-256 校验失败，已停止')
    return backup


def preflight():
    # Validate the actual host-side dependencies before touching any profile.
    probe = subprocess.run([str(APP/'MacOS/DeepSeek Harness'), '-e',
        "const base=process.resourcesPath+'/app.asar/';" +
        "for(const name of ['yaml','@deepseek-ai/schemastery','@deepseek-ai/dsh-client-ui-theme','@deepseek-ai/dsh-client-ui-conversation','@deepseek-ai/dsh-client-ui-settings-general'])" +
        "if(!require('node:fs').existsSync(base+'dsh/node_modules/'+name+'/package.json'))throw Error(name);" +
        "console.log(require(base+'package.json').version);"],
        capture_output=True,text=True,timeout=15,env={**os.environ,'ELECTRON_RUN_AS_NODE':'1'})
    if probe.returncode:
        raise ValueError('当前版本的 DeepSeek Harness 缺少所需的主题模块，未改动配置。'+probe.stderr[:260])
    version=probe.stdout.strip()
    print('DeepSeek Harness',version,'· 已检查桌面主题模块'+('' if version in ('0.2.2-rc.5','0.3.0-rc.1') else '（此版本需实机复核）'))


def run(args):
    if not (APP/'MacOS/DeepSeek Harness').is_file():
        raise ValueError('未找到 /Applications/DeepSeek Harness.app，请先将应用放入「应用程序」。')
    profile=args.profile_dir.expanduser().resolve(strict=False)
    if not profile.is_dir() or not (profile/'package.json').is_file():
        raise ValueError('请先启动一次 DeepSeek Harness，或指定已有的隔离测试 profile。')
    if args.action=='install':
        preflight()
    with_dir_fd = os.open(profile, os.O_RDONLY)
    try:
        fcntl.flock(with_dir_fd,fcntl.LOCK_EX)
        manage(profile,args)
    finally:
        os.close(with_dir_fd)


def read_store(profile, version):
    store=profile/f'.yanami-blue-v{version}'
    ensure_store(store)
    if not store.exists():
        return store, None
    raw=readfile(store/'state.json')
    if raw is None:
        raise ValueError(f'发现未完成或外部的备份目录，已保留：{store}')
    state=json.loads(raw)
    if state.get('version')!=version or state.get('profile')!=str(profile):
        raise ValueError('备份记录与此 profile 不符')
    verify_backup(store,state)
    for slot, hashes in state['packages'].items():
        if version==1:
            if slot not in MODES: raise ValueError('原主题模式记录无效')
        elif not re.fullmatch(('build-' if version in (3, '3.1', '3.1.1', '1.0.0', '4.0.0', '4.1.0', '4.2.0', EDITION) else 'pair-') + r'[0-9a-f]{24}', slot):
            raise ValueError('主题组合记录无效')
        verify_package(store/slot,hashes)
    return store,state


def index_url(store,slot):
    return (store/slot/'index.js').as_uri()


def read_slot(store,state,url):
    if state:
        return next((s for s in state['packages'] if index_url(store,s)==url),None)
    return None


def mount(raw, old_url, new_url):
    return edit('switch' if old_url else 'add', raw, old_url, new_url)


def restore(patch, raw, permissions, store, state, slot, dry):
    backup=verify_backup(store,state)
    previous=state.get('previousURL')
    if not slot:
        if raw!=backup: raise ValueError('主题条目已发生外部变动，保留备份。')
        restored=raw
    else:
        url=index_url(store,slot)
        canonical=mount(backup,previous,url)
        stripped = edit('strip-setting',raw)
        baseline = edit('strip-setting',canonical)
        if raw==canonical or json.loads(edit('equivalent',stripped,reference=baseline)):
            restored=backup
        elif previous:
            switched = edit('switch',raw,url,previous)
            restored = edit('restore-setting',switched,reference=backup)
        else:
            block=canonical[len(backup or b''):] if canonical.startswith(backup or b'') else b''
            if block and stripped.count(block)==1: restored=stripped.replace(block,b'',1)
            else: restored=edit('remove',stripped,url)
    if json.loads(edit('inspect',restored))['url']!=previous:
        raise ValueError('回滚配置没有通过读回校验')
    extras=set(x.name for x in store.iterdir())-{'original.yml','installed.yml','state.json',*state['packages']}
    if extras: raise ValueError('备份目录含有其他文件，已保留；请检查 '+str(store))
    if dry: print('预演：恢复原配置，保留之后的独立改动；SHA-256 校验通过。');return
    if readfile(patch)!=raw: raise ValueError('配置已并发修改；请重试')
    if restored is None: patch.unlink(missing_ok=True)
    elif restored!=raw: atomic(patch,restored,state['originalMode'] if restored==backup else permissions)
    if readfile(patch)!=restored: raise ValueError('回滚后 SHA-256 校验失败')
    for folder in state['packages']: shutil.rmtree(store/folder)
    for item in ('original.yml','installed.yml','state.json'): (store/item).unlink(missing_ok=True)
    store.rmdir()
    print('已还原并校验配置。重新打开 DeepSeek Harness 查看。')


def write_package(folder,files,hashes,donor,donor_hashes):
    folder.mkdir()
    for name,data in files.items():
        out=folder/name;out.parent.mkdir(parents=True,exist_ok=True)
        if donor and name.startswith('assets/') and donor_hashes.get(name)==hashes[name]:
            try: os.link(donor/name,out);continue
            except OSError: pass
        atomic(out,data)
    verify_package(folder,hashes)


def manage(profile, args):
    patch = profile / 'cordis.patch.yml'
    raw = readfile(patch)
    permissions = stat.S_IMODE(patch.stat().st_mode) if raw is not None else 0o600
    info = json.loads(edit('inspect',raw))
    mounted = info['url']
    store, state = read_store(profile,EDITION)
    slot = read_slot(store,state,mounted)
    legacy = None
    if mounted and not slot:
        for version in ('4.2.0','4.1.0','4.0.0','1.0.0','3.1.1','3.1',3,2,1):
            if not mounted.startswith((profile/f'.yanami-blue-v{version}').as_uri()+'/'):
                continue
            old_store, old_state = read_store(profile,version)
            if read_slot(old_store,old_state,mounted):
                legacy = version
                break
        if legacy is None:
            raise ValueError('同名插件条目由其他安装器管理，已保留当前配置。')
    if args.action == 'status':
        print(f'已安装 v{EDITION} 桌面皮肤画廊' if slot else f'正在使用旧版 v{legacy}' if legacy else '尚未启用 4K 桌面皮肤')
        if slot:
            catalog = json.loads((store/slot/'themes.json').read_text())
            try:
                studio = json.loads(info['studio'] or '{}')
                if not isinstance(studio, dict): studio={}
            except ValueError: studio={}
            selected = studio.get('manual') or info['skin'] or catalog['defaultTheme']
            if selected not in [*catalog['variants'],'original']: selected=catalog['defaultTheme']
            row = catalog['original'] if selected == catalog['original']['id'] else catalog['variants'][selected]
            mode=studio.get('mode')
            if mode in ('clock','system'):
                print('自动切换已开启，按时段' if mode=='clock' else '自动切换已开启，跟随系统')
            else:
                print('当前主题：', row['cardMeta']['order'], row['shortName'])
        if state:
            print('备份：',store)
        return
    if args.action == 'restore':
        if state:
            restore(patch,raw,permissions,store,state,slot,args.dry_run)
        else:
            print('本配置没有 4K 皮肤的安装记录。')
        return

    files, hashes = source()
    newslot = 'build-' + sha(json.dumps(hashes,sort_keys=True).encode())[:24]
    newurl = index_url(store,newslot)
    if slot == newslot:
        print('桌面皮肤画廊已安装，所有文件 SHA-256 校验通过。')
        return
    backup = verify_backup(store,state) if state else raw
    previous = state['previousURL'] if state else mounted
    if state and not slot and raw != backup:
        raise ValueError('个人配置已变动，已有备份和插件均已保留。')
    if slot and raw == mount(backup,previous,mounted):
        edited = mount(backup,previous,newurl)
    else:
        edited = mount(raw,mounted,newurl)
    if json.loads(edit('inspect',edited))['url'] != newurl:
        raise ValueError('配置未通过读回验证')
    if args.dry_run:
        print('预演通过。10 张精修原图和桌面插件已核验，配置可安全挂载。')
        return
    if state is None:
        state = dict(version=EDITION,profile=str(profile),previousURL=previous,originalExists=raw is not None,
                     originalSha256=sha(raw) if raw is not None else None,originalMode=permissions,
                     packages={newslot:hashes})
        with tempfile.TemporaryDirectory(dir=profile,prefix='.yanami-stage-') as tmp:
            stage = Path(tmp) / 'prepared'
            stage.mkdir(mode=0o700)
            if raw is not None:
                atomic(stage/'original.yml',raw)
            write_package(stage/newslot,files,hashes,None,{})
            write_json(stage/'state.json',state)
            if store.exists() or readfile(patch) != raw:
                raise ValueError('安装目标已变化，请重试。')
            stage.rename(store)
    elif newslot not in state['packages']:
        target = store / newslot
        if target.exists():
            verify_package(target,hashes)
        else:
            with tempfile.TemporaryDirectory(dir=profile,prefix='.yanami-stage-') as tmp:
                stage = Path(tmp) / 'prepared'
                write_package(stage,files,hashes,store/slot if slot else None,state['packages'].get(slot,{}))
                stage.rename(target)
        state['packages'][newslot] = hashes
        write_json(store/'state.json',state)
    verify_backup(store,state)
    if readfile(patch) != raw:
        raise ValueError('配置出现并发修改，请重试。')
    atomic(patch,edited,permissions)
    if readfile(patch) != edited:
        raise ValueError('写入后 SHA-256 校验失败')
    print('桌面皮肤画廊已安装。重新打开 DeepSeek Harness，在「设置 → 主题皮肤」选择八奈见皮肤或 DeepSeek 原版。')
    print('原配置备份：',store)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=('list','verify','install','status','restore','doctor'))
    parser.add_argument('--dry-run',action='store_true')
    parser.add_argument('--profile-dir',type=Path,default=Path(os.environ.get('DSH_HOME') or Path.home()/'.dsh')/'profiles'/'desktop')
    try:
        args = parser.parse_args()
        if args.action == 'list':
            catalog = json.loads((HERE/'plugin/themes.json').read_text())
            rows = [*catalog['variants'].values(), catalog['original']]
            for row in sorted(rows,key=lambda skin: skin['cardMeta']['order']):
                appearance = {'dark':'暗','light':'浅'}.get(row.get('appearance'),'原版')
                print(row['cardMeta']['order'], appearance, row['shortName'])
        elif args.action == 'verify':
            files, _ = source()
            print(f'{len(files)} 个桌面插件文件 SHA-256 全部通过，包括 10 张 4K 原图、10 张皮肤缩略图和两种原版外观预览。')
        elif args.action == 'doctor':
            source()
            args.action='status'
            run(args)
            args.action='install'
            args.dry_run=True
            run(args)
        else:
            run(args)
    except (OSError,ValueError,KeyError,TypeError,subprocess.SubprocessError) as err:
        print(err,file=sys.stderr)
        sys.exit(1)
