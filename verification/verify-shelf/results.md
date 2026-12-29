# 纸间 · 我的书架回归

- PASS 书架页面重建、导航高亮与 32 本书分组 — {"page":true,"navActive":"书架","books":32,"rows":2,"groups":["默认书架","第1组书架","第2组书架","第3组书架","第4组书架","第5组书架"],"overflow":0}
- PASS 首位书籍自动选中并吸附到展示区 — {"title":"败北女角太多了！(败犬女主太多了！)","cover":"https://img.wenku8.com/image/3/3057/3057s.jpg","read":"https://www.wenku8.net/modules/article/readbookcase.php?aid=3057&bid=9000000&cid=100000","detail":"https://www.wenku8.net/book/3057.htm"}
- PASS 书本是真 3D 体积（六面，非平面卡片） — {"transformStyle":"preserve-3d","faces":["wk-book3d-front","wk-book3d-back","wk-book3d-spine","wk-book3d-pages","wk-book3d-top","wk-book3d-bottom"],"body":true}
- PASS 悬停书脊触发选中与 3D 吸附 — {"selectedIndex":4,"title":"崩坏世界的魔杖匠人","expectedTitle":"崩坏世界的魔杖匠人","selectedCount":1,"selectedTransform":"matrix3d(0.997227, 0, 0.18287, -0.000140761, 0, 1.01386, 0, 0, -0.180371, 0, 0.983599, -0.000757106, 0, -9.00585, 23.5537, 0.98187)","flying":1,"meta":"Selected05 / 32崩坏世界的魔杖匠人作者 · 虚渊玄连载中更新 26-08-10最新章节 · 第5章继续阅读书籍详情","overflow":0}
- PASS 选中吸附是绕 Y 轴的 3D 翻书动画，不是横向平移 — {"flying":true,"first":"translate3d(0px, 22px, -60px) rotateY(78deg) rotateX(6deg) scale(0.9)","hasFlip":true,"lateral":false}
- PASS 展示封面随指针 3D 倾斜 — {"tiltX":"4.9399974731477325deg","tiltY":"8.00000057056563deg","tilting":true}
- PASS 书脊方向键切换选中与焦点 — {"selectedIndex":5,"title":"我是不才恶女～雏宫蝶鼠互换传～(恶女不才，请多关照！／虽然我是不完美恶女)","expectedTitle":"我是不才恶女～雏宫蝶鼠互换传～(恶女不才，请多关照！／虽然我是不完美恶女)","focusedIndex":5}
- PASS 进入整理模式：勾选框、批量操作栏与禁用确认 — {"barHidden":false,"cabManage":true,"roles":["checkbox","checkbox"],"applyDisabled":true,"count":"已选 0 本"}
- PASS 点选书籍勾选后退出整理模式并恢复浏览态 — {"manageChecked":{"checked":1,"count":"已选 1 本","applyDisabled":false,"ariaChecked":"true"},"manageOff":{"barHidden":true,"cabManage":false,"checked":0,"roles":[{"role":null,"pressed":"false"},{"role":null,"pressed":"false"}]}}
- PASS 分组切换进入空书架状态 — {"books":0,"emptyText":"这一层还空着去书库挑一本，或切换到别的分组看看。去书库逛逛","activeGroup":"第1组书架","manage":false,"navActive":"书架","overflow":0}
- PASS 导航栏指针追光生效 — {"glowing":true,"opacity":"1","navX":"182.30410766601562px"}
- PASS 移动端书架不溢出且书层内部横向滚动 — {"overflow":0,"books":32,"rowScrollable":true,"stageWidth":300,"viewport":390}
- PASS 书架支持深色主题且无溢出 — {"theme":"dark","page":true,"titleColor":"rgb(232, 228, 218)","overflow":0}
- PASS 没有纸间自身的运行时报错

失败：0