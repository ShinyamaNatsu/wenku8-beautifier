# 纸间 · 我的书架回归

- PASS 书架页面重建、导航高亮与 32 本书分组 — {"page":true,"navActive":"书架","books":32,"rows":2,"groups":["默认书架","第1组书架","第2组书架","第3组书架","第4组书架","第5组书架"],"overflow":0}
- PASS 书架默认不显示顶部详情，书脊颜色与高度统一且可自定义 — {"page":true,"navActive":"书架","navShelves":true,"books":32,"rows":2,"selectedCount":0,"groups":[{"label":"默认书架","active":true,"href":"https://www.wenku8.net/modules/article/bookcase.php?classid=0"},{"label":"第1组书架","active":false,"href":"https://www.wenku8.net/modules/article/bookcase.php?classid=1"},{"label":"第2组书架","active":false,"href":"https://www.wenku8.net/modules/article/bookcase.php?classid=2"},{"label":"第3组书架","active":false,"href":"https://www.wenku8.net/modules/article/bookcase.php?classid=3"},{"label":"第4组书架","active":false,"href":"https://www.wenku8.net/modules/article/bookcase.php?classid=4"},{"label":"第5组书架","active":false,"href":"https://www.wenku8.net/modules/article/bookcase.php?classid=5"}],"overflow":0,"stageHidden":"true","stagePosition":"absolute","stageVisible":false,"roomHasStage":true,"height":228,"heights":[228,228,228,228,228,228],"colors":["rgb(31, 106, 99)","rgb(31, 106, 99)","rgb(31, 106, 99)","rgb(31, 106, 99)","rgb(31, 106, 99)","rgb(31, 106, 99)","rgb(31, 106, 99)","rgb(31, 106, 99)"],"appearance":true}
- PASS 悬停书脊后在当前位置展开预览并自动选中 — {"selectedIndex":4,"title":"崩坏世界的魔杖匠人","expectedTitle":"崩坏世界的魔杖匠人","selectedCount":1,"selectedTransform":"matrix3d(0.985244, 0, 0.263996, -0.000293328, 7.70913e-10, 1.02, -2.87708e-09, 3.19676e-12, -0.258819, 2.92017e-09, 0.965926, -0.00107325, 0, -13, 34, 0.962222)","meta":"Preview05 / 32崩坏世界的魔杖匠人作者 · 虚渊玄连载中更新 26-08-10最新章节 · 第5章继续阅读书籍详情","visible":true,"pinned":false,"position":{"top":590,"left":101,"width":510,"bookTop":317,"roomTop":244,"roomBottom":932},"overflow":0}
- PASS 书本是真 3D 体积（六面，非平面卡片） — {"transformStyle":"preserve-3d","faces":["wk-book3d-front","wk-book3d-back","wk-book3d-spine","wk-book3d-pages","wk-book3d-top","wk-book3d-bottom"]}
- PASS 展开吸附是绕 Y 轴的 3D 翻书动画，不是横向平移 — {"flying":true,"first":"translate3d(0px, 22px, -60px) rotateY(78deg) rotateX(6deg) scale(0.9)","hasFlip":true,"lateral":false}
- PASS 点击固定后滑到其他书，展示信息保持不变 — {"pinned":{"pinned":true,"title":"崩坏世界的魔杖匠人","kicker":"Pinned","closeVisible":true},"afterMove":{"pinned":true,"title":"崩坏世界的魔杖匠人","selected":1}}
- PASS 展示封面随指针 3D 倾斜 — {"tiltX":"4.9400002596494295deg","tiltY":"7.999999524338868deg","tilting":true}
- PASS 书脊方向键切换预览与焦点 — {"focusedIndex":5,"title":"我是不才恶女～雏宫蝶鼠互换传～(恶女不才，请多关照！／虽然我是不完美恶女)","expectedTitle":"我是不才恶女～雏宫蝶鼠互换传～(恶女不才，请多关照！／虽然我是不完美恶女)","visible":true}
- PASS 外观面板打开并展示统一颜色与高度 — {"hidden":false,"expanded":"true","color":"#1f6a63","height":"228"}
- PASS 书脊颜色与高度可统一自定义并写入存储 — {"bg":"rgb(142, 59, 47)","heights":[250,250,250,250,250,250],"stored":"{\"color\":\"#8e3b2f\",\"height\":250}","colorValue":"#8E3B2F"}
- PASS 自定义书脊外观刷新后仍然保留 — {"bg":"rgb(142, 59, 47)","heights":[250,250,250,250,250,250],"panel":true}
- PASS 外观可恢复默认 — {"bg":"rgb(31, 106, 99)","height":228,"stored":"{\"color\":\"#1f6a63\",\"height\":228}"}
- PASS 进入整理模式：预览关闭并显示勾选框与批量操作栏 — {"barHidden":false,"cabManage":true,"roles":["checkbox","checkbox"],"applyDisabled":true,"count":"已选 0 本","stageVisible":false}
- PASS 点选书籍勾选后退出整理模式并恢复浏览态 — {"manageChecked":{"checked":1,"count":"已选 1 本","applyDisabled":false,"ariaChecked":"true"},"manageOff":{"barHidden":true,"cabManage":false,"checked":0,"roles":[{"role":null,"pressed":"false"},{"role":null,"pressed":"false"}]}}
- PASS 分组切换进入空书架状态 — {"books":0,"emptyText":"这一层还空着去书库挑一本，或切换到别的分组看看。去书库逛逛","activeGroup":"第1组书架","manage":false,"navActive":"书架","stage":false,"overflow":0}
- PASS 导航栏指针追光生效 — {"glowing":true,"opacity":"1","navX":"182.30410766601562px"}
- PASS 移动端书架不溢出且书层内部横向滚动 — {"overflow":0,"books":32,"rowScrollable":true,"stageWidth":327,"stagePosition":"absolute","viewport":390}
- PASS 书架支持深色主题且无溢出 — {"theme":"dark","page":true,"titleColor":"rgb(232, 228, 218)","overflow":0}
- PASS 没有纸间自身的运行时报错

失败：0