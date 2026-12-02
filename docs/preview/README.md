# 面板截图

当前实现**没有**可信的实拍截图：容器内没有浏览器，无法重新截图。
重构前的 16 张 PNG 移到了 `legacy/`，仅作历史记录，不代表现在的界面。

## legacy/

`legacy/{home,proxies,subscription,connections,rules,logs,test,settings}.png` 与
`legacy/dark-{...}.png` 拍于重构前（单文件 `client/client.js` + `lib/` + `server/`），
当时的页面是 8 个、卡片 9 张、浅色主色 `#007AFF`。现在是 `client/src/**` 装配的
9 个页面（多了「解锁」），配色与卡片布局都已变化，**请不要把这些图当作现状**。

## 重拍步骤

1. 重启 DSH 宿主进程，让新的 Host 代码（`src/**`）生效；
2. 打开 `http://127.0.0.1:3080`，左侧导航点「Clash」进入面板；
3. 逐个页面截图：首页 / 代理 / 订阅 / 连接 / 规则 / 日志 / 测试 / 解锁 / 设置；
4. 每页浅色、深色各一张，命名 `{page}.png` 与 `dark-{page}.png`，共 18 张；
5. 覆盖本目录（不要再放回 `legacy/`），在提交信息里注明拍摄版本与宿主 commit。
