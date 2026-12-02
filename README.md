# Clash 代理（dsh-clash-proxy）

在 DeepSeek Harness（DSH）容器内自管一个 headless mihomo 内核，让 **DSH 自身及其子进程**的 HTTP(S) 请求经 Clash 出网；左侧导航提供「Clash」控制面板管理订阅、节点与规则，agent 侧提供 `clash_proxy` 工具。作用范围只在本容器内的 DSH 进程树，不改系统代理、不建 TUN、不影响其他进程、容器或宿主机。

- 包名：`@local/dsh-clash-proxy`；bundle 行 id：`dsh-clash-proxy`
- 显示元数据：`locale/{en,zh}.json`（`meta.detail` 指向 `docs/DETAIL.md`）；图标 `icon.svg`
- 生命周期：`plugin_manager install_bundle` 安装并选择 bundle；停用/卸载时 disposer 卸载代理策略、终止 mihomo、移除工具与面板路由

> 当前状态：已在 `/data/dsh/profiles/web` 安装启用并端到端实测（内核运行、DSH 自身与 bash 子进程经订阅节点出网、面板 8 页可用、模型调用仍走 DIRECT）。设计/落地证据见 `DESIGN.md` §19–§21。
>
> 后端已按 [`docs/backend-refactor/00-index.md`](docs/backend-refactor/00-index.md) 的四层结构重构完成：`src/{infra,profile,enhance,kernel,state,control,egress,app,host}`，旧的 `lib/`、`server/` 已删除。接口契约见 [`05-contracts.md`](docs/backend-refactor/05-contracts.md)。`node --test test/*.test.mjs` 203 例（`DSH_ITEST=1` 额外跑两例真实内核端到端，含经服务门面的启停与节点切换）、`node tools/check-structure.mjs src` 无违规（84 文件 5263 行、注释 0.2%、最大文件 288 行 `app/startup.js`）、`node tools/xref-check.mjs` 64 码与 HTTP 映射一一对齐。

## 目录结构

本项目仓库即本插件本身：根目录是 `@local/dsh-clash-proxy` 的全部源码，历史参考实现（Clash Verge Rev 上游工作副本）隔离在 `skid/`，不参与构建、不随包发布。

```
Clash for dsh/
├── package.json          # @local/dsh-clash-proxy；dsh.bundle.patch + dsh.client(web)；exports/files
├── cordis.patch.yml      # 向 profile 插入行 id 为 dsh-clash-proxy 的 Host 行
├── index.js              # 唯一导出：src/host/plugin.js 的 name/inject/Config/apply
├── src/
│   ├── host/             # 边界层：plugin 组合根、clash_proxy 工具、/dsh-clash-proxy/api 路由
│   │   ├── plugin.js     # apply：建上下文 → service → 工具 → 面板路由
│   │   ├── tool.js       # 12 个 action 的 defineTool
│   │   └── routes/       # register/table/handlers + 请求门(gate/admission) + http/body/codes
│   ├── app/              # 应用层：service facade、Engine(启停编排)、ops(按域的单次操作)
│   ├── profile/          # profile 库：索引、订阅抓取、本地文件、运行期合成、自动更新
│   ├── enhance/          # 增强管线：seq/merge/script/builtin/dns/authoritative + pipeline
│   ├── kernel/           # mihomo 子进程：args/supervisor/readiness/health/binary
│   ├── control/          # mihomo REST：client/version/configs/proxies/rules/connections/traffic/ports
│   ├── media/            # 媒体解锁探测（13 个站点，并发 4、单站 15 s）
│   ├── state/            # 运行时状态、state.json 持久化、锁表、定时器注册表
│   ├── egress/           # 代理策略安装/还原、环境变量与 Dispatcher 快照、期望值比对（漂移即 E_EGRESS_EXPECTATION）
│   └── infra/            # 基础设施：config/normalize/values、credentials、errors、paths、yaml、fs、log、ids
├── client/
│   ├── src/              # 浏览器源码（ESM + React.createElement，无 JSX）：core/react/messages/glyphs/
│   │                     #   text/normalize/groups/guards/transport/hooks/css/primitives/charts/
│   │                     #   panel/entry + tabs/{home,proxies,proxy-head,rule-providers,profile,profile-library,connections,rules,logs,test,settings,unlock,net-card} + lib/ordering
│   │                     #   tabs/profile-library.js 手写配置库页；tabs/unlock.js 手写解锁页
│   ├── legacy/client.js  # 移植用的旧单文件 bundle（保真 oracle，勿手改）
│   └── client.js         # 由 tools/assemble-client.mjs 生成的单文件模块（勿手改）
├── locale/{en,zh}.json   # 插件展示元数据（`meta.detail` 指向 docs/DETAIL.md）
├── docs/DETAIL.md        # 插件详情页文档（中文为主）
├── docs/backend-refactor/ # 后端重构设计文档（00 索引 … 08 迁移批次）
├── docs/preview/         # 浅色/深色两套面板截图
├── icon.svg              # 原创图标（36×36 viewBox，透明底）
├── README.md             # 本文件（用户向说明）
├── DESIGN.md             # 设计文档 + P0 冒烟测试记录（开发参考，不随 npm 打包）
├── test/                 # node --test 单测（infra/profile/enhance/kernel/control/service/host/plugin/profiles-api）
├── tools/                # check-structure.mjs（AC-101…115）、xref-check.mjs（错误码对齐）、
│                         #   port-client.mjs（legacy → client/src）、assemble-client.mjs、smoke-client.mjs
└── skid/                 # 参考实现：Clash Verge Rev 上游 checkout（含 .git），只读对照用
```

## 安装

前提：DSH web profile（`0.2.2-rc.5` 起）；Linux 容器；`$DSH_HOME` 所在挂载允许执行二进制；容器首次运行需能访问 GitHub releases 下载 mihomo（约 20 MB）。不需要 `NET_ADMIN`、不需要新 capabilities。

1. **Agent 安装（推荐）**：让 agent 执行

   ```
   plugin_manager install_bundle "/data/dsh/home/Clash for dsh"
   ```

   `target` 必须是本目录的绝对路径。旧路径 `/data/dsh/home/dsh-clash-proxy` 现为指向本目录的符号链接，仅为已安装 profile 的 `link:` 依赖继续解析而保留。安装器负责写入 profile 的依赖与 bundle 选择，不要手改 profile 的 `package.json`/`cordis.patch.yml`。

2. **手动安装**：在 DSH 的 **插件** 面板 → **添加插件**，选择本目录。

安装后：

- bundle 会插入一行插件配置（行 id `dsh-clash-proxy`）；
- 若已配置订阅或本地 profile 且 `autoStart=true`，插件激活后会尝试自动启动 mihomo；
- 左侧主导航预期出现「Clash」入口（设计 order = 10，实际排序以页面为准）；
- agent 侧出现 `clash_proxy` 工具。

> 实测结论：**替换 `client/client.js` 不需要重启 DSH**——在「插件」面板停用再启用该 bundle（`plugin_manager set_plugin include:dsh-clash-proxy` false→true）即可触发模块重新发布，boot manifest 的 `rev` 变成新内容哈希，浏览器刷新后加载新代码。新安装 bundle 首次进入也是同一路径（安装后 `application:"applied"`，页面刷新即可看到入口）。

升级本 bundle 源码后：停用再启用该 bundle → 刷新页面，即可加载新的客户端模块（已多次实测）。

## 控制面板入口

- **位置**：左侧主导航，与「插件」「插件市场」「自动化」同级的一级入口，标签为「Clash」（order 10）。
- **外观**：按 Clash Verge Rev 桌面端重做的控制台——左侧 168 px 竖栏（品牌「Clash Verge」、8 个导航项、底部流量悬浮条），右侧卡片式内容区，右上角固定「中 / EN」与「刷新」。窄屏（<720 px）收为 48 px 图标栏。
- **九个页面**：
  - **出口策略自检**：健康探活成功后比对运行时模式/代际/端口与安装时的基线，漂移就重装策略并记一条 `egress` 告警；停内核会丢弃基线，重启后重新采基线；
  - **首页（含 Apple/GitHub/Google/YouTube 多站点测速）**：内核状态（state/运行时长/端口/版本/出口策略/故障模式/停止/重启）、代理模式切换、出口测试、当前节点（按分组）、系统信息；
  - **代理组**：顶部模式分段（规则/全局/直连），按分组展示节点瓦片（国家 chip + 名称 + 延迟色 + 协议 chip），可切换节点、单组测延迟、折叠、聚焦子分组；
  - **代理**：顶部「当前代理」头卡（选择器/自动/全部分组筛选，展示各组当前节点与延迟），节点网格按延迟/名称循环排序、分组级延迟测试、每个分组「隐藏不可用节点」与 `N / M` 计数；
  - **订阅**：订阅链接输入 + 导入 / 新建（保存后自动刷新），profile 卡片（文件名/host/上次更新/文件路径），Merge/Script 占位卡；
  - **连接**：实时连接表（主机/规则/链路/上传/下载/时长），搜索、合计速率、行内复选框多选 + 「关闭选中」、表格/卡片两种布局、关闭单条或清空全部（仅页面可见时 2 s 轮询）；
  - **规则**：规则提供者卡（名称/类型/行为/条数/更新时间 + 单个更新）+ 模式切换、搜索、`显示 N / M`、命中计数、80 行首屏 + 显示全部；
  - **日志**：级别筛选、跟随最新、行数选择、等宽日志视图；
  - **测试**：按分组批量测速（开始/停止、`已测 N / M`、最快/最慢/平均）；
  - **解锁**：13 个流媒体/AI 服务的解锁检测（状态 解锁/仅自制剧/受限/不可用/失败 + 应答地区），并发 4、单站超时 15 s；
  - **设置**：通用/内核/订阅/高级/只读信息/诊断 6 张卡（内核行显示已装版本并可在线更新），18 个字段双向绑定（含 IPv6、统一延迟与外观：主题/语言持久化到插件配置），诊断一键跑 6 项检查。
- **渲染约定**：节点/分组/链路名统一经展示层 `sanitizeLabel()` 处理——区域旗帜 emoji 转成 `HK`/`JP` 等国家码 chip，其余象形符号剔除；API 调用仍用原始名称。因此在没有 emoji 字体的浏览器里也不会出现「口口口」豆腐块。
- 面板**不注册** Settings 页的 section，与 Settings 解耦；空态（未配置订阅 / 内核未启动）会显示引导或「启动后可用」提示。
- 非 web profile（没有 `webServer`/`connection` 服务）不注册面板与 API 路由，面板入口不可用，但 agent 工具仍可用。

## 验证

> 以下命令是**安装后**的验证方法；本 bundle 已在该 profile 完成端到端实测（见 `DESIGN.md` §19.3、§20.3、§21.5），输出仍会随内核/订阅状态变化。

### 1. 面板 API（含请求门说明）

面板 API 复用 DSH Web 的同源 HTTP 路由，不额外监听端口。每个请求先过 DSH 的请求门（`connection.requestRejection` / `connection.admit`），写操作再做 same-origin 校验。请求门以 `Host` 头为准（防 DNS rebinding）：默认部署可接受 `127.0.0.1:3080`；未声明的 Host 会被拒绝（403），未登录时会被拒绝（401），登录检查暂时出错返回 503。

在容器内用 curl 查看状态：

```bash
curl -s -H 'Host: 127.0.0.1:3080' \
  'http://127.0.0.1:3080/dsh-clash-proxy/api/status'
```

- `Host: 127.0.0.1:3080` 必须与 DSH Web 的访问权威（`dsh web` 启动时打印的网址 / 部署声明的 trusted host）一致；用反代或 LAN 名称访问时，换成该名称对应的权威，否则请求门会拒绝。
- 统一响应形状：`{ "ok": true, "data": { ... } }` 或 `{ "ok": false, "error": { "code": "...", "message": "..." } }`。
- 端点：`GET|POST status|start|stop|restart|config|subscription|subscription/refresh|proxies|proxies/select|proxies/delay|rules|rules/mode|logs|test|diagnose`，面板专用的 `GET traffic`（速率/累计/内存）、`GET connections`（实时连接表）、`POST connections/close`（`{id?}`，缺省清空），以及 profile 库的 `GET|POST profiles`、`PATCH|DELETE profiles/:uid`、`POST profiles/:uid/select`、`GET|PUT profiles/:uid/file`、`POST profiles/reorder`、`POST profiles/:uid/refresh`、`GET rules/providers`、`PUT rules/providers/:name`、`POST core/update`、`POST geo/update`（让内核重下 geo 数据）、`GET tunnels`（运行时 tunnels 条目与 `proxy` 校验），媒体解锁的 `POST media/unlock`（`{only?}`）、出口探测的 `GET network/ip` 与宿主信息的 `GET system`，以及配置备份的 `GET backup`（导出设置与全部 profile 文件）、`POST backup`（立即写一份到 `backups/`）、`GET backups`（历史备份列表）与 `POST backup/restore`、`POST backups/restore`（按文件名或导入体恢复并重载内核）。
- 写接口（`write:true`）在带 `Origin` 头时必须与请求 Host 同源；curl 不带 `Origin` 按非浏览器客户端处理，但仍需先过请求门。
- 写接口（如 `POST /dsh-clash-proxy/api/start`）在浏览器里由面板同源发起；用 curl 时不带 `Origin` 头，按设计按「非浏览器客户端」处理，但仍必须先过请求门。不要从第三方页面跨源调用（无 CORS，且写操作要求同源）。

### 2. Agent 工具

让 agent 调用 `clash_proxy` 工具，参数示例：

```json
{ "action": "status" }
```

预期返回 `state`、mixed-port、内核版本、订阅摘要（host）、`policyInstalled`、最近错误与脱敏日志尾。`set_subscription` 的 URL 是 write-only：设置后只回显 host，不回显完整值。

### 3. 端到端

- 面板「概览」→「测试代理」：经代理访问 `testUrl`（默认 `https://www.gstatic.com/generate_204`）。
- 或让 agent 用 `bash` 执行 `curl -sS -o /dev/null -w '%{http_code}\n' https://www.gstatic.com/generate_204`（子进程会继承 DSH 注入的代理 env，经 mihomo 出网）。
- 停用插件后同样命令应恢复直连（这是回滚验证）。

### 4. 离线自测（不装插件、不改 profile）

```bash
# locale JSON 合法且 meta 字段齐全
node -e 'const fs=require("fs"); for (const f of ["locale/en.json","locale/zh.json"]) { const m=JSON.parse(fs.readFileSync(f,"utf8")); if (!m.meta || !m.meta.title || !m.meta.description || !m.meta.detail) throw new Error(f+" bad meta"); console.log(f, "ok:", m.meta.title); }'

# 图标 XML well-formed
python3 -c 'import xml.etree.ElementTree as ET; ET.parse("icon.svg"); print("icon.svg ok")'

# 大小限制（DETAIL.md ≤ 1 MiB、icon ≤ 256 KiB）
wc -c docs/DETAIL.md icon.svg
```

## `clash_proxy` 工具用法

工具名 `clash_proxy`，一个 `action` 参数加可选参数（契约见 [`05-contracts.md`](docs/backend-refactor/05-contracts.md)；最终以安装后的工具 schema 为准）：

| action | 作用 | 可选参数 |
| --- | --- | --- |
| `status` | 状态、端口、版本、订阅摘要、`policyInstalled`、最近错误、日志尾 | — |
| `start` / `stop` / `restart` | 启停内核（stop 会先卸代理策略） | — |
| `reload_profile` | 重跑增强管线并重启内核（应用当前 profile） | — |
| `refresh_subscription` | 重新下载订阅并应用 | — |
| `list_profiles` / `select_profile` | 列出 profile 库 / 切换当前 profile | `uid` |
| `set_subscription` | 保存订阅 URL（写凭据，write-only，不回显） | `url` |
| `set_profile` | 切到本地 Clash YAML | `path` |
| `test` | 经代理访问 `testUrl` / 测节点延迟 | `group`、`node` |
| `diagnose` | 最近 N 行脱敏日志尾 | `lines` |

注意：工具输出与面板 API 一样对订阅 URL 的 token、mihomo 控制器 secret 做脱敏；不要期望从这些输出里拿到 secret 原文。

## 开发与测试提示

- Host 无构建步骤：`index.js`/`src/` 是 Node ESM 源码。前端只有一步装配：`pnpm run build:client`（`node tools/assemble-client.mjs`）把 `client/src/**/*.js` 装配成 `client/client.js`（`window.__ModuleLoader__.load({ id:'@local/dsh-clash-proxy', factory })` 形态，只 require `react`）。
- `client/src` 由 `tools/port-client.mjs` 从 `client/legacy/client.js` 逐单元机械移植：单元按四空格顶层缩进切分，跨模块引用自动变成 import，因此渲染结构与旧面板逐行一致；新增页面只需改 `client/src` 后重跑 `ports:client`（移植脚本会覆盖生成文件，手工修改请落在未生成的文件外或在 legacy 源上改）。
- 改 Host 代码后：重新安装/重启相关 bundle 以加载新模块（是否需要重启待验证）；改 `client/client.js` 后需要刷新页面（HMR 是否自动生效待验证）。
- 语法检查：`node --check index.js src/**/*.js client/client.js`；测试 `pnpm test`（或 `node --test test/*.test.mjs`）；结构与错误码 + 前端冒烟 `pnpm run check`（= `check:structure` + `check:codes` + `check:client`）。
- 不安装插件也能做的离线测试放 `/tmp/clash-impl-test/<名字>/`：配置/凭据/二进制/代理策略的纯函数与 HTTP 桩测试；**不要**改 profile、不要重启 DSH、不要启动正式 mihomo 监听外网。
- 与 mihomo/DSH 版本敏感的点：`@deepseek-ai/dsh-http-proxy` 是 ESM-only 的运行时安装 API；`@deepseek-ai/dsh-subprocess` 的 `spawn`/collect 选项；`ctx.webServer.register` 与 `connection.requestRejection`/`admit` 的请求门。升级 DSH 后先跑回归（见 `DESIGN.md` §16 测试计划）。
- P0 冒烟测试记录（mihomo 运行时 9 组、DSH 代理库 8 组）在 `DESIGN.md` 附录 C；已知限制与风险见 `DESIGN.md` §10、§11、§17 及本仓库 `docs/DETAIL.md`。

## 界面截图

`docs/preview/` 下有浅色与深色两套共 16 张实拍截图（真实 DSH web + 无头 Chromium 141）：

```
docs/preview/{home,proxies,subscription,connections,rules,logs,test,settings}.png
docs/preview/dark-{home,proxies,subscription,connections,rules,logs,test,settings}.png
```

## 与 `DESIGN.md` 的关系

- `DESIGN.md` 是设计与决策来源（含 P0 冒烟测试记录与证据），`docs/backend-refactor/05-contracts.md` 是实现契约（模块导出、路由与错误码），代码按这两份实现。
- `README.md` 是本 bundle 的用户向说明；`docs/DETAIL.md` 是插件管理器的详情页文档（`locale/*.json` 的 `meta.detail` 指向它）。
- 如果实现与设计/契约出现偏差，以实际实现和 `DESIGN.md` 的「风险与未决问题」为准，并应同步更新本 README 与 `docs/DETAIL.md`；不要把「设计如此」当成「已验证如此」。

## 许可与第三方

- mihomo（Clash.Meta）为 GPL-3.0 许可证，本插件不在仓库内分发其二进制，而是在运行时从 GitHub release 下载并校验固定 sha256 后调用；插件代码为独立实现，不复制 Clash Verge 源码。
- 若后续复用第三方代码片段，需在实现处保留相应许可证声明并保持许可证兼容。
