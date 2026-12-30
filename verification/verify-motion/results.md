# 纸间 · 鼠标与主题动效回归

- PASS 鼠标光圈已挂载且无光晕背景 — {"fine":true,"reduce":false,"canvas":true,"ring":true,"halo":false,"canvasDisplay":"block","ringDisplay":"block","settingsButton":true,"settingsAfterTheme":true}
- PASS 设置按钮位于顶端深浅模式切换之后 — {"settingsButton":true,"settingsAfterTheme":true}
- PASS 慢速移动时圆环保持大小，系统鼠标隐藏 — {"width":25.9936,"filter":"brightness(1) saturate(1)","customCursor":true,"bodyCursor":"none","linkCursor":"none"}
- PASS 高速移动时圆环缩小并提亮 — {"moving":true,"width":18.1971,"filter":"brightness(1.316) saturate(1.09)"}
- PASS 停止移动后圆环回到静止尺寸并保持可见 — {"moving":false,"width":25.9936,"opacity":1,"customCursor":true}
- PASS 鼠标粒子拖尾实际绘制且没有背景光晕 — {"ringOpacity":1,"ringTransform":"translate3d(790px, 430px, 0px) translate(-50%, -50%)","haloes":0,"pixels":202}
- PASS 吸附有前置过程动画，不是瞬间吸上 — {"classes":"wk-pointer-ring is-moving is-hover is-snap","ring":{"x":968.3933029174805,"y":338.0801010131836,"width":91.29808044433594,"height":38.99839782714844,"radius":19.5},"target":{"x":1089.0825805664062,"y":276.19715309143066,"width":135.536865234375,"height":43.9984016418457,"radius":999},"targetCursor":"none","expectedWidth":143.536865234375,"midDistance":135.62964640116806}
- PASS 吸附完成后圆环匹配按钮尺寸与圆角 — {"classes":"wk-pointer-ring is-hover is-snap","ring":{"x":1088.892692565918,"y":275.74401092529297,"width":143.39744567871094,"height":51.99519348144531,"radius":26},"target":{"x":1089.0825805664062,"y":275.6466464996338,"width":135.536865234375,"height":43.9984016418457,"radius":999},"targetCursor":"none","expected":{"w":143.536865234375,"h":51.9984016418457,"r":25.99920082092285}}
- PASS 快速跨过按钮间隙时仍保持吸附而不掉回指针 — {"gapX":1161.8510437011719,"gapY":276.6466464996338,"classes":"wk-pointer-ring is-snap","ringTransform":"translate3d(1088.99px, 275.919px, 0px) translate(-50%, -50%)"}
- PASS 相邻按钮之间直接平滑过渡 — {"classes":"wk-pointer-ring is-snap is-hover is-moving","ring":{"x":1164.330436706543,"y":275.90177154541016,"width":121.29808044433594,"height":51.99519348144531,"radius":26},"target":{"x":1215.1723899841309,"y":276.19505310058594,"width":96.64263153076172,"height":43.998382568359375,"radius":999},"targetCursor":"none","expectedWidthB":104.64263153076172}
- PASS 到达第二个按钮后完成吸附 — {"classes":"wk-pointer-ring is-snap is-hover","ring":{"x":1215.0923881530762,"y":275.6461715698242,"width":104.69551849365234,"height":51.99519348144531,"radius":26},"target":{"x":1215.1723899841309,"y":275.6466464996338,"width":96.64263153076172,"height":43.9984016418457,"radius":999},"targetCursor":"none"}
- PASS 离开按钮时保留短暂吸附 — {"classes":"wk-pointer-ring is-snap is-moving","transform":"translate3d(1215.13px, 275.947px, 0px) translate(-50%, -50%)"}
- PASS 离开后缓慢回拉而不是瞬间复位 — {"classes":"wk-pointer-ring","transform":"translate3d(482.613px, 476.408px, 0px) translate(-50%, -50%)","width":53.8942}
- PASS 释放动画最终回到指针与圆形 — {"classes":"wk-pointer-ring","x":30.000000953674316,"y":600.0000915527344,"width":25.993593215942383,"pointerX":30,"pointerY":600}
- PASS 主题切换改为轻量波环与柔光罩 — {"theme":"dark","fallbackClass":false,"fx":1,"washes":1,"waves":2,"glow":0,"animations":["wk-theme-wash","wk-theme-wave","wk-theme-wave"],"totalAnimations":4}
- PASS 主题动画结束后清理浮层并保持深色主题 — {"fallbackClass":false,"fx":0,"theme":"dark"}
- PASS 页内设置面板打开并展示当前状态 — {"layer":true,"open":true,"ariaHidden":null,"role":"dialog","pointerChecked":"true","theme":"dark","focusInside":true,"expanded":"true"}
- PASS 设置面板提供光圈自定义、更多字体与数据备份 — {"fonts":["serif","sans","kai","fang","round","mono"],"color":true,"rest":true,"fast":true,"thickness":true,"particles":true,"backup":true}
- PASS 更多字体与光圈自定义颜色实时生效 — {"fontActive":true,"border":"rgb(255, 85, 0)","font":"fang","color":"#ff5500"}
- PASS 面板关闭鼠标光圆后动效消失并恢复系统鼠标 — {"fx":0,"customCursor":false,"linkCursor":"pointer","panelOpen":true,"storedPointer":false}
- PASS 面板重新打开鼠标光圆后动效恢复 — {"canvas":true,"ring":true,"halo":false,"customCursor":true,"storedPointer":true}
- PASS 设置面板 Escape 关闭并归还焦点 — {"open":false,"ariaHidden":"true","focusReturned":true,"expanded":"false"}
- PASS 顶部导航吸附框匹配可见胶囊尺寸 — {"navLink":{"x":401.330153465271,"y":41.995195388793945,"width":30.608976364135742,"height":40.000003814697266},"navSnap":{"width":50.592952728271484,"height":31.995193481445312,"cx":401.6056499481201,"cy":40.25227737426758},"expected":{"width":50.60897636413574,"height":32.000003814697266}}
- PASS 没有纸间自身的运行时报错

失败：0