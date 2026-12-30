# 纸间 · 轻小说文库

> 把轻小说文库，重新排成一本书。

给 [轻小说文库（wenku8.net）](https://www.wenku8.net/index.php) 做的一套 Chrome / Edge 扩展：**全站界面重写 + 深色模式 + 沉浸式阅读器 + 本地阅读足迹 + 现代 3D 书架 + 全站 3D 封面悬停 + 随机探索 + 主题切换动效与试验性圆环指针 + 页内设置面板**。不改站点后端、不搬运内容，只是一个安静、克制的界面层。

GitHub 仓库：<https://github.com/ShinyamaNatsu/wenku8-beautifier>

![阅读器](docs/preview/reader.png)

| 书籍详情 | 小说目录 |
| --- | --- |
| ![书籍详情](docs/preview/book.png) | ![小说目录](docs/preview/toc.png) |
| 阅读设置 | 弹窗 |
| ![阅读设置](docs/preview/reader-panel.png) | ![弹窗](docs/preview/popup.png) |

![左右分页阅读](docs/preview/reader-paged.png)

![首页阅读足迹](docs/preview/activity.png)

> 首页阅读足迹（样例数据）：每次打开章节在本机记 1 次，热力图按天着色，下方按月与作品统计频次。

![我的书架](docs/preview/shelf.png)

> 我的书架（样例数据）：现代金属 / 玻璃书架；悬停书脊在书位附近展开预览，点击固定；顶部「外观」可统一自定义书脊颜色与高度。

## 它解决什么

原站是十几年前的表格式页面：信息拥挤、广告抢眼、没有深色模式，长篇正文的排版也不适合久读。纸间把页面结构和视觉体系整个重排，重点是十件事：

- **界面**：暖纸 / 墨色 / 潮汐绿的编辑设计体系，衬线标题 + 克制留白，去掉原站导航、横幅广告与统计脚本；首页、书库、榜单、Tags、书评、书籍详情、目录、阅读器统一设计语言。超链接不使用下划线，悬停时以圆角按钮态呈现；作者、目录侧栏等行动链接直接做成按钮。导航栏带指针追光、悬停胶囊高亮、品牌微动效与搜索面板下拉动效。
- **深色模式**：跟随系统 / 浅色 / 深色三档，全站即时切换，不刷新页面；主题切换时从点击位置扩散青金波环，并临时关闭整页颜色 transition，只保留轻量罩层，避免几百个元素同时重排造成的卡顿；阅读器另有纸白、暖黄、护眼、夜间四种纸张主题。
- **鼠标光圆（试验）**：开启后用无光晕的随动圆环替代系统鼠标——移动时圆环缩小并提亮；悬停按钮 / 链接 / 下拉等控件时有磁吸过程，最终贴合目标的尺寸与圆角；离开时先保留短暂吸附，再缓慢回拉；两个相邻按钮之间会直接平滑过渡。顶栏设置与工具栏弹窗里都有独立开关，关闭后立即移除圆环动效并恢复系统鼠标。
- **页内设置**：顶栏深浅模式切换右侧新增滑杆按钮，打开「纸间设置」面板；可调界面主题、鼠标光圆、全站美化、阅读器字号 / 行高 / 字体。设置即时保存，更新检查等仍可在工具栏弹窗查看。
- **阅读器**：真正为长文阅读做的版面——可调字号、行高、字距、字重、版心宽度、段落间距、字体（宋体 / 黑体 / 楷体）、首行缩进与缩进量、两端对齐；支持滚动阅读与左右分页，分页可切滑动 / 淡入 / 无动画；自适应工具栏（可关闭自动隐藏）、进度条、`← →` 翻页、插图灯箱。章节阅读位置、百分比与翻页页码都保存在本机，刷新或下次打开会回到上次位置；目录和书页会显示逐章已读百分比。
- **本地阅读足迹**：每次打开章节在本机记 1 次；首页用全年热力图（可切换年份）、按月 / 作品统计的频次和「最近打开」记录展示。颜色深浅代表当天打开章节的次数，数据只存在当前浏览器，不上传、不同步。
- **现代 3D 书架**：我的书架页改成磨砂玻璃 / 金属书架与 3D 书脊，书脊默认统一颜色和高度，顶部「外观」可自定义颜色与高度并记住选择。悬停书脊会在当前书位附近展开六面真 3D 书本与资料；点击固定后，滑到别的书不会改变展示内容。再点固定中的书或“继续阅读”即可进入阅读；保留分组切换、整理模式、批量移动与移出、方向键与触屏操作。
- **全站 3D 封面**：首页卡片、书库、书籍详情、随机推荐以及旧搜索结果页里的封面，鼠标悬停时都会跟手做透视倾斜与轻微抬升；旧搜索结果的固定高度条目也一并修好，文字不再上下重叠。
- **随机探索**：首页底部新增随机推荐瀑布流，按随机书库页取书、去重后铺成多列；滑到底部自动加载下一批，支持持续向下探索。
- **清爽**：用 declarativeNetRequest 在网络层拦掉站点广告脚本、百度统计、Clarity 与广告跳转域名，同时在 DOM 层移除广告位。

扩展本身零运行时依赖、不收集数据、不需要构建即可加载。

## 安装

要求 **Chrome / Edge 111+**（浏览器官方版即可，无需 Chrome for Testing）。

1. 打开 `chrome://extensions`（Edge 为 `edge://extensions`）。
2. 打开右上角「开发者模式」。
3. 点「加载已解压的扩展程序」，选择本目录下的 `extension/` 文件夹（或解压 `dist/zhijian-wenku8-v0.3.0.zip` 后选择解压出的文件夹）。
4. 正常登录 `www.wenku8.net`。扩展沿用当前站点的登录态，不接触账号密码。

> 如果已经开着文库页面，安装后刷新一次即可。

## 使用

| 入口 | 说明 |
| --- | --- |
| 工具栏按钮 | 全站开关、鼠标光圆开关（试验）、主题（自动 / 浅色 / 深色）、阅读器速调（字号 / 行高 / 字体） |
| 顶栏设置（主题切换右侧） | 打开「纸间设置」面板：主题、鼠标光圆、全站美化、阅读器速调 |
| 鼠标光圆 | 开启时隐藏系统鼠标，只显示跟随圆环；悬停可交互按钮时磁吸成对应形状，离开时缓慢回拉；关闭即恢复原生鼠标并移除动效 |
| 顶栏 `Aa` | 打开阅读设置面板；`Esc` 关闭 |
| 阅读器 | 滚动模式 `←` `→` 上一章 / 下一章；左右分页模式 `←` `→` / `PageUp` `PageDown` / 空格 / 触摸左右滑动翻页，页边按钮也可翻页；滚动时顶栏与底栏自动收起（可在设置中关闭），向上滚动或移到顶部恢复 |
| 顶栏 `Tags 云集` | 进入标签云；点击任意标签后，可按更新 / 热门 / 完结 / 动画化查看该标签下的作品 |
| 顶栏 `书架` | 进入现代 3D 书架；悬停展开预览、点击固定，点固定中的书或“继续阅读”打开章节；顶部“外观”可统一书脊颜色与高度 |
| 首页随机推荐 | 瀑布流铺开；滑到底部自动随机加载下一批，去完整书库可继续探索 |
| 首页阅读足迹 | 打开章节自动记录；可切换年份查看热力图、按月 / 作品统计的阅读频次和最近打开的章节 |
| 顶栏搜索 | 点击搜索图标，或按 `/`、`Ctrl+K`；支持书名 / 作者，提交到原站 `/so.php` |
| 目录页 | 展开 / 收起卷、章节搜索、全部展开、全部收起；上次读到的章节自动展开并标记 |
| 插图 | 点击插图打开灯箱，再点图片放大，`Esc` 关闭 |
| 弹窗开关 | 关闭「全站美化」会立刻回到原站界面；再打开即恢复 |

阅读器设置会保存在 `chrome.storage.local`，并在所有标签页同步。章节阅读位置（滚动模式的段落锚点与比例、分页模式的页码与比例）、逐章百分比与「上次读到」，以及首页阅读足迹（每天打开章节的次数、按作品的频次和最近打开的章节）只保存在当前浏览器的站点本地存储里，不上传、不跨设备同步；清除站点数据会一并清除这些记录。

## 更新

纸间从公开的 [GitHub Releases](https://github.com/ShinyamaNatsu/wenku8-beautifier/releases) 检查更新：

- 安装 / 浏览器启动时检查一次，之后每 12 小时检查；弹窗里也可以手动点「检查」。
- 发现新版本时，弹窗显示当前版本、最新版本、Release 说明以及「查看发布」「下载完整包」；带纸间顶栏的页面会出现一个 `更新 vX.Y.Z` 小标记，点击直接打开 GitHub Release。
- 只请求 `api.github.com` 公开接口，不携带账号、Cookie、Token 或阅读数据。
- Chrome 不允许未上架的普通扩展静默替换自己的文件。下载完整包后，解压替换 `extension/` 文件夹，再到 `chrome://extensions` 点「重新加载」。这里是「检查 + 提示」，不会偷偷改写本地代码。

![更新提示](docs/preview/update.png)

上图是一个临时旧版本（v0.1.0）检测到 v0.2.5 时的真实弹窗。

## 页面覆盖

**完整重写**

- 登录页（保留原站表单接口与「站点历史公告」，默认折叠）
- 首页（问候、公告、阅读足迹、精选榜、新书榜、会员推荐、最近更新、我的书架、可切换榜单、轻小说大赏、随机推荐瀑布流）
- 书库列表（分类 / 首字母 / 完结筛选、分页、跳页）
- 总排行榜等全部榜单页（排序芯片）
- 热度排名页
- Tags 云集（标签云 + 折叠使用说明与释义）与标签筛选结果（按更新 / 热门 / 完结 / 动画化）
- 书评吐槽列表
- 我的书架（现代玻璃 / 金属书架、书脊统一外观、悬停本地预览、点击固定、真 3D 书本翻出、分组与整理模式）
- 书籍书评页（保留发表书评表单与 UBB 编辑器）
- 书籍详情页（封面、元信息、标签、简介、下载、最新章、书评、相关推荐、继续阅读）
- 小说目录页（卷 / 章、搜索、继续阅读、上次读到）
- 章节阅读器（文本与插图章节）
- 阅读设置面板、纸间设置面板、灯箱、弹窗

**轻量外壳**（保留原站 DOM 与功能，只替换顶部导航 / 页脚 / 配色与表格、表单样式）

- 注册、找回密码
- 用户面板、站内消息
- 书评帖子详情（楼中帖）
- 搜索结果及其他旧页面

当模板结构变化导致某个重写页解析失败时，会自动退回轻量外壳，不会把页面弄坏。

## 开发与验证

```bash
pnpm install            # 仅测试工具需要，扩展本身没有依赖

# 本地真实页面夹具回归（夹具含登录后页面快照，不在公开仓库中）
node tools/verify.mjs        # 核心流程 / 阅读器 / 弹窗 / 开关，86 项
node tools/verify-pages.mjs  # 首页 / 阅读足迹 / 书库 / 榜单 / Tags / Tag 结果 / 书评，47 项
node tools/verify-shelf.mjs  # 3D 书架 / 本地预览 / 固定 / 外观自定义，19 项
node tools/verify-polish.mjs # 旧搜索修复 / 全站封面 3D / 随机推荐瀑布流，8 项
node tools/verify-motion.mjs # 主题波环 / 鼠标光圆 / 磁吸过渡 / 页内设置，20 项

# 阅读器自定义 / 本地章节进度 / 翻页样式（独立 reader-profile）
node tools/verify-reader.mjs

# 链接交互：悬停无下划线 + 按钮态（本地夹具 + 合成通用页）
node tools/verify-links.mjs

# 更新检查：单元 + 真实 Chrome 弹窗/页面提示（注入可预测的版本状态）
node tools/verify-update.mjs

# 真实站点验收：在独立验证窗口登录一次后再跑
node tools/live-login.mjs
node tools/verify-live.mjs   # 真实站点 + 真实 Chrome，28 项

# 真实 GitHub Release 更新链路（需先发布带 zip 资产的 Release）
node tools/verify-update-live.mjs

node tools/capture-baseline.mjs # 原站基线截图（不加载扩展，仅本地）
```

实测环境：**Google Chrome 159.0.8154.113**，Windows。这些检查都使用真实 Chrome 的界面与交互路径，不做假数据、不跳过失败分支。

本仓库采用「干净版」：不包含 `verification/profile/`（登录态）、`verification/fixtures/`（真实登录后页面夹具）、原始抓取 HTML、原始验收截图、运行日志与 `research/` 对照文件；只保留源码、工具、文档、脱敏预览、验证报告和可安装包。公开报告不含登录用户名。

真实站点验收用的是一份独立的验证配置（`verification/profile/`），通过 `node tools/live-login.mjs` 在它自己的窗口里登录一次。原因：Chrome 127+ 在 Windows 上用 App-Bound Encryption 加密 Cookie，复制的登录态无法在新配置中解密；脚本不读取、不打印、不保存账号密码或 Cookie 值，只轮询 Cookie 名称判断是否登录。详情与完整结果见 [docs/VERIFICATION.md](docs/VERIFICATION.md)。

## 目录结构

```text
extension/                可直接加载的扩展
  manifest.json
  assets/                 图标
  rules/ads.json          网络层广告 / 追踪拦截规则
  src/
    styles/               设计变量、基础层、外壳、页面、书架、阅读器
    content/              early / settings / updates / activity / shell / home /
                          catalog / top / tags / reviews / reader / book / toc /
                          bookcase / login / generic / main
    background/           GitHub Releases 更新检查（MV3 service worker）
    popup/                弹窗
tools/                    验证、夹具生成与截图工具
research/                 本地调研对照（不随仓库发布）
verification/             验证报告（原始夹具、截图与登录态只保留在本地）
docs/                     说明与脱敏预览图
```

## 验证结果

| 套件 | 结果 | 报告 |
| --- | --- | --- |
| 核心流程（本地真实页面夹具） | 86 / 86 通过 | [verification/verify-local/results.md](verification/verify-local/results.md) |
| 登录后页面（本地真实页面夹具） | 47 / 47 通过 | [verification/verify-pages/results.md](verification/verify-pages/results.md) |
| 我的书架 · 现代 3D 书架 / 本地预览 / 固定 / 外观自定义 | 19 / 19 通过 | [verification/verify-shelf/results.md](verification/verify-shelf/results.md) |
| 跨页面 · 旧搜索修复 / 全站封面 3D / 随机推荐 | 8 / 8 通过 | [verification/verify-polish/results.md](verification/verify-polish/results.md) |
| 主题切换 / 鼠标光圆 / 磁吸过渡 / 页内设置 | 20 / 20 通过 | [verification/verify-motion/results.md](verification/verify-motion/results.md) |
| 真实站点（Chrome + 已登录） | 28 / 28 通过 | [verification/verify-live/results.md](verification/verify-live/results.md) |
| GitHub Releases 更新检查（单元 + Chrome） | 16 / 16 通过 | [verification/verify-update/results.md](verification/verify-update/results.md) |
| 真实更新链路（旧版本 0.1.0 → v0.2.5，历史验证） | 7 / 7 通过 | [verification/verify-update-live/results.md](verification/verify-update-live/results.md) |
| 阅读器自定义 / 本地进度 / 翻页样式 | 22 / 22 通过 | [verification/verify-reader/results.md](verification/verify-reader/results.md) |
| 链接按钮化（悬停无下划线） | 6 / 6 通过 | [verification/verify-links/results.md](verification/verify-links/results.md) |

真实站点验收覆盖：登录态首页、书库、排行榜、Tags（含点击标签进入筛选结果）、书籍书评页、书籍详情、目录、文本章节、插图章节、真实阅读设置、深色模式、广告拦截，以及 0 横向溢出。原站基线截图保存在本地 `verification/baseline-live/`，因含登录后页面，不随公开仓库发布。

## 已知边界

- 主要浏览与阅读链路是完整重写；注册、用户面板、消息、帖子详情等仍走轻量外壳 —— 功能保留，但视觉上沿用原站结构做重排，不是逐页重写。
- 阅读器不包含原站的「繁體化」按钮（原站字体/繁简脚本依赖旧 DOM，重写页面不保证兼容）；登录 / 原站其他页面仍可走原站「繁體版」入口。
- 左右分页会按当前字号、字距、版心宽度与窗口尺寸重新分页；修改这些设置或旋转设备后，会用阅读比例定位到最接近的新页，不保证和旧页完全同一行。
- 首页阅读足迹只统计章节打开（每次打开计 1 次，含插图章节），不统计书籍详情页浏览；记录保存在当前浏览器的站点本地存储，清除站点数据、换浏览器或换域名后不会同步。
- 我的书架页的封面来自站点封面地址；加载失败时显示纸质占位封面。整理模式下的批量移动 / 移出仍提交回原站表单；单本移除统一放进整理模式。
- 首页随机推荐会读取原站书库列表页，因此需要登录态；加载失败时保留重试按钮。推荐内容来自站点当前书库，排序会随机变化。
- 扩展只匹配 `https://www.wenku8.net/*` 与 `https://wenku8.net/*`，不处理 `.cc` / `.com` 镜像。
- 站点若调整模板导致解析失败会回退到轻量外壳；此时功能仍在，只是该页没有专属设计。
- 插件标题里的「纸间」是第三方界面增强，与轻小说文库官方无关。

## 参考与致谢

先做了社区与开源方案调研，避免重复造轮子；以下项目提供了页面结构、选择器与交互思路的对照，未直接复制其代码：

- [cresstoo/Wenku8-Reader](https://github.com/cresstoo/Wenku8-Reader)（MIT，油猴极简阅读脚本）
- [simonkq1/Wenku8-Plugins-Fork](https://github.com/simonkq1/Wenku8-Plugins-Fork) 与 PY-DNG 的「轻小说文库+」（GPL-3.0-or-later，全功能增强脚本）
- [PY-DNG 的轻小说文库+ 原版](https://greasyfork.org/scripts/539514)

本项目自身以 MIT 许可发布，见 [LICENSE](LICENSE)。
