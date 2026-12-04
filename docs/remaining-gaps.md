# 还差什么：与 Clash Verge 的差距清单

这份文档回答两个问题：**面板离「100% 还原 Clash Verge」还差哪些东西**，以及**哪些差距是本容器环境根本做不到的**。每条都给出当前实现位置，方便直接开工。

参照实现是仓库内的 `skid/`（Clash Verge Rev 上游工作副本），不参与构建。

> 口径：`client/src/{messages,core,glyphs,css,panel,tabs/*}.js` 由 `tools/port-client.mjs` 生成，改这些文件的任何一行都必须写进 porter，否则下一次 `node tools/port-client.mjs` 会覆盖。手写模块（`client/src/lib/*.js`、`client/src/tabs/{profile-library,unlock,net-card,proxy-head,rule-providers,core-row,test-sites,test-sites-editor,tunnels-card}.js`）不受影响。

## 一、面板壳

| 现状 | 差距 | 落点 |
| --- | --- | --- |
| 左栏品牌行 + 9 项导航 + 底部流量条；窄栏 48px；右上角中/EN、刷新、状态胶囊 | Verge 还有托盘菜单、窗口控制、全局快捷键 | 容器内无桌面会话，见第五节 |
| 主题 3 档（浅/深/跟随系统）+ 自定义主色 | Verge 的 `_theme.tsx` 还提供背景模糊、字体族等细项 | `client/src/panel.js` 的 `accentStyle`；新字段需进 `src/infra/config.js` 的 `EDITABLE_FIELDS` |
| 语言 zh / en | Verge 有 15 种语言包 | `client/src/messages.js` + `locale/{zh,en}.json` |

## 二、连接页

| 现状 | 差距 | 落点 |
| --- | --- | --- |
| 11 列定义、默认显示 6 列、显隐 + 上/下移 + 重置、点表头三态排序（升/降/取消）、拖拽改列宽并持久化（`connection-table-widths`）、localStorage 持久化 | Verge 用 `@dnd-kit` 做列位置拖拽；我们用上/下移按钮，行为等价 | `client/src/lib/conn-columns.js`（`moveColumn`/`clampWidth`）、`client/src/lib/conn-sort.js` |
| 行点击打开**实时详情面板**（跟随轮询刷新、可关闭该连接） | Verge 的详情面板还可点规则目标跳转规则页 | `client/src/lib/conn-detail.js`、`client/src/tabs/conn-detail.js` |
| 速率列显示 `MB/s` + 累计量 | Verge 的 `formatConnectionTraffic` 用 `toPrecision(3)`（`1.23 MB`），我们固定一位小数 | `client/src/lib/conn-view.js` 的 `rateText`/`totalText` |
| 已关闭连接最多留 500 条、可清空 | Verge 无此历史（只有活动连接） | 自研增补，不属还原缺口 |

## 三、代理组页

| 现状 | 差距 | 落点 |
| --- | --- | --- |
| 分组卡片：定位当前节点、排序三态、显示协议、分组测速地址、筛选（含 `delay>500` / `type=trojan` 语法）、节点菜单（切换/测速/复制）、展开全部；顶部 **订阅提供者卡片**（节点数/流量/更新时间 + 单个/全部更新） | Verge 的提供者项还显示到期日（`parseExpire`） | `client/src/tabs/proxy-providers.js`；后端 `GET proxies/providers`、`PUT proxies/providers/:name` |
| 节点行渲染 `udp/xudp/tfo/mptcp/smux` 真实能力位 | Verge 还渲染节点延迟历史条 | 未做 |
| 无代理链（chain）配置 | Verge 有 proxy chain 模式（`getRuntimeProxyChainConfig`） | 未做 |
| 分组 UDP 开关为禁用占位（`data-clash-udp="unsupported"`） | mihomo 控制面不提供分组级 UDP 开关，属上游限制 | 保持占位并带 `title` 说明 |

## 四、订阅 / 配置库页

| 现状 | 差距 | 落点 |
| --- | --- | --- |
| 7 种 profile 类型、远程选项编辑（UA/间隔/自动更新）、拖拽排序、粘贴 YAML、拖文件导入（≤32 KiB）、行内 YAML 编辑器、用量/到期文本、备份 + WebDAV（上传/下载/远端列表/历史） | Verge 的 `profile-viewer`（运行时 YAML 只读视图）、`qr-viewer`（把订阅或节点导出成二维码）、`enhance-hint`（增强结果提示） | 无 `/runtime/yaml` 端点；二维码需引入渲染库（当前零依赖策略下未做） |
| merge / script 类型仅能编辑纯文本 | Verge 有 Monaco 编辑器与全局 merge/script 独立入口 | 增强管线本身已按 Verge 语义实现（`src/enhance/{seq,merge,script,builtin,cleanup,field,dns}.js`），差的是编辑体验 |

## 五、规则页

| 现状 | 差距 | 落点 |
| --- | --- | --- |
| 规则列表 + 搜索（大小写/整词/正则）+ 类型筛选 + 命中计数 `N / M` + 规则提供者卡（可更新） | Verge 的 `rule-item.tsx` 与之一致，无额外列 | — |
| `hitCount`/`hitAt`/`missCount`/`missAt` 已解析但未展示 | Verge 也不展示；若要展示需控制器支持 per-rule 统计 | `client/src/normalize.js:141-144` |

## 六、日志页

现状已覆盖：级别筛选、模块（scope）筛选、搜索、暂停、清空、导出 `.log`、最新在前。Verge 的日志页能力与之相当。

## 七、设置页

当前 28 个可写字段（`src/infra/config.js` 的 `EDITABLE_FIELDS`），分组为系统 / Clash / 外观 / 增强 / 备份 / 诊断。**禁用项都有明确原因文案**：

| 项 | 原因 |
| --- | --- |
| TUN 模式 | 容器无 `NET_ADMIN` 与 `/dev/net/tun` |
| 系统代理 | 无桌面会话 |
| 静默启动 | 需要托盘/登录项 |
| 局域网访问 | 控制面固定 `127.0.0.1` |
| DNS 覆盖 | 增强管线已强制接管 DNS |

另有 `miscSettings`、`hotkeySettings`、`developerTools`、`liteModeSettings`、`exit` 五项以「当前容器内不可用」占位（`unsupportedRow`），原因同上。

未做：服务模式安装（Verge 的 service mode）、TUN 配置对话框、DNS 配置对话框、网络接口选择、WebDAV 之外的同步方式。

## 八、环境性限制（本容器做不到）

1. **像素级视觉比对**：容器内无浏览器（`chromium`/`chrome`/`firefox` 均不存在，无 playwright），只能做结构断言（`tools/smoke-client.mjs`）与静态树断言，不能截图对比。
2. **DSH 主进程重启**：改 `/data/dsh/profiles/web/package.json` 的 `dsh.profile.bundles` 必须重启 DSH 进程才生效；只改 `client/client.js` 则「停用 → 启用」插件即可（`rev` 变化）。
3. **外部控制器模式**：`mode:"external"` 未实测。
4. **TUN / 系统代理 / 服务模式**：见第七节。

## 九、验证基线

- `node --test test/*.test.mjs` → 290 例（288 通过、2 跳过；`DSH_ITEST=1` 另跑真实内核端到端）
- `node tools/check-structure.mjs src --strict` → 无违规（86 文件 5592 行、注释 0.2%、最大 337 行 `app/startup.js`）
- `node tools/xref-check.mjs` → 60 个错误码与 HTTP 映射一一对齐
- `node tools/smoke-client.mjs` → 9 页渲染 + 槽位注册 + 交互回链

`node tools/check-structure.mjs client/src --strict` 仍有历史欠账（`messages.js` 1003 行、`css.js` 872 行等），不阻断构建，见该工具输出。
