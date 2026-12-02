# Clash 代理（dsh-clash-proxy）

`dsh-clash-proxy` 是 DeepSeek Harness（下称 DSH）的一个插件 bundle：它在当前容器内自管一个 headless mihomo 内核（Clash.Meta 内核），并通过 DSH 自带的 `@deepseek-ai/dsh-http-proxy` 在 **DSH 进程内**安装全局 HTTP 代理策略，让 DSH 自身发起的公网 HTTP(S) 请求、以及它启动的子进程（如 `bash` 里的 `curl`/`git`）经 Clash 出网。

它不是一个解析 Clash 链接的转发服务，也不是系统级 VPN：**不改系统代理、不建 TUN/网卡、不改路由与防火墙，不监听外网端口，也不影响容器内其他进程、宿主机或其他容器。** 作用面只有 DSH 进程自己的 undici dispatcher 与 `process.env`。

- 包名：`@local/dsh-clash-proxy`
- bundle 行 id：`dsh-clash-proxy`
- 入口：左侧主导航「Clash」→ 控制面板；同时向 agent 提供 `clash_proxy` 工具

## 功能清单

| 能力 | 已设计的功能 |
| --- | --- |
| 内核管理 | 按版本 pin 下载 mihomo（Linux arm64/amd64，GitHub release + sha256 校验 + gzip 完整性检查），缓存到 `$DSH_HOME/cache/clash-proxy/`；以子进程方式启动/停止/重启；启动后轮询控制器就绪；`ctx.subprocess` 管理生命周期；崩溃按退避重启（最多 3 次）；日志进环形缓冲（`diagnose` 可读，脱敏） |
| 订阅 | 订阅 URL 存入 DSH 凭据（write-only，不回显）；下载/缓存订阅 YAML；下载失败保留旧 profile；定时自动刷新（`autoUpdateProfileHours`） |
| 本地 profile | `profilePath` 指向本地 Clash YAML，可与订阅二选一；用于离线导入 |
| 节点 | 经 mihomo REST 读取分组/节点列表；节点延迟测速；手动切换选中节点；「全部测速」 |
| 规则 | 模式切换 `rule` / `global` / `direct`；规则列表只读展示（含搜索/筛选）。订阅 YAML 中能打开监听/控制器的键会被强制覆盖或清空 |
| 控制面板 | 左侧导航一级入口「Clash」，按 Clash Verge 桌面端风格提供 9 页控制台：**首页、代理组、订阅、连接、规则、日志、测试、解锁、设置**（左栏含品牌行与底部流量悬浮条，右上角中/EN 与刷新）。同源 HTTP API 读状态、执行写操作；不占用 Settings 页，也不额外开监听端口（复用 DSH Web 同源路由） |
| 连接与流量 | `/connections` 实时连接表（主机/规则/链路/上传/下载/时长，可关闭单条或清空）、`/traffic` 速率与累计、底部流量折线与内存占用；1 s 采样（两分钟窗口），轮询仅在页面可见时进行 |
| 显示健壮性 | 节点/分组/链路名在展示层经 `sanitizeLabel()` 处理：区域旗帜 emoji → `HK`/`JP` 等国家码 chip，其余象形符号剔除（无 emoji 字体环境不再出现「口口口」）；API 调用仍用原始名称 |
| agent 工具 | `clash_proxy` 12 个 action：`status` / `start` / `stop` / `restart` / `reload_profile` / `refresh_subscription` / `list_profiles` / `select_profile` / `set_subscription` / `set_profile` / `test` / `diagnose` |
| 失败可回滚 | 停用/卸载时 disposer 依序卸载代理策略、终止 mihomo 子进程、清理计时器与路由；再次启用从干净状态启动 |

## 安装与启用

前提：

- 运行在 Linux 容器内的 DSH（本设计基于 DSH `0.2.2-rc.5`、Debian 12 aarch64 实测环境）；
- `web` profile（控制面板是 Web 客户端 bundle；非 web profile 只有 agent 工具可用）；
- 容器能访问 GitHub releases（首次运行要下载 mihomo 内核，约 20 MB 压缩包）；`$DSH_HOME` 所在挂载必须允许执行（本容器 `/tmp` 是 `noexec`，不能放内核二进制）；
- 不需要新增容器 capabilities，也不需要 `NET_ADMIN`（这也是 TUN 模式不可用的原因）。

安装（二选一）：

1. 让 agent 执行 `plugin_manager install_bundle`，`target` 指向本目录的绝对路径（例如 `/data/dsh/home/Clash for dsh`）。安装器负责写入 profile 的依赖与 bundle 选择，**不要手改 profile 的 `package.json`/`cordis.patch.yml`**。
2. 或在 DSH 的 **插件** 面板 → **添加插件**，选择本目录。

安装后 bundle 会插入一行插件配置，行 id 为 `dsh-clash-proxy`。启用后：

- 若已配置订阅或本地 profile 且 `autoStart` 为 `true`，插件会尝试自动启动 mihomo；
- 左侧主导航出现「Clash」入口（设计 order 为 10，实际排序以页面为准）；
- agent 侧出现 `clash_proxy` 工具。

停用或卸载插件时，DSH 会执行注册时持有的 disposer：先卸载代理策略恢复直连，再终止 mihomo 子进程，并移除工具与面板路由。停用后 DSH 自身恢复直连。

> 改动生效范围：只改 `client/` 下的前端代码时，停用再启用 bundle（`plugin_manager set_plugin include:dsh-clash-proxy` false→true）后刷新页面即可；改 `src/`（Host 代码）必须重启 DSH 进程，因为 Host 模块在启动时加载进 cordis 容器。

## 安全与隔离

**硬约束：只作用于本容器内的 DSH 进程树，不影响其他进程、宿主机或其他容器。**

| 项目 | 做法 |
| --- | --- |
| 代理的作用面 | 只在 DSH 进程内安装 undici 全局 dispatcher + 它自己的代理环境变量；DSH 启动的子进程按 DSH 机制继承代理 env |
| 不改系统状态 | 不写系统代理、不改 `/etc`、不动 iptables/路由/网卡，不需要新 capabilities |
| 不对外监听 | mihomo 的 mixed-port 与控制器都只绑 `127.0.0.1`；`allow-lan:false`、`bind-address:127.0.0.1`；订阅里可能自带的 `listeners`、`external-controller-tls`、`dns.listen`、`external-ui`、`authentication` 等监听面会被清空/覆盖 |
| 不越界写数据 | 只写 `$DSH_HOME/cache/clash-proxy/`、`$DSH_HOME/data/clash-proxy/` |
| loopback 直连 | DSH 代理库对 `localhost` / `127.0.0.1` / `::1` 恒直连；模型调用经 `127.0.0.1:18787` bili 网关，**不代理**；DSH Web（浏览器 ↔ 3080）是入站流量，与本插件无关 |
| 协议边界 | 只装 HTTP(S) 代理策略；**不支持 SOCKS**（DSH 代理模型本身不支持，SOCKS 请求会被报错/跳过）。mihomo 的 `socks-port` 等入口强制为 0 |
| TUN 不可用 | 容器没有 `NET_ADMIN`、没有 `/dev/net/tun`；本插件不提供 TUN/透明代理，也不尝试修改路由 |
| 凭据 | 订阅 URL 默认存 DSH 凭据（含 token 时不下发、不回显）；mihomo 控制器 secret 随机生成，只在本机以 `Authorization: Bearer` 使用，永不返回给浏览器；日志与工具输出对 URL/secret 脱敏 |
| 控制面板接口 | 只注册 DSH 同源 HTTP 路由（`/dsh-clash-proxy/api/*`），每个请求先过 DSH 请求门（`connection.requestRejection` / `connection.admit`）；写操作额外做 same-origin 校验；不开 CORS；响应 `cache-control: no-store`；JSON 请求体上限 32 KiB |
| 供应链 | mihomo 从 GitHub release 下载并校验固定 sha256；失败不执行；版本 pin 可审计。mihomo 为 GPL-3.0，以独立可执行文件在运行时下载调用，插件代码不复制 Clash Verge 源码 |
| 隐私 | 哪些流量走代理见下表；可用 `noProxyExtra` 追加直连 host/后缀，也可在面板/工具里停止代理 |

### 代理边界（哪些流量走、哪些不走）

| DSH 能力 | 实现方式 | 是否经 Clash |
| --- | --- | --- |
| 模型调用 | 经 `127.0.0.1:18787` bili 网关 | **否**（loopback 恒直连；网关自身出站不归本插件管） |
| `web_fetch` | Host 进程 `fetch`，走全局 dispatcher | **是** |
| `web_search` | 取决于它调用的 API 地址 | **视地址而定**：若 baseURL 是 loopback（如经 bili 网关）则直连；公网地址才走代理。文档不承诺一定走代理 |
| 远端 HTTP MCP | HTTP 传输走 `fetch` | **是** |
| stdio 本地 MCP（如 ghidra/recaf） | 本地进程，无网络 | 无关 |
| `bash` 里的 `curl`/`git`/`gh` | 子进程继承 DSH 注入的代理 env | **是** |
| subagent / workflow worker、telemetry | 按 DSH 设计直连 | **否** |
| playwright-mcp | Node 侧请求继承 env；浏览器用自带 `--proxy-server` | 部分 |
| DSH Web 浏览器 ↔ 3080 | 入站请求 | 无关 |

`NO_PROXY` 只支持 host/后缀写法（不支持 CIDR）：局域网地址可能仍被送进代理，建议在 mihomo 规则里对私网直连，或用 `noProxyExtra` 逐个列后缀。

## 使用步骤

安装/启用插件后，推荐路径是「配订阅 → 启动 → 测速 → 切节点 → 切模式」：

1. **打开面板**：点击左侧导航「Clash」。面板按 Clash Verge 桌面端布局分为 **9 页**：首页 / 代理组 / 订阅 / 连接 / 规则 / 日志 / 测试 / 解锁 / 设置（左栏 200px，窄栏时收成 48px 图标；右上角有中/EN 切换、刷新与状态胶囊）。
2. **配置订阅**：在「订阅」页输入订阅 URL 并保存。保存是 write-only 的——之后只显示脱敏后的 host，不回显完整 URL（含 token）。也可以让 agent 调工具 `clash_proxy` 的 `set_subscription`。
3. **新建 profile**：同一页的「新建配置文件」支持远程订阅、本地 YAML、合并、脚本、规则、节点、分组七种类型；非远程类型可以粘贴 YAML 正文或拖文件进来（≤32 KiB）。
4. **启动**：「首页」点「启动」。`autoStart` 默认 `true`，插件激活后会尝试启动；手动启动同样可用（工具 `clash_proxy` 的 `start`）。
5. **测速**：「代理组」页每组有「测延迟」与「全部测速」；「测试」页按 `testSites` 逐站探测；agent 可调 `clash_proxy` 的 `test`。
6. **切节点**：点击节点即经 mihomo 控制器生效；右键（触屏长按）节点可「测延迟 / 复制名称 / 设为当前」。
7. **切模式**：「首页」的「代理模式」在三档之间切换，「规则」页可筛选/搜索并查看规则提供者。
8. **验证生效**：「首页」的「网站测试」逐站探测；agent 执行 `clash_proxy` 的 `status` 可见 `state`、端口、`policyInstalled`、`egressDrift`、`lastError`。

「设置」页的 27 个可编辑字段分四组：**内核与网络**（`mode`、`mixedPort`、`clashMode`、`failMode`、`binaryVersion`、`logLevel`、`healthIntervalMs`、`testUrl`、`ipv6`、`unifiedDelay`）、**订阅与 profile**（`profilePath`、`subscriptionUserAgent`、`externalProxyUrl`、`noProxyExtra`、`autoUpdateProfileHours`）、**界面**（`theme`、`language`、`accentColor`、`railCollapsed`、`startPage`、`connectionsLayout`）、**运维**（`autoStart`、`startupScript`、`autoBackupHours`、`webdavUrl`、`webdavDir`、`testSites`）。订阅 URL、控制器 secret、WebDAV 账号只走凭据服务，不进 config。

## 配置字段

插件的行 config 可用 DSH 配置编辑器修改（`cordis.patch.yml` 行 config；字段默认值来自 `src/infra/config.js`）：

| 字段 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `mode` | `'mihomo' \| 'external'` | `'mihomo'` | 自管 mihomo，或指向已存在的外部 HTTP 代理 |
| `externalProxyUrl` | string | `''` | `mode='external'` 时使用，如 `http://127.0.0.1:7890`；仅 HTTP |
| `profilePath` | string | `''` | 本地 Clash YAML（与订阅二选一） |
| `subscriptionUrl` | string | `''` | 订阅地址；不含 token 时可直接填，含 token 时建议改存凭据 |
| `subscriptionUserAgent` | string | `''` | 部分机场校验 UA；空则用内置默认 UA |
| `mixedPort` | number | `0` | `0` = 自动选择空闲端口；否则固定 |
| `clashMode` | `'rule' \| 'global' \| 'direct'` | `'rule'` | mihomo 运行模式 |
| `autoStart` | boolean | `true` | 插件激活后是否自动拉起 |
| `failMode` | `'open' \| 'closed'` | `'open'` | mihomo 不可用时：直连（open）或阻断代理请求（closed，需慎重） |
| `noProxyExtra` | string[] | `[]` | 额外 NO_PROXY（host 或后缀；不支持 CIDR） |
| `binaryVersion` | string | `'v1.19.34'` | mihomo 版本 pin（可设 `latest`） |
| `logLevel` | `'info' \| 'debug'` | `'info'` | mihomo/插件日志级别 |
| `healthIntervalMs` | number | `60000` | 健康检查间隔 |
| `autoUpdateProfileHours` | number | `12` | 订阅自动刷新（0 = 关闭） |
| `testUrl` | string | `'https://www.gstatic.com/generate_204'` | 连通性/节点延迟测试 URL |

不进 config 的凭据（存 DSH `ctx.credentials`，不回显；记录键形如 `dsh-clash-proxy/<id>`）：

| 记录 id | 内容 | 用途 |
| --- | --- | --- |
| `subscription` | GrantRecord，`payload = { type:'subscription-url', url, updatedAt }` | 含 token 的订阅 URL（下载用） |
| `controller-secret` | GrantRecord，`payload = { type:'controller-secret', secret }`（随机生成） | 控制器 Bearer token，防止本机其他进程调用 mihomo 控制器 |
| `external-proxy-auth` | 设计预留（可选）：`http://user:pass@host:port` 的认证部分 | `external` 模式；当前实现以 `src/infra/credentials.js` 为准 |

面板与工具只展示「已设置 / 来源 / 是否可写」，不回显 secret 值；轮换后下一次请求自动生效。

## 数据目录

| 路径 | 用途 |
| --- | --- |
| `$DSH_HOME/cache/clash-proxy/mihomo/<version>/mihomo` | 内核二进制（可缓存、可重新下载） |
| `$DSH_HOME/data/clash-proxy/` | 运行时数据：订阅 YAML 缓存、生成的运行配置、`state.json`（当前端口/PID/版本）、`logs/`（环形日志） |
| `$DSH_HOME/data/clash-proxy/geo/` | `Country.mmdb` / `GeoSite.dat` 等 Geo 数据（mihomo 可自动下载，失败则用缓存） |

`DSH_HOME` 环境变量优先，缺省 `~/.dsh`。实际目录常量以 `src/infra/paths.js` 的 `dataPaths()` 为准。内核二进制必须落在可执行挂载上；`/tmp` 是 `noexec`，直接执行会失败（126/EACCES）。

## 错误与状态

插件对外状态（面板徽章 / `clash_proxy status` 的 `state`）：

| state | 含义 |
| --- | --- |
| `unconfigured` | 无订阅、无本地 profile，保持直连；界面引导配置 |
| `starting` | 内核启动中（下载/拉起/等待控制器就绪） |
| `running` | 内核运行且控制器就绪，代理策略已安装 |
| `stopping` | 正在停止（先卸代理策略，再停内核） |
| `stopped` | 已停止，代理策略已卸载，DSH 恢复直连 |
| `error` | 一次操作失败（如订阅下载/启动失败），保留最近错误；可重试 |
| `failed` | 连续失败（如崩溃重启超限），按 `failMode` 决定直连或阻断，需要人工处理 |

错误码（工具/面板返回的 `error.code`，Host `ClashProxyError`；完整集合见 `src/infra/errors.js` 的 `ERROR_CODES`，控制器/监控模块另抛 `E_CONTROLLER_*` / `E_KERNEL_*`）：

| code | 含义 | 处理建议 |
| --- | --- | --- |
| `E_INTERNAL` | 未预期异常 | 看日志尾/`diagnose`，必要时停用插件复测 |
| `E_CREDENTIALS_UNAVAILABLE` | 凭据服务不可用 | 确认 DSH 版本含 credentials 服务；重试或停用 |
| `E_CREDENTIAL_INVALID` | 凭据记录内容非法 | 清空并重设；看日志尾 |
| `E_SUBSCRIPTION_URL` | 订阅 URL 不是合法 http(s) 或含 userinfo | 改填 `https://…`，不要把账号密码写进 URL |
| `E_SUBSCRIPTION_FETCH` | 拉取订阅失败（非 2xx/超时/超 16 MiB） | 检查 URL、UA 与容器网络；旧 profile 仍可用 |
| `E_SUBSCRIPTION_EMPTY` | 订阅里没有 `proxies` 也没有 `proxy-providers` | 换订阅或改用本地 YAML |
| `E_PROFILE_YAML` | profile/overlay 解析失败 | 检查是否 Clash YAML；脚本类要能被沙箱执行 |
| `E_PROFILE_UID` / `E_PROFILE_TYPE` | uid 或类型不合法 | 用界面创建，别手改 `profiles.yaml` |
| `E_PROFILE_NOT_FOUND` / `E_PROFILE_CURRENT` | 目标不存在 / 不允许删当前项 | 先切到别的 profile 再删 |
| `E_PROFILE_READONLY` | 远程 profile 不允许直接写文件 | 改抓取选项或刷新订阅 |
| `E_PROFILE_LOCKED` | 锁序违规（内部错误） | 报日志，属实现缺陷 |
| `E_CONFIG_FIELD` / `E_CONFIG_VALUE` | 未知字段 / 值越界 | 对照「配置字段」表，注意枚举与端口范围 |
| `E_BINARY_RESOLVE` / `E_BINARY_VERIFY` / `E_BINARY_DOWNLOAD` | 内核二进制缺失、校验失败、下载失败 | 用设置页「更新内核」，或检查 `$DSH_HOME/cache/clash-proxy` |
| `E_KERNEL_SPAWN` / `E_KERNEL_START` / `E_KERNEL_TIMEOUT` / `E_KERNEL_EXITED` | 拉起/启动/探活失败、进程退出 | 看 `diagnose` 的 binary/ports 两项与日志尾 |
| `E_CONTROLLER_UNREACHABLE` / `_TIMEOUT` / `_HTTP` | 控制器不可达/超时/返回错误 | 确认内核在跑、端口未被占用 |
| `E_NOT_RUNNING` / `E_SERVICE_UNAVAILABLE` | 内核未启动 / 插件不可用 | 先启动内核 |
| `E_POLICY_INSTALL` / `E_POLICY_RESTORE` | 出口策略安装/还原失败 | 容器无代理权限时属常态，功能仍可用 |
| `E_BACKUP_*` / `E_WEBDAV_*` | 备份格式/版本/空包、WebDAV URL/网络/HTTP | 检查文件来源与 WebDAV 账号 |
| `E_TEST_FAILED` | 出网探测失败 | 换 `testUrl` 或检查节点可用性 |

完整 60 码与 HTTP 状态映射见 `docs/backend-refactor/05-contracts.md §5.4`。

## 故障排查

| 现象 | 排查 |
| --- | --- |
| 左侧导航没有「Clash」入口 | 确认 profile 是 web profile、bundle 已启用；刷新页面或重启 DSH 后重试（是否必需尚未实测）。非 web profile 无面板，用 agent 工具 |
| 状态 `unconfigured` / 启动无反应 | 先在订阅页配置订阅或填 `profilePath`；看「概览」最近错误 |
| 订阅下载失败 | 检查 URL 是否有效、机场是否校验 UA（`subscriptionUserAgent`）、容器能否直连订阅域名；失败时旧 profile 会被保留 |
| 内核下载/校验失败 | 容器需能访问 `github.com` releases；`$DSH_HOME` 必须在可执行挂载上（`/tmp` 不行）；检查磁盘空间与文件权限 |
| 启动失败、端口被占 | `mixedPort=0` 会自动重选空闲端口；固定端口冲突则改 `mixedPort` 或释放端口；日志尾通常在「概览」/`diagnose` |
| 内核运行但代理不生效 | `status` 看 `policyInstalled`。注意：loopback（含模型调用走的 bili 网关）永远直连；`web_search` 是否走代理取决于其 API 地址；SOCKS 不支持；子进程若自行清空代理 env 也不生效 |
| 面板请求返回 401/403 | 401：先登录 DSH（重新打开启动时打印的网址）；403：Host 不在该部署声明的可信地址列表（反代/LAN 名称），需用声明过的地址访问；写请求需同源，别从第三方页面调用 |
| 写操作报错 | 面板会用内联 banner 显示错误码；按上表处理 |
| 停用/卸载后仍显示代理 | disposer 会先卸载策略再停内核；若异常，重启 DSH 后确认 `env` 无代理变量并反馈问题（`diagnose` 可提供脱敏日志尾） |

## 已知限制

- **TUN / 透明代理不可用**：容器无 `NET_ADMIN`、无 `/dev/net/tun`；本插件明确不做系统级代理。
- **不支持 SOCKS**：DSH 的代理模型只装 HTTP(S) 代理策略；mihomo 的 SOCKS 入口被强制关闭。
- **模型调用不走 Clash**：模型请求经 `127.0.0.1:18787` bili 网关，属 loopback 直连；若要让模型调用也走 Clash，需要改 bili 网关/LLM baseURL 的出站方式，超出本插件范围。
- **subagent/workflow worker 与 telemetry 按 DSH 设计直连**；`web_search` 是否走代理取决于其 API 地址（loopback 则不走）。
- **NO_PROXY 不支持 CIDR**；私网地址默认可能被送进代理，需 `noProxyExtra` 或 mihomo 私网规则兜底。
- **运行时安装依赖 DSH 内部能力**：`@deepseek-ai/dsh-http-proxy` 官方定位是 launcher 库，插件在运行时安装是内部能力；DSH 升级后若 API/语义变化，插件会明确报错，可停用回退直连。
- **内核二进制需要可执行挂载**；`/tmp` noexec 环境不能直接用。
- **平台**：当前按 Linux（arm64 优先，支持 amd64）设计，不支持 Windows/macOS。
- **订阅 YAML 是不可信输入**：插件会覆盖/清空监听与控制器类键，但不能代替用户审查订阅提供方。
- **验证状态**：已在 `/data/dsh/profiles/web` 安装启用并端到端实测——mihomo v1.19.34 下载/sha256/启动/仅 loopback 监听/REST/退出、`@deepseek-ai/dsh-http-proxy` 进程内运行时安装与还原、同源路由与请求门、真实订阅 + 面板 8 页、隔离抽查（模型调用仍 DIRECT）全部通过。替换 `client/client.js` 后「停用→启用」插件即重新发布客户端模块（`rev` 变化），刷新页面即可生效，无需重启 DSH。
- **未做**：`mode:"external"`（复用外部 Clash 端点）未实测；订阅卡的使用量/到期日不解析（订阅方私有响应头）；Merge/Script 扩展卡为置灰占位；TUN/系统代理明确不支持。

设计与实测记录见仓库根目录 `DESIGN.md`（§6 配置、§8 生命周期、§9 代理策略、§10 代理边界、§11 隔离性、§13 面板、§19–§21 落地与 UI 记录、附录 C P0 冒烟记录）；实现契约见 `docs/backend-refactor/05-contracts.md`；界面截图见 `docs/preview/README.md`（`legacy/` 为重构前记录，现状图待补）。
