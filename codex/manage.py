#!/usr/bin/env python3
"""Install or remove the user-scoped ChatGPT appearance observer."""
import argparse,hashlib,json,os,plistlib,stat,subprocess,sys,tempfile,time,shutil,fcntl
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE=Path.home()/'Library/Application Support/YanamiCodexStudio'
LABEL='local.yanami.codex.appearance'
DOMAIN='gui/'+str(os.getuid())
JOB=DOMAIN+'/'+LABEL
PLIST=Path.home()/'Library/LaunchAgents'/(LABEL+'.plist')
APP=Path('/Applications/ChatGPT.app')
AGENT='native/YanamiCodexObserver'
EVENT=BASE/'observer.json'
def run(*args,strict=True):
    r=subprocess.run([str(a) for a in args],capture_output=True,text=True,timeout=18)
    if strict and r.returncode:raise RuntimeError(r.stderr.strip()[:300] or str(args[0]))
    return r
def digest(b):return hashlib.sha256(b).hexdigest()
def atomic(p,b,mode=0o600):
    if p.is_symlink():raise RuntimeError('拒绝改动符号链接 '+str(p))
    p.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:
        f.write(b);f.flush();os.fchmod(f.fileno(),mode)
    os.replace(f.name,p)
def verify(root,manifest):
    if len(manifest)!=25 or not {AGENT,'session.mjs','model.mjs','studio.js','themes.json'}<=set(manifest):
        raise RuntimeError('清单不完整')
    for k,h in manifest.items():
        if k.startswith('/') or '..' in Path(k).parts or (root/k).is_symlink() or not (root/k).is_file() or digest((root/k).read_bytes())!=h:raise RuntimeError('校验未通过 '+k)
    run('/usr/bin/codesign','--verify','--strict',root/AGENT)
def node():
    for i in ['/opt/homebrew/bin/node','/usr/local/bin/node',shutil.which('node'),'/Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node']:
        if i and Path(i).is_file() and run(i,'-p',"Number(process.versions.node.split('.')[0])>=22",strict=False).stdout.strip()=='true':return str(Path(i).absolute())
    raise RuntimeError('需要本机 Node.js 22 或更高版本')
def info():
    result=run('/bin/launchctl','print',JOB,strict=False)
    if result.returncode!=0:
        if 'Could not find' in result.stderr:return {}
        raise RuntimeError(result.stderr.strip())
    job={}
    for line in result.stdout.splitlines():
        k,_,v=line.strip().partition(' = ')
        if k in ('pid','path','state','program') and k not in job:job[k]=v
    return job
def checked():
    if PLIST.is_symlink() or BASE.is_symlink():raise RuntimeError('安装目录或配置为符号链接')
    job=info()
    if job and (job.get('path')!=str(PLIST) or not PLIST.is_file()):raise RuntimeError('同名服务无法核实')
    if PLIST.exists():
        prev=plistlib.loads(PLIST.read_bytes());args=prev.get('ProgramArguments',[])
        if prev.get('Label')!=LABEL or not args:raise RuntimeError('同名服务由其他程序管理')
        root=Path(args[0]).parent.parent
        if root.parent!=BASE or root/AGENT!=Path(args[0]) or root.is_symlink():raise RuntimeError('无法核实服务目录')
        legacy=len(args)==1 and root.name.startswith('v2-')
        own=len(args)==4 and root.name.startswith('v3-') and args[-1]==str(EVENT) and args[2]==str(root/'session.mjs')
        if not (legacy or own):raise RuntimeError('同名服务由其他程序管理')
        if job and job.get('program')!=args[0]:raise RuntimeError('服务入口已变化')
    return job
def stop():
    if checked():run('/bin/launchctl','bootout',JOB)
    for _ in range(45):
        if not info():return
        time.sleep(.12)
    raise RuntimeError('皮肤服务仍在运行')
def start():
    run('/usr/bin/plutil','-lint',PLIST)
    run('/bin/launchctl','bootstrap',DOMAIN,PLIST)
    for i in range(65):
        a=info()
        if a.get('state')=='running':
            if len(plistlib.loads(PLIST.read_bytes())['ProgramArguments'])==1:return a
            if EVENT.is_file() and str(json.loads(EVENT.read_text()).get('agent'))==a.get('pid'):return a
        time.sleep(.12)
    raise RuntimeError('皮肤服务未就绪')
def current():
    bundle=plistlib.loads((APP/'Contents/Info.plist').read_bytes())
    if bundle['CFBundleIdentifier']!='com.openai.codex' or not (APP/'Contents/MacOS/ChatGPT').is_file():raise RuntimeError('未找到官方Codex')
    print('Codex',bundle['CFBundleShortVersionString'])
    return checked()
def update_theme_files(root,source,hashes):
    """Keep the running helper and its client untouched for asset-only V3 upgrades."""
    index='desktop.sha256.json'
    previous=json.loads((root/index).read_bytes())
    verify(root,previous)
    if previous==hashes:return True
    changed={k for k in hashes if previous.get(k)!=hashes[k]}
    order=['themes.json','model.mjs','studio.js','session.mjs']
    if set(previous)!=set(hashes) or not changed.issubset(order):return False
    paths=[name for name in order if name in changed]+[index]
    old={name:(root/name).read_bytes() for name in paths}
    archive=root.parent/'patch-backups'/digest(old[index])[:16]
    if archive.is_symlink() or archive.parent.is_symlink():raise ValueError('备份位置异常')
    for name,content in old.items():
        if not (archive/name).exists():atomic(archive/name,content)
        if (archive/name).read_bytes()!=content:raise ValueError('备份不一致')
    try:
        # All three renderer files are backwards compatible. The observer
        # reads the session entry point only on the next cold launch.
        for name in paths:atomic(root/name,(source/name).read_bytes())
        verify(root,hashes)
    except BaseException:
        for name,content in old.items():atomic(root/name,content)
        raise
    return True

def main():
    arg=argparse.ArgumentParser()
    arg.add_argument('action',choices=['install','remove','status','verify'])
    arg.add_argument('--dry-run',action='store_true')
    a=arg.parse_args()
    if a.action in ('verify','install'):
        hashes=json.loads((HERE/'desktop.sha256.json').read_text());verify(HERE,hashes)
        print('已校验 25 个运行文件，含 10 张 4K 插画。')
        if a.action=='verify':return
    job=current()
    if a.action=='status':
        print('皮肤服务',job.get('state','未启用'),'PID',job.get('pid','—'))
        if job and EVENT.is_file():print('最近状态',json.loads(EVENT.read_text())['stage'])
        session=BASE/'last-launch.json'
        if session.is_file():
            status=json.loads(session.read_text())
            print('上次启动',status.get('stage'),'载入图片',status.get('count',0),'已断开页面',status.get('detached',False))
        return
    previous=PLIST.read_bytes() if PLIST.is_file() else None
    if a.action=='install':
        nodebin=node()
        version='v3-'+digest((HERE/'desktop.sha256.json').read_bytes())[:16]
        dest=BASE/version
        if dest.is_symlink():raise ValueError('安装路径为符号链接')
        data=plistlib.dumps({'Label':LABEL,'ProgramArguments':[str(dest/AGENT),nodebin,str(dest/'session.mjs'),str(EVENT)],'RunAtLoad':True,'LimitLoadToSessionType':'Aqua','ProcessType':'Interactive','Umask':0o077,'AbandonProcessGroup':True,'KeepAlive':{'SuccessfulExit':False},'ThrottleInterval':15})
        if previous==data and job.get('state')=='running':
            verify(dest,hashes);print('当前版本已启用。');return
    if a.dry_run:print('已完成预演，未改动系统。');return

    legacy=previous and len(plistlib.loads(previous)['ProgramArguments'])==1
    if a.action=='remove':
        if legacy:raise RuntimeError('当前使用旧版，请用对应版本的恢复工具。')
        stop()
        if previous:
            atomic(BASE/'disabled-v3.plist',previous);PLIST.unlink()
        print('后台组件已停用，不会再打开Codex。保留个人设置和本地资源。');return
    if previous and not legacy and job.get('state')=='running':
        args=plistlib.loads(previous)['ProgramArguments']
        if args[1]==nodebin and update_theme_files(Path(args[0]).parent.parent,HERE,hashes):
            print('主题文件已就绪，下次冷启动生效。保留当前会话与偏好。')
            return
    BASE.mkdir(parents=True,exist_ok=True,mode=0o700)
    if not dest.exists():
        with tempfile.TemporaryDirectory(dir=BASE,prefix='.install-') as d:
            tmp=Path(d)/'runtime'
            for k in hashes:atomic(tmp/k,(HERE/k).read_bytes(),0o700 if k==AGENT else 0o600)
            atomic(tmp/'desktop.sha256.json',(HERE/'desktop.sha256.json').read_bytes())
            verify(tmp,hashes);tmp.rename(dest)
    verify(dest,hashes)
    # V2 tracked only native colour fields. Undo exactly its own remaining
    # values after the old overlay service has stopped. Preserve later edits.
    if legacy:
        atomic(BASE/'before-v3.plist',previous)
        run('/usr/bin/python3','-I','-B',HERE/'restore_v2.py','original','--check')
    if job:stop()
    try:
        atomic(PLIST,data);loaded=start()
        if legacy:run('/usr/bin/python3','-I','-B',HERE/'restore_v2.py','original')
        print('内嵌版已就绪。下次从原图标启动时自动重开一次。当前窗口保持运行。')
    except BaseException:
        if info():stop()
        if previous:
            atomic(PLIST,previous)
            if job:start()
        elif PLIST.is_file() and PLIST.read_bytes()==data:PLIST.unlink()
        raise
if __name__=='__main__':
    try:
        fd=os.open(BASE.parent,os.O_RDONLY)
        try:fcntl.flock(fd,fcntl.LOCK_EX);main()
        finally:os.close(fd)
    except (ValueError,RuntimeError,KeyError,OSError,subprocess.SubprocessError) as exc:
        print('操作未完成',exc,file=sys.stderr);sys.exit(1)
