# 纸间 · 跨页面细节回归

- PASS 首页随机推荐以瀑布流加载首批书 — {"cards":20,"covers":20,"hoverReady":20,"columns":"4","status":"继续下滑，发现下一批书。","cardHeights":[466,509,466,509,466,509,509,466]}
- PASS 随机推荐封面悬停产生 3D 倾斜 — {"found":true,"cls":"wk-explore-cover wk-hover3d is-loaded is-hover3d","transform":"perspective(900px) translate3d(0px, -4px, 12px) rotateX(3.6deg) rotateY(6.12deg) scale(1.025)","hover3d":true}
- PASS 首页书卡封面悬停产生 3D 倾斜 — {"found":true,"cls":"wk-card-cover wk-hover3d is-hover3d","transform":"perspective(900px) translate3d(0px, -4px, 12px) rotateX(3.6deg) rotateY(6.12deg) scale(1.025)","hover3d":true}
- PASS 书库书卡封面悬停产生 3D 倾斜 — {"found":true,"cls":"wk-cat-cover wk-hover3d is-hover3d","transform":"perspective(900px) translate3d(0px, -4px, 12px) rotateX(3.6deg) rotateY(6.12deg) scale(1.025)","hover3d":true}
- PASS 书籍详情封面悬停产生 3D 倾斜 — {"found":true,"cls":"wk-book-cover wk-hover3d is-hover3d","transform":"perspective(900px) translate3d(0px, -4px, 12px) rotateX(3.6deg) rotateY(6.12deg) scale(1.025)","hover3d":true}
- PASS 旧搜索结果条目不再因固定高度而文字叠加 — [{"height":246,"clientHeight":246,"scrollHeight":246,"overflow":false},{"height":246,"clientHeight":246,"scrollHeight":246,"overflow":false},{"height":246,"clientHeight":246,"scrollHeight":246,"overflow":false},{"height":246,"clientHeight":246,"scrollHeight":246,"overflow":false}]
- PASS 通用旧页面书本图片悬停产生 3D 倾斜 — {"found":true,"cls":"wk-hover3d is-hover3d","transform":"perspective(900px) translate3d(0px, -4px, 12px) rotateX(3.6deg) rotateY(6.12deg) scale(1.025)","hover3d":true}
- PASS 没有纸间自身的运行时报错

失败：0