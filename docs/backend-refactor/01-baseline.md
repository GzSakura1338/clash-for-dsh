# 01 现状基线

> 历史基线（重构前）：本文记录 `lib/` + `server/` 单文件时代的现状，用于解释设计取舍。判定词与处置列**不是待办**；逐条落地结果见 `07-acceptance.md`，现状以 `src/**` 为准。


> 数据来源：对 `C:` 根目录 13 个 `lib/` 模块 + `server/routes.js` + `index.js` 的逐行盘读（2026-12 快照）。
> 行数：`wc -l` 实测。

## 1.1 模块与接线状态

| 模块 | 行数 | 职责 | 对外导出 | 接线 |
|---|---|---|---|---|
| `C:lib/errors.js` | 160 | 20 个错误码常量、`ClashProxyError`、`errorCode`、`errorDetail`、`redact`、`redactUrl`、`urlHost` | 同名函数/类 | 已接线（9 模块 import） |
| `C:lib/config.js` | 169 | schemastery `Config`、`DEFAULTS`、`normalizeConfig`（永不抛）、`expandHomePath`、`dshHome`、`dataPaths` | 同上 | 已接线 |
| `C:lib/credentials.js` | 199 | scope `dsh-clash-proxy` 的订阅 URL / 控制器 secret 存取，secret 进程内单例缓存 | `get/set/clearSubscriptionUrl`、`get/clearControllerSecret`、`describeRecords` | 已接线 |
| `C:lib/binary.js` | 379 | 平台探测、版本解析、sha256 校验、下载、可执行探测 | `ensureBinary` 等 8 个 | 仅 service |
| `C:lib/profile.js` | 546 | 订阅抓取（15s 超时、16MiB 上限、5 分钟缓存复用）、本地文件、运行配置合成、原子写 | 7 个导出 | 已接线 |
| `C:lib/controller.js` | 486 | 空闲端口选择、就绪轮询、mihomo REST 客户端（13 个方法） | `pickFreePort`、`waitForController`、`ControllerClient` | service + supervisor |
| `C:lib/supervisor.js` | 800 | mihomo 子进程生命周期、日志环（400 行）、启动/停止 promise 单飞 | `MihomoSupervisor` | 仅 service |
| `C:lib/proxy-policy.js` | 287 | 经 `@deepseek-ai/dsh-http-proxy` 安装/还原进程树代理 | `installProxyPolicy` | 仅 service |
| `C:lib/service.js` | 1447 | 全部编排：状态、配置、订阅、代理组、连接、规则、日志、诊断、策略、定时器 | `ClashProxyService` | index / routes / tool |
| `C:lib/tool.js` | 186 | `clash_proxy` 工具的 9 个 action | `registerClashTool` | index |
| `C:lib/profile-store.js` | 290 | Verge 兼容 profile 库（`profiles.yaml` + `profiles/<uid>.yaml`） | `ProfileStore`、`publicItem`、`PROFILE_TYPES` | **未接线** |
| `C:lib/enhance.js` | 235 | merge/seq/script/enforce 管线 | `enhance` 等 6 个 | **未接线** |
| `C:server/routes.js` | 589 | 20 条 HTTP 路由、请求门、同源校验、错误码→HTTP 映射 | `registerRoutes` | index |

## 1.2 service 方法（现状 API 面）

只读：

| 方法 | 行 | 返回 |
|---|---|---|
| `status()` | `C:lib/service.js:1400` | `{enabled,state,mixedPort,controllerPort,mode,clashMode,binaryVersion,kernelVersion,subscription{configured,host,updatedAt},policyInstalled,lastError,uptimeMs}` |
| `getConfig()` | `:848` | 15 键 + `editableFields` + `dataDir` |
| `getSubscriptionSummary()` | `:976` | 订阅摘要（只出 host） |
| `getProxies()` | `:1066` | `{groups[]}`，含延迟与当前选中 |
| `getConnections()` | `:1221` | 直透内核连接表 |
| `getTraffic()` | `:1161` | `{up,down,upTotal,downTotal,memoryBytes}`（两次快照差分） |
| `getRules()` | `:1277` | `{mode,rules}` |
| `getLogs()` | `:1309` | 环缓冲尾部 |
| `diagnose()` | `:1348` | 诊断包 |
| `testProxy()` | `:1321` | 出网探测结果 |

写（改磁盘 / 改进程 / 改系统状态）：

| 方法 | 行 | 副作用 |
|---|---|---|
| `init()` | `:402` | 建目录、读 state、`autoStart` → `start()` |
| `start()` / `startInternal()` | `:455` / `:467` | 写 `config.generated.yaml`、下载校验二进制、spawn mihomo、安装进程级代理 env |
| `stop()` / `restart()` / `teardownKernel()` | `:631` / `:663` / `:668` | 还原策略、停进程、写 state |
| `reloadProfile({force})` | `:1029` | 重写 yaml 后 `PUT /configs?force=true`，失败回退 restart |
| `updateConfig(patch)` | `:879` | `configEditor.edit` 落盘、热切 mode、`restartFields` 触发重启 |
| `setSubscription(url)` | `:992` | 写凭据 |
| `refreshSubscription()` | `:1003` | 重抓订阅并合成 |
| `setMode(mode)` | `:1292` | 改内核 + 内存 config |
| `selectNode(group,node)` | `:1105` | 改内核选择 |
| `closeConnections(id)` | `:1263` | 内核关闭连接 |
| `delayNodes(targets,group)` | `:1118` | 发探测流量 |
| `applyPolicy` / `disposePolicy` | `:817` / `:831` | 改进程 env / 全局 dispatcher |
| `persistState()` | `:336` | 写 `state.json`（tmp + 0600 + rename，无 fsync） |
| `onKernelState()` | `:698` | 起自动重启定时器 |
| `checkHealth()` / `autoUpdateProfile()` / `refreshMemoryInBackground()` | `:774` / `:804` / `:1200` | 周期任务 |
| `dispose()` | `:1433` | 释放全部资源 |

## 1.3 路由表（20 条 / 18 路径 / 11 写）

| # | 方法 | 路径 | 写 | 超时 | 入参校验 | 错误码 |
|---|---|---|---|---|---|---|
| 1 | GET | `status` | – | 15s | – | – |
| 2 | POST | `start` | ✓ | 180s | – | `E_KERNEL_*` |
| 3 | POST | `stop` | ✓ | 30s | – | `E_STATE` |
| 4 | POST | `restart` | ✓ | 180s | – | 同上 |
| 5 | GET | `config` | – | 15s | – | – |
| 6 | POST | `config` | ✓ | 30s | patch 白名单 | `E_CONFIG` |
| 7 | GET | `subscription` | – | 15s | – | – |
| 8 | POST | `subscription` | ✓ | 15s | `requireString url` | `E_SUBSCRIPTION_URL` |
| 9 | POST | `subscription/refresh` | ✓ | 120s | – | `E_SUBSCRIPTION_*` |
| 10 | GET | `proxies` | – | 30s | – | `E_CONTROLLER_*` |
| 11 | POST | `proxies/select` | ✓ | 20s | `group`+`node` | `E_MODE`/`E_STATE` |
| 12 | POST | `proxies/delay` | ✓ | 30s | nodes 数组 | – |
| 13 | GET | `traffic` | – | 15s | – | – |
| 14 | GET | `connections` | – | 20s | – | – |
| 15 | POST | `connections/close` | ✓ | 20s | id 为 string | – |
| 16 | GET | `rules` | – | 30s | – | – |
| 17 | POST | `rules/mode` | ✓ | 20s | `requireString mode` | `E_MODE` |
| 18 | GET | `logs` | – | 10s | `parseLines` | – |
| 19 | POST | `test` | ✓ | 40s | 先 `selectNode` | `E_TEST_FAILED` |
| 20 | GET | `diagnose` | – | 30s | – | – |

统一包装 `{ok:true,data}` / `{ok:false,error:{code,message}}`（`C:server/routes.js:85,89`）；响应头固定 `cache-control:no-store` + `nosniff`（`:76-81`）；写请求与所有非 GET 读 JSON，body 上限 32KiB（`:23,111`）；超时统一 `E_TIMEOUT`（`:449`）。

## 1.4 错误码现状

| 项 | 数量 | 证据 |
|---|---|---|
| 声明常量 | 20 | `C:lib/errors.js:9-30` |
| 实际抛出（测试可枚举） | 59 | `grep -o "E_[A-Z_]*" lib/*.js` 去重 |
| 未声明即抛出 | 39 | 如 `E_STATE`、`E_KERNEL_START`、`E_KERNEL_EXITED`、`E_CONTROLLER_PORT`、`E_PROFILE_*`、`E_PROXY_POLICY_*` |
| HTTP 映射项 | 24 | `C:server/routes.js:26-51` |
| 落在 500 的在用码 | 38 | 映射表外 |

`E_CONFIG`、`E_PROFILE_PATH` 是映射表里的死键（无抛出点）。

## 1.5 数据与文件

| 文件 | 位置 | 读/写点 | 备注 |
|---|---|---|---|
| `config.generated.yaml` | `$DSH_HOME/data/clash-proxy/` | 写 `C:lib/profile.js:506-520`；读者是 mihomo（argv `-f`，`C:lib/supervisor.js:308-378`） | tmp + 0600 + rename；命中缓存靠 sha256 指纹（`C:lib/service.js:531-546`） |
| `state.json` | 同上 | `C:lib/service.js:336` / `:360` | `{version:1,updatedAt,state,mixedPort,controllerPort,kernelVersion,startedAt,lastProfileUpdatedAt}`，无迁移函数 |
| `binary.json` | 同上 | `C:lib/binary.js:288-310` | 读写失败静默 |
| `subscription.yaml` + `subscription.meta.json` | `$DSH_HOME/cache/clash-proxy/` | `C:lib/profile.js:300-318` / `:172,184` | ETag/URL 摘要做键 |
| `profiles.yaml` + `profiles/<uid>.yaml` | 同上 | `C:lib/profile-store.js:65-95,242` | 模块未接线，运行时磁盘上不存在 |
| 日志 | `$DSH_HOME/data/clash-proxy/logs/clash-proxy.log` | 仅 `dataPaths()` 计算（`C:lib/config.js:167`） | 无写入方、无轮转 |

## 1.6 并发现状

- 无队列、无按资源锁、无 per-request 串行化。
- 单飞：`start` 复用 `pendingStart`（`C:lib/service.js:455-465`）；`stop` 先 await 再置 `stopping`（`:631-655`）；supervisor 内有 `#startPromise` / `#stopPromise`（`C:lib/supervisor.js:195-232`）。
- 定时器：`restartTimer`（1s/2s/5s，×3 后 `failed`，`:698-744`）、`healthTimer`（`:765`，三连败→restart）、`autoUpdateTimer`（`:793`，自定义 profile 时禁用）。
- 状态字段取值：`stopped|starting|running|stopping|error|disabled|unconfigured|failed`（`:402-629`）。

## 1.7 测试现状

| 被测 | 用例 | 覆盖率 |
|---|---|---|
| `lib/profile-store.js`、`lib/enhance.js`（两个未接线模块） | 10 例（`C:test/pipeline.test.mjs`） | 主要路径 |
| `service`、`routes`、`controller`、`supervisor`、`profile`、`binary`、`credentials`、`proxy-policy`、`tool`、`config`、`errors`、`index` | 0 | 0% |
| `package.json` | 无 `scripts.test`、无 CI 入口 | – |

`server/routes.js:576-589` 导出了 `__testing`，但没有任何用例使用。
