# 纸间 · 真实 GitHub Releases 更新链路验证

- PASS GitHub 仓库存在 latest release — v0.2.0 / assets=1
- PASS Release 附带 zip 更新包 — zhijian-wenku8-v0.2.0.zip
- PASS latest 版本高于旧版本 0.1.0 — 0.2.0
- PASS 旧版本后台从真实 GitHub 拉到新版本 — {"checkedAt":"2026-12-27T12:26:13.662Z","currentVersion":"0.1.0","error":"","hasUpdate":true,"htmlUrl":"https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/tag/v0.2.0","latestVersion":"0.2.0","name":"纸间 v0.2.0","noRelease":false,"notes":"纸间 v0.2.0\n\n更新检查\n· 接入 GitHub Releases 更新检查：每 12 小时后台检查一次，弹窗可手动检查。\n· 发现新版本时，弹窗显示当前/最新版本、Release 说明与「查看发布 / 下载完整包」；带纸间顶栏的页面会显示 更新 vX.Y.Z 标记。\n· 只读取公开 GitHub API，不携带账号、Cookie 或阅读数据。\n\n安装 / 更新\n\nChrome 不允许未上架扩展静默替换本地文件：下载 zhijian-wenku8-v0.2.0.zip，解压替换 extension/ 文件夹，然后到 chrome://extensions 点「重新加载」。\n\n验证\n\n核心流程 86/86、登录后页面 37/3…","publishedAt":"2026-12-27T12:25:16Z","tagName":"v0.2.0","zipUrl":"https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/download/v0.2.0/zhijian-wenku8-v0.2.0.zip"}
- PASS 旧版本弹窗显示真实新版本与下载入口 — {"status":"发现新版本 v0.2.0","detailVisible":true,"release":"https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/tag/v0.2.0","asset":"https://github.com/ShinyamaNatsu/wenku8-beautifier/releases/download/v0.2.0/zhijian-wenku8-v0.2.0.zip"}
- PASS 定时检查器已注册（12 小时） — 720
- PASS 没有纸间自身的运行时报错

失败：0