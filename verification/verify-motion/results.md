# 纸间 · 鼠标与主题动效回归

- PASS 鼠标光圈已挂载且无光晕背景 — {"fine":true,"reduce":false,"canvas":true,"ring":true,"halo":false,"canvasDisplay":"block","ringDisplay":"block","settingsButton":true,"settingsAfterTheme":true}
- PASS 设置按钮位于顶端深浅模式切换之后 — {"settingsButton":true,"settingsAfterTheme":true}
- PASS 移动时圆环缩小并提亮，系统鼠标隐藏 — {"moving":true,"width":13.9984,"filter":"brightness(1.7) saturate(1.2)","customCursor":true,"bodyCursor":"none","linkCursor":"none"}
- PASS 停止移动后圆环回到静止尺寸并保持可见 — {"moving":false,"width":25.6971,"opacity":1,"customCursor":true}
- PASS 鼠标粒子拖尾实际绘制且没有背景光晕 — {"ringOpacity":1,"ringTransform":"translate3d(790px, 430px, 0px) translate(-50%, -50%)","haloes":0,"pixels":113}
- PASS 吸附有前置过程动画，不是瞬间吸上 — {"classes":"wk-pointer-ring is-hover is-snap is-moving","ring":{"x":968.7548065185547,"y":337.8933353424072,"width":92.59616088867188,"height":40.19231033325195,"radius":20.1},"target":{"x":1089.0825805664062,"y":276.1957550048828,"width":135.536865234375,"height":43.998382568359375,"radius":999},"targetCursor":"none","expectedWidth":143.536865234375,"midDistance":135.2233878691704}
- PASS 吸附完成后圆环匹配按钮尺寸与圆角 — {"classes":"wk-pointer-ring is-hover is-snap","ring":{"x":1088.8933029174805,"y":275.74373626708984,"width":143.39744567871094,"height":51.99519348144531,"radius":26},"target":{"x":1089.0825805664062,"y":275.6466464996338,"width":135.536865234375,"height":43.9984016418457,"radius":999},"targetCursor":"none","expected":{"w":143.536865234375,"h":51.9984016418457,"r":25.99920082092285}}
- PASS 快速跨过按钮间隙时仍保持吸附而不掉回指针 — {"gapX":1161.8510437011719,"gapY":276.6466464996338,"classes":"wk-pointer-ring is-snap is-moving","ringTransform":"translate3d(1088.98px, 275.924px, 0px) translate(-50%, -50%)"}
- PASS 相邻按钮之间直接平滑过渡 — {"classes":"wk-pointer-ring is-snap is-moving is-hover","ring":{"x":1164.1743087768555,"y":275.90477752685547,"width":121.29808044433594,"height":51.99519348144531,"radius":26},"target":{"x":1215.1723899841309,"y":276.1968936920166,"width":96.64263153076172,"height":43.9984016418457,"radius":999},"targetCursor":"none","expectedWidthB":104.64263153076172}
- PASS 到达第二个按钮后完成吸附 — {"classes":"wk-pointer-ring is-snap is-hover","ring":{"x":1215.0922660827637,"y":275.64620208740234,"width":104.69551849365234,"height":51.99519348144531,"radius":26},"target":{"x":1215.1723899841309,"y":275.6466464996338,"width":96.64263153076172,"height":43.9984016418457,"radius":999},"targetCursor":"none"}
- PASS 离开按钮时保留短暂吸附 — {"classes":"wk-pointer-ring is-snap is-moving","transform":"translate3d(1215.13px, 275.945px, 0px) translate(-50%, -50%)"}
- PASS 离开后缓慢回拉而不是瞬间复位 — {"classes":"wk-pointer-ring","transform":"translate3d(482.092px, 476.55px, 0px) translate(-50%, -50%)","width":52.8926}
- PASS 释放动画最终回到指针与圆形 — {"classes":"wk-pointer-ring","x":30.000000953674316,"y":600.0000915527344,"width":25.993593215942383,"pointerX":30,"pointerY":600}
- PASS 主题切换改为轻量波环与柔光罩 — {"theme":"dark","fallbackClass":false,"fx":1,"washes":1,"waves":2,"glow":0,"animations":["wk-theme-wash","wk-theme-wave","wk-theme-wave"],"totalAnimations":4}
- PASS 主题动画结束后清理浮层并保持深色主题 — {"fallbackClass":false,"fx":0,"theme":"dark"}
- PASS 页内设置面板打开并展示当前状态 — {"layer":true,"open":true,"ariaHidden":null,"role":"dialog","pointerChecked":"true","theme":"dark","focusInside":true,"expanded":"true"}
- PASS 面板关闭鼠标光圆后动效消失并恢复系统鼠标 — {"fx":0,"customCursor":false,"linkCursor":"pointer","panelOpen":true,"storedPointer":false}
- PASS 面板重新打开鼠标光圆后动效恢复 — {"canvas":true,"ring":true,"halo":false,"customCursor":true,"storedPointer":true}
- PASS 设置面板 Escape 关闭并归还焦点 — {"open":false,"ariaHidden":"true","focusReturned":true,"expanded":"false"}
- PASS 没有纸间自身的运行时报错

失败：0