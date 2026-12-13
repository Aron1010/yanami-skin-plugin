<p align="center"><a href="README.md" lang="zh-CN">简体中文</a>　·　<strong>English</strong></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/yanami-night.jpg">
  <img src="docs/images/yanami-day.jpg" width="100%" alt="Yanami Studio · 10 illustrated 4K themes featuring Anna Yanami">
</picture>

<p align="center">
  <strong>10 illustrated 4K themes featuring Anna Yanami</strong><br>
  Change the wallpaper, sidebar, composer and chat bubbles together in DeepSeek Harness, Qianwen and Codex.
</p>

| macOS app | Download | Tested app version | Guide |
| :--- | :--- | :--- | :--- |
| **[DeepSeek Harness](deepseek/README.md)** | [4.3.0 · ZIP](https://github.com/Aron1010/yanami-skin-plugin/releases/download/deepseek-v4.3.0/Yanami-Studio-DeepSeek-macOS-4.3.0.zip) | `0.3.0-rc.1` | [Setup](#deepseek-harness) · [SHA-256](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/deepseek-v4.3.0) |
| **[Qianwen](qianwen/README.md)** | [4.0.0 · ZIP](https://github.com/Aron1010/yanami-skin-plugin/releases/download/qianwen-v4.0.0/Yanami-Studio-Qianwen-macOS-4.0.0.zip) | `5.4.2.326` | [Setup](#qianwen) · [SHA-256](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/qianwen-v4.0.0) |
| **[Codex](codex/README.md)** | [3.0.2 · ZIP](https://github.com/Aron1010/yanami-skin-plugin/releases/download/codex-v3.0.2/Yanami-Studio-Codex-macOS-3.0.2.zip) | `26.1209.22210` | [Setup](#codex) · [SHA-256](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/codex-v3.0.2) |

Unzip the package and open `preview.html` to try the themes offline. Save favorites, drag the artwork into place or switch themes on a schedule or with macOS appearance. Click or press Esc to skip the **four-second intro**.

> [!IMPORTANT]
> All three editions require Python 3. Qianwen and Codex also need Apple silicon and Node.js 22 or later. Launch them from their usual icons. On each cold start, a local helper relaunches the app once and loads the theme through a debugging pipe with read and write access to the page. Switching themes takes effect immediately. DeepSeek uses an in-app plugin.

## DeepSeek Harness

**Midnight Diner** keeps the composer to the left of the warm lamplight. These in-app screenshots also show the Brass Detective intro and the two-column gallery.

![DeepSeek Harness home screen with the Midnight Diner theme](deepseek/实拍/01-深夜家庭餐厅.png)

<p align="center">
  <a href="deepseek/实拍/07-黄铜侦探开场.png"><img src="deepseek/实拍/07-黄铜侦探开场.png" width="49%" alt="Brass Detective intro"></a>
  <a href="deepseek/实拍/02-主题画廊.png"><img src="deepseek/实拍/02-主题画廊.png" width="49%" alt="DeepSeek theme gallery"></a>
</p>

1. Launch DeepSeek Harness once, then quit with ⌘Q. Open `打开主题管理器.command` and choose **安装** (Install) or **升级** (Upgrade).
2. Reopen the app and go to **更多 → 设置 → 主题皮肤** (More → Settings → Themes). To uninstall, quit the app and choose **还原** (Restore) in the same installer.

[Full guide in Chinese](deepseek/README.md) · [Layout controls](deepseek/实拍/03-画面调节.png) · [Scheduling](deepseek/实拍/04-自动切换.png)

## Qianwen

**Bauhaus** pairs primary colors with a black frame. This offline preview shows Quick mode, the gallery and separate wallpaper opacity controls for the home screen and conversations.

![Qianwen Quick mode with the Bauhaus theme](docs/images/qianwen-home.jpg)

<p align="center">
  <a href="docs/images/qianwen-gallery.jpg"><img src="docs/images/qianwen-gallery.jpg" width="49%" alt="Qianwen gallery"></a>
  <a href="docs/images/qianwen-adjust.jpg"><img src="docs/images/qianwen-adjust.jpg" width="49%" alt="Qianwen layout controls"></a>
</p>

1. Make sure Qianwen is in Applications. Quit with ⌘Q, run `安装千问原图标皮肤.command`, then open Qianwen from its usual icon.
2. Click **主题皮肤** (Themes) at the bottom of the sidebar or press ⌥⇧S. Both Quick and Qianwen Go! support themes. To disable the helper, quit Qianwen and run `停用千问原图标皮肤.command`.

[Full guide in Chinese](qianwen/README.md) · [Intro preview](qianwen/预览/包豪斯构成开场.jpg) · [Intro settings](qianwen/预览/开场设置.jpg)

## Codex

**After the Rain** brings the umbrella and city lights into view on a new chat. The wallpaper fades behind messages and code as the conversation begins. These screenshots use offline examples.

![Codex new chat with the After the Rain theme](codex/预览/逐套/05-雨后放学-首页.jpg)

<p align="center">
  <a href="codex/预览/逐套/05-雨后放学-对话.jpg"><img src="codex/预览/逐套/05-雨后放学-对话.jpg" width="49%" alt="Conversation and code sample in After the Rain"></a>
  <a href="codex/预览/逐套/12-大正红叶-对话.jpg"><img src="codex/预览/逐套/12-大正红叶-对话.jpg" width="49%" alt="Autumn Maples light conversation view"></a>
</p>

1. The supported app path is `/Applications/ChatGPT.app`. Run `安装内嵌版.command`, save your work, quit Codex with ⌘Q and reopen it.
2. Click your account in the lower left and choose **主题管理器** (Theme Manager) below Personalization, or press ⌥⇧S. Run `停用内嵌版.command` to restore the original look on the next launch.

[Full guide in Chinese](codex/README.md) · [Account menu](codex/预览/账号菜单.jpg) · [Gallery](codex/预览/主题画廊.jpg)

## All ten themes

Light themes are on the first row and dark themes on the second. Select an illustration to see the matching Codex home screen.

<p align="center">
  <a href="codex/预览/逐套/11-祇园风铃-首页.jpg"><img src="codex/assets/thumbs/11-gion-yukata-furin.jpg" width="19%" alt="Gion Wind Chimes" title="Gion Wind Chimes"></a>
  <a href="codex/预览/逐套/39-海岛草帽-首页.jpg"><img src="codex/assets/thumbs/39-tropical-straw-hat.jpg" width="19%" alt="Summer Straw Hat" title="Summer Straw Hat"></a>
  <a href="codex/预览/逐套/42-包豪斯构成-首页.jpg"><img src="codex/assets/thumbs/42-bauhaus-geometric.jpg" width="19%" alt="Bauhaus" title="Bauhaus"></a>
  <a href="codex/预览/逐套/45-彩铅手账-首页.jpg"><img src="codex/assets/thumbs/45-colored-pencil-journal.jpg" width="19%" alt="Pencil Journal" title="Pencil Journal"></a>
  <a href="codex/预览/逐套/12-大正红叶-首页.jpg"><img src="codex/assets/thumbs/12-taisho-roman-hakama.jpg" width="19%" alt="Autumn Maples" title="Autumn Maples"></a>
</p>

<p align="center">
  <a href="codex/预览/逐套/06-深夜家庭餐厅-首页.jpg"><img src="codex/assets/thumbs/06-midnight-famires-blazer.jpg" width="19%" alt="Midnight Diner" title="Midnight Diner"></a>
  <a href="codex/预览/逐套/35-黄铜侦探-首页.jpg"><img src="codex/assets/thumbs/35-british-detective.jpg" width="19%" alt="Brass Detective" title="Brass Detective"></a>
  <a href="codex/预览/逐套/40-深夜追番-首页.jpg"><img src="codex/assets/thumbs/40-cozy-pajama-eyemask.jpg" width="19%" alt="Late-Night Anime" title="Late-Night Anime"></a>
  <a href="codex/预览/逐套/05-雨后放学-首页.jpg"><img src="codex/assets/thumbs/05-rainy-trench-coat.jpg" width="19%" alt="After the Rain" title="After the Rain"></a>
  <a href="codex/预览/逐套/19-黑胶海岸-首页.jpg"><img src="codex/assets/thumbs/19-citypop-vinyl-coast.jpg" width="19%" alt="Vinyl Coast" title="Vinyl Coast"></a>
</p>

[Compare all home screens](codex/预览/十套首页对照.jpg) · [Compare all conversations](codex/预览/十套对话对照.jpg)

---

Each edition installs independently. Keep the extracted folder for removal. The two `.command` files at the repository root are only for [DeepSeek 1.0.0](https://github.com/Aron1010/yanami-skin-plugin/blob/v1.0.0/README.md).

[All releases](https://github.com/Aron1010/yanami-skin-plugin/releases) · [Report an issue](https://github.com/Aron1010/yanami-skin-plugin/issues) · [简体中文](README.md)
