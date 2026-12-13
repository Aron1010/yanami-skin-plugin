#!/usr/bin/env python3
"""Install or remove the user-scoped Qianwen appearance observer."""
import argparse,hashlib,json,os,plistlib,stat,subprocess,sys,tempfile,time,shutil,fcntl
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE=Path.home()/'Library/Application Support/YanamiQianwenStudio'
LABEL='local.yanami.qianwen.appearance'
DOMAIN='gui/'+str(os.getuid())
JOB=DOMAIN+'/'+LABEL
PLIST=Path.home()/'Library/LaunchAgents'/(LABEL+'.plist')
APP=Path('/Applications/Qianwen.app')
AGENT='native/YanamiQianwenObserver'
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
        if k.startswith('/') or '..' in Path(k).parts or not (root/k).is_file() or digest((root/k).read_bytes())!=h:raise RuntimeError('校验未通过 '+k)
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
        if prev.get('Label')!=LABEL or len(args)!=4 or Path(args[0]).parent.parent.parent!=BASE or Path(args[0]).name!=Path(AGENT).name or args[-1]!=str(EVENT):raise RuntimeError('同名服务由其他程序管理')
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
        if a.get('state')=='running' and EVENT.is_file() and str(json.loads(EVENT.read_text()).get('agent'))==a.get('pid'):return a
        time.sleep(.12)
    raise RuntimeError('皮肤服务未就绪')
def current():
    bundle=plistlib.loads((APP/'Contents/Info.plist').read_bytes())
    if bundle['CFBundleIdentifier']!='com.alibaba.tongyi' or not (APP/'Contents/MacOS/Qianwen').is_file():raise RuntimeError('未找到官方千问')
    print('千问',bundle['CFBundleShortVersionString'])
    return checked()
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
        return
    previous=PLIST.read_bytes() if PLIST.is_file() else None
    if a.action=='install':
        nodebin=node()
        for label in ['com.yanami-qianwen-skin.watcher','com.qianwen-skins.watcher']:
            if (PLIST.parent/(label+'.plist')).exists() or run('/bin/launchctl','print',DOMAIN+'/'+label,strict=False).returncode==0:
                raise RuntimeError('检测到其他千问皮肤服务。为避免重复重启，未安装。')
        version='v4-'+digest((HERE/'desktop.sha256.json').read_bytes())[:16]
        dest=BASE/version
        if dest.is_symlink():raise ValueError('安装路径为符号链接')
        data=plistlib.dumps({'Label':LABEL,'ProgramArguments':[str(dest/AGENT),nodebin,str(dest/'session.mjs'),str(EVENT)],'RunAtLoad':True,'LimitLoadToSessionType':'Aqua','ProcessType':'Interactive','KeepAlive':{'SuccessfulExit':False},'ThrottleInterval':15})
        if previous==data and job.get('state')=='running':
            verify(dest,hashes);print('当前版本已启用。');return
    if a.dry_run:print('已完成预演，未改动系统。');return
    if run('/usr/bin/pgrep','-x','Qianwen',strict=False).returncode==0:
        raise RuntimeError('请保存工作并正常退出千问，再进行安装或卸载。')
    if a.action=='remove':
        stop()
        if previous:
            atomic(BASE/'disabled-v4.plist',previous);PLIST.unlink()
        print('后台组件已停用，不会再打开千问。保留个人设置和本地资源。');return
    BASE.mkdir(parents=True,exist_ok=True,mode=0o700)
    if not dest.exists():
        with tempfile.TemporaryDirectory(dir=BASE,prefix='.install-') as d:
            tmp=Path(d)/'runtime'
            for k in hashes:atomic(tmp/k,(HERE/k).read_bytes(),0o700 if k==AGENT else 0o600)
            verify(tmp,hashes);tmp.rename(dest)
    verify(dest,hashes)
    if job:stop()
    try:
        atomic(PLIST,data);loaded=start()
        print('已启用千问原图标换肤，服务 PID',loaded['pid'])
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
