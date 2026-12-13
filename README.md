# 八奈见杏菜 · macOS 桌面皮肤

选择你使用的桌面应用，下载对应发布页中以 `Yanami-Studio-` 开头的 ZIP 安装包，完整解压后按说明安装。三个版本可以分别安装和停用。

| 应用 | 下载与校验 | 使用说明 | 效果预览 |
| --- | --- | --- | --- |
| DeepSeek Harness | [4.3.0](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/deepseek-v4.3.0) | [安装、升级与还原](deepseek/README.md) | [主题画廊](deepseek/实拍/02-主题画廊.png) |
| 千问 | [4.0.0](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/qianwen-v4.0.0) | [安装、切换与停用](qianwen/README.md) | [主题画廊](qianwen/预览/主题画廊.jpg) |
| Codex | [3.0.2](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/codex-v3.0.2) | [安装、切换与停用](codex/README.md) | [十套对话页](codex/预览/十套对话对照.jpg) |

- **DeepSeek Harness** 使用应用内插件。退出应用后运行 `deepseek/` 中的「打开主题管理器.command」，安装后前往「更多 → 设置 → 主题皮肤」。
- **千问和 Codex** 适用于 Apple 芯片 Mac。启用后点原图标启动，每次冷启动会自动重开一次，通过具备页面读写能力的本机调试管道加载样式。按 ⌥⇧S 可打开主题管理器，切换主题无需重启。

> 仓库根目录的「安装桌面皮肤.command」和「还原桌面皮肤.command」仅适用于 DeepSeek 旧版 1.0.0。新版请使用上表中的安装包。

<details>
<summary>DeepSeek Harness 1.0.0 历史版本说明与实拍</summary>

## DeepSeek Harness 桌面皮肤 1.0.0

为 macOS 版 **DeepSeek Harness** 打造的原生 Cordis 外观插件：内置独立 **「设置 → 主题皮肤」** 双列可视化画廊，包含 **10 套八奈见杏菜 4K 定制主题**（5 暗、5 浅）与 **1 个 DeepSeek 宿主原版** 一键切回入口。

每套皮肤均采用 `3840 × 2160` 4K 精修原画，并拥有独立设计的侧栏纹样、边框工艺、微缩输入框预览、消息气泡、思考区与代码卡片，且全部通过 WCAG AA+ / AAA 对比度校验。首次安装默认启用 **1 深夜家庭餐厅**。

---

## 效果实拍

### 独立「主题皮肤」设置画廊（浅色 / 暗色 / 分屏单列）

![设置页皮肤画廊实拍](设置页皮肤画廊实拍.jpg)

<details>
<summary>展开查看：暗色通栏原版入口 & 分屏窄窗单列响应实拍</summary>

![暗色原版通栏](实拍/暗色原版通栏.jpg)

![分屏单列](实拍/窄窗单列.jpg)

</details>

### 十套桌面实拍 & 同一段对话三套样式对照

![十套桌面实拍](十套桌面实拍.jpg)

![聊天界面对照](聊天界面对照.jpg)

---

## 安装与切换（macOS）

1. 先在本机至少启动一次 **DeepSeek Harness**，让应用初始化桌面配置目录。
2. 前往本仓库 [Releases](https://github.com/Aron1010/yanami-skin-plugin/releases/tag/v1.0.0) 下载 `v1.0.0` 发布包并解压（或直接 `git clone` 本仓库）。
3. 双击 **`安装桌面皮肤.command`**，等待终端提示安装完成并按回车关闭。
4. 按 `⌘Q` 完全退出并重新打开 DeepSeek Harness。
5. 点击左下角 **更多 → 设置 → 主题皮肤**，点击任意皮肤卡片即可无刷新即时切换；点击底部通栏 **11 DeepSeek 原版** 可随时切回官方原生外观（沿用「通用设置 → 外观」的浅色/深色/跟随系统）。

> **安全与无损还原**：安装器不修改 `DeepSeek Harness.app` 二进制，而是通过原生 Cordis 插件槽位加载，并在桌面配置目录的 `.yanami-blue-v1.0.0/` 中保存带 SHA-256 校验的原始配置备份与完整资源副本（安装后可删除解压目录）。随时双击 **`还原桌面皮肤.command`** 并重开应用，即可无损恢复安装前的配置，同时保留你安装后新增的其他独立设置项。

---

## 十套定制主题一览

| 编号 | 主题 | 明暗 | 输入框与界面工艺细节 |
| --- | --- | --- | --- |
| 1 | **深夜家庭餐厅** | 暗色 | 深蓝卡座、黄铜双线菜单框、奶油色标题（默认主打） |
| 2 | **包豪斯构成** | 浅色 | `2px` 粗黑直角框、蓝色硬偏移投影、红黄蓝几何色条、柠檬黄气泡 |
| 3 | **黄铜侦探** | 暗色 | 斗篷格纹、卷宗内压线、黄铜铆钉、虚线代码卡片 |
| 4 | **祇园风铃** | 浅色 | 薄荷水彩、悬挂短册、牵牛花蓝点线，日间护眼 |
| 5 | **黑胶海岸** | 暗色 | City-Pop 暮紫、黑胶同心唱片纹、珊瑚与水蓝三色封套边 |
| 6 | **深夜追番** | 暗色 | 紫灰法兰绒睡衣格纹、软垫圆角、暖色枕头虚线绗缝 |
| 7 | **彩铅手账** | 浅色 | 方格手账横线、不规则纸角、红页边与斜纹纸胶带 |
| 8 | **雨后放学** | 暗色 | 雾蓝斜雨侧栏、对角微透玻璃边、冷暖霓虹底线 |
| 9 | **大正红叶** | 浅色 | 赭木双框、靛蓝矢羽织带、红棕错位投影 |
| 10 | **海岛草帽** | 浅色 | 交错草编纹理、海玻璃圆角、浪花底边 |
| 11 | **DeepSeek 原版** | 随系统 | 底部通栏一键切回宿主原生首页、侧栏与输入框 |

首页输入框会按每张原画的人物站位自动停靠在左/右/左下角避开脸部；进入对话后背景自动淡隐，正文、思考区与代码卡片保持高对比度清晰阅读。

---

## 命令行管理与重新构建

在项目目录下也可以通过终端操作：

```sh
python3 manage.py list               # 查看全部 10 套主题
python3 manage.py verify             # 校验 27 个插件文件 SHA-256
python3 manage.py install --dry-run  # 安全预演安装（不改动任何文件）
python3 manage.py install            # 安装 / 升级（保留当前已选皮肤）
python3 manage.py status             # 查看当前安装状态与激活主题
python3 manage.py restore --dry-run  # 预演无损还原
python3 manage.py restore            # 还原至安装前配置
```

- 默认配置目录为 `~/.dsh/profiles/desktop`（若设置环境变量 `DSH_HOME`，则使用 `$DSH_HOME/profiles/desktop`）；支持附加 `--profile-dir /绝对路径` 测试隔离配置。
- 如需修改配色或样式，编辑 `design-tokens.json` / `templates/` 后在 macOS（Node.js 22+）运行 `node build.mjs`，脚本会自动校验 4K 母图哈希、调用系统 `sips` 生成 `720 × 405` 卡片缩略图并刷新 `plugin.sha256.json`。

---

## 兼容性与验证

- 已在 macOS **DeepSeek Harness 0.2.2-rc.5** 独立隔离配置中实测：覆盖 2×5 双列画廊、底部通栏原版卡、浅色/暗色选中态高对比度、分屏窄窗单列响应式、键盘无障碍切换、重启持久化记忆以及无损回滚校验。

</details>
