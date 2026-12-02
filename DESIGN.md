# dsh-clash-proxy 设计文档（v0.6）

> 状态：**P1/P1.5 已落地并实测可用**——bundle 已装进 `/data/dsh/profiles/web`，左侧 Clash 面板按 Clash Verge Rev 桌面端重做（8 页 + 流量悬浮条 + 无 emoji 渲染），DSH 自身出网已经 mihomo 代理（证据见 §19、§20、§21）。
> v0.6（2026-11-27）：面板按桌面端截图重做为 8 页控制台（新增连接/测试页、流量悬浮条），修掉数据里的 emoji 导致的「口口口」；新增 `/traffic`、`/connections`、`/connections/close` 三个后端接口，见 §21。
> v0.5（2026-11-26）：面板 UI 按桌面端重做（左栏 6 页 + 卡片式控制台），见 §20。
> v0.4（2026-11-26）：补 §19 落地记录（实施中修正的设计点、验收证据、未做项）。
> v0.2（2026-11-26）：按用户要求补充「左侧导航 Clash 入口 + 控制面板（管理订阅/节点/请求规则）」的 UI 设计（见 §13）。
> v0.3（2026-11-26）：完成 P0 冒烟测试（mihomo 运行时 9 组、DSH 代理库运行时安装/还原/子进程继承 8 组 claim 全部通过），据此修正 §7/§8/§9；新增附录 C（测试记录与证据）；P0 表标注已验证项。
> 目标：让运行在 Linux 容器里的 DeepSeek Harness（下称 DSH）通过 Clash/mihomo 代理出网。
> 硬约束：**只作用于 DSH 这个容器里的 DSH 进程树，不影响同容器其他进程，也不影响宿主机和其他容器。**

---

## 0. 结论速览

1. 不移植 Clash Verge 的 Tauri GUI，也不复用它的 Rust 核心；容器里没有 `NET_ADMIN`、没有 `/dev/net/tun`，**TUN 模式不可行**。
2. 方案是「**容器内自管一个 headless mihomo 子进程 + 把 DSH 自身的 HTTP 代理策略装进 DSH 进程**」：
   - mihomo 用 Clash 订阅（或本地 profile YAML）启动，mixed-port 只绑 `127.0.0.1`；
   - 用 DSH 自带的 `@deepseek-ai/dsh-http-proxy` API 在运行时安装全局 undici dispatcher + `HTTP(S)_PROXY` 环境变量；
   - DSH 自身请求（`web_fetch`、HTTP MCP、以及它 spawn 的 bash/curl/git 子进程）走代理；DSH 的 loopback 流量（包括到本机 bili 网关的模型请求）保持直连。
3. 该运行时安装是 DSH 内部库能力（官方文档定位为「launcher 专用」）。**2026-11-26 已冒烟通过**：独立进程可安装/还原、fetch 走代理桩、子进程继承、嵌套安装均正常（附录 C）；余下只需在「DSH 进程内 + profile bundle 导入」路径做 P0 S1 验证；兜底方案仍是写 `$DSH_HOME/.env` 后重启 DSH。
4. 交互形态：**左侧导航新增一个 Clash 入口**（注册到 `sidebar.panellist` slot），点击进入独立控制面板（`main` slot 页面），可管理**订阅、节点、请求规则**；数据经 Host 的同源 HTTP API 读取，React 页面直接渲染在 DSH 布局里（不是 iframe、不是独立网页、不改 Settings 页）。
5. 隔离性由实现方式自然保证：不改系统代理、不建 TUN/网卡、不改 `/etc`、不监听 `0.0.0.0`、不向外写数据；作用面只有 DSH 进程的 dispatcher 和它自己的环境变量。
6. Clash Verge 仓库已 fork/clone（`clash-verge-rev/clash-verge-rev`，`dev` @ `8fe3cc1f`）只作为 mihomo 配置语义的参考，本插件是独立 bundle。

---

## 1. 背景、目标与非目标

### 1.1 背景

- DSH 部署在 aarch64 Linux 容器内，容器当前**无代理出口**；web 搜索/网页抓取/远端 MCP 等需要跨境访问时不可用。
- 用户已有 Clash Verge（mihomo 内核）使用习惯；Clash Verge 本体是 Tauri 桌面 GUI（React + Rust），直接搬到 DSH 容器不可行也无必要。
- DSH 的代理模型（`docs/user/guide/network-proxy.md`）：launcher 启动时读一次 `HTTP_PROXY/HTTPS_PROXY/ALL_PROXY/NO_PROXY`，装全局 undici dispatcher；**loopback 永远直连**；**不支持 SOCKS**；bash/MCP 等子进程继承代理 env。

### 1.2 目标

- G1：用户在 DSH 里启用本插件后，DSH 发起的公网 HTTP(S) 请求经 Clash/mihomo 出站。
- G2：代理的启停、状态、订阅更新是可运维的：agent 工具 + **左侧导航「Clash」控制面板**（左侧入口 → 独立页面，管理订阅/节点/请求规则/设置）。
- G3：失败可回滚：插件停用/卸载后恢复直连，不留孤儿进程、不残留代理状态。
- G4：范围内隔离：只影响 DSH 进程树；容器内其他进程、宿主机、其他容器完全不受影响。

### 1.3 非目标（本版本）

- 不做 TUN/透明代理（环境不允许，也会违反 G4）。
- 不做系统级代理（`/etc/environment`、gsettings、iptables 等一律不碰）。
- 不接管 DSH 进程内 loopback 流量；不改 bili 网关（`127.0.0.1:18787`）自身的出站方式。
- 不移植 Clash Verge GUI；不做多用户/多租户代理。
- 不在 Settings 页内做镜像入口：控制面板是左侧导航的一级页面（与 Settings 解耦）。
- 不在本版本支持 Windows/macOS（先 Linux aarch64，代码里对 x64/arm64 做区分）。

---

## 2. 实测环境与约束

| 项 | 值 | 影响 |
|---|---|---|
| 系统 | Debian 12 bookworm，aarch64，内核 5.15.223，root，容器 | mihomo 需 `linux-arm64` 资产 |
| Capabilities | 有 `NET_BIND_SERVICE`/`NET_RAW` 等；**无 `NET_ADMIN`** | 不能建 TUN、不能改路由/iptables |
| `/dev/net/tun` | 不存在 | TUN 模式不可用 |
| DSH | `0.2.2-rc.5`，`/usr/local/lib/node_modules/@deepseek-ai/dsh` | 以该版本 API 为准 |
| Profile | `web`，`$DSH_PROFILE_DIR=/data/dsh/profiles/web` | 插件按 bundle 安装 |
| 端口占用 | `3080` DSH Web；`18787` bili 网关；`8788` 既有测试代理；`8080` cloudflared | 新代理端口需避让 |
| 网络工具 | 容器内 `ss`/`netstat` 不可用 | 端口检测用 Node `net`/`dgram` |
| 本机进程 | DSH web PID 2327；bili 网关 PID 2557；playwright-mcp PID 37350 | 其他进程不在 DSH 进程树，天然不受影响 |
| Web 控制面板 | web profile 提供 `webServer`/`connection` 服务；React 页面经 slot 渲染 | 面板只在 web profile 出现；Host agent 工具不依赖它 |

---

## 3. 上游仓库结论

| 项目 | 结论 |
|---|---|
| Clash Verge 最新仓库 | `clash-verge-rev/clash-verge-rev`（原 `zzzgydi/clash-verge` 已归档） |
| 协议/Star | GPL-3.0，约 16 万 star |
| 默认分支 | `dev` |
| 最新 release | `v2.5.10`（2026-11-03） |
| 本地检出 | fork `GzSakura1338/clash-verge-rev`，clone 于 `/data/dsh/home/Clash for dsh`，`dev` @ `8fe3cc1f`，remote：origin=fork、upstream=parent |
| mihomo（内核） | `MetaCubeX/mihomo` 最新 `v1.19.34`（2026-11-11）；aarch64 资产 `mihomo-linux-arm64-v1.19.34.gz`（约 19.7 MB） |

**只用 Clash Verge 作参考**：其 `src-tauri/src/config/{profiles,clash,verge,port,dns,snapshot,mixed_port}.rs` 与 `src-tauri/src/feat/{profile,config}.rs` 展示了「订阅 → profile → 合并增强 → 生成 mihomo config」的语义。插件会**重新实现最小子集**，不拷贝其 Rust 代码（避免 GPL 传染与维护负担）。

---

## 4. 总体架构

```
┌ DSH 容器（只动虚线框内）──────────────────────────────────────────┐
│                                                                   │
│  DSH Host 进程 (node)                                             │
│   ├─ 模型调用 ──► 127.0.0.1:18787 bili 网关 ──► …   （loopback 直连）│
│   ├─ web_fetch / web_search ┐                                     │
│   ├─ 远端 HTTP MCP          ├─ globalThis.fetch（全局 dispatcher） │
│   ├─ bash / git / gh 子进程 ┘   + HTTP(S)_PROXY 环境变量            │
│   │                        │                                      │
│   │                        ▼                                      │
│   │            127.0.0.1:<mixedPort>（mihomo 子进程，仅监听 loopback）│
│   │                        │                                      │
│   │                        └──► 订阅节点 / 上游 HTTP 代理            │
│   └─ 插件 Host：config / 凭据 / supervisor / 工具 / HTTP API        │
│                                                                   │
│  其他进程（bili 网关、cloudflared…）—— 不受影响                      │
└───────────────────────────────────────────────────────────────────┘
       宿主机的系统代理、其他容器、宿主机网络：完全不碰
```

> 控制面板在**浏览器**（DSH Web）里以 React 组件渲染，不是容器内进程；它通过同源 HTTP API 访问插件 Host，因此不额外增加容器内监听端口或权限。

### 4.1 为什么是这套架构

| 备选 | 否决理由 |
|---|---|
| TUN 模式 | 无 `NET_ADMIN`、无 `/dev/net/tun`；且会改路由，违反隔离约束 |
| 系统代理（环境级） | DSH 不读系统代理；写 `/etc` 会波及同容器其他进程 |
| 移植 Clash Verge GUI/core | Tauri/Rust 依赖重、无 GUI 需求；与本任务目标不符 |
| SOCKS | DSH 明确不支持 SOCKS（会报错并跳过） |
| 在 DSH 里 patch fetch | 破坏面大，且绕过 DSH 官方 dispatcher 机制；不采用 |
| 每个请求临时开代理 | 无意义；需要长驻本地代理监听 |

---

## 5. 组件与职责

| 组件 | 文件（规划） | 职责 |
|---|---|---|
| 插件入口 | `index.js` | `export function apply(ctx, config)`；`inject` 里声明 `subprocess`/`credentials`/`tools` 等；用 `ctx.effect` 持有所有资源 |
> 后端模块已于重构后迁到 `src/`（`lib/` 与 `server/` 已删除）：下面的模块表保留重构前的职责划分（路径已改写为现行位置），逐文件对照见 §5.1。

| 配置 schema | `src/infra/config.js` | `Config` schema + 默认值；配置经 DSH 配置校验 |
| 凭据 | `src/infra/credentials.js` | 订阅 URL、mihomo 控制器 secret 等走 `ctx.credentials.modifyRecord()`（键按插件 scope 命名），不进 config |
| 二进制管理 | `src/kernel/binary/resolve.js` | 解析/下载 mihomo（arm64/x64），sha256 校验，缓存到 `$DSH_HOME/cache/…`，版本 pin |
| Profile 管理 | `src/profile/compose.js` | 订阅下载（或本地 YAML）、缓存、原子写、生成最终 mihomo config |
| Supervisor | `src/kernel/supervisor.js` | mihomo 子进程的 spawn/健康检查/重启/退出处理/日志环形缓冲；用 `ctx.subprocess` |
| 控制器客户端 | `src/control/client.js` | mihomo REST API（`/version`、`/configs`、`/proxies`、delay 测试） |
| 代理策略安装 | `src/egress/policy.js` | 包装 `@deepseek-ai/dsh-http-proxy` 的 `installProxyFromEnvironment`，负责安装/还原/状态 |
| 服务与工具 | `src/app/service.js` | Host service 方法（status/start/stop/…）+ 注册 `clash_proxy` 工具 + 可选 slash command |
| 控制面板前端 | `client/src/index.js` | 左侧导航入口（`sidebar.panellist`）+ `main` slot 页面（概览/订阅/节点/规则/设置），React 组件，同源 `fetch` 调 Host API |
| 控制面板 API | `src/host/routes/register.js` | `ctx.webServer.register` 的 `/dsh-clash-proxy/api/*` 路由；Host 请求门 + same-origin 校验 + JSON 响应 + secret 脱敏 |

### 5.1 旧文件 → 现行路径对照

重构前 13 个 `lib/*` 与 `server/routes.js` 的对应关系（`lib/`、`server/` 均已删除）：

| 旧文件 | 现行位置 |
|---|---|
| `lib/config.js` | `src/infra/config.js`（默认值/schema/可编辑字段）、`src/infra/normalize.js`（归一与 patch 校验）、`src/infra/values.js`（枚举与重启字段） |
| `lib/credentials.js` | `src/infra/credentials.js`、`src/infra/controller-secret.js`、`src/infra/credential-service.js`、`src/infra/webdav-credentials.js` |
| `lib/errors.js` | `src/infra/errors.js`（64 码）、`src/infra/log.js`（脱敏） |
| `lib/binary.js` | `src/kernel/binary/{resolve,download,verify,record}.js` |
| `lib/supervisor.js` | `src/kernel/{supervisor,args,readiness,health}.js`、`src/kernel/startup-script.js` |
| `lib/controller.js` | `src/control/{client,version,configs,proxies,rules,connections,traffic,providers,ports}.js` |
| `lib/proxy-policy.js` | `src/egress/{policy,expectation,dispatcher}.js` |
| `lib/profile-store.js` | `src/profile/{store,item,fetch,local}.js`、`src/infra/{ids,fs-atomic,yaml}.js` |
| `lib/profile.js` | `src/profile/{compose,update}.js` |
| `lib/enhance.js` | `src/enhance/{pipeline,seq,merge,script,builtin,dns,authoritative,tunnels}.js` |
| `lib/service.js` | `src/app/service.js`（facade）、`src/app/startup.js`（Engine）、`src/app/context.js`、`src/app/ops/*`（按域操作） |
| `lib/tool.js` | `src/host/tool.js` |
| `server/routes.js` | `src/host/routes/{register,table,codes,http,body,gate,admission}.js` + `handlers/*` |
| `lib/INTERFACES.md` | `docs/backend-refactor/05-contracts.md`（契约）、`docs/DETAIL.md`（使用手册） |


---

## 6. 配置模型

### 6.1 插件 Config（`cordis.patch.yml` 行 config，可用配置编辑器修改）

| 字段 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `mode` | `'mihomo' \| 'external'` | `'mihomo'` | 自管 mihomo，或指向已存在的外部 HTTP 代理 |
| `externalProxyUrl` | string | `''` | `mode='external'` 时使用，如 `http://127.0.0.1:7890`；仅 HTTP |
| `profilePath` | string | `''` | 本地 Clash YAML（与订阅二选一） |
| `subscriptionUrl` | string | `''` | 订阅地址；**不是 secret 时可直接填**，含 token 时建议改存凭据（见 §6.2） |
| `subscriptionUserAgent` | string | `''` | 部分机场校验 UA；空则用内置默认 UA |
| `mixedPort` | number | `0` | `0`=自动选择空闲端口；否则固定 |
| `clashMode` | `'rule' \| 'global' \| 'direct'` | `'rule'` | mihomo 运行模式 |
| `autoStart` | boolean | `true` | 插件激活后是否自动拉起 |
| `failMode` | `'open' \| 'closed'` | `'open'` | mihomo 不可用时：直连（open）或阻断代理请求（closed，需慎重） |
| `noProxyExtra` | string[] | `[]` | 额外 NO_PROXY（host 或后缀；DSH 不支持 CIDR） |
| `binaryVersion` | string | `'v1.19.34'` | mihomo 版本 pin（可设 `latest`） |
| `logLevel` | `'info' \| 'debug'` | `'info'` | mihomo/插件日志级别 |
| `healthIntervalMs` | number | `60000` | 健康检查间隔 |
| `autoUpdateProfileHours` | number | `12` | 订阅自动刷新（0=关闭） |
| `testUrl` | string | `'https://www.gstatic.com/generate_204'` | 连通性/节点延迟测试 URL |

### 6.2 凭据（`ctx.credentials`，不落 config）

用 `modifyRecord()` 存的记录（键格式 `<scope>/<id>`，scope 为插件包名）：

| record id | 内容 | 用途 |
|---|---|---|
| `subscription` | `{ kind:'secret', payload:{ url } }`（含 token 的订阅 URL） | 订阅下载 |
| `controller-secret` | 随机生成的 mihomo 控制器 Bearer token | 防止本机其他进程调用控制器 |
| `external-proxy-auth` | 可选，`http://user:pass@host:port` 的认证部分 | external 模式 |

UI 只展示「已设置/来源/是否可写」，不回显值；轮换后下一次请求自动生效。

### 6.3 需要用户决定的问题

- 订阅 URL 是否含 token（决定放 config 还是 credentials）；
- 是否需要 `profilePath` 本地导入（无订阅/离线场景）；
- 默认 `clashMode` 用 `rule` 还是 `global`。

---

## 7. 数据目录与二进制

| 路径 | 用途 |
|---|---|
| `$DSH_HOME/cache/clash-proxy/mihomo/<version>/mihomo` | 内核二进制（可缓存、可重新下载） |
| `$DSH_HOME/data/clash-proxy/` | 运行时数据：订阅 YAML、生成的 config、`state.json`（当前端口/PID/版本）、`logs/` |
| `$DSH_HOME/data/clash-proxy/geo/` | `Country.mmdb` / `GeoSite.dat` 等（mihomo 可自动下载，失败则缓存优先） |

二进制下载：

- 来源 `https://github.com/MetaCubeX/mihomo/releases/download/<version>/mihomo-linux-<arch>-<version>.gz`；
- 下载后 `sha256` 与期望值比对（**实测 v1.19.34 release 没有独立 `.sha256` 资源**，只有 GitHub API 的 per-asset `digest`；插件必须固定期望 sha256 常量，v1.19.34 arm64 见附录 C）并校验 gzip 完整性 + `mihomo -v`；
- 解压 → `chmod 0755` → 原子 rename；
- **安装目录必须可执行**：本容器 `/tmp` 是 `tmpfs ... noexec`，二进制放 `/tmp` 无法执行（exec 126/EACCES）；本环境 `$DSH_HOME`（`/data/dsh`，ext4）可执行。启动前做 `access(X_OK)` 探测，失败快速报错；
- 支持 `x64`（`linux-amd64`）以备非 aarch64 部署；
- 不把二进制放进 bundle，安装时/首次启动时下载（避免仓库体积与 GPL 分发问题）。

---

## 8. mihomo 生命周期

### 8.1 启动流程

1. 读取 config + 凭据 → 决定模式（mihomo/external）。
2. （mihomo 模式）确保 profile 存在：订阅 URL 则下载；本地 `profilePath` 则复制；都没有则报错并保持直连。
3. 合成最终配置（见 §8.2），原子写入 `config.generated.yaml`。
4. 选择端口：`mixedPort` 为 0 时用 Node `net.Server` 探测空闲端口；同时选 controller 端口。
5. 生成一次性 controller secret（首次运行写入凭据）。
6. `ctx.subprocess.spawn()` 拉起 mihomo：
   - argv：`[binary, '-d', dataDir, '-f', configPath]`（不经过 shell；**实测 v1.19.34 无 `--log-file` 标志**，日志由 collect 的 stdout/stderr 环形缓冲承担）；可追加 `-ext-ctl 127.0.0.1:<ctlPort>`、`-secret <token>` 作为配置覆写的纵深防御；
   - cwd：`dataDir`；
   - **env：显式删除 `HTTP_PROXY/HTTPS_PROXY/ALL_PROXY/NO_PROXY` 与 `NODE_USE_ENV_PROXY`**（`undefined` tombstone），防止 mihomo/其辅助进程反向走代理形成环路；
   - stdout/stderr 用 collect 策略进环形缓冲（最近 N 行，供 `diagnose` 工具读取）。
7. 轮询 REST `/version`（带 secret）最长约 5s；未 ready 则读日志报错并终止。
8. 安装代理策略（§9）；更新 `state.json`（运行中、端口、版本、启动时间）。

### 8.2 生成的 mihomo 配置（对订阅 YAML 的最小覆盖）

从订阅/本地 profile 解析 YAML 后覆盖以下键；其余（proxies/proxy-groups/rules 等）原样保留。**订阅 YAML 是不可信输入**：所有能打开监听/控制器的键必须覆盖或清空（实测：只覆盖前几项不够，见附录 C 第 8 项）：

| 键 | 覆盖值 | 原因 |
|---|---|---|
| `mixed-port` | 选定端口 | 只开一个 HTTP/混合入口 |
| `port` / `socks-port` / `redir-port` / `tproxy-port` | `0` | 关闭订阅里可能存在的其他监听 |
| `allow-lan` | `false` | 不暴露给容器内其他进程/局域网 |
| `bind-address` | `127.0.0.1` | 只监听 loopback（隔离关键） |
| `external-controller` | `127.0.0.1:<ctlPort>` | 本机状态/测延迟用 |
| `secret` | 随机 token | 防本机未授权调用 |
| `external-controller-tls`（及 `-tls-*`） | `""` / 关闭 | 订阅可能自带 TLS 控制器监听 |
| `dns.listen` / `dns.listen-host` / `dns.listen-routing-mark` | `""` / 删除 / `0` | 订阅可能把 DNS 开在 `0.0.0.0:53/1053`；**必须只为隔离监听端，不能关掉解析器**（见 §19.2） |
| `dns.enable` / `nameserver` / `default-nameserver` | `true` / 保留或补 `223.5.5.5,119.29.29.29` | 订阅里的 GEOIP/GeoSite 规则与 DoH 依赖 mihomo 内部解析器；置 `false` 会让内核启动即失败 |
| `listeners` | `[]` | 订阅可自带任意 inbound 监听（实测 `0.0.0.0:19999`） |
| `external-ui` / `external-ui-url` | 清空 | 不暴露额外 HTTP 资源 |
| `authentication`（控制器用户列表） | 清空 | 只保留单个随机 secret |
| `tun.enable` | `false`（并删除 `interface-name`/`routing-mark` 等） | 无 TUN 权限，也避免改路由 |
| `mode` | 取 config `clashMode` | 用户可控 rule/global/direct |
| `log-level` | 取 config `logLevel` | 排障 |
| `ipv6` | `false`（可配置） | 减少不必要复杂度；容器 IPv6 通常不可用 |
| `geo-auto-update` | `true`（可选） | 自动拉取 Geo 数据 |
| `profile` | 删除/忽略 | 与我们无关 |

订阅响应若不是 YAML（例如 base64 编码的订阅内容），做一次 base64 解码再解析；解析失败报错并保留旧 profile。

### 8.3 停止/重启/卸载

- `stop`：先卸载代理策略（恢复 dispatcher/env），再 `terminate()` mihomo，`waitForExit()`，超时升级 kill。
- `restart`：stop → start。
- 插件 dispose（卸载/停用/profile 关闭）：`ctx.effect` 的 disposer 依序执行——移除工具/服务注册、卸载策略、终止子进程、清理计时器。
- 自动重启：`handle.done` 意外退出 → 指数退避重启（如 1s/2s/5s，最多 3 次）；连续失败则进入 `failed` 状态并视 `failMode` 决定直连或阻断，并在工具/UI 暴露原因。

### 8.4 健康检查

- 每 `healthIntervalMs`：`GET /version` + `GET /proxies` 成功即健康；失败计次触发重启。
- 用户可触发 `test`：用 `GET /proxies/<group>/delay?url=<testUrl>&timeout=5000` 测节点延迟。
- 端到端验证：用一次经代理的 `fetch` 访问 `testUrl`（或 `https://api.github.com`）并比对状态码。

---

## 9. 代理策略安装（核心机制；P0 已冒烟验证）

### 9.1 机制

`@deepseek-ai/dsh-http-proxy`（DSH 0.2.2-rc.5 自带，依赖 undici 8.11.2）导出：

- `installProxyFromEnvironment(env: EnvLookup, report, options?) => Promise<() => Promise<void>>`
- `proxyEnvironmentForChild()`、`proxyRouteFor(url)`、`createRouteDispatcher()`、`clearedProxyEnv()`

实现行为（读源码确认）：

- launcher 在第一个插件加载前调用一次，读 launch env（`$DSH_HOME/.env` 兜底）；loopback 永远直连；`NO_PROXY` 只支持 host/后缀（不支持 CIDR）；SOCKS 报错跳过。
- 安装是**可嵌套**的：`installGlobalProxy` 会记录上一层 policy/dispatcher/env，disposer 还原并关闭自己创建的 agent；`proxyRouteFor` 读的是当前 active policy。
- `proxyEnvironmentForChild()` 依据当前 active policy 给子进程加 proxy env 与 `NODE_USE_ENV_PROXY=1`（DSH `dsh-subprocess` 在 spawn 时自动调用）。

**2026-11-26 冒烟实测（独立 Node v24 进程，55 项检查全 PASS，见附录 C）**：

- 包为 **ESM-only**（`"type":"module"`，无 CJS 导出条件）→ 插件 Host 需 `await import('@deepseek-ai/dsh-http-proxy')`；CJS-only 宿主不可用（Node ≥22 的 `require(ESM)` 互操作可兜底）。
- `EnvLookup` 是**查询对象而非 map**：`{ get(name: string): { readonly value: string } | undefined }`；传普通对象报 `TypeError: env.get is not a function`。`options` 仅 `{ allowH2?: boolean }`。
- `proxyRouteFor(url)` 只接受 `URL` 对象（传字符串返回 `{proxied:false}`）。
- 安装函数自行完成全部 undici 全局设置（双 symbol `Symbol.for('undici.globalDispatcher.1'|'.2')`；依赖 undici@8.11.2，升级需复核）；env 同时写大写+小写代理名、`no_proxy=NO_PROXY='localhost,127.0.0.1,::1,[::1]'`。
- `dispose()` 后 env 与安装前**逐字节一致**、dispatcher 身份还原、后续 fetch 直连（代理桩无新请求）。
- 子进程 overlay：`NODE_USE_ENV_PROXY:'1'` + 代理名，未设置的 proxy 名用小写键 tombstone；launcher 之外初次调用返回 `{}` 不抛错；**嵌套安装时子进程 overlay 保留最外层快照**（实测）。
- 两种嵌套场景均 PASS：launcher 先装 DIRECT 策略→插件运行时叠加代理；插件运行时叠加在已有 env 策略上（inner dispose 还原 outer env）。

### 9.2 插件的做法

```js
// 伪代码，非最终实现
const launchEnv = ctx.get(DSH_LAUNCH_ENVIRONMENT_KEY) ?? process.env   // launcher 注入的启动环境快照
const desired = {
  ...launchEnv,
  HTTP_PROXY:  proxyUrl,
  HTTPS_PROXY: proxyUrl,
  ALL_PROXY:   proxyUrl,
  NO_PROXY:    [launchEnv.NO_PROXY, ...loopbackDefaults, ...config.noProxyExtra].filter(Boolean).join(',')
}
const disposeProxy = await installProxyFromEnvironment(desired, report)
// disposeProxy() 恢复前一 dispatcher/policy/env
```

要点：

- 只在插件持有期间安装；stop/disable/dispose 必须调用 disposer。
- 保留用户的 launch env 原值（`DSH_LAUNCH_ENVIRONMENT_KEY` 由 launcher 以服务形式提供）；不改别人变量。
- 自身 loopback（DSH Web、bili 网关）自动直连；DSH 子进程（bash/curl/git）由 `dsh-subprocess` 自动拿到 proxy env。
- mihomo 子进程本身要清掉 proxy env（见 §8.1）。

### 9.3 风险与兜底

| 风险 | 说明 | 兜底 |
|---|---|---|
| 官方定位为 launcher 库 | README 写「transport policy 每进程一个答案，没有比进程更窄的作用域」；运行时安装属内部能力 | **已冒烟通过**（附录 C）；保留版本适配层 + 失败时明确报错 |
| DSH 升级后源码变化 | 嵌套安装/还原语义、undici 双 symbol 桥接可能改 | 只依赖导出函数与公开类型；升级回归测试；功能开关可停用插件 |
| 从 profile 安装的 bundle 能否 import 该库（ESM-only） | 需确认 `pluginPackages` 的 module interception 对插件代码生效；只能用 `import()` | spike 验证（S1）；必要时用 `createRequire` 从 dsh 安装锚点解析，或自建锚点 |
| `NO_PROXY` 不支持 CIDR | 局域网地址会被送进代理 | mihomo 规则里 `GEOIP,LAN,DIRECT`/私网直连，或 `noProxyExtra` 列后缀 |
| ptc/workflow worker 脚本、telemetry 直连 | DSH 设计如此 | 在文档/详情页明确说明，不作为 bug |

**兜底方案（若运行时安装不可行）**：插件把代理值写入 `$DSH_HOME/.env`（DSH_HOME 内、非 profile 配置），提示用户重启 DSH。缺点：需重启、且对 `$DSH_HOME/.env` 是用户级共享文件（仍只影响 DSH 进程）。是否允许写该文件需要用户同意（在 workspace 之外）。

---

## 10. 代理边界（哪些流量走、哪些不走）

| DSH 能力 | 实际实现 | 是否走 Clash | 备注 |
|---|---|---|---|
| 模型调用 | 经 `127.0.0.1:18787` bili 网关 | **否** | loopback 恒直连；网关自身出站方式不归本插件管 |
| `web_fetch` | Host 进程 `fetch` | **是** | 走全局 dispatcher |
| `web_search` | 取决于它是直连 API 还是经 bili 网关 | **需实测** | 若 baseURL 指向 loopback，则不代理 |
| 远端 HTTP MCP | HTTP 传输走 `fetch` | **是** | stdio 本地 MCP（ghidra/recaf）无网络影响 |
| `bash` 中的 curl/git/gh | 子进程继承 proxy env | **是** | `dsh-subprocess` 自动注入 |
| subagent/workflow worker、telemetry | 按设计直连 | **否** | 文档写明 |
| playwright-mcp | DSH 子进程；浏览器自身已指定 `--proxy-server` | 部分 | 其 Node 侧请求会继承 proxy env；浏览器仍用自带代理 |
| DSH Web（浏览器 ↔ 3080） | 入站，不涉及 | 无关 | 不改监听 |

`NO_PROXY` 至少包含：`localhost,127.0.0.1,::1,[::1]`（库自动加），再加：DSH 容器内其他服务地址（如有）、用户 `noProxyExtra`；bili 网关是 `127.0.0.1` 已自动绕过。

> 说明：如果用户希望「模型调用也走 Clash」，需要改 bili 网关/LLM baseURL 的出站方式，超出本插件范围；可另行设计。

---

## 11. 隔离性：满足「只作用于 DSH 容器」约束

| 约束要求 | 设计措施 |
|---|---|
| 不影响同容器其他进程 | 只改 DSH 进程内存中的 dispatcher + DSH 自己的 `process.env`（子进程继承）；不写系统代理、不改 `/etc`、不动其他进程 |
| 不影响宿主机/其他容器 | 容器网络命名空间隔离；不暴露端口到 LAN；不建 TUN/网卡/路由 |
| 不监听外网 | mihomo `allow-lan:false` + `bind-address:127.0.0.1`；mixed-port/controller 都只绑 loopback |
| 数据不越界 | 只写 `$DSH_HOME/cache|data/clash-proxy`；日志/状态在内 |
| 可回滚 | 停用/卸载：还原 dispatcher/env、终止 mihomo、删除/保留数据可配置 |
| 不越权 | 不需要新增容器 capabilities；不要求 `NET_ADMIN`；不需要特权 |

已知边界：如果容器内还有其他进程*由 DSH 启动*（父子关系），它们会继承代理 env——这是「DSH 进程树」的应有范围；非 DSH 子进程不受影响。

---

## 12. 错误处理与回滚

| 场景 | 行为 |
|---|---|
| 无订阅/无 profile | 保持直连，状态 `unconfigured`，工具提示如何配置 |
| 订阅下载失败 | 保留旧 profile 并使用旧配置（如有）；否则直连 + `error` 状态 |
| 二进制下载/校验失败 | 不启动，报 `error` 及原因 |
| mihomo 启动失败 | 输出最近日志尾部（脱敏 secret），按 `failMode` 决定直连或阻断 |
| 运行中崩溃 | 退避重启；超限进入 `failed` |
| 端口被占 | `mixedPort=0` 时重新选端口；固定端口冲突则报错并建议改配置 |
| 策略安装失败 | 不留下半套状态：捕获后确保 disposer/回滚调用；保持直连并报错 |
| 配置编辑器拒绝 | 原样上报 DSH 的拒绝原因，不声称已保存 |
| 卸载/停用 | disposer 全量清理；再次启用从干净状态启动 |

`state` 枚举：`unconfigured` / `starting` / `running` / `stopping` / `stopped` / `error` / `failed`。

---

## 13. 用户界面：左侧导航入口与控制面板

> 用户要求（2026-11-26）：左侧导航栏新增 Clash/Proxy 入口，点击进入控制面板，管理**订阅、节点、请求规则**。因此 v1 就包含控制面板，不再推迟到 P2。

### 13.1 左侧导航入口（`sidebar.panellist`）

- 在左侧主导航（与「插件」「插件市场」「自动化」同级）新增一项；建议 `order: 10`（排在插件市场之后，可调）。
- 注册方式与已安装的 `dsh-client-ui-plugin-manager` 同构（其源码已核实）：

```ts
export const PANEL_ID = 'clash-proxy' as MainPanelId

ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
  name: 'sidebar.panellist',
  id: PANEL_ID,
  order: 10,
  label: () => t('clashProxy.panelLabel'),   // zh: Clash / en: Clash
  locale: NS,
}, ClashPanelIcon))

ctx.slots.inject('main', function* () {
  yield ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    locale: NS,
    children: { 'clashProxy.tab': { kind: 'list', scope: 'root' } },
  }, ClashProxyPage)
})
```

- 条目组件只负责**画图标**：`PropsRuntime<'sidebar.panellist'>` 提供 `{ size, active }`；label、按钮和选中态由 sidebar 统一管理。
- 第三方插件**不得** `require('@deepseek-ai/dsh-client-ui-primitives')`；图标用自绘内联 SVG，颜色走 `--dsw-alias-*` 主题 token。
- 打开方式：`ctx.layout.selectPanel(PANEL_ID)`；布局在 `main` slot 里按 `entryKey: activePanelId` 渲染本页；`ctx.layout.panelInfo` 可订阅当前面板（失活时可重置页内临时状态）。
- **不注册 `settings.section`**：Settings 里的插件行不会自动出现配置表单，本面板与 Settings 解耦。

### 13.2 控制面板信息架构（`main` slot 页面）

五个页签（Tab），覆盖用户要求的三类管理：

| Tab | 内容 | v1 |
|---|---|---|
| 概览 | 总开关（启用/停用）、状态徽章（`state`）、当前模式、当前节点/分组、mixed-port、内核版本、最近错误、「测试代理」 | 必须 |
| 订阅 | 当前订阅（脱敏 host）、更新订阅（输入 URL，写入后不回显）、立即更新、上次更新时间、本地 profile 导入 | 必须 |
| 节点 | 分组 + 节点列表、延迟徽章、切换选中节点、全部测速 | 必须 |
| 规则 | 模式切换（rule/global/direct）、规则列表（只读 + 搜索/筛选）、自定义规则追加 | 必须（只读 + 模式） |
| 设置 | mixedPort、failMode、noProxyExtra、自动更新间隔、数据目录、版本检查 | 必须 |

- 面板**不依赖会话**，全局可用；DSH 重启后从 Host 重新拉取状态。
- 空态：未配置订阅 → 订阅页显示引导；mihomo 未启动 → 节点/规则页提示「启动后可用」。
- 写操作二次确认；错误以内联 banner（含错误码）呈现；`stop`、清空订阅等危险操作用强调色。
- i18n：client 内 `ctx.locale.register(NS, { zh, en })`，与 bundle 的 `locale/*.json`（插件展示元数据）分离。
- 自适应：窄屏时 Tab 纵向、表格横向滚动；全部用主题 token，不写死颜色。

### 13.3 Host ↔ 客户端数据通道：同源 HTTP API

**结论**：Host 用 `ctx.webServer.register()` 注册**同源 HTTP 路由**，客户端 `fetch` 调用。这是已安装的 dshmarket 插件验证过的模式；不引入 Typert remote namespace（对第三方 bundle 过重），也不用 iframe 或独立 HTML 页面（会丢主题和语言）。

- 路由：`{ kind: 'prefix', path: '/dsh-clash-proxy/api' }`（`register()` 返回 disposer）。
- 安全门（与 dshmarket 一致）：每个 handler 先过 Host 请求门——
  - DSH 0.2.2-rc.5：`ctx.get('connection').requestRejection(request)`；0.2.3+：`connection.admit({ method, headers, socket: request.socket, url: <绝对 URL> })`；被拒 → JSON 401/403/503。
  - 写操作额外 same-origin 校验：`Origin` 若存在必须与请求 `Host` 一致；无 Origin 的非浏览器客户端允许；可接受 authority 与 Host 自身策略一致。
  - 响应 `cache-control: no-store`；JSON body ≤ 32 KiB；不开 CORS。
- 只在 web profile 注册：`ctx.inject(['webServer', 'connection'], (uiCtx) => uiCtx.effect(() => registerRoutes(uiCtx)))`；服务不存在则跳过（非 web profile 无面板，agent 工具仍可用）。

接口（v1）：

| Method | Path | 作用 | 要点 |
|---|---|---|---|
| GET | `/status` | 总状态 | state/端口/模式/内核版本/订阅摘要/最近错误/代理策略是否已装 |
| POST | `/start`、`/stop`、`/restart` | 生命周期 | 失败返回错误码 |
| GET/POST | `/config` | 读写插件配置（经 configEditor；返回副本，不含 secret） | 字段级更新 |
| GET | `/subscription` | 订阅摘要 | URL 只回显 host |
| POST | `/subscription` | 保存订阅 URL（写 credentials，不回显） | write-only |
| POST | `/subscription/refresh` | 立即更新订阅 | 更新时间/错误 |
| GET | `/proxies` | 分组/节点/延迟（透传 mihomo `/proxies`） | 分组树 |
| POST | `/proxies/select` | 切换节点 `{group, node}` | 调 mihomo `PUT /proxies/{group}` |
| POST | `/proxies/delay` | 测速 `{group?, nodes?}` | 延迟结果 |
| GET | `/rules` | 当前模式 + 规则列表（只读） | mode/rules |
| POST | `/rules/mode` | 切换 rule/global/direct | `{ok}` |
| GET | `/logs?lines=200` | 环形日志尾（脱敏） | 文本 |
| POST | `/test` | 经代理访问测试 URL | 结果/耗时 |

- 统一响应 `{ ok: true, data }` 或 `{ ok: false, error: { code, message } }`；错误码与 Host 的 `ClashProxyError` 对齐。
- 后续迭代可加 `/diagnose`、`/subscription/import-local`、`/rules/custom`。

### 13.4 客户端实现

- 文件 `client/client.js`，**预构建浏览器模块**，形态为 `window.__ModuleLoader__.load({ id: '<包名>', factory: require => { ... } })`（与 dshmarket 相同；id 必须等于 bundle 包名，P0 验证）。
- 模块契约（与核心 client 包一致）：导出 `apply(ctx)` + `inject = ['slots','locale']` + `name`；所有注册放在 `apply` 内并用 `ctx.effect` 持有（`dsh.client.inject` 只负责激活顺序，不提供服务对象）。
- 可用模块：`require('react')`、`require('react-dom')`、`require('react/jsx-runtime')`；**禁止** require Harness 客户端包（含 primitives）；控件自绘，CSS class 统一前缀 `clash-proxy-`。
- i18n：`apply` 里 `ctx.locale.register(NS, { zh, en })`，`const t = ctx.locale.bind(NS)`；导航 label 与页面文案统一走 `t()`。
- `package.json` 增加：

```json
"exports": { ".": "./index.js", "./client": "./client/client.js",
             "./cordis.patch.yml": "./cordis.patch.yml" },
"dsh": {
  "bundle": { "patch": "./cordis.patch.yml" },
  "client": {
    "platform": "web",
    "inject": ["@deepseek-ai/dsh-client-locale",
               "@deepseek-ai/dsh-client-ui-layout",
               "@deepseek-ai/dsh-client-ui-sidebar"]
  }
}
```

- `main` 页面组件用 React state 管理 Tab 与表单，不引入导航 store；组件在 `apply` 闭包里捕获 `t` 与 fetch 封装，无需额外 props（确需注入时用 slot 注册的 `inject: () => ({...})`）。
- 请求封装：`fetch('/dsh-clash-proxy/api/...', { credentials: 'same-origin' })`；POST 带 `content-type: application/json`；统一处理 `{ok:false}` 与网络错误。
- 无接口时（非 web profile 或插件 Host 未起）面板入口隐藏或点击后提示「控制面板接口不可用」，不阻塞 agent 工具。

### 13.5 agent 工具 `clash_proxy`（Host MVP，保留）

- 注册 **`clash_proxy`** 工具（一个 action 参数，见 `tool-design.md` 原则：短描述、参数上写规则）：

| action | 作用 | 参数 |
|---|---|---|
| `status` | 状态、端口、版本、最近错误、日志尾 | — |
| `start` / `stop` / `restart` | 生命周期 | — |
| `reload_profile` | 重新下载订阅/重载本地 profile | `force?` |
| `set_subscription` | 保存订阅 URL（写 credentials，不回显） | `url` |
| `set_profile` | 切到本地 YAML | `path` |
| `test` | 经代理访问 testUrl / 测节点延迟 | `group?`、`node?` |
| `diagnose` | 最近 N 行日志（脱敏） | `lines?` |

- 配置修改走 `ctx.fiber.entry` + `configEditor.edit(entry, current => ...)`（DSH 文档认可的唯一持久化方式）；volatile 字段就地更新。
- 可选 **slash command `/clash`**（P2）：把同一 Host service 方法暴露给会话命令。

### 13.6 展示元数据（安装前必须完成）

- `locale/en.json` + `locale/zh.json`：`meta.title` / `meta.description` / `meta.detail`（`docs/DETAIL.md`）；
- `icon.svg`（原创或可再分发，≤256 KiB）；控制面板内另有一个内联 SVG 图标（`ClashPanelIcon`）；
- `files` 列表包含运行时 `.js`、`client/`、locale、docs、icon；
- 包名 `@local/dsh-clash-proxy`，行 id `dsh-clash-proxy`。

---

## 14. 安全与合规

- **订阅是 secret**：默认走 credentials；配置文件/日志/工具输出中对 URL、controller secret 脱敏（只显示 host）。
- **控制器 secret**：随机生成，`Authorization: Bearer`；仅 loopback。
- **不把权限放大**：mihomo 以当前用户运行，不 setuid，不需要新 capabilities。
- **下载供应链**：GitHub release + sha256；失败不执行；版本 pin 可审计。
- **许可证**：mihomo 为 GPL-3.0，以独立可执行文件在运行时下载调用；插件代码不拷贝 Clash Verge 源码。若未来复用其代码片段，插件需采用兼容许可证并保留声明。
- **隐私**：提供 `noProxyExtra` 与「直连开关」；文档说明哪些流量会走代理。
- **控制面板接口**：只注册同源 HTTP 路由，全部先过 Host 请求门（`connection.requestRejection`，0.2.3+ 用 `connection.admit`）与 same-origin 校验；不开 CORS；响应 `cache-control: no-store`；JSON 请求体上限 32 KiB。
- **敏感值不出后端**：订阅 URL 只回显 host，mihomo controller secret 永不下发；设置订阅属 write-only。任何日志/状态 API 同样脱敏。

---

## 15. 分阶段实施计划与验收

### P0 可行性 spike（必须先做，不写正式插件）

| 编号 | 验证点 | 通过标准 |
|---|---|---|
| S1 | 从 profile 安装的 bundle 能 `import('@deepseek-ai/dsh-http-proxy')` | 能拿到导出函数 |
| S2 | 运行时 `installProxyFromEnvironment(desiredEnv)` 生效 | 之后 `fetch` 经本地测试代理（可复用/另起 8788 类测试代理），`proxyRouteFor` 返回 proxied |
| S3 | disposer 还原 | 卸载后 `fetch` 直连，env/dispatcher 恢复 |
| S4 | 子进程继承 | 安装后 spawn 的 bash `curl` 走代理；mihomo 子进程被清 env 后不受影响 |
| S5 | mihomo arm64 在容器跑通 | 校验通过、仅监听 127.0.0.1、`/version` 可达、config 覆盖生效 |
| S6 | 隔离 | bili 网关等其他进程无感知；容器外无监听端口 |
| S7 | 真实订阅 | 用用户订阅跑通 `web_fetch` 访问被墙站点 |
| S8 | 侧边栏入口 + 控制面板 | 新会话左侧出现 Clash 入口，点击进入面板；client bundle 加载、slot 注册无报错（顺带验证 ModuleLoader id = 包名） |
| S9 | webServer 路由与请求门 | 同源 GET/POST 正常；伪造 Host/Origin 被拒；非 web profile 不注册路由 |

> Spike 产物是一份验证记录（命令、结果、失败点），不是插件代码。
>
> **2026-11-26 冒烟进展**：S2/S3/S4 已用独立代理桩验证通过（含「launcher 先装 DIRECT 策略、再用运行时安装叠加代理」与「插件叠加在已有 env 策略上」两种场景）；S5 通过，但据此修正 2 处设计（`--log-file` 不存在、覆盖清单需扩展）；S1/S6/S7/S8/S9 仍待实施阶段验证。证据见附录 C。

### P1 Host MVP

- 交付：bundle 骨架、config/credentials、binary 下载、profile 合成、supervisor、proxy 安装、`clash_proxy` 工具（status/start/stop/test/reload/set_subscription）；**左侧导航 Clash 入口 + 控制面板（概览/订阅/节点/规则/设置五页签）及其同源 HTTP API**；locale/icon/detail；安装进当前 profile 并在新会话验证。
- 验收：
  - 启用后 `web_fetch https://github.com` 成功，`curl` 子进程走代理，`stop` 后恢复直连；
  - 左侧 Clash 入口可打开控制面板，五个页签数据正确；订阅 URL 不明文回显；切换节点/模式即时生效；
  - 重启 DSH 后插件自动恢复；卸载后无残留进程/端口/代理状态；
  - 同容器其他进程无任何变化（抽查 bili 网关/cloudflared）。

### P2 体验与运维

- slash command、订阅自动更新、节点延迟排序/搜索、自定义规则编辑、诊断页、失败退避与 `failMode`。

### P3 加固

- 多架构、版本升级流程、安装/卸载回归清单、日志轮转、崩溃恢复压测、与 DSH 新版本兼容性测试。

---

## 16. 测试计划

| 层 | 内容 |
|---|---|
| 单元 | 配置合成（覆盖字段、删除 TUN 键）、NO_PROXY 合并、端口选择、状态机、日志脱敏 |
| 集成 | 起一个本地 HTTP 代理桩（记录请求头/URL），验证 dispatcher 生效、disposer 还原、子进程继承 |
| 端口/进程 | 端口冲突、mihomo 崩溃、kill -9 后重启、dispose 的清理 |
| 隔离 | 代理前后检查同容器其他进程的 socket/行为；检查容器外无监听 |
| E2E | DSH 新会话里跑 `web_fetch`、bash `curl`、`clash_proxy test`；卸载后再次验证直连 |
| 控制面板 API | 请求门（未认证/跨源/错误 Host 拒绝）、same-origin、body 上限、错误码、secret 脱敏 |
| 控制面板 UI | 新会话出现入口、点击进入面板、五页签数据、写操作回显与确认、窄屏布局、i18n |
| 回归 | 订阅更新失败保留旧配置；无网络时工具给出明确错误 |

---

## 17. 风险与未决问题

### 风险

1. **运行时安装未文档化**（曾为最大风险）→ **已冒烟通过**（独立进程安装/还原/子进程继承/嵌套安装，见附录 C）；唯一剩余未知是在 DSH 进程内由 profile bundle 调用（S1）。失败则退到 `.env`+重启兜底。
2. **bundle 从 profile 安装时的模块解析** → P0 S1。
3. **DSH 升级导致内部 API 变化** → 版本适配 + 明确报错 + 可停用。
4. **模型/搜索流量不走 Clash** 可能不符合用户预期 → 明确边界，用户可选改 bili 网关（另行设计）。
5. **订阅/Geo 数据下载需网络**（可能被墙）→ 缓存 + 手动导入 profile 兜底。
6. **端口/孤儿进程** → 动态端口 + managed subprocess + 启动检查。
7. **NO_PROXY 不支持 CIDR** → `noProxyExtra` + mihomo 私网规则。
8. **GPL 合规** → 不复用 Clash Verge 源码；mihomo 运行时下载。
9. **订阅 YAML 的监听类键**（`external-controller-tls`/`dns.listen`/`listeners[]` 等）会绕过简单覆盖 → 必须按 §8.2 全清单清空/覆盖（已实测）。
10. **二进制所在挂载可能 `noexec`**（本容器 `/tmp` 即 noexec）→ 安装到 `$DSH_HOME`，启动前 `access(X_OK)` 探测，失败快速报错。
11. **release 无独立 checksum 资源**（v1.19.34 仅有 API per-asset digest）→ 固定期望 sha256 常量并比对。

### 待用户拍板

- **Q1**：代理模式选「容器内自管 mihomo（推荐）」还是「接入宿主机/已有外部 Clash 端口」？还是两种都留？
- **Q2**：订阅 URL 现在有吗？是否含 token（决定 secret 存储）；还是先用本地 profile 文件？
- **Q3**：默认 `rule` 还是 `global`？希望代理哪些能力（web_fetch/bash/MCP 即可，还是搜索 API 也要）？
- **Q4**：控制面板 v1 的「规则管理」深度：只读规则列表 + 模式切换（推荐），还是 v1 就要能编辑自定义规则/覆写规则？另外确认「节点测速 + 手动切换」为 v1 必须。
- **Q5**：是否接受 P0 spike 产出的验证记录约 1 个 commit 量的临时脚本/记录（不进入正式插件，不污染 Clash Verge 仓库）？
- **Q6**：左侧导航入口的显示名：`Clash`（推荐）/ `Proxy` / `Clash 代理`？
- **Q7**：除左侧导航外，是否还要 `/clash` slash command（P2）或命令面板快捷入口？

### 默认决策（P0 动手前用户未回复时采用；用户回复优先）

| 问题 | 默认取值 |
|---|---|
| Q1 | 容器内自管 mihomo（保留 external 模式为后续扩展） |
| Q2 | 有订阅则 URL 存 credentials（只回显 host）；无订阅则支持本地 profile 导入 |
| Q3 | 默认 `rule` 模式；覆盖 web_fetch/bash/MCP；搜索 API 视其 baseURL 而定（loopback 不代理） |
| Q4 | 规则只读 + 模式切换；节点测速 + 手动切换为 v1 必须 |
| Q5 | 允许 P0 临时验证脚本（本次已执行并已删除） |
| Q6 | 显示名 `Clash` |
| Q7 | `/clash` slash command 放 P2 |

---

## 18. 建议的工程结构

独立 bundle 目录（与 Clash Verge 参考仓库分开）：

```
/data/dsh/home/dsh-clash-proxy/
├── DESIGN.md                # 本文
├── package.json             # @local/dsh-clash-proxy, dsh.bundle.patch + dsh.client(web)
├── cordis.patch.yml
├── index.js
├── lib/
│   ├── config.js
│   ├── credentials.js
│   ├── binary.js
│   ├── profile.js
│   ├── supervisor.js
│   ├── controller.js
│   ├── proxy-policy.js
│   └── service.js
├── server/
│   └── routes.js            # 同源 HTTP API + Host 请求门 + 脱敏
├── client/
│   └── client.js            # 预构建浏览器模块：sidebar.panellist 入口 + main 面板
├── locale/{en,zh}.json
├── docs/DETAIL.md
└── icon.svg
```

开发循环：`plugin_manager install_bundle`（绝对目录）→ HMR 激活（新包可能需要重启以加载新模块）→ 在新会话验证；Clash Verge 仓库不改。

---

## 附录 A：关键 DSH API 事实（来源为本机安装）

| 事实 | 来源 |
|---|---|
| 代理 env 只在 launch 读取；loopback 恒直连；SOCKS 不支持；NO_PROXY 仅 host/后缀 | `docs/user/guide/network-proxy.md` |
| 五个导出函数与嵌套安装/还原语义 | `node_modules/@deepseek-ai/dsh-http-proxy`（`src/install.ts`、`src/index.ts`） |
| launcher 在首个插件前安装代理，并注入 launch env 服务 | `lib/profile-boot-QhDEDXsF.js`（`installProxyFromEnvironment`、`DSH_LAUNCH_ENVIRONMENT_KEY`） |
| 子进程代理 env + `NODE_USE_ENV_PROXY=1` | `dsh-subprocess/lib/index.js`、`proxyEnvironmentForChild()` |
| 插件持久化配置唯一途径 | `configEditor.edit(ctx.fiber.entry, …)`；secret 走 `ctx.credentials.modifyRecord()` |
| profile bundle 的模块解析拦截 | `dsh-app-boot` 的 `PluginPackages`/`createRuntimeResolution` |
| 路径解析 | `@deepseek-ai/dsh-home-paths`：`resolveDshHome()`、`dshHomePath()`、`dshCachePath()` |
| 包布局/展示要求 | dsh-doc 技能 `references/{host-plugin,plugin-development,ui-plugin,practices}.md` |
| 侧边栏入口 + `main` 页面注册 | `dsh-client-ui-plugin-manager/lib/client.js`（`sidebar.panellist` → `main` keyed 注册、`ctx.layout.selectPanel`） |
| Host HTTP 路由 API | `@deepseek-ai/dsh-host-webserver`：`ctx.webServer.register({kind:'exact'|'prefix', path, handler})`，重复路径抛错，匹配=精确 > 最长前缀 > fallback |
| 面板请求门 / same-origin / 脱敏参考 | dshmarket `lib/http.js`（`requestRejection`/`admit`、Origin 校验、`cache-control:no-store`、body 上限） |
| 客户端模块加载与契约 | dshmarket `client/client.js`：`window.__ModuleLoader__.load({id, factory})`；导出 `apply(ctx)`、`inject=['slots','locale']`、`name`；可 `require('react')` |
| `web_fetch` 走进程级 dispatcher（代理策略生效） | `dsh-web-fetch-http/lib/index.js:250` 注释「Send one GET through the process-wide dispatcher, which applies the installed proxy policy」 |
| `web_fetch-http` 不限制地址可达性（可访问私网/loopback） | 同上 README |
| 冒烟测试工具链 | `/tmp/clash-smoke`（已删除）；mihomo v1.19.34 arm64；独立 Node v24 进程 |

## 附录 B：mihomo 版本与资产

- 最新 `v1.19.34`（2026-11-11T07:01:35Z），`mihomo-linux-arm64` / `mihomo-linux-amd64`；
- Linux arm64 资产：`mihomo-linux-arm64-v1.19.34.gz` = 20,684,679 字节；解压后 57,344,126 字节静态 ELF；
- sha256（实测，与 GitHub API per-asset digest 一致）：`daaf78a6240a282cdfd75bcbf98fe321f6bd52765cc29e79f344191198f0b50f`；
- **release 无独立 `.sha256` 资源**，只能固定期望值/比对 API digest；
- 配置覆盖字段见 §8.2；REST API 路径：`/version`、`/configs`、`/proxies`、`/proxies/{name}/delay`。

## 附录 C：P0 冒烟测试记录（2026-11-26）

环境：Debian 12 aarch64 容器，root，无 `NET_ADMIN`、无 `/dev/net/tun`；Node v24.22.3；直接网络可用；所有测试只写 `/tmp/clash-smoke`，只监听 `127.0.0.1`，未改 profile / DSH 进程 / 系统状态。方法：两个并行子代理分别验证「mihomo 运行时」与「DSH 代理库运行时安装」；临时脚本与下载物在测试后删除，仅保留本附录结论。

### C.1 mihomo 运行时（9 组，全部 PASS，含 2 处设计修正）

| # | 验证项 | 结果与证据 |
|---|---|---|
| 1 | 版本/资产 | GitHub API latest = `v1.19.34`；`linux-arm64.gz` 20,684,679 B，与设计 pin 一致 |
| 2 | 下载/完整性 | HTTP 200，大小匹配；实测 sha256 与 API digest 一致（见附录 B）；`gzip -t` 通过；解压后 57,344,126 B |
| 3 | 内核版本 | `Mihomo Meta v1.19.34 linux arm64 with go1.26.11 … Use tags: with_gvisor` |
| 4 | 配置校验 | `mihomo -t` exit 0「test is successful」；loopback-only 配置（mixed-port 17897、ext-ctl 127.0.0.1:17898+secret、allow-lan false、bind-address 127.0.0.1、tun false） |
| 5 | 插件式启动 | **修正**：设计中的 `--log-file` 在 v1.19.34 **不存在**（exit 2 `flag provided but not defined: -log-file`）→ 改为 collect stdout/stderr；修正后不经过 shell 启动成功，`/proc/<pid>/cmdline` 与 argv 一致；`/proc/<pid>/environ` 确认代理 env 已清除 |
| 6 | 监听面 | 仅 `127.0.0.1:17897`（TCP+UDP）+ `127.0.0.1:17898`（TCP）；无 `0.0.0.0`、无 tcp6；容器 IP `172.18.0.2` 连接 ECONNREFUSED；19090/19091/9090 等均关闭 |
| 7 | REST 与端到端 | `/version` Bearer → 200；无/错 secret → 401；`/proxies` 200；`DIRECT` delay 200 `{\"delay\":315}`；经 mixed-port HTTP 200（0.68s）、socks5h 200（0.60s） |
| 8 | 恶意订阅覆写 | **设计修正**：只按 §8.2 原有覆盖不够——敌意配置用 `external-controller:0.0.0.0:9090`、`external-controller-tls:0.0.0.0:9443`、`dns.listen:0.0.0.0:1053`、`listeners:[0.0.0.0:19999]`、`port/socks/redir/tproxy=19090-19093`、`allow-lan:true`、`bind-address:0.0.0.0`。按**扩展后**的覆盖清单（含 ext-ctl 127.0.0.1+secret、ext-ctl-tls `""`、dns 关闭、`listeners: []`）重启：14 项断言全 PASS，仅剩 loopback 17897/17898，其余端口全关、非 loopback 拒绝、订阅 proxies 保留 |
| 9 | 干净停止 | SIGTERM → 100–200ms 退出（`Mihomo shutting down`），无残留进程/监听 |

附注：本容器 `/tmp` 为 `tmpfs ... noexec`，二进制在 `/tmp` 直接执行会 126/EACCES（测试用 memfd 启动）；插件必须装到可执行目录并在启动前探测。

### C.2 DSH 代理库运行时安装（6 组 claim + 2 组 bonus，55 项检查全 PASS）

包：`@deepseek-ai/dsh-http-proxy@0.2.2-rc.5`（随 DSH 0.2.2-rc.5），dep `undici@8.11.2`。测试：独立 Node v24.22.3 进程 + 本地 HTTP 代理桩（记录 absolute-form GET 与 CONNECT）。

| # | 验证项 | 结果与证据 |
|---|---|---|
| 1 | 独立进程可导入、五个导出 | PASS 6/6；`"type":"module"`，`import` 正常 |
| 2 | 安装生效 | PASS 15/15；env 发布 `http_proxy=HTTP_PROXY=https_proxy=HTTPS_PROXY=<stub>`、`no_proxy=NO_PROXY='localhost,127.0.0.1,::1,[::1]'`；`fetch('http://…')` 经桩（absolute-form），`fetch('https://…')` 经桩（CONNECT）；`proxyRouteFor(URL)` → `{proxied:true}`；loopback 127.0.0.1/127.0.0.2 直连、桩零记录 |
| 3 | dispose 还原 | PASS 5/5；env 与安装前逐字节一致（用户 `HTTP_PROXY` 保留、小写键移除）；dispatcher 身份还原；之后 fetch 直连（桩零记录） |
| 4 | 子进程继承 | PASS 8/8；overlay = `NODE_USE_ENV_PROXY:'1'` + 代理名（未设置者用 `undefined`/小写 tombstone）；spawn 的子 Node `fetch` 经桩；去掉 flag 的负对照直连 |
| 5 | launcher 之外初次调用 | PASS 1/1 + 18 项边界；返回 `{}` 不抛错 |
| 6 | 加载与全局设置 | PASS 4/4；ESM-only；包自身完成 undici 双 symbol 全局 dispatcher 设置 |
| A | launcher 先装 DIRECT 策略 → 插件运行时安装 | PASS 10/10；安装后 env 发布、fetch 经新桩、child overlay 生效、dispose 全清 |
| B | 插件安装叠加在已有 env 策略上（嵌套） | PASS 7/7；inner 安装把 env 指到新桩（inner fetch：旧桩 0 / 新桩 1）；**inner 的 child overlay 保留最外层值（outermost snapshot 规则）**；inner dispose 还原 outer env；outer dispose 还原用户 env |

附注（测试方法坑）：keep-alive 复用已建立的 CONNECT 隧道会让「桩未记录」看起来像直连——测试恢复直连/路由要用 **fresh origin** 或桩内记录隧道内请求，否则假阴性。

### C.3 结论与遗留

- **风险 1（运行时安装）已降级为「机制已验证」**：安装/还原/子进程继承/嵌套全部实测通过，无 launcher-boot 状态依赖。
- 仍属 P0 spike、不在本次冒烟范围：**S1**（DSH 进程内、profile 安装的 bundle 能否 `import()` 该库）、**S8/S9**（安装 bundle 后的左侧入口/面板/路由请求门）、**S6/S7**（真实订阅 + 隔离抽查）——需要临时安装 bundle 进 profile 或真实订阅，留到实施阶段第一步。
- 已据此修正文档：§0、§7（exec 挂载、无 checksum 资产→pin hash）、§8.1（移除 `--log-file`、CLI 纵深防御）、§8.2（监听类键全清单）、§9.1（API 精确形态）、§9.3（风险表）、§17（风险 9–11）。
- 清理：`/tmp/clash-smoke` 已整体删除（含下载的 mihomo 二进制与全部临时脚本），不留在 workspace/profile。

---

## 19. 落地记录（P1，2026-11-26 实测）

### 19.1 交付物

| 文件 | 行数 | 职责 |
| --- | ---: | --- |
| `index.js` | 70 | bundle 入口 `apply()`，注册 service / tool / routes 三个 effect |
| `lib/errors.js` | 158 | 错误码、脱敏、`errorDetail()`（展开 `cause` 链） |
| `lib/config.js` | 169 | schemastery 配置模型 + 默认值 |
| `lib/credentials.js` | 199 | 订阅 URL / 控制器 secret 的凭据记录（`grant` 形态） |
| `lib/binary.js` | 379 | mihomo 资产选择、下载、sha256 校验、gunzip、安装、`X_OK` 检查 |
| `lib/profile.js` | 543 | 订阅/本地 profile → 运行期 config YAML（含 §8.2 加固合成） |
| `lib/supervisor.js` | 798 | mihomo 子进程生命周期、stdout/stderr 日志环、健康/重启 |
| `lib/controller.js` | 379 | REST 客户端（`waitForController`、`ControllerClient`） |
| `lib/proxy-policy.js` | 287 | 运行时安装/还原 DSH 代理策略（`installProxyPolicy`） |
| `lib/service.js` | 1308 | 业务服务：状态机、订阅、节点、规则、测试、诊断、持久化 |
| `lib/tool.js` | 186 | `clash_proxy` agent 工具 |
| `server/routes.js` | 572 | 同源 HTTP API（`/dsh-clash-proxy/api/*`）、请求门、同源校验 |
| `client/client.js` | 2348 | 左侧入口 + 5 页签控制面板（React，预构建，无构建步骤） |
| `locale/{en,zh}.json`、`docs/DETAIL.md`、`icon.svg`、`README.md` | — | 展示元数据 |

> 依赖解析：bundle 目录内 `node_modules` 里对 `@deepseek-ai/{schemastery,dsh-tools,dsh-http-proxy,cordis}` 与 `yaml` 建了指向 DSH 安装目录的符号链接。原因见 §19.2 第 6 条。

### 19.2 实施中修正的设计点（相对 §0–§18）

1. **DNS 隔离的写法错了**：原设计为「关掉 mihomo 的 DNS」（`dns.enable=false` + 空 `nameserver`）。实测**任何带 `GEOIP/GeoSite` 规则的订阅都会启动即失败**——mihomo 要靠内部解析器下载 `geoip.metadb`，`SERVFAIL` → `configuration test failed`。正确做法是「**只为隔离监听端**」：`dns.listen=''`、删 `listen-host`、`listen-routing-mark=0`，但 `dns.enable=true` 且 `nameserver` 为空时补 `223.5.5.5/119.29.29.29`。
2. **首次启动预算 8s 不够**：冷缓存时要先下 GeoIP/GeoSite（几十 MB）。改为 `readyTimeoutMs=30000`、外层 `90000`；否则表现成「内核启动超时」而真因是还在下数据。
3. **内核日志不能因重启清空**：自动重启原先会清空日志环，导致最关键的「上一次内核为什么退出」消失。改为环只在 dispose 时丢弃，重启保留。
4. **错误信息要带 `cause` 链**：undici 把所有传输问题压成 `TypeError: fetch failed`，真因（`ECONNREFUSED`/`ENOTFOUND`/`UND_ERR_CONNECT_TIMEOUT`）在两三层 `cause` 下。加 `errorDetail()` 后错误变成 `fetch failed -> connect ECONNREFUSED 127.0.0.1:40917`。
5. **`state.json` 并发写竞争**：两个 `persistState()` 共用同一临时文件名，后完成者的 `rename` 会 `ENOENT`。临时名加 `pid+ms+seq`。
6. **profile 里 `link:` 的本地 bundle 需要自给依赖**：DSH 启动时才编译 ESM 解析拦截表，之后新装的 `link:` bundle 不在拦截层内，裸 `import '@deepseek-ai/schemastery'` 会 `ERR_MODULE_NOT_FOUND`。两种解法：重启 DSH，或 bundle 自建 `node_modules` 符号链接（本次选后者，重启后依然有效，realpath 去重保证与宿主同一模块实例）。
7. **服务缺失要优雅降级**：`ctx.tools` / `ctx.webServer` 在非 web profile 里可能不存在；原先直接抛错会让整个 bundle 激活失败，改为「拿不到就跳过注册」。
8. **凭据没有 `kind:'secret'`**：DSH credentials 只有 `api-key` / `grant` 两种记录。订阅 URL 与控制器 secret 都存为 `grant` payload（`{type:'subscription-url'|'controller-secret', ...}`）。
9. **`/proxies/select` 载荷**：`{group, node}`（不是 `name`）。
10. **子进程 env 必须显式墓碑**：`ctx.subprocess` 会用当前策略自动叠加 `proxyEnvironmentForChild()`；内核必须拿到显式 `undefined` 把 `http(s)_proxy/ALL_PROXY/NO_PROXY/NODE_USE_ENV_PROXY` 抹掉，否则内核自己被代理（自环）。

### 19.3 验收证据（本机真实运行）

- 安装：`plugin_manager install_bundle /data/dsh/home/dsh-clash-proxy` → pnpm 成功、`dsh.profile.bundles` 14 项、入口 `include:dsh-clash-proxy` 激活；左侧「Clash」入口与面板在浏览器可见（用户已自助完成订阅配置）。
- 内核：`POST /start` → `state:"running"`、`mixedPort=42351`、`controllerPort=34693`、`kernelVersion=v1.19.34`；`GET /diagnose` 六项检查全 `ok`；`time` 0.35s（热缓存）。
- 出网（关键）：mihomo 日志实录
  - `[TCP] 127.0.0.1 --> api.github.com:443 match DomainKeyword(github) using 柚子兔网络[🇭🇰香港01]` —— DSH 进程自己的 `web_fetch` 走了订阅节点；
  - `[TCP] 127.0.0.1 --> api.deepseek.com:443 match GeoIP(cn) using DIRECT` —— 模型 API 未被误伤，保持直连（规则命中）。
- 功能：`/test` → `204 in 368ms`；`/proxies` 4 组、节点真实延迟（307/328ms）、`POST /proxies/select` 生效；`/rules` 516 条、`POST /rules/mode` global/rule 往返成功；`POST /subscription/refresh` → `"reloaded":true,"via":"controller"`（热重载不重启内核）。
- 生命周期：`POST /stop` 后 DSH 直连仍可用（`failMode=open`），`/start` 重新选端口并重装策略；插件 off→on 后 `autoStart` 自动拉起内核并重装策略。

### 19.4 未做 / 与设计仍有差异

- `mode:"external"`（接外部 Clash 端点）代码在，但**未实测**；当前只验证 `mihomo` 自管模式。
- 面板未暴露 `/logs`、`/diagnose`（后端已有，前端未接）；`概览` 的 dataDir 取自 `/config`。
- 后端日志/错误文案仍是中文（面向中文用户可接受，但与 §14 的「英文注释/日志」约定不一致）。
- profile 的 `pnpm-workspace.yaml` 里留了 `minimumReleaseAge: 0` 临时块：pnpm 11 默认 24h 新包保护，`dsh-claude-style@0.22.3` 发布 17.9h 未满窗口导致 lockfile 校验失败（与本插件无关）；24h 窗口过后可删。
- 未做用户可见的「订阅导入本地文件」按钮（前端回退到 `POST /config {profilePath}`）。

### 19.5 后续（P2/P3）

P2：按域名命中统计展示、策略组可视化编辑入口、订阅定时更新的 UI 反馈、节点测速断点续测。
P3：多订阅管理（多 profile 并存）、`mode:"external"` 实测与文档、外部 Clash 端点（含 socks5）适配。

## 20. 面板 UI 重做（v0.5，对齐桌面端）

用户反馈原文（m01396）："UI也要和桌面端的差不多 你这样我看不懂太乱"。v0.2 的 5 个顶部页签（Overview/Subscription/Proxies/Rules/Settings）+ 英文文案被判为"看不懂、太乱"，因此按 Clash Verge Rev 桌面端的信息架构重做，宿主 API 与槽位注册完全不变。

### 20.1 结构

- 仍然是一个侧栏入口（`sidebar.panellist`，id `clash-proxy`，order 10，label "Clash"）+ 一个 `main` 面板（key `clash-proxy`），不改注册方式。
- 面板内部自带 168 px 左栏（窄屏 48 px 图标栏）：**品牌头（Clash + 状态点）→ 首页 / 代理 / 订阅 / 规则 / 日志 / 设置 → 底部版本 + 运行状态**；右栏是内容区，顶部有页面标题、副标题、`中/EN` 语言切换与 `刷新`。
- 页面内容按桌面端信息块组织：
  - **首页**：内核状态卡（运行时长/混合端口/控制端口/程序版本/内核版本/故障模式 + 停止/重启内核）、代理模式卡（规则/全局/直连分段）、出口测试卡、当前节点卡（各策略组当前节点 + 延迟）。
  - **代理**：每个策略组一张卡（组名 + 类型 + 节点数 + 当前节点 + 测试全部延迟/收起），组内节点网格瓦片（两行：名称 + 延迟胶囊/选中勾），与 Verge 的 `proxy-item-mini` 同构。
  - **订阅**：更新订阅卡（状态、订阅主机、上次更新、配置文件路径、立即更新）、订阅 URL 卡（不回显、保存覆盖）。
  - **规则**：规则表（序号/类型/内容/策略）+ 搜索框 + 模式切换 + `已渲染 N / M` 计数 + 显示全部展开。
  - **日志**：等宽日志视图（时间/级别/消息）+ 级别过滤 + 跟进最新 + 行数选择；宿主与内核日志时间戳统一按浏览器本地时区显示。
  - **设置**：运行时设置（模式/外部 URL/配置文件/UA/端口/分流模式/自动启动/故障模式）、高级设置（NO_PROXY 追加、内核版本、日志级别、健康检查、订阅自动更新、测试 URL）、只读信息（数据目录、运行期配置路径、内核版本、订阅来源）、诊断卡（运行诊断 → 6 项检查逐项 ✓/✗）。
- 视觉：继续只用 DSH 主题 token（`--dsw-alias-*`、`--dsw-radius-*`、`--dsw-focus-ring-*`），插件自有 CSS 全部 `clash-proxy-` 前缀；延迟配色改用 Verge 桌面端语义色（<250 ms 绿、250–399 ms 蓝、≥400 ms 橙、超时/错误 红），不再依赖会在暖色皮肤下变成橙色的 `--clash-primary`。

### 20.2 本轮修掉的 6 个缺陷

1. **设置页所有输入框空白**（严重）：`selectRow`/`textRow` 把 i18n 键当字段名用（`form['settingsProfilePath']`），改为 `(field, labelKey, hintKey)`，11 个字段名（mode/externalProxyUrl/profilePath/subscriptionUserAgent/mixedPort/failMode/binaryVersion/logLevel/healthIntervalMs/autoUpdateProfileHours/testUrl）全部接到真实配置键。
2. 设置页右侧「高级设置」误用「运行时设置」标题 → 新增 `settingsAdvanced`/`settingsAdvancedHint` 文案（中/EN）。
3. 规则页 `显示 516 / 516` 与实际渲染 80 行不符 → 工具栏只报匹配数，展开行报 `已渲染 N / M`。
4. 日志时间戳混用：内核行是 `+08:00` 本地时间，宿主行是 ISO UTC 且被原样截断 → 统一解析带时区的 ISO 后按浏览器本地时区输出 `HH:MM:SS`。
5. 节点瓦片只有 112 px，长中文名/旗帜被截成 2–3 个字符 → 网格 `minmax(150px,1fr)` + 两行瓦片（名称整行省略号，第二行延迟胶囊 + 选中勾）。
6. 延迟中段（250–399 ms）用主题主色，在 claude 暖色皮肤下与 ≥400 ms 警告色无法区分 → 新增 `--clash-delay-fast: #0A84FF` 与 `is-fast` 分类。

### 20.3 验收证据（2026-11-26，真实 DSH web + 无头 Chromium 141）

- bundle 重新发布：`client/client.js` 151,709 B / 3324 行，manifest `rev=9df60fc31359`，服务端 151,788 B（含 sourcemap 尾注），`node --check` 通过；面板在浏览器内为唯一 `style[data-clash-proxy]`、无 iframe。
- 重构前的六页截图存于 `docs/preview/legacy/`：`home.png`、`proxies.png`、`subscription.png`、`rules.png`、`logs.png`、`settings.png`（历史记录，不代表当前界面）。
- 设置页字段实测值：`mihomo`、`/data/dsh/data/clash-proxy/profile.yaml`、`0`、`v1.19.34`、`info`、`60000`、`12`、`https://www.gstatic.com/generate_204`，故障模式 `open（放行直连）` —— 全部非空且与 `/config` 返回值一致。
- 交互实测（无 pageerror、无插件相关 4xx）：出口测试返回结果、代理页切换节点后「当前」随之更新（自动选择 → 香港01 336 ms）、规则页切全局→切回规则有成功提示、订阅「立即更新」返回 `订阅已更新 / controller`、诊断「运行诊断」6 项全部 ✓。
- 控制台唯一 404 来自 `experimental-inspector` 的 `/api/experimental-inspector/bootstrap`（DSH 自带插件，与本插件无关）。

### 20.4 仍未做

- 节点测速目前是「测试全部延迟」串行/限并发（4 并发、单节点 12 s 超时），760+ 节点全量测速耗时较长，P2 再做增量与断点。
- 窄屏（<720 px）只做图标栏 + 单列卡片降级，未做移动端专门布局。
- `mode:"external"` 仍未实测（同 §19.4）。
## 21. 面板对齐桌面端（v0.6，2026-11-27）

用户提供了 Clash Verge Rev 的两张桌面端截图（代理组 / 订阅页），要求「长这样」，并反馈面板里有大量「口口口」渲染错误。v0.5 的六页卡片式面板在布局密度、导航项数量与信息层级上与桌面端差距明显，因此重做。

### 21.1 结构对照

| 桌面端 | 本插件 | 说明 |
| --- | --- | --- |
| 左栏 8 项（首页/代理/订阅/连接/规则/日志/测试/设置） | 同 8 项，168 px 栏，<720 px 收为 48 px 图标栏 | 品牌行 = 猫形图标 + 「Clash Verge」；激活项为实心蓝 pill |
| 左栏底部流量悬浮条（↑/↓ 速率 + 折线 + 内存） | 同（60 采样双折线 + `NN.N MB` 内存） | 速率来自 `/traffic` 增量，内存来自 mihomo `/memory` 缓存 |
| 代理组页：一张大卡 + 分组头 + 子分组小卡 + 3 列节点网格 | 同：分组头（名称/类型 chip/类型说明/测延迟/折叠/计数）、子分组小卡可点击聚焦、节点瓦片 `minmax(196px,1fr)` | 节点瓦片 = 国家 chip + 名称 + 右侧延迟色 + 协议/特性 chips；选中节点蓝色描边 + ✓ |
| 订阅页：URL 输入 + 导入/新建 + 订阅卡 | 同：`订阅文件链接` 输入 + 导入 + 新建；卡片 = profile.yaml / host / `已配置` chip / 上次更新 / 文件路径 | 使用量/到期日不解析（订阅方私有响应头，见 §21.6） |
| 连接页（实时连接表） | 新增：搜索 + 合计速率 + 清空全部 + 主机/规则/链路/上传/下载/时长表 + 行关闭 | 2 s 轮询只在页面可见时进行 |
| 测试页（分组批量测速） | 新增：选分组 + 开始/停止 + `已测 N / M` + 最快/最慢/平均 + 双列节点列表 | 前端按 ≤20 一批顺序调用 `/proxies/delay`，可取消 |
| 规则页（模式切换 + 表格） | 同：蓝色模式分段 + 搜索 + `显示 N / M` + 命中列 + 80 行首屏 + 显示全部 | |
| 日志页（级别筛选 + 跟随最新） | 同 | 时间戳统一按浏览器时区格式化为 `HH:MM:SS` |
| 设置页（分卡片） | 同：通用/内核/订阅/高级/只读信息/诊断 6 卡 | 14 个可编辑字段全部双向绑定 |

### 21.2 新增后端能力

为支撑连接页、测试页与流量悬浮条，Host 侧新增三个接口（面板 API 前缀 `/dsh-clash-proxy/api`）：

| 接口 | 说明 |
| --- | --- |
| `GET /traffic` | `{up, down, upTotal, downTotal, memoryBytes, memoryLimitBytes}`；速率由两次 `/connections` 快照增量算出（mihomo 的 `/traffic` 流首帧要 ~2 s，不适合 1 s 轮询）；内存由后台最多每 30 s 刷新一次缓存 |
| `GET /connections` | `{uploadTotal, downloadTotal, memoryBytes, connections:[{id,host,destinationIP,destinationPort,sourceIP,sourcePort,network,type,processPath,rule,rulePayload,chains,upload,download,start}]}` |
| `POST /connections/close` | body `{id?}`（`write:true`，same-origin）；缺省关闭全部，`id` 非字符串返回 `E_CONFIG_VALUE` |

- `lib/controller.js` 新增 `connections()`、`closeConnections(id?)`、`traffic()`、`memory()`；后两者走私有方法 `#readFirstJsonLine(path, timeoutMs, accept)`：NDJSON 流式接口只读首个符合断言的数据块并主动 cancel body，避免长连接泄漏（40 次轮询 fd 50→51 已验证）。`memory()` 需要一个 `Number(doc.inuse) > 0` 的断言，因为 mihomo 会先发一帧全零预热数据。
- 实测：`/traffic` 2–8 ms（下载 1.3×10⁷ B/s 时数值正确）、`/connections` ~4 ms、真实连接行（`chains:['🇭🇰香港01','柚子兔网络']`）在传输中出现、结束后消失。

### 21.3 「口口口」根因与修复

- 根因不是代码里的 emoji，而是**数据**：mihomo 节点名、分组名、链路名里含区域指示符（旗帜）与象形符号（`🇭🇰香港01`、`🇯🇵…` 等），浏览器环境没有对应字体时逐字渲染成豆腐块。
- 修复：客户端统一在展示层过 `sanitizeLabel()`：区域指示符对（`U+1F1E6..U+1F1FF`）转成两位国家码 chip（`HK`/`JP`/`US`/`MO`…），其余象形符号与变体选择符直接剔除；**API 调用、DOM 测试钩子仍用原始名称**。
- 验收：8 页 `document.body.innerText` 扫描结果为 0 个 emoji 码点、0 个 U+FFFD、0 个「口」；真实无头 Chromium 无 emoji 字体时也不再出豆腐块。

### 21.4 视觉对齐修正（在子代理产物上由 lead 逐项修）

1. 品牌行 13 px、图标 24 px、去掉状态点（原 15 px 名称在 168 px 栏里被截成「Clash V…」）。
2. 代理组页顶部补模式分段（规则/全局/直连），与桌面端截图一致，且与规则页/首页的模式切换同一后端。
3. 分组头加类型说明（Selector→手动指定、URLTest→自动选择、Fallback→故障转移、LoadBalance→负载均衡）。
4. 节点名称字重 550→650，贴近桌面端加粗观感。
5. 主色固定为 Verge 蓝：`--clash-primary` 不再跟随皮肤（claude 暖色皮肤下会变成橙色），深色 `#0A84FF` / 浅色 `#007AFF`；实测深色 `rgb(10,132,255)`、浅色 `rgb(0,122,255)`。
6. 规则页计数改为 `显示 80 / 516 条规则`（原来把「已渲染」写成总数）。
7. 订阅卡标题改为文件名 `profile.yaml`，host 单列一行（原来标题与副标题都是 URL）。

### 21.5 验收证据（2026-11-27，真实 DSH web + 无头 Chromium 141）

- bundle：`client/client.js` 215,048 B / 4573 行，`node --check` 通过；manifest `rev=3b91316e8950`，服务端下发 215,127 B（含 sourcemap 尾注），sha256 前缀 `a3f5842eaf`。
- 页面断言（`v2.mjs`）：左栏 8 项按序返回；代理页 4 分组 / 286 节点；规则页首屏 80 行（共 516）；日志页 30+ 行；测试页 73 节点；连接页 4 条实时连接；流量悬浮条速率随传输变化（如 `2.3 KB/s` / `6.0 KB/s`、`104 B/s` / `275 B/s`）；设置页 6 个文本输入均有值、诊断 6 项全 ✓。控制台 0 pageerror、0 插件相关 4xx（唯一 404 是 DSH 自带 `experimental-inspector` 的 bootstrap）。
- 交互：代理组页 `规则→全局→规则` 切换成功且有提示；节点切换后「当前」变为 `香港02`；连接页行可选中且有「关闭」入口；测试页可启动/停止（`已测 N / 73`）。
- 主题：重构前深色/浅色两套截图存于 `docs/preview/legacy/`（`{page}.png` 与 `dark-{page}.png`，共 16 张）；当前实现按 `#007AFF`/`#F5F5F5`（浅）与 `#0A84FF`/`#2E303D`（深）取值，尚无实拍图。
- 窄屏 760 px：DSH 侧栏收起、面板栏保留、节点网格降为 2 列，无横向滚动。

### 21.6 仍未做

- 订阅卡的使用量/到期日未解析：那是订阅提供方的私有响应头（`subscription-userinfo`）与节点流量，mihomo `/providers` 不返回该字段；如需展示要额外解析订阅响应头，P2 再做。
- 「全局扩展覆写配置 / 全局扩展脚本」两张卡为置灰占位（对应 Verge 的 Merge / Script 功能，本插件暂不支持）。
- 测试页仍是前端顺序批次（≤20/批）而非内核侧一次性并发；连接页 2 s 轮询，未做虚拟滚动（>200 连接时表格会滚动）。
- `mode:"external"`（复用外部已运行的 Clash 端点）仍未实测（同 §19.4）。
