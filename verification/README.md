# 验证报告

公开仓库保留七套真实 Chrome 验收的结果文件：

- `verify-local/results.md`、`verify-local/results.json`：核心流程 / 阅读器 / 弹窗 / 开关（86 项）
- `verify-pages/results.md`、`verify-pages/results.json`：登录后首页 / 书库 / 榜单 / Tags / 书评（37 项）
- `verify-live/results.md`、`verify-live/results.json`：真实站点 + 已登录验证配置（27 项）
- `verify-update/results.md`、`verify-update/results.json`：GitHub Releases 更新检查（单元 + 真实 Chrome 弹窗 / 页面提示，16 / 16）
- `verify-update-live/results.md`、`verify-update-live/results.json`：真实 GitHub Release 更新链路（把临时旧版本 0.1.0 交给扩展检查，7 / 7）
- `verify-reader/results.md`、`verify-reader/results.json`：阅读器自定义 / 本地章节进度 / 翻页样式（真实 Chrome + 独立 profile，21 / 21）
- `verify-links/results.md`、`verify-links/results.json`：链接悬停无下划线 + 按钮态（真实 Chrome 深色主题，6 / 6）

原始页面夹具、抓取 HTML、基线截图、完整验收截图、运行日志与验证配置（含登录态）只保留在本地，不随公开仓库发布。原因与复现方式见 [docs/VERIFICATION.md](../docs/VERIFICATION.md)。
