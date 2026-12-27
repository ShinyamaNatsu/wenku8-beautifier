# 纸间 · 真实站点验收（Google Chrome + 已登录验证配置）

- PASS 广告/追踪规则集已启用 — wk-ads
- PASS 真实 Chrome 已登录状态进入首页
- PASS 首页完整重写（封面/更新/书架/榜单） — {"url":"/index.php","loggedIn":true,"cls":"wk-home","cards":18,"updates":15,"bookshelf":7,"tabs":5,"featuredMore":"https://www.wenku8.net/zt/sugoi/2027.php","avatarOk":true,"oldVisible":false,"overflow":0,"adResources":["https://609999.xyz/ai.js","https://hm.baidu.com/hm.js?d72896ddbf8d27c750e3b365ea2fc902","https://www.clarity.ms/tag/n3r19tutti"]}
- PASS 首页头像与精选榜外链 — https://www.wenku8.net/zt/sugoi/2027.php
- PASS 旧站头部不可见，纸间界面无横向溢出 — overflow=0px
- PASS 广告与追踪请求在网络层被拦截 — 609999.xyz/ai.js | hm.baidu.com/hm.js | www.clarity.ms/tag/n3r19tutti
- PASS 首页榜单 Tab 在真实页面可切换
- PASS 真实页面深色模式切换
- PASS 书库列表重写与筛选控件 — {"cls":"wk-catalog-page","title":"轻小说书库","cards":20,"categoryOptions":15,"initialOptions":28,"pager":14,"stats":"第 1 / 226 页","overflow":0,"oldVisible":false}
- PASS 书库分页与无溢出 — 第 1 / 226 页
- PASS 排行榜重写与排序芯片 — {"title":"轻小说总排行榜","cards":20,"pills":13,"active":"总排行榜","overflow":0}
- PASS Tags 页重写 — {"title":"Tags 云集","groups":5,"chips":49,"guideForm":"Tags 使用说明与释义","overflow":0}
- PASS 真实标签点击进入结果页 — {"firstTag":{"label":"校园","href":"https://www.wenku8.net/modules/article/tags.php?t=%D0%A3%D4%B0"},"url":"https://www.wenku8.net/modules/article/tags.php?t=%D0%A3%D4%B0","tagsPage":false,"catalogPage":true,"title":"校园","cards":20,"pills":4,"active":"按更新查看","navActive":"Tags 云集","overflow":0}
- PASS 书籍书评页重写并保留发帖表单 — {"title":"书评与吐槽","rows":20,"formInApp":true,"titleInput":true,"content":true,"submit":true,"pager":14,"overflow":0}
- PASS 书籍页重写（封面/标签/推荐/书评） — {"cls":"wk-rebuilt","title":"败北女角太多了！(败犬女主太多了！)","tags":6,"related":9,"reviews":5,"coverOk":true,"userShown":true,"oldVisible":false,"overflow":0}
- PASS 书籍页旧头部隐藏且无溢出 — overflow=0px
- PASS 目录页重写（卷/章/继续阅读/用户名） — {"cls":"wk-toc-page","volumes":12,"chapters":235,"userShown":true,"continueText":"开始阅读","overflow":0,"oldVisible":false}
- PASS 目录页无横向溢出且旧头部隐藏
- PASS 目录页章节搜索生效 — 11 章
- PASS 真实章节进入沉浸阅读器 — {"cls":"wk-rebuilt wk-reader-mode","paragraphs":79,"title":"短篇 入殿纪念短篇《值得庆祝的事太多了！》","fontSize":"19px","lineHeight":"38px","theme":"paper","prev":"https://www.wenku8.net/novel/3/3057/179980.htm","next":"https://www.wenku8.net/modules/article/lastchapter.php?aid=3057&dynamic=0","oldHidden":true,"watermark":false,"overflow":0}
- PASS 章节广告/水印移除，上下章链接解析 — https://www.wenku8.net/novel/3/3057/179980.htm → https://www.wenku8.net/modules/article/lastchapter.php?aid=3057&dynamic=0
- PASS 恢复阅读位置时工具栏保持可见
- PASS 真实阅读器设置面板可改主题与字号 — {"theme":"sepia","bg":"rgb(239, 226, 200)","size":"21px","panelOpen":true,"storedValue":21}
- PASS 真实阅读器恢复默认设置
- PASS 真实阅读器滚动收起工具栏并更新进度 — {"hidden":true,"progress":22}
- PASS 真实插图章节解析并加载图片 — {"figures":20,"loaded":20,"first":"https://pic.777743.xyz/3/3057/125425/165677.jpg","overflow":0}
- PASS 真实插图灯箱可打开
- PASS 真实站点没有纸间自身的运行时报错

失败：0