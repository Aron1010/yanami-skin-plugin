# 八奈见主题 4.0.0 · 千问 Mac 原图标版

**安装后直接点千问原来的图标。** 无需先打开其他程序。千问完全退出后首次启动，会正常退出并自动重新打开一次。主窗口准备好后，播放默认 4 秒的八奈见人物开场，接着进入当前主题。应用加载和重开的时间另计。千问已经打开时，再点图标只会唤起窗口。

## 日常使用

- 从左侧栏底部点「主题皮肤」，或按 ⌥⇧S。支持「快速」和「千问 Go!」。
- 「主题画廊」有十套 4K 主题。点击卡片切换，点爱心收藏。选择「恢复原版」可以恢复原生外观，后台换肤组件仍会运行。
- 「画面调节」可以拖动构图，调节缩放、模糊、输入框位置和不透明度。窗口较窄时输入区自动靠下。专注模式隐藏插画。
- 「自动切换」支持按时间和系统外观切换。「开场动画」可重播、关闭或调整时长。默认人物先眨眼，再歪头微笑。点击、按 Esc 或开始输入可跳过。
- 进入已有对话、提前操作、恢复原版、开启专注模式或系统「减少动态效果」、页面准备超时等情况下可能跳过开场。

## 安装、检查与停用

需要 Apple 芯片 Mac、Python 3 和 Node.js 22 或更高版本。千问需安装在「应用程序」中，测试版本为 5.4.2.326。

1. 在 [千问 4.0.0 发布页](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/qianwen-v4.0.0) 下载 `Yanami-Studio-Qianwen-macOS-4.0.0.zip`，完整解压。
2. 保存工作，按 ⌘Q 退出千问。双击「安装千问原图标皮肤.command」，为当前 macOS 用户注册后台组件。
3. 点原来的千问图标打开，等待自动重开一次，再从左侧栏底部进入「主题皮肤」。安装后可断开移动硬盘。

后台组件通过本机调试管道加载样式，管道具备读写页面的能力。详见下方「运行方式」。

要停用自动重开和换肤，正常退出千问，再运行「停用千问原图标皮肤.command」。停用会注销用户后台组件，保留偏好和本地资源，下次从官方图标启动即为原版。不需要将千问拖出应用程序目录。工具采用本地签名，未做 Apple 公证。

后台组件通过 macOS 启动通知识别官方千问，仅尝试接手刚启动的进程。它不会主动打开千问，也不会关闭已经打开一段时间的窗口。若千问拒绝退出、退出等待超时或短时间内反复启动，则取消本次换肤。开机自动打开、外部链接跳转和更新后重开也可能产生启动通知。若从外部链接启动，目标页面可能需要再次打开。

## 运行方式

启动方案参考 [NanmiCoder 的 macOS 处理流程](https://github.com/NanmiCoder/qwen-skin-plugin/blob/086731b6992a419cd3bc090ab0e53bc4a00e46e4/scripts/cdp-daemon.mjs#L2468-L2475)。本项目保留八奈见画廊与动画，使用系统应用启动通知、进程间匿名管道和页面隔离环境。素材加载完成后断开聊天页的调试连接，不需要浏览器开发者模式或 TCP 调试端口。已打开的窗口如果整页刷新后外观消失，可以在保存工作后正常退出并再次打开千问。

- 后台组件注册名为 `local.yanami.qianwen.appearance`。当前用户的文件在 `~/Library/Application Support/YanamiQianwenStudio/`。最近一次运行状态仅记录进程、主题、时长和加载状态等参数。
- 沿用 3.0 的设置键 `yanami.qianwen.studio.v3`，与现有千问站点的本机存储保持一致。清除站点数据可能重置偏好。
- 未修改千问程序包。不要同时开启其他千问皮肤守护。程序和支持文件独立于 DeepSeek 版本。

## 开发与检查

```sh
python3 -B manage.py verify
python3 -B manage.py status
python3 -B manage.py install --dry-run
python3 -B manage.py remove --dry-run
node tests/state.cjs
node tests/opening.cjs
node tests/official.cjs
node tests/ui.cjs
```

修改原生代码后执行以下命令，界面测试另需本机 Chrome 和 Playwright。

```sh
clang -O2 -Wall -Wextra -Werror -mmacosx-version-min=13.0 -fobjc-arc -framework AppKit native/Observer.m -o native/YanamiQianwenObserver
node build.mjs
```

解压后打开 `preview.html` 可用本地缩略图和示例聊天离线体验。[测试记录](TESTS.md) 列出了实测范围。
