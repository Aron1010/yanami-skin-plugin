#!/usr/bin/env python3
"""Small macOS frontend. Reuse the CLI and its on-disk ownership checks."""
from pathlib import Path
import subprocess
import sys

ROOT=Path(__file__).resolve().parent
TITLE='Yanami Studio 4.3  ·  DeepSeek Harness'
DIALOG='''
on run argv
  set labels to items 3 thru -1 of argv
  set dialogOptions to display dialog (item 2 of argv) with title (item 1 of argv) buttons labels default button (last item of labels) with icon note
  return button returned of dialogOptions
end run
'''

def prompt(text, *labels):
    result=subprocess.run(['/usr/bin/osascript','-e',DIALOG,TITLE,text,*labels],capture_output=True,text=True)
    if result.returncode:
        if '-128' in result.stderr:
            return None
        raise RuntimeError(result.stderr.strip())
    return result.stdout.strip()


def command(*args):
    result=subprocess.run([sys.executable,'-B',str(ROOT/'manage.py'),*args],text=True,capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or '操作未完成，请检查安装包与桌面应用。')
    return result.stdout.strip()


def main():
    try:
        status = command('status')
        installed=status.startswith('已安装')
        action='检查安装' if installed else ('升级' if '正在使用旧版' in status else '安装')
        choices=['退出','还原',action] if installed else ['退出','预览主题',action]
        result=prompt(status+'\n\n10 套主题  ·  4K 原画\n仅管理当前用户的 DeepSeek Harness 配置。'+
                      ('\n还原将回到安装 4.3 之前的版本。' if installed else '\n安装前请保存工作并正常退出 DeepSeek Harness。'),*choices)
        if result=='预览主题':
            subprocess.run(['/usr/bin/open',str(ROOT/'preview.html')],check=True)
        elif result=='还原':
            command('restore','--dry-run')
            if prompt('将移除本版插件并恢复安装前的配置。\n本版调节记录会随之移除。请先正常退出 DeepSeek Harness。','取消','确认还原')=='确认还原':
                prompt(command('restore'),'完成')
        elif result=='检查安装':
            prompt(command('doctor')+'\n\n换肤位置在左下角「更多」→「设置」→「主题皮肤」。','完成')
        elif result in ('升级','安装'):
            info=command('install','--dry-run')
            if prompt(info+'\n\n继续后自动备份原配置，已有主题选择将保留。','取消','继续')!='继续':
                return 0
            command('install')
            prompt('安装完成。重新打开 DeepSeek Harness 后，在左下角「更多」→「设置」→「主题皮肤」选择一套。','完成')
    except (OSError,RuntimeError,subprocess.SubprocessError) as error:
        print(error,file=sys.stderr)
        prompt(str(error)[:700]+'\n\n可运行 manage.py doctor 检查当前状态。','关闭')
        return 1
    return 0


if __name__=='__main__':
    sys.exit(main())
