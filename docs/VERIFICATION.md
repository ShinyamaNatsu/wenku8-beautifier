# 验证记录

- 日期：2026-12-27 至 2026-12-30（Asia/Shanghai）
- 浏览器：Google Chrome 159.0.8154.113（官方版，Windows）
- 被测扩展：`extension/`，版本 0.3.0

> 公开仓库只保留本报告、十份验证结果与 `docs/preview/` 下的脱敏预览图。原始抓取 HTML、页面夹具、基线截图、完整验收截图与运行日志包含登录后页面，不随仓库发布；文中提到的这些本地证据路径仅用于说明。验证结果不含登录用户名。

## 1. 结论

| 套件 | 运行环境 | 结果 | 退出码 | 报告 |
| --- | --- | --- | --- | --- |
| `tools/verify.mjs` | 真实 Chrome + 本地真实页面夹具（登录页、书籍、目录、文本章节、插图章节） | **86 / 86 通过** | 0 | `verification/verify-local/results.md` |
| `tools/verify-pages.mjs` | 真实 Chrome + 登录后真实页面夹具（首页、阅读足迹、书库、排行榜、热度、Tags、Tag 结果、书评） | **47 / 47 通过** | 0 | `verification/verify-pages/results.md` |
| `tools/verify-shelf.mjs` | 真实 Chrome + 合成书架夹具（32 本、6 个分组含空组）+ 深色 / 移动端 | **19 / 19 通过** | 0 | `verification/verify-shelf/results.md` |
| `tools/verify-polish.mjs` | 真实 Chrome + 本地页面夹具（首页 / 书库 / 书籍 + 合成旧搜索页） | **8 / 8 通过** | 0 | `verification/verify-polish/results.md` |
| `tools/verify-motion.mjs` | 真实 Chrome + 本地首页夹具 + 独立 `motion-profile`（主题轻量波环、速度鼠标光圆、磁吸、自定义外观、字体、页内设置、数据备份入口） | **24 / 24 通过** | 0 | `verification/verify-motion/results.md` |
| `tools/verify-live.mjs` | 真实 Chrome + 已登录验证配置 + 真实 `www.wenku8.net` | **28 / 28 通过** | 0 | `verification/verify-live/results.md` |
| `tools/verify-update.mjs` | Node 单元 + 真实 Chrome + 全新 profile；通过真实 GitHub API 取 latest release，并注入可控版本状态测弹窗与页面提示 | **16 / 16 通过** | 0 | `verification/verify-update/results.md` |
| `tools/verify-update-live.mjs` | 真实 Chrome + 全新 profile + 临时旧版本副本（manifest 0.1.0）+ 真实 GitHub Release v0.2.5 | **7 / 7 通过** | 0 | `verification/verify-update-live/results.md` |
| `tools/verify-reader.mjs` | 真实 Chrome + 本地真实页面夹具 + 独立 `reader-profile`（不共享登录态与既有进度） | **22 / 22 通过** | 0 | `verification/verify-reader/results.md` |
| `tools/verify-links.mjs` | 真实 Chrome + 本地真实页面夹具 + 合成通用外壳页（登录 / 作者 / 目录侧链 / 旧表格书链；深色主题） | **6 / 6 通过** | 0 | `verification/verify-links/results.md` |
| `tools/capture-baseline.mjs` | 真实 Chrome、不加载扩展、真实站点（已登录） | 完成 5 页基线 | 0 | `verification/baseline-live/summary.json` |

说明：

- 「本地真实页面夹具」是把真实抓取到的 HTML 作为文档，在真实 Chrome 中让扩展以正常方式注入；只把外部样式、脚本、图片请求替换为受控资源，以免反复请求站点。交互代码、Chrome 渲染、扩展注入与真实环境一致。
- 真实站点验收使用独立验证配置，通过一次性人工登录取得会话（原因见 §4），全程不读取或保存密码、Cookie 值。

## 2. 真实站点验收的 28 项断言

`tools/verify-live.mjs` 在真实站点上逐页执行并逐项断言：

- 首页：已登录首页、重写后的 18 张封面 / 15 条更新 / 7 本书架 / 5 个榜单 Tab、头像加载、精选榜外链、旧站头部隐藏、无横向溢出、广告与追踪请求被 `ERR_BLOCKED_BY_CLIENT` 拦截、榜单 Tab 真实点击与方向键切换、深色模式切换。
- 书库：卡片 20 本、分类 15 项、首字母 28 项、分页与跳页、无溢出。
- 排行榜：标题 / 排序芯片 / 当前项 / 20 张卡片 / 无溢出。
- Tags：5 组、49 个标签、使用说明折叠 / 展开；点击第一个标签后进入重建的标签结果页，20 本结果、4 个排序项、导航高亮、GBK 中文查询串与 0 溢出。
- 书籍书评：20 条、发帖表单（标题、正文、提交）仍在纸间页面内、分页。
- 书籍详情：书名、6 个标签、9 本相关推荐、5 条书评、封面真实加载、用户名可见、旧头部隐藏、无溢出。
- 目录：12 卷 / 235 章、用户名、继续阅读按钮、章节搜索命中 11 章、无溢出。
- 阅读器：79 个正文段落、旧 `#content` 隐藏、79 段无水印、上下章链接、默认 19px / 38px 行高、恢复阅读位置时工具栏保持可见、设置面板真实开启并改主题 / 字号、恢复默认、滚动收起工具栏与进度更新。
- 插图章节：20 张插图、20 张真实加载、HTTPS、无溢出、灯箱打开。
- 诊断：没有 `[纸间]` 自身的运行时报错。

原始输出：`verification/verify-live-console.txt`；结果：`verification/verify-live/results.json`、`results.md`。

## 2.1 GitHub Releases 更新检查

实现位于 `extension/src/background/update.js`（MV3 module service worker）与 `extension/src/content/updates.js`：

- 匿名请求 `https://api.github.com/repos/ShinyamaNatsu/wenku8-beautifier/releases/latest`，不携带账号、Cookie 或 Token。
- 安装 / 浏览器启动时检查一次；之后由 `chrome.alarms` 每 12 小时（720 分钟）检查一次；弹窗打开与「检查」按钮触发即时检查。
- 版本号从 manifest 读取，与 release tag 做三段 semver 比较；只接受本仓库 `github.com/.../releases/` 与 `.../releases/download/` 下的链接，其他 URL 在后台就被丢弃。
- 结果写入 `chrome.storage.local` 的 `wk8.update`；弹窗显示当前 / 最新版本、release 说明与下载链接；带纸间顶栏的页面读取该状态，显示 `更新 vX.Y.Z` 标记。
- Chrome 不允许未上架扩展静默替换本地文件：扩展只做「检查 + 提示」，下载与替换 `extension/` 目录由用户完成。

对应验收：

- `tools/verify-update.mjs`（16 项）：版本解析 / 比较、Release 规范化、恶意链接丢弃、Markdown 清理；真实 Chrome 中后台真连 GitHub API、注册 12 小时 alarm、无新版本提示、注入假版本 v9.9.9 验证弹窗与页面头部标记、错误状态、清空测试状态等。
- `tools/verify-update-live.mjs`（7 项）：读取真实 latest release（v0.2.5，历史验证），临时把扩展副本的 manifest 版本改回 0.1.0 并在全新 profile 中加载，验证后台真的拉到 v0.2.5、弹窗显示「发现新版本 v0.2.5」与对应 zip 下载链接。
- 证据截图（本地）：`verification/verify-update/popup-update-light.png`、`verification/verify-update/page-update-chip.png`、`verification/verify-update-live/popup-real-update.png`。

## 2.2 链接按钮化

设计调整：不想再用「悬停出现下划线」来提示链接，改为：

- 全局关闭所有 `a`（含悬停、聚焦、按下与子元素）的 `text-decoration`，避免原站或组件样式重新画出下划线。
- 旧站通用页面（如书架）的链接悬停时出现圆角底板 + 1px 内描边，形成 ghost button；旧站原本的下划线在此不再出现。
- 作者、目录侧栏、登录辅助链接、最近更新章节等原本依赖下划线/虚线下划线提示的链接，直接改为常驻的圆角按钮态（悬停换填充色与描边）。
- 阅读器正文中的链接改成内联小按钮，而不是下划线；弹窗底部链接同样改成圆角按钮态。

验证：

- `tools/verify-links.mjs`（6 项）在真实 Chrome 的深色主题下验证登录页辅助链接、返回链接、书籍作者按钮、目录侧链按钮、合成通用外壳页链接以及书架书链的 hover 计算样式：`text-decoration-line: none`、圆角、hover 背景与内描边；同时确认通用页 10 个可见链接全部无下划线。
- 另对真实书架页做过一次只读检查：232 个可见链接中 `text-decoration` 下划线 0 个、`border-bottom` 下划线 0 个；悬停首个表格链接得到 `border-radius: 8px`、`background: var(--wk-accent-soft)`、内描边。该页含个人书架数据，截图仅本地保留。
- 证据截图（本地）：`verification/verify-links/login-link-buttons.png`、`book-author-button.png`、`toc-side-buttons.png`、`generic-help-hover.png`。

## 2.3 阅读器自定义、本地章节进度与翻页

这一批在原有阅读器上增加了三组能力，并保持默认仍是「滚动阅读 + 纸白 + 宋体 19px」，旧设置自动补齐默认值。

### 2.3.1 更多自定义设置

- 新增 `字重`（常规 400 / 中等 500 / 加粗 600）、`字距`（0–0.12em，步进 0.01em）、`首行缩进量`（1–3em，步进 0.25em，与「首行缩进」开关配合）和「滚动时自动隐藏工具栏」开关。
- 设置项统一进入 `WK.settings.DEFAULTS.reader` 与 `normalize`，写入 `chrome.storage.local`；滑块实时预览、按钮即时切换，重载后保持。
- 面板中的「翻页动画」组只在「左右分页」模式下显示，滚动模式下不出现无效选项。

### 2.3.2 本地章节阅读进度

- 每次进入章节会记录 `wk8.last.<bookId>`（章节、时间、比例、百分比、分页页码），并维护 `wk8.progress.<bookId>` 的逐章记录（比例、百分比、页码、更新时间；最多保留 2000 章，按时间淘汰最旧记录）。
- 精确位置仍按章节保存：滚动模式为 `{ i, off, ratio }`（段落锚点 + 段内比例），左右分页为 `{ page, pages, ratio }`。刷新、返回目录再进入或重新打开章节时，滚动模式按锚点恢复，分页模式按页码/比例恢复。
- 目录的章行会显示已读百分比与「上次读到」进度条；书籍页的「上次读到」会显示章节百分比。这些记录只保存在当前浏览器的站点本地存储，不上传、不跨设备同步。
- 真实 Chrome 断言覆盖分页刷新恢复、滚动刷新恢复、目录逐章进度、书页百分比，以及 42% 滚动位置在刷新后恢复为 42%。

### 2.3.3 更多翻页样式

- `翻页方式`：滚动阅读 / 左右分页。左右分页使用 CSS 多列把整章排成连续列，外层 `.wk-reader-viewport` 只显示一页宽；页边箭头、键盘 `←` `→`、`PageUp` `PageDown`、空格 / `Shift+空格` 与触摸左右滑动都可翻页；首末页继续翻会进入上一章 / 下一章。
- `翻页动画`：滑动（transform 过渡）/ 淡入（opacity 过渡）/ 无动画（即时切换）。窗口尺寸、字号、版心宽度变化或插图加载后会自动重新分页，并用当前阅读比例定位到最接近的新页。
- 桌面 1440×1000 下，测试章节（真实 184159 夹具）分为 6 页，分页视口 760px；390×844 下分为 13 页，视口 354px，无横向溢出，并隐藏占用宽度的页边按钮，保留滑动与键盘翻页。
- `tools/verify-reader.mjs`（22 项）在独立 `reader-profile` 中验证：打开章节写入本地阅读足迹、新增控件存在与默认隐藏、字距 0.08em / 缩进量 2.5em / 字重 600 的计算样式、关闭自动隐藏后滚动不收起工具栏、滚动→分页切换与单页裁剪、页按钮与方向键翻页、滑动 / 淡入 / 无动画三条实时动效、分页保存与刷新恢复、滚动锚点与百分比保存与刷新恢复、目录 / 书页进度展示、切回滚动、设置持久化、移动端分页无溢出、无 `[纸间]` 自身报错。
- 本地证据截图：`verification/verify-reader/panel-top.png`、`paged-default.png`、`mobile-paged.png`；脱敏副本为 `docs/preview/reader-panel.png`、`reader-paged.png`。

## 2.4 Tags 云集入口与标签结果页

这一项来自用户反馈：标签入口点进去之后，选标签没有反应。

- 顶部导航新增 `Tags 云集`，指向 `/modules/article/tags.php`；标签索引与标签筛选结果页都保持当前项高亮。
- 标签结果页的真实地址是 `tags.php?t=...`。旧路由只看路径，会把它继续交给 `tags.js` 当作标签索引页解析，真实结果被忽略。现在带 `t` 的地址改由 `catalog.js` 的标签结果视图渲染：书名、封面、作者、分类、更新、字数、状态、标签、简介与书籍卡片。
- 结果页保留原站的四个排序：按更新查看 / 按热门查看 / 只看已完结 / 只看动画化。
- 中文标签查询串按原页面已经解析好的绝对 URL 保留（真实站点当前是 GBK / Big5）；不在 UTF-8 的重建页面里重新编码，否则服务端找不到对应标签。分页链接同样处理。
- `parseItems` 同时兼容原站繁体页面的字段：`分類`、`字數`、`簡介`、`已動畫化`。
- 验证：`verify-pages` 覆盖导航入口、标签入口、结果页、排序切换等，共 47 项；`verify-live` 覆盖真实标签点击。真实站点已验证「校园」结果页显示 20 本作品，排序链接中的 `t` 保持 `%D0%A3%D4%B0`（GBK）编码。

## 2.5 首页阅读足迹（本地记录与频次）

这一项来自用户的新需求：在主页做一个类似贡献热力图的功能，在本地保存自己的阅读记录与频次。

- 新增 `activity.js` 与本地存储 `wk8.activity.v1`：`days` 保存每天打开章节的次数和按作品的计数，`books` 保存作品标题、链接与累计次数，`recent` 保存最近 40 次章节打开记录。每次章节在阅读器挂载完成后调用 `recordChapter` 记 1 次；不写网络，也不使用 Chrome 同步存储。
- 首页新增「阅读足迹」卡片：年份切换（当前年份 + 有记录的年份）、全年日历热力图（按当天次数分 5 级）、按月与作品的频次列表（月份内最多显示 5 本，长列表在卡片内纵向滚动）和「最近打开」章节列表。自动兼容深浅色；热力图在窄屏卡片内横向滚动，不造成页面横向溢出。
- 数据为空时显示空状态；从阅读页返回时通过 `pageshow (persisted)` 刷新，其他标签页写入时监听 `storage` 事件刷新。
- 验证：`verify-pages` 覆盖空状态、本地数据读取、每日次数 / 分级、月份与作品统计、最近打开、年份切换与无溢出，共 47 项；`verify-reader` 覆盖真实读者路径写入 1 条足迹，共 22 项。测试使用合成样例数据，不包含真实用户名；本地证据截图在 `verification/verify-pages/activity-light.png`、`home-dark.png` 与 `mobile-home.png`。

## 2.6 我的书架与导航动效

这一批把「我的书架」从轻量外壳重构成现代 3D 书架，并给全站导航补上微动效。

- 路由：`main.js` 新增 `isBookcasePath()`，顶部导航新增 `书架`（默认在首页之后，书架页高亮）。`bookcase.php` 不再走通用外壳，改由 `bookcase.js` 解析原站表单与表格。
- 解析：读取 `form#checkform table.grid` 的每一行：书架记录 id、书籍 id、标题、作者、完结 / 新标签、最新章、更新日期、分组与总计；封面地址按原站规则从 `img.wenku8.com/image/{floor(aid/1000)}/{aid}/{aid}s.jpg` 生成，加载失败时显示纸质占位封面。
- 视觉：磨砂玻璃 / 金属现代书架、每层 28 本的 3D 书脊、当前书位附近的浮层预览、封面投影与高光；书脊默认统一颜色与高度，顶部「外观」面板可自定义并保存在 `wk8.shelf.appearance`。
- 交互：顶部详情区已移除。鼠标悬停书脊时在当前书位附近展开书本预览（封面、封底、书脊、书页、顶、底六面，`transform-style: preserve-3d` + 实际厚度；绕 Y 轴翻出并带回弹吸附）。点击书脊固定预览，随后滑到别的书不会改变展示内容；再点固定中的书或“继续阅读”进入阅读，`Esc` / 关闭按钮 / 点空白可取消固定。方向键 / Home / End 在书脊间切换预览与焦点，快捷键操作同样保留。
- 整理：进入整理模式后每本书显示勾选标记，支持全选 / 清空、选择移动目标或移出书架（移出会确认）；提交表单沿用原站字段 `newclassid`、`clsssid`、`classlist`、`btnsubmit` 与 `checkid[]`。切换分组后空组显示空书架。
- 导航动效：导航链接增加指针追光、悬停胶囊高亮与轻量上浮；品牌标记悬停做 3D 倾斜，搜索 / 主题图标旋转，搜索面板带下拉入场动画。实现都在 CSS / 少量 JS 内，无新增依赖。
- 验证：`tools/verify-shelf.mjs` 19 项覆盖 32 本渲染、2 层书架、默认不显示顶部详情、书脊统一颜色 / 高度与外观自定义持久化、悬停本地展开、点击固定后滑到其他书内容不变、六面真 3D 书本、绕 Y 轴翻书动画且非横向平移、封面指针倾斜、方向键、整理模式进入 / 勾选 / 退出、分组切换空态、导航追光、移动端内部横向滚动、深色主题与无溢出；`verify-links` 的通用页测试改用 `/other/help.php`，仍 6/6。真实书架页探测确认 44 本解析、封面加载与批量表单字段。本地截图在 `verification/verify-shelf/`，脱敏预览为 `docs/preview/shelf.png`。

## 2.7 搜索结果修复、全站封面 3D 与随机推荐

- 搜索结果修复：旧页面把每条结果写成内联 `height:136px;float:left`，纸间的字号与行高会撑破固定高度，浮动条目便叠到下一行。现在仅对这些旧结果条目放开高度（`height:auto !important; min-height:136px`），真实登录态下搜索“可”不再出现标题压字。
- 全站封面 3D：`hover3d.js` 通过 `MutationObserver` 绑定所有封面容器（首页卡片、书库、书籍详情、随机推荐）与通用旧页中的书本图片；鼠标移动时写入按指针位置计算的 `rotateX / rotateY`、轻抬升与缩放，移出恢复。书架页自己的书脊 / 3D 书本由 `bookcase.js` 接管，避免重复变换。
- 随机推荐：首页底部新增 `explore.js` 区块，随机读取原站书库列表页，解析后以 CSS columns 铺成瀑布流；`IntersectionObserver` 触底继续随机翻页、去重并自动追加，一轮翻完可继续续上。加载失败或未登录时显示重试和登录提示，不让空瀑布长期停留。
- 验证：`tools/verify-polish.mjs` 8 项覆盖随机推荐首屏多列与首屏卡片、首页 / 书库 / 详情 / 随机推荐 / 通用旧页封面悬停 3D、合成旧搜索结果的 136px 条目自动撑高且无溢出；真实站点另验证随机推荐可触底从 20 本追加到 40 本、真实搜索页标题不再重叠。本地证据在 `verification/verify-polish/` 与 `verification/verify-shelf/`。

## 2.8 主题切换性能、磁吸鼠标光圆与页内设置

- 主题切换性能：原实现用 `html.wk-theme-fallback *` 给全站元素加颜色 transition；切换时实测会产生数百个 CSSTransition，这正是卡顿来源。现在切换期间临时加 `.wk-theme-switching` 以 `transition: none !important` 关掉组件自身/原站过渡，主题色即时生效，只保留两圈没有阴影的波环与一个合成层柔光罩；`prefers-reduced-motion` 下仍直接切换。验证中主题切换瞬间 `document.getAnimations()` 从 364 个降到 4 个。
- 鼠标光圆：弹窗与页内设置都提供「鼠标光圆 · 试验」独立开关，默认开启，存入 `wk8.settings.pointer`。开启且有精细指针时，页面隐藏系统鼠标，仅保留无光晕的圆环与粒子拖尾；圆环大小按指针速度连续变化，小于 220px/s 时保持静止大小，速度越快越缩小并提亮，而不是一移动就缩小。外观（颜色、静止 / 高速尺寸、描边粗细、高速亮度、粒子拖尾）存入 `wk8.settings.pointerStyle`，可在页内设置中实时调整。
- 磁吸与过渡：进入按钮 / 链接 / 下拉 / 复选框等控件后，圆环的位置与尺寸按缓动曲线向目标靠拢，宽高取目标外接矩形 + 8px，圆角取目标圆角 + 4px 并收口为胶囊 / 圆形；顶部导航 `wk-nav-link` 使用可见胶囊尺寸（宽 +20px、高 -8px），不再套用整块 40px 点击区域。过大的目标（>460×200）不吸附。离开时保留 16px 磁吸边距与 90ms 停留，再按逐渐加速的回弹曲线慢慢回拉。相邻按钮之间的间隙只要在吸附窗口内，就直接从 A 过渡到 B。
- 独立关闭：关闭开关会立即移除圆环与粒子，撤掉 `html.wk-custom-cursor`，系统鼠标恢复；设置会持久化。触屏 / 粗指针或「减少动态效果」环境不启用，保留原生鼠标。
- 页内设置：顶栏深浅模式切换右侧新增滑杆按钮，打开「纸间设置」面板（`#wk-settings-layer`，`role="dialog"`）。面板含界面主题、鼠标光圆及光圈外观自定义、阅读器字号 / 行高 / 字体（宋体 / 黑体 / 楷体 / 仿宋 / 圆体 / 等宽）、全站美化；Escape 关闭并归还焦点，设置即时保存；登录页的主题按钮右侧也提供同一入口。
- 阅读记忆与历史：书页 / 目录 / 书架继续阅读优先使用本地 `wk8.last.<bookId>` 记住的章节与进度，书架不再用原站最新章节/书签逻辑作为主入口。首页阅读足迹右下角新增「最近 / 历史」切换，历史视图使用本地 `wk8.activity.v1.recent`（上限提升到 200 条）展示全部阅读历史。
- 数据备份：页内设置「数据备份」卡片可导出全部纸间数据为 JSON（`chrome.storage.local` 中 `wk8.*` 设置与 `localStorage` 中 `wk8.*` 阅读进度、历史、书架外观等），也支持导入覆盖并刷新。
- 相关修复：重写页的 `body > *` 隐藏规则放行 `.wk-settings-layer / .wk-pointer-fx / .wk-pointer-ring / .wk-theme-fx` 与 `.wk-toast`；书架预览的旧隐藏定时器不再误关键盘预览。
- 验证：`tools/verify-motion.mjs` 24 项覆盖主题轻量化（4 个动画）、无光晕、慢速保持 / 高速缩小、导航胶囊尺寸、吸附过渡、相邻按钮直接过渡、离开回弹、页内设置面板打开 / 关闭 / 焦点归还、光圈自定义颜色、6 种字体、备份入口、系统鼠标恢复、无报错。证据：`verification/verify-motion/theme-fx.png`、`settings-panel.png`。

## 3. 关键证据截图

以下均在同一视口（1440×1000，部分 fullPage）与相同 Chrome 上采集。

### 改造前（无扩展）

- `verification/baseline-live/home.png`、`home-full.png`
- `verification/baseline-live/book.png`
- `verification/baseline-live/toc.png`
- `verification/baseline-live/chapter.png`、`chapter-full.png`
- `verification/baseline-live/illust.png`

### 改造后（真实站点、已登录）

- 首页：`verification/verify-live/home-light.png`、`home-dark.png`、`home-light-full.png`
- 书库 / 排行榜：`catalog-light.png`、`ranking-light.png`
- Tags / 书评：`tags-light.png`、`tags-result-light.png`、`reviews-book-light.png`
- 书籍 / 目录：`book-light.png`、`toc-light.png`
- 阅读器：`reader-light.png`、`reader-panel-light.png`、`reader-mid-light.png`
- 插图灯箱：`illust-lightbox.png`
- 更新检查：`verification/verify-update/popup-update-light.png`、`verification/verify-update/page-update-chip.png`、`verification/verify-update-live/popup-real-update.png`
- 链接按钮化：`verification/verify-links/login-link-buttons.png`、`book-author-button.png`、`toc-side-buttons.png`、`generic-help-hover.png`
- 我的书架：`verification/verify-shelf/shelf-light.png`、`shelf-hover.png`、`shelf-pinned.png`、`shelf-tilt.png`、`shelf-appearance.png`、`shelf-manage.png`、`shelf-empty.png`、`shelf-dark.png`、`shelf-mobile.png`
- 搜索 / 全站 3D / 随机推荐：`verification/verify-polish/home-explore.png`、`search-generic.png`
- 主题动效 / 页内设置：`verification/verify-motion/theme-fx.png`、`settings-panel.png`

### 本地回归（登录页、弹窗等）

- `verification/verify-local/`：`login-light.png`、`login-dark.png`、`book-light.png`、`book-dark.png`、`book-search.png`、`book-download-open.png`、`toc-light.png`、`popup-light.png`、`popup-dark.png`、`reader-panel.png`、`reader-custom.png`、`chapter-illust.png`、`lightbox.png`、`mobile-book.png`、`mobile-toc.png`、`mobile-reader.png` 等
- `verification/verify-reader/`：`panel-top.png`、`paged-default.png`、`mobile-paged.png`
- `verification/verify-pages/`：首页、书库、热度、Tags、书评的浅色 / 深色 / 移动端截图

> 注意：真实站点截图与原始验证配置中的部分文件会显示登录用户名 / 头像。它们是本机验收证据，**不要直接公开或提交**；仓库的 `.gitignore` 已把这些目录排除。对外展示请使用 `docs/preview/` 下不含个人信息的图片。

## 4. 关于登录态

Chrome 127+ 在 Windows 上使用 **App-Bound Encryption (v20)** 加密 Cookie。把用户 Chrome 的 `Local State` 与 `Cookies` 复制到独立验证配置后，Chrome 只能解出 `cf_clearance`，站点登录 Cookie（`jieqiUserInfo` 等）会被丢弃，页面仍回到登录页 —— 这是浏览器安全设计，不是站点或扩展的问题。参考资料：

- <https://github.com/steipete/sweet-cookie/issues/23>
- <https://bbs.huaweicloud.com/blogs/517238>

因此 `tools/live-login.mjs` 打开一个独立的「纸间验证窗口」，由用户在窗口里人工登录一次；脚本只通过 CDP 轮询 Cookie 名称（不读取值）确认 `jieqiUserInfo` 出现，然后继续采集页面。验证配置里保存的登录态是这次人工登录写入的，之后 `tools/verify-live.mjs` 可复用。

相关事实：

- 首次通过复制尝试只得到 `cf_clearance`；`jieqiUserInfo` 等未进入 CDP cookie store。
- 独立配置人工登录后，新进程启动仍保持登录（已用 `tools/check-login-persist` 验证，此脚本已清理；现象见 `verification/live-login/status.json` 与真实站点验收记录）。
- 登录态不会被写入项目文档或扩展包。

## 5. 验证过程中发现并修掉的问题

这些是按「实证」推进时真实暴露的问题，不是预设的演示：

1. **TOC 章名巨大**：阅读器和目录页都用了 `.wk-chapter-title`，阅读器的 30–44px 标题样式污染了目录页。改为 `.wk-reader-title` 后，目录章名回到 15px（`verify.mjs` 有专门的「章节标题字号正常」断言防回归）。
2. **设置面板打开时 `←` 仍会翻页**：原站在 `document.onkeydown` 上挂了旧版翻页；内容脚本在隔离世界把 `document.onkeydown = null` 并不能阻止主世界处理器。现在在 `window` 捕获阶段拦截方向键 / 回车，同时保留输入框与按钮的默认行为；面板内方向键不再翻页，焦点归还也通过断言。
3. **首页「最近更新」为空**：更新条目在 `ul.ulmul` 里，最初只遍历了 `.blockcontent` 的直接子元素。改成 `li.lm / li.tr` 后恢复 15 条更新，并在真实站点上验证。
4. **本地夹具乱码导致首页回退**：抓取页面是 UTF-8，但 `<meta charset=gbk>` 让 `file://` 加载按 GBK 解码。`make-fixtures.mjs` 改用 `setContent` 注入 UTF-8 字符串，首页、书库等页面才真正走重写路径。
5. **恢复阅读位置后工具栏被藏起来**：位置恢复造成的滚动被当成「向下滚动」。现在恢复期间不自动收起工具栏，并加了 `恢复阅读位置时工具栏保持可见` 断言。
6. **广告拦截的验证口径**：`performance.getEntriesByType('resource')` 会保留被拦截请求的 0 字节时间线条目，不能据此判定「没拦住」。改为监听 `requestfailed`，确认广告 / 统计请求均为 `net::ERR_BLOCKED_BY_CLIENT`，并核对 `transferSize` 为 0。
7. **分页时相邻列从页边露出**：只用 `.wk-reader-main` 的 `overflow: hidden` 裁剪时，760px 版心外的下一列会从右侧空白区露出来。增加 `.wk-reader-viewport` 作为一页宽的裁剪窗口，并把翻页位移加在内部 `.wk-reader-sheet` 上；复测确认桌面与移动端都只显示一页宽，且无横向溢出。
8. **Tags 云集点标签没反应**：顶部导航没有放 Tags 云集的入口；更关键的是，标签结果页 `tags.php?t=...` 的路径与标签索引页相同，路由把结果页也当成索引来解析，真实筛选结果被挡住；而且重建页是 UTF-8，直接用原始 href 在 UTF-8 页面里建链会把 GBK / Big5 的中文标签查询串重新编码。现在顶部新增入口，带 `t` 的地址路由到标签结果视图；标签卡片、排序与分页链接都保留浏览器原先解析好的绝对 URL，并兼容原站繁体字段。真实站点已验证点击「校园」后能看到 20 本结果。

## 6. 复现

```bash
pnpm install
# 本地夹具（登录后页面快照）不随公开仓库发布；需要时请用自己抓取的页面准备 verification/fixtures/
node tools/verify.mjs                 # 86 项
node tools/verify-pages.mjs           # 47 项
node tools/verify-shelf.mjs           # 19 项，书架 / 本地预览 / 固定 / 外观自定义 / 整理 / 导航
node tools/verify-polish.mjs          # 8 项，旧搜索修复 / 全站封面 3D / 随机推荐瀑布流
node tools/verify-motion.mjs          # 24 项，轻量主题波环 / 速度光圈 / 磁吸自定义 / 页内设置 / 备份入口
node tools/verify-update.mjs          # 16 项，更新检查单元 + Chrome UI
node tools/verify-reader.mjs          # 22 项，阅读器自定义 / 本地进度 / 翻页 / 阅读足迹写入
node tools/verify-links.mjs           # 6 项，悬停无下划线 + 按钮态
node tools/live-login.mjs             # 仅在验证配置没有登录态时需要；窗口内人工登录一次
node tools/verify-live.mjs            # 28 项，真实站点
node tools/verify-update-live.mjs     # 7 项；需要真实仓库已有带 zip 的 Release
node tools/capture-baseline.mjs       # 原站基线截图
```

- `tools/harness.mjs` 统一用 Chrome 官方版 + CDP `Extensions.loadUnpacked` 加载扩展（Chrome 137+ 已停用 `--load-extension`，`--disable-features=DisableLoadExtensionCommandLineSwitch` 在 159 上也不再生效）。
- 验证脚本内置请求间隔（真实站点约 3.2s/页）与横向溢出断言，避免自己把站点打到限流。
- 真实站点数据会变化，实时断言都使用阈值或结构判断；具体数字来自 2026-12-27 的快照。

## 7. 范围与边界

- 完整重写页与轻量外壳页的划分见 README「页面覆盖」。
- 轻量外壳页保留原站较复杂的帖子、账户、表单逻辑，只替换导航 / 页脚 / 配色并重排表格与表单；这些页面不在此次逐页交互断言的覆盖范围内。
- 阅读器不提供原站「繁體化」按钮。
- 左右分页按当前字号、字距、版心宽度与窗口尺寸自动重排；修改排版或旋转设备后，会按阅读比例定位到最接近的新页，不保证仍在旧页的同一行。
- 章节进度只保存在当前浏览器的站点本地存储，不做云端同步（扩展也不读取或上传阅读数据）；清理站点数据会清除进度。
- 更新检查只提示，不自动替换本地扩展文件；需要发布带 zip 资产的 GitHub Release，`verify-update-live.mjs` 才能验证真实升级链路。
- 真实站点验收依赖独立验证配置里的登录态；若登录过期，`verify-live.mjs` 会因跳转登录页或缺少用户名断言而失败，需要先跑 `live-login.mjs` 重新登录一次。
