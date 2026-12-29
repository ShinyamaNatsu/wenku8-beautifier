# 纸间 · 鼠标与主题动效回归

- PASS 鼠标移动动画已挂载且不被页面隐藏 — {"fine":true,"reduce":false,"canvas":true,"ring":true,"halo":true,"canvasDisplay":"block","ringDisplay":"block"}
- PASS 移动时圆环缩小并提亮，系统鼠标隐藏 — {"moving":true,"width":13.9984,"filter":"brightness(1.7) saturate(1.2)","customCursor":true,"bodyCursor":"none","linkCursor":"none"}
- PASS 停止移动后圆环回到静止尺寸并保持可见 — {"moving":false,"width":25.9936,"opacity":1,"customCursor":true}
- PASS 鼠标跟随光环与粒子拖尾实际绘制 — {"ringOpacity":1,"ringTransform":"translate3d(790px, 430px, 0px) translate(-50%, -50%)","haloOpacity":0.16,"pixels":3}
- PASS 悬停可交互按钮时圆环吸附为对应形状 — {"classes":"wk-pointer-ring is-hover is-snap","ringStyle":{"display":"block","opacity":"1","zIndex":"2147483001","visibility":"visible","opacityAttr":"1"},"ring":{"x":1089.0826110839844,"y":275.64664459228516,"width":143.49359130859375,"height":51.99519348144531,"radius":26},"target":{"x":1089.0825805664062,"y":275.6466464996338,"width":135.536865234375,"height":43.9984016418457,"radius":999},"haloOpacity":0,"targetCursor":"none"}
- PASS 主题切换触发扩散波环与颜色过渡 — {"theme":"dark","fallback":true,"fx":1,"waves":3,"glow":1,"display":"block","animations":["wk-theme-glow","wk-theme-wave","wk-theme-wave","wk-theme-wave"]}
- PASS 主题动画结束后清理浮层并保持深色主题 — {"fallback":false,"fx":0,"theme":"dark"}
- PASS 关闭鼠标光圆后动效消失并恢复系统鼠标 — {"fx":0,"customCursor":false,"linkCursor":"pointer","storedPointer":false}
- PASS 重新打开鼠标光圆后动效恢复 — {"canvas":true,"ring":true,"halo":true,"customCursor":true,"cursor":"none","storedPointer":true}
- PASS 没有纸间自身的运行时报错

失败：0