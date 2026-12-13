#!/bin/zsh
cd -- "${0:A:h}" || exit 1
print -r -- '请先保存工作，按 ⌘Q 正常退出千问。'
print -r -- '将为当前用户启用千问皮肤。完全退出后打开千问会自动重开一次。'
read -r 'ys_choice?输入 y 继续，直接按回车取消。 ' || exit 1
[[ "$ys_choice" == [Yy] ]] || exit 0
/usr/bin/python3 -B ./manage.py install
ys_result=$?
read -r 'ys_done?按回车关闭窗口。'
exit $ys_result
