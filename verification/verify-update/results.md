# 纸间 · GitHub Releases 更新检查验证

- PASS 版本号解析支持 v 前缀、两段/三段与预发布后缀 — {"p1":[0,3,1],"p2":[0,2,0],"p3":[2026,12,27],"p4":null}
- PASS 版本比较：新版本 / 同版本 / 旧版本
- PASS Release 规范化：新版本、说明、发布页与 zip 资产 — {"latest":"0.3.0","notes":"更新\n· 新增 自动检查更新\n· 修复 X"}
- PASS 相同版本不提示更新
- PASS 只接受本仓库的 Release / 资产链接 — {"html":"","zip":""}
- PASS 说明提取去掉常见 Markdown 标记并限制长度
- PASS 后台检查完成并写入更新状态（真实 GitHub API） — {"latest":"0.2.2","noRelease":false,"current":"0.2.2"}
- PASS 后台已注册 12 小时更新检查定时器 — {"name":"wk8-update-check","periodInMinutes":720}
- PASS 无新版本时弹窗显示已是最新版本 — 已是最新版本 v0.2.2
- PASS 扩展 manifest 版本与 package.json 一致 — 0.2.2 == 0.2.2
- PASS 弹窗底部版本号从 manifest 动态读取
- PASS 弹窗显示发现新版本 — 发现新版本 v9.9.9
- PASS 弹窗展示当前/最新版本、说明与两个仓库链接 — {"detailVisible":true,"meta":"当前 v0.2.2 · 最新 v9.9.9 · 发布 2026/12/27","notes":"更新\n· 自动检查 GitHub Releases\n· 站点页面提示","release":"https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/tag/v9.9.9","asset":"https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/download/v9.9.9/zhijian-wenku8-v9.9.9.zip","state":"update"}
- PASS 站点头部显示更新提示并指向本仓库 Release — {"exists":true,"text":"更新 v9.9.9","href":"https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/tag/v9.9.9","target":"_blank","rel":"noopener noreferrer","icon":true,"overflow":0}
- PASS 检查失败时弹窗显示错误状态
- PASS 没有纸间自身的运行时报错

失败：0