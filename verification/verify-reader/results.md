# 纸间 · 阅读器自定义 / 本地进度 / 翻页样式验证

- PASS 打开章节写入本地阅读足迹 — {"recent":{"at":1798608524094,"day":"2026-12-30","bookId":"3057","bookTitle":"败北女角太多了！(败犬女主太多了！)","chapterId":"184159","chapterTitle":"短篇 入殿纪念短篇《值得庆祝的事太多了！》","href":"https://www.wenku8.net/novel/3/3057/184159.htm","percent":0},"dayCount":1,"total":1}
- PASS 设置面板新增字重 / 字距 / 缩进量 / 自动隐藏 / 翻页控件 — {"weights":["400","500","600"],"pageModes":["scroll","paged"],"pageTurns":["slide","fade","none"],"ranges":["fontSize","lineHeight","letterSpacing","width","paragraphGap","indentSize"],"toggles":["indent","align","autoHideBars"],"animHidden":true,"hint":"切换章节"}
- PASS 滚动模式下翻页动画组默认隐藏且快捷键提示区分模式 — {"weights":["400","500","600"],"pageModes":["scroll","paged"],"pageTurns":["slide","fade","none"],"ranges":["fontSize","lineHeight","letterSpacing","width","paragraphGap","indentSize"],"toggles":["indent","align","autoHideBars"],"animHidden":true,"hint":"切换章节"}
- PASS 字距滑块生效（0.08em） — {"weight":"600","fontWeight":"600","indent":47.5,"letterSpacing":1.52,"fontActive":true}
- PASS 首行缩进量滑块生效（2.5em） — 47.5
- PASS 字重按钮切换生效（600）
- PASS 关闭自动隐藏后滚动不收起工具栏
- PASS 切换到左右分页并进入分页版式 — {"mode":"paged","bodyClass":true,"pct":"1/6","viewportWidth":760,"sheetWidth":760,"overflow":"hidden","controls":"block","columns":"760px","transform":"matrix(1, 0, 0, 1, 0, 0)"}
- PASS 分页视口只显示一页宽并裁剪相邻列 — {"mode":"paged","bodyClass":true,"pct":"1/6","viewportWidth":760,"sheetWidth":760,"overflow":"hidden","controls":"block","columns":"760px","transform":"matrix(1, 0, 0, 1, 0, 0)"}
- PASS 点击下一页前进一页 — {"before1":{"pct":"1/6","x":0},"after1":{"pct":"2/6","x":-824,"nextTitle":"下一页"}}
- PASS 方向键在分页模式翻到下一页 — 2/6 → 3/6
- PASS 三种翻页动画都可选择且产生对应动效 — {"slide":{"transition":{"transition":"transform 0.34s cubic-bezier(0.2, 0.7, 0.2, 1)","opacity":""},"pctBefore":"3/6","pctAfter":"4/6"},"fade":{"transition":{"transition":"opacity 0.24s","opacity":"1"},"pctBefore":"4/6","pctAfter":"5/6"},"none":{"transition":{"transition":"none","opacity":""},"pctBefore":"5/6","pctAfter":"6/6"}}
- PASS 翻页后把章节进度写入本地存储 — {"pct":"6/6","pos":{"page":5,"pages":6,"ratio":1,"at":1798608538218},"chapter":{"path":"/novel/3/3057/184159.htm","title":"短篇 入殿纪念短篇《值得庆祝的事太多了！》","ratio":1,"percent":100,"page":5,"pages":6,"at":1798608538219},"last":{"url":"https://www.wenku8.net/novel/3/3057/184159.htm","chapterTitle":"短篇 入殿纪念短篇《值得庆祝的事太多了！》","bookTitle":"败北女角太多了！(败犬女主太多了！)","tocUrl":"https://www.wenku8.net/novel/3/3057/index.htm","at":1798608538219,"ratio":1,"percent":100,"page":5,"pages":6}}
- PASS 刷新后恢复到上次章节页 — {"before":"6/6","after":{"pct":"6/6","mode":"paged","bodyClass":true,"pos":{"page":5,"pages":6,"ratio":1,"at":1798608539133}}}
- PASS 目录展示逐章本地进度与上次读到百分比 — {"pct":"100%","lastLabel":"上次读到 · 100%","barWidth":"width: 100%;","current":true}
- PASS 书籍页展示上次阅读百分比 — {"pct":"100%","primary":"继续阅读"}
- PASS 切回滚动模式恢复正文滚动与百分比进度 — {"mode":"scroll","pagedBody":false,"pct":"100%","controls":"none","scrollY":3913.84619140625}
- PASS 滚动模式写入段落锚点与逐章百分比 — {"pct":"42%","pos":{"i":27,"off":0,"at":1798608546001,"ratio":0.4201},"chapter":{"path":"/novel/3/3057/184159.htm","title":"短篇 入殿纪念短篇《值得庆祝的事太多了！》","ratio":0.4201,"percent":42,"page":0,"pages":0,"at":1798608546002},"last":{"url":"https://www.wenku8.net/novel/3/3057/184159.htm","chapterTitle":"短篇 入殿纪念短篇《值得庆祝的事太多了！》","bookTitle":"败北女角太多了！(败犬女主太多了！)","tocUrl":"https://www.wenku8.net/novel/3/3057/index.htm","at":1798608546002,"ratio":0.4201,"percent":42,"page":0,"pages":0},"y":1644}
- PASS 刷新后滚动模式回到上次章节位置 — {"mode":"scroll","y":1648,"pct":"42%","pos":{"i":27,"off":0,"at":1798608546502,"ratio":0.4201}}
- PASS 新增的阅读设置持久化到 chrome.storage — {"align":"justify","autoHideBars":false,"font":"serif","fontSize":19,"fontWeight":600,"indent":true,"indentSize":2.5,"letterSpacing":0.08,"lineHeight":2,"pageMode":"scroll","pageTurn":"none","paragraphGap":0.55,"theme":"paper","width":760}
- PASS 移动端分页模式无横向溢出且只显示一页宽 — {"pct":"1/13","mode":"paged","overflow":0,"viewportWidth":354,"sheetWidth":354,"controls":"none","windowWidth":390}
- PASS 没有纸间自身的运行时报错

失败：0