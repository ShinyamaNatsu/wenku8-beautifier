# 验证记录

日期：2026-12-27（Asia/Shanghai）  
浏览器：Google Chrome 159.0.8154.113（官方版，Windows）  
被测扩展：`extension/`，版本 0.2.0

> 公开仓库只保留本报告、六份验证结果与 `docs/preview/` 下的脱敏预览图。原始抓取 HTML、页面夹具、基线截图、完整验收截图与运行日志包含登录后页面，不随仓库发布；文中提到的这些本地证据路径仅用于说明。验证结果不含登录用户名。

## 1. 结论

| 套件 | 运行环境 | 结果 | 退出码 | 报告 |
| --- | --- | --- | --- | --- |
| `tools/verify.mjs` | 真实 Chrome + 本地真实页面夹具（登录页、书籍、目录、文本章节、插图章节） | **86 / 86 通过** | 0 | `verification/verify-local/results.md` |
| `tools/verify-pages.mjs` | 真实 Chrome + 登录后真实页面夹具（首页、书库、排行榜、热度、Tags、书评） | **37 / 37 通过** | 0 | `verification/verify-pages/results.md` |
| `tools/verify-live.mjs` | 真实 Chrome + 已登录验证配置 + 真实 `www.wenku8.net` | **27 / 27 通过** | 0 | `verification/verify-live/results.md` |
| `tools/verify-update.mjs` | Node 单元 + 真实 Chrome + 全新 profile；通过真实 GitHub API 取 latest release，并注入可控版本状态测弹窗与页面提示 | **16 / 16 通过** | 0 | `verification/verify-update/results.md` |
| `tools/verify-update-live.mjs` | 真实 Chrome + 全新 profile + 临时旧版本副本（manifest 0.1.0）+ 真实 GitHub Release v0.2.0 | **7 / 7 通过** | 0 | `verification/verify-update-live/results.md` |
| `tools/verify-links.mjs` | 真实 Chrome + 本地真实页面夹具 + 合成通用外壳页（登录 / 作者 / 目录侧链 / 旧表格书链；深色主题） | **6 / 6 通过** | 0 | `verification/verify-links/results.md` |
| `tools/capture-baseline.mjs` | 真实 Chrome、不加载扩展、真实站点（已登录） | 完成 5 页基线 | 0 | `verification/baseline-live/summary.json` |

说明：

- 「本地真实页面夹具」是把真实抓取到的 HTML 作为文档，在真实 Chrome 中让扩展以正常方式注入；只把外部样式、脚本、图片请求替换为受控资源，以免反复请求站点。交互代码、Chrome 渲染、扩展注入与真实环境一致。
- 真实站点验收使用独立验证配置，通过一次性人工登录取得会话（原因见 §4），全程不读取或保存密码、Cookie 值。

## 2. 真实站点验收的 27 项断言

`tools/verify-live.mjs` 在真实站点上逐页执行并逐项断言：

- 首页：已登录首页、重写后的 18 张封面 / 15 条更新 / 7 本书架 / 5 个榜单 Tab、头像加载、精选榜外链、旧站头部隐藏、无横向溢出、广告与追踪请求被 `ERR_BLOCKED_BY_CLIENT` 拦截、榜单 Tab 真实点击与方向键切换、深色模式切换。
- 书库：卡片 20 本、分类 15 项、首字母 28 项、分页与跳页、无溢出。
- 排行榜：标题 / 排序芯片 / 当前项 / 20 张卡片 / 无溢出。
- Tags：5 组、49 个标签、使用说明折叠 / 展开。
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
- `tools/verify-update-live.mjs`（7 项）：读取真实 latest release（v0.2.0），临时把扩展副本的 manifest 版本改回 0.1.0 并在全新 profile 中加载，验证后台真的拉到 v0.2.0、弹窗显示「发现新版本 v0.2.0」与对应 zip 下载链接。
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
- 证据截图（本地）：`verification/verify-links/login-link-buttons.png`、`book-author-button.png`、`toc-side-buttons.png`、`generic-bookcase-hover.png`。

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
- Tags / 书评：`tags-light.png`、`reviews-book-light.png`
- 书籍 / 目录：`book-light.png`、`toc-light.png`
- 阅读器：`reader-light.png`、`reader-panel-light.png`、`reader-mid-light.png`
- 插图灯箱：`illust-lightbox.png`
- 更新检查：`verification/verify-update/popup-update-light.png`、`verification/verify-update/page-update-chip.png`、`verification/verify-update-live/popup-real-update.png`
- 链接按钮化：`verification/verify-links/login-link-buttons.png`、`book-author-button.png`、`toc-side-buttons.png`、`generic-bookcase-hover.png`

### 本地回归（登录页、弹窗等）

- `verification/verify-local/`：`login-light.png`、`login-dark.png`、`book-light.png`、`book-dark.png`、`book-search.png`、`book-download-open.png`、`toc-light.png`、`popup-light.png`、`popup-dark.png`、`reader-panel.png`、`reader-custom.png`、`chapter-illust.png`、`lightbox.png`、`mobile-book.png`、`mobile-toc.png`、`mobile-reader.png` 等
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

## 6. 复现

```bash
pnpm install
# 本地夹具（登录后页面快照）不随公开仓库发布；需要时请用自己抓取的页面准备 verification/fixtures/
node tools/verify.mjs                 # 86 项
node tools/verify-pages.mjs           # 37 项
node tools/verify-update.mjs          # 16 项，更新检查单元 + Chrome UI
node tools/verify-links.mjs           # 6 项，悬停无下划线 + 按钮态
node tools/live-login.mjs             # 仅在验证配置没有登录态时需要；窗口内人工登录一次
node tools/verify-live.mjs            # 27 项，真实站点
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
- 更新检查只提示，不自动替换本地扩展文件；需要发布带 zip 资产的 GitHub Release，`verify-update-live.mjs` 才能验证真实升级链路。
- 真实站点验收依赖独立验证配置里的登录态；若登录过期，`verify-live.mjs` 会因跳转登录页或缺少用户名断言而失败，需要先跑 `live-login.mjs` 重新登录一次。
