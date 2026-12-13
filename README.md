<p align="center"><strong>简体中文</strong>　·　<a href="README.en.md" lang="en">English</a></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/yanami-night.jpg">
  <img src="docs/images/yanami-day.jpg" width="100%" alt="Yanami Studio · 八奈见杏菜的 10 套 4K 桌面主题">
</picture>

<p align="center">
  <strong>八奈见杏菜的 10 套 4K 桌面主题</strong><br>
  给 DeepSeek Harness、千问和 Codex 换上新背景。侧栏、输入框和消息气泡一起变色。
</p>

| macOS 客户端 | 下载安装包 | 已测试版本 | 使用说明 |
| :--- | :--- | :--- | :--- |
| **[DeepSeek Harness](deepseek/README.md)** | [4.3.0 · ZIP](https://github.com/Aron1010/yanami-skin-plugin/releases/download/deepseek-v4.3.0/Yanami-Studio-DeepSeek-macOS-4.3.0.zip) | `0.3.0-rc.1` | [安装与还原](#deepseek-harness) · [SHA-256](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/deepseek-v4.3.0) |
| **[千问](qianwen/README.md)** | [4.0.0 · ZIP](https://github.com/Aron1010/yanami-skin-plugin/releases/download/qianwen-v4.0.0/Yanami-Studio-Qianwen-macOS-4.0.0.zip) | `5.4.2.326` | [安装与还原](#千问) · [SHA-256](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/qianwen-v4.0.0) |
| **[Codex](codex/README.md)** | [3.0.2 · ZIP](https://github.com/Aron1010/yanami-skin-plugin/releases/download/codex-v3.0.2/Yanami-Studio-Codex-macOS-3.0.2.zip) | `26.1209.22210` | [安装与还原](#codex) · [SHA-256](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/codex-v3.0.2) |

解压后，先打开 `preview.html` 就能离线试用。喜欢哪一套，可以收藏、拖动调整人物位置，或让主题按时段、系统明暗自动切换。默认的 **4 秒开场** 可以点击或按 Esc 跳过。

> [!IMPORTANT]
> 三个版本都需要 Python 3。千问和 Codex 还需要 Apple 芯片 Mac 和 Node.js 22 或更高版本。两者安装后仍用原图标，每次冷启动会自动重开一次，通过可读写页面的本机调试管道加载主题。切换主题无需重启。DeepSeek 使用应用内插件。

## DeepSeek Harness

**深夜家庭餐厅**　暖色灯光照在右侧，输入框留在左边。下方是应用实拍，另两张展示「黄铜侦探」开场和双列画廊。

![DeepSeek Harness 实拍 · 深夜家庭餐厅首页](deepseek/实拍/01-深夜家庭餐厅.png)

<p align="center">
  <a href="deepseek/实拍/07-黄铜侦探开场.png"><img src="deepseek/实拍/07-黄铜侦探开场.png" width="49%" alt="黄铜侦探开场"></a>
  <a href="deepseek/实拍/02-主题画廊.png"><img src="deepseek/实拍/02-主题画廊.png" width="49%" alt="DeepSeek 双列画廊"></a>
</p>

1. 先启动一次 DeepSeek Harness，再按 ⌘Q 退出。双击 `打开主题管理器.command`，选择「安装」或「升级」。
2. 重新打开应用，前往 **更多 → 设置 → 主题皮肤**。想卸载时，退出应用，再从同一管理器选择「还原」。

[完整说明](deepseek/README.md) · [画面调节](deepseek/实拍/03-画面调节.png) · [自动切换](deepseek/实拍/04-自动切换.png)

## 千问

**包豪斯构成**　红黄蓝几何图形配上黑色线框。下图用「快速」模式离线预览，右下方的面板可分别调整首页和对话的背景浓度。

![千问快速模式 · 包豪斯构成离线预览](docs/images/qianwen-home.jpg)

<p align="center">
  <a href="docs/images/qianwen-gallery.jpg"><img src="docs/images/qianwen-gallery.jpg" width="49%" alt="千问主题画廊"></a>
  <a href="docs/images/qianwen-adjust.jpg"><img src="docs/images/qianwen-adjust.jpg" width="49%" alt="千问画面调节"></a>
</p>

1. 确认千问在「应用程序」文件夹中。按 ⌘Q 退出千问，双击 `安装千问原图标皮肤.command`，再从原图标启动。
2. 点击左侧栏底部的 **主题皮肤**，或按 ⌥⇧S。「快速」和「千问 Go!」都可以换肤。要停用，退出千问后运行 `停用千问原图标皮肤.command`。

[完整说明](qianwen/README.md) · [开场预览](qianwen/预览/包豪斯构成开场.jpg) · [开场设置](qianwen/预览/开场设置.jpg)

## Codex

**雨后放学**　新聊天时可以看到伞沿和街灯。进入对话后，背景会变淡，给正文和代码留出空间。下图来自离线示例。

![Codex 雨后放学 · 新聊天页](codex/预览/逐套/05-雨后放学-首页.jpg)

<p align="center">
  <a href="codex/预览/逐套/05-雨后放学-对话.jpg"><img src="codex/预览/逐套/05-雨后放学-对话.jpg" width="49%" alt="雨后放学对话页和代码块"></a>
  <a href="codex/预览/逐套/12-大正红叶-对话.jpg"><img src="codex/预览/逐套/12-大正红叶-对话.jpg" width="49%" alt="大正红叶浅色对话页"></a>
</p>

1. 适配的应用路径为 `/Applications/ChatGPT.app`。双击 `安装内嵌版.command`，保存工作，按 ⌘Q 退出 Codex 后重新打开。
2. 点击左下角账号，在「个性化」下方打开 **主题管理器**，或按 ⌥⇧S。运行 `停用内嵌版.command` 后，下次启动恢复原版。

[完整说明](codex/README.md) · [账号菜单](codex/预览/账号菜单.jpg) · [主题画廊](codex/预览/主题画廊.jpg)

## 十套主题

第一排是浅色，第二排是深色。点击插画查看对应的 Codex 首页。

<p align="center">
  <a href="codex/预览/逐套/11-祇园风铃-首页.jpg"><img src="codex/assets/thumbs/11-gion-yukata-furin.jpg" width="19%" alt="祇园风铃" title="祇园风铃"></a>
  <a href="codex/预览/逐套/39-海岛草帽-首页.jpg"><img src="codex/assets/thumbs/39-tropical-straw-hat.jpg" width="19%" alt="海岛草帽" title="海岛草帽"></a>
  <a href="codex/预览/逐套/42-包豪斯构成-首页.jpg"><img src="codex/assets/thumbs/42-bauhaus-geometric.jpg" width="19%" alt="包豪斯构成" title="包豪斯构成"></a>
  <a href="codex/预览/逐套/45-彩铅手账-首页.jpg"><img src="codex/assets/thumbs/45-colored-pencil-journal.jpg" width="19%" alt="彩铅手账" title="彩铅手账"></a>
  <a href="codex/预览/逐套/12-大正红叶-首页.jpg"><img src="codex/assets/thumbs/12-taisho-roman-hakama.jpg" width="19%" alt="大正红叶" title="大正红叶"></a>
</p>

<p align="center">
  <a href="codex/预览/逐套/06-深夜家庭餐厅-首页.jpg"><img src="codex/assets/thumbs/06-midnight-famires-blazer.jpg" width="19%" alt="深夜家庭餐厅" title="深夜家庭餐厅"></a>
  <a href="codex/预览/逐套/35-黄铜侦探-首页.jpg"><img src="codex/assets/thumbs/35-british-detective.jpg" width="19%" alt="黄铜侦探" title="黄铜侦探"></a>
  <a href="codex/预览/逐套/40-深夜追番-首页.jpg"><img src="codex/assets/thumbs/40-cozy-pajama-eyemask.jpg" width="19%" alt="深夜追番" title="深夜追番"></a>
  <a href="codex/预览/逐套/05-雨后放学-首页.jpg"><img src="codex/assets/thumbs/05-rainy-trench-coat.jpg" width="19%" alt="雨后放学" title="雨后放学"></a>
  <a href="codex/预览/逐套/19-黑胶海岸-首页.jpg"><img src="codex/assets/thumbs/19-citypop-vinyl-coast.jpg" width="19%" alt="黑胶海岸" title="黑胶海岸"></a>
</p>

[对比十套首页](codex/预览/十套首页对照.jpg) · [对比十套对话页](codex/预览/十套对话对照.jpg)

---

三个版本可以独立安装和停用。请保留解压目录以便还原。仓库根目录的两个 `.command` 仅适用于 [DeepSeek 1.0.0 旧版](https://github.com/Aron1010/yanami-skin-plugin/blob/v1.0.0/README.md)。

[全部版本](https://github.com/Aron1010/yanami-skin-plugin/releases) · [反馈问题](https://github.com/Aron1010/yanami-skin-plugin/issues) · [English](README.en.md)
