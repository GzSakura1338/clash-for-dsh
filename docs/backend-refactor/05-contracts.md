# 05 契约

任何实现改动必须先改本文件，再改代码；契约与代码不一致视为缺陷。

## 5.1 HTTP 路由（目标态 29 条 + 重构后增量 8 条，实现共 39 条）

前缀 `/dsh-clash-proxy/api`，全部返回 `{ok:true,data}` / `{ok:false,error:{code,message}}`，头固定 `cache-control:no-store`、`x-content-type-options:nosniff`、`x-dsh-clash-rev:<state rev>`。

| # | 方法 | 路径 | 写 | 超时 | 入参 | 成功码 | 主要失败码 |
|---|---|---|---|---|---|---|---|
| 1 | GET | `status` | – | 15s | – | 200 | `E_INTERNAL` |
| 2 | POST | `start` | ✓ | 180s | – | 200 | `E_KERNEL_START`/`E_BINARY_*`/`E_STATE` |
| 3 | POST | `stop` | ✓ | 30s | – | 200 | `E_KERNEL_STOP`/`E_STATE` |
| 4 | POST | `restart` | ✓ | 180s | – | 200 | 同上 |
| 5 | GET | `config` | – | 15s | – | 200 | `E_INTERNAL` |
| 6 | POST | `config` | ✓ | 30s | patch（白名单键） | 200 | `E_CONFIG_FIELD`/`E_CONFIG_CONFLICT` |
| 7 | GET | `profiles` | – | 15s | – | 200 | `E_PROFILE_INDEX` |
| 8 | POST | `profiles` | ✓ | 30s | `{type,name,url?,file?}` | 201 | `E_PROFILE_TYPE`/`E_PROFILE_URL`/`E_PROFILE_YAML` |
| 9 | GET | `profiles/:uid` | – | 15s | – | 200 | `E_PROFILE_NOT_FOUND` |
| 10 | PATCH | `profiles/:uid` | ✓ | 20s | `{name?,option?}` | 200 | `E_PROFILE_NOT_FOUND`/`E_PROFILE_UID` |
| 11 | DELETE | `profiles/:uid` | ✓ | 20s | – | 200 | `E_PROFILE_NOT_FOUND`/`E_PROFILE_CURRENT` |
| 12 | PUT | `profiles/:uid/file` | ✓ | 20s | 原始 YAML（≤16MiB） | 200 | `E_PROFILE_YAML`/`E_PROFILE_READONLY` |
| 13 | POST | `profiles/:uid/select` | ✓ | 60s | – | 200 | `E_PROFILE_NOT_FOUND`/`E_PROFILE_ENHANCE` |
| 14 | POST | `profiles/:uid/refresh` | ✓ | 120s | – | 200 | `E_SUBSCRIPTION_FETCH`/`E_SUBSCRIPTION_EMPTY` |
| 15 | POST | `profiles/reorder` | ✓ | 20s | `{uids:[…]}` | 200 | `E_PROFILE_REORDER` |
| 16 | GET | `subscription` | – | 15s | – | 200 | – |
| 17 | POST | `subscription` | ✓ | 15s | `{url}` | 200 | `E_SUBSCRIPTION_URL` |
| 18 | POST | `subscription/refresh` | ✓ | 120s | – | 200 | `E_SUBSCRIPTION_FETCH` |
| 19 | GET | `proxies` | – | 30s | – | 200 | `E_CONTROLLER_*` |
| 20 | POST | `proxies/select` | ✓ | 20s | `{group,node}` | 200 | `E_PROXY_GROUP`/`E_STATE` |
| 21 | POST | `proxies/delay` | ✓ | 30s | `{targets[],group?}` | 200 | `E_CONTROLLER_TIMEOUT` |
| 22 | GET | `traffic` | – | 15s | – | 200 | `E_CONTROLLER_UNREACHABLE` |
| 23 | GET | `connections` | – | 20s | – | 200 | `E_CONTROLLER_UNREACHABLE` |
| 24 | POST | `connections/close` | ✓ | 20s | `{id}` | 200 | `E_CONNECTION_NOT_FOUND` |
| 25 | GET | `rules` | – | 30s | – | 200 | `E_CONTROLLER_UNREACHABLE` |
| 26 | POST | `rules/mode` | ✓ | 20s | `{mode}` | 200 | `E_MODE` |
| 27 | GET | `logs` | – | 10s | `?lines=1..400` | 200 | `E_LINES_RANGE` |
| 28 | POST | `test` | ✓ | 40s | `{group?,node?}` | 200 | `E_TEST_FAILED` |
| 29 | GET | `diagnose` | – | 30s | `?lines` | 200 | – |

> 29 条含 `profiles` 子资源；相对现状新增 9 条（7–15），其中 7、8、13 是把死代码接线的关键。`PUT profiles/:uid/file` 与 `PATCH profiles/:uid` 只对 `local|merge|script|rules|proxies|groups` 开放，`remote` 返回 `E_PROFILE_READONLY`。

规则：

- 写操作（`write: true`）必须过同源校验；读操作不做同源校验（与现状一致，见 `host/routes/gate.js`）。
- 路径参数 `:uid` 必须匹配 `^[a-z][0-9a-z]{3,31}$`；不匹配直接 `E_PROFILE_UID`（404 语义），不进业务层。
- 请求体上限 32KiB（JSON），`profiles/:uid/file` 单独 16MiB（原始 YAML）。
- 超时统一由 `host/routes/http.js` 计时，超时码 `E_TIMEOUT`，HTTP 504。


### 5.1.1 重构落地后新增的 8 条路由

随 UI 还原一起加进 `src/host/routes/table.js`（`ROUTES.length === 37`，实测）：

| # | 方法 | 路径 | 写 | 超时 | 入参 | 说明 |
|---|---|---|---|---|---|---|
| 30 | GET | `rules/providers` | – | 30s | – | 规则提供者清单（`/providers/rules` 映射，`name/type/behavior/format/count/updatedAt`） |
| 31 | PUT | `rules/providers/:name` | ✓ | 30s | – | 触发单个提供者更新（名做 `encodeURIComponent`，空名 `E_CONFIG_VALUE`） |
| 32 | POST | `core/update` | ✓ | 120s | – | 按 `config.binaryVersion` 下载内核并写 `binary.json` |
| 33 | POST | `geo/update` | ✓ | 60s | – | 调控制器 `POST /configs/geo` 让 mihomo 重新下载 geo 数据库 |
| 35 | GET | `backups` | ✓ | 10s | – | 列出 `backups/` 里的历史备份（名称/大小/时间） |
| 36 | POST | `backups/restore` | ✓ | 30s | `{name}` | 按文件名回滚历史备份（名称需匹配 `backup-…json`） |
| 37 | POST | `backup` | ✓ | 30s | – | 立即把设置与 profiles 写入 `backups/`（保留最近 10 份） |
| 34 | GET | `tunnels` | ✓ | 10s | – | 读运行时 config 的 `tunnels`，校验 `proxy` 是否存在于 proxies/分组 |
| 33 | GET | `system` | – | 5s | – | 宿主信息（`platform/arch/release/hostname/cpuModel/cpuCount/memoryBytes/uptimeSeconds/nodeVersion`） |
| 34 | GET | `network/ip` | – | 20s | – | 经 Cloudflare trace 取出口 IP/国家/接入点/WARP |
| 35 | POST | `media/unlock` | ✓ | 60s | `{only?}` | 13 站解锁检测（并发 4、单站 15s） |
| 36 | GET | `backup` | – | 30s | – | 导出 `{settings, profiles:{current,items,files}}`（`format:'dsh-clash-proxy.backup'`, `version:1`） |
| 37 | POST | `backup/restore` | ✓ | 120s | bundle JSON（≤16MiB） | 逐条重建 profile 后重启内核；`E_BACKUP_FORMAT`/`E_BACKUP_VERSION`/`E_BACKUP_EMPTY` |

补充契约变化（同批落地）：

- `POST connections/close` 的入参扩展为 `{id?}` / `{ids?: string[]}`（`ids` 非空即批量，返回 `{closed}`；空数组 `E_BAD_REQUEST`，全未命中 `E_CONNECTION_NOT_FOUND`）。
- `GET config` 返回新增 `binaryRecord: {versions, updatedAt}`（读 `dataDir/binary.json`），供设置页区分「已下载待重启」与「需下载」。同时返回 `cacheDir`、`profilesDir`、`logPath`，前端复制目录时直接取值，不再用 `dataDir + '/../cache/clash-proxy'` 之类的字符串拼接。
- `GET status` 返回新增 `egressDrift`（出口策略与运行时端口不一致时为 `true`）、`policyInstalled`、`kernelVersion`/`coreVersion`/`clashMode`/`failMode`/`uptime`/`subscription{configured,host,extra}`。
- `GET diagnose` 返回新增 `checks[].name === 'egress'` 与 `binaryRecord`，`checks[].name` 取代旧的 `id`。
- `EDITABLE_FIELDS` 由 14 扩到 **25**：新增 `ipv6`、`unifiedDelay`、`theme`、`language`、`connectionsLayout`（`table|list`，前端连接页视图持久化）、`testSites`（首页测速站点，`{name,url}[]`，上限 12 条、URL 必须 http(s)、不允许空表）、`startPage`（面板启动页，取九个页面 id 之一）、`startupScript`（内核启动后执行的绝对路径，空串关闭）、`accentColor`（主题色，`#rgb`/`#rrggbb` 或空串）、`railCollapsed`（侧栏固定窄栏显示）、`autoBackupHours`（自动备份间隔小时，0 关闭，上限 720）；`KEY_RESTART_FIELDS` 相应加 `ipv6`、`unifiedDelay`（外观类与 `testSites` 改后不重启内核）。

## 5.2 service 方法（facade 契约）

`app/service.js` 暴露的方法即对外全部能力，路由与工具都只调它。

```js
init()                       → Promise<void>
dispose()                    → Promise<void>
status()                     → Promise<Status>
start() / stop() / restart() → Promise<Status>
getConfig()                  → Promise<ConfigView>
updateConfig(patch)          → Promise<{config, changedFields, restartNeeded, restartFields, rev}>
listProfiles()               → Promise<{current, items}>
createProfile(input)         → Promise<{uid, item}>
getProfile(uid)              → Promise<{item, file?}>
patchProfile(uid, patch)     → Promise<{item}>
deleteProfile(uid)           → Promise<{uid, current}>
writeProfileFile(uid, text)  → Promise<{uid, updated}>
selectProfile(uid)           → Promise<{uid, applied}>
refreshProfile(uid)          → Promise<{uid, updatedAt, bytes}>
reorderProfiles(uids)        → Promise<{current, items}>
getSubscription()            → Promise<{configured, host, updatedAt, profiles}>
setSubscription(url)         → Promise<{configured, host}>
refreshSubscription()        → Promise<{updatedAt, applied}>
getProxies() / selectNode(group, node) / delayNodes(targets, group)
getTraffic() / getConnections() / closeConnections(id)
getRules() / setMode(mode)
getLogs(lines) / testProxy(target?) / diagnose(lines)
```

返回形状冻结在 `05-contracts.md` 与 `test/contract.test.mjs` 的快照里；新增字段属于兼容变更，删除/改义属破坏性变更需版本号。

## 5.3 错误码（唯一来源 `infra/errors.js`）

分组前缀 + 固定 HTTP 映射。表内 48 个码是**全集**，代码里不允许出现表外的 `E_*` 字面量（AC-205 用 `grep` 校验）。

| 码 | HTTP | 含义 |
|---|---|---|
| `E_INTERNAL` | 500 | 未归类内部错误（兜底，日志必须带栈） |
| `E_TIMEOUT` | 504 | 路由层超时 |
| `E_STATE` | 409 | 当前状态不允许该操作 |
| `E_DISPOSED` | 503 | 插件已释放 |
| `E_AUTH` | 401 | 请求门拒绝（凭据缺失） |
| `E_UNTRUSTED` | 403 | 请求门拒绝（非可信 peer） |
| `E_SERVICE_UNAVAILABLE` | 503 | 请求门报告服务不可用 |
| `E_SAME_ORIGIN` | 403 | 写请求跨源 |
| `E_BAD_REQUEST` | 400 | 入参缺失/形状错 |
| `E_BODY_TOO_LARGE` | 413 | 请求体超限 |
| `E_CONFIG_FIELD` | 400 | 未知/不可编辑字段 |
| `E_CONFIG_VALUE` | 400 | 字段值非法 |
| `E_CONFIG_CONFLICT` | 409 | 并发写冲突（rev 过期） |
| `E_CONFIG_WRITE` | 500 | 配置落盘失败 |
| `E_CONFIG_EDITOR` | 503 | 宿主 configEditor 不可用 |
| `E_PROFILE_UID` | 400 | uid 非法或路径穿越 |
| `E_PROFILE_TYPE` | 400 | 类型非法 |
| `E_PROFILE_NOT_FOUND` | 404 | uid 不存在 |
| `E_PROFILE_CURRENT` | 409 | 删除当前 profile |
| `E_PROFILE_READONLY` | 409 | 该类型不可写文件 |
| `E_PROFILE_INDEX` | 500 | `profiles.yaml` 读写/解析失败 |
| `E_PROFILE_YAML` | 400 | profile 文件 YAML 非法 |
| `E_PROFILE_REORDER` | 400 | 重排列表与现有条目不一致 |
| `E_PROFILE_ENHANCE` | 500 | 增强管线失败（详情见 notes） |
| `E_PROFILE_LOCKED` | 409 | 另一写事务占用 |
| `E_SUBSCRIPTION_URL` | 400 | 订阅 URL 非法（非 http/https、含凭据） |
| `E_SUBSCRIPTION_FETCH` | 502 | 下载失败（含非 2xx、超时、超限） |
| `E_SUBSCRIPTION_EMPTY` | 422 | 订阅无 `proxies`/`proxy-providers` |
| `E_BINARY_RESOLVE` | 500 | 无法确定二进制路径 |
| `E_BINARY_DOWNLOAD` | 502 | 下载失败 |
| `E_BINARY_VERIFY` | 422 | sha256 不符或不可执行 |
| `E_KERNEL_START` | 500 | 启动失败（已回滚） |
| `E_KERNEL_SPAWN` | 500 | 进程拉起失败 |
| `E_KERNEL_EXITED` | 503 | 内核意外退出 |
| `E_KERNEL_STOP` | 500 | 停止失败（可能仍存活） |
| `E_KERNEL_TIMEOUT` | 504 | 就绪探活超时 |
| `E_CONTROLLER_UNREACHABLE` | 502 | 控制面不可达 |
| `E_CONTROLLER_HTTP` | 502 | 控制面非 2xx |
| `E_CONTROLLER_TIMEOUT` | 504 | 控制面请求超时 |
| `E_CONTROLLER_PORT` | 500 | 端口冲突/占用 |
| `E_MODE` | 400 | 模式值非法 |
| `E_PROXY_GROUP` | 404 | 组不存在 |
| `E_PROXY_NODE` | 404 | 节点不存在 |
| `E_CONNECTION_NOT_FOUND` | 404 | 连接 id 不存在 |
| `E_LINES_RANGE` | 400 | `lines` 越界 |
| `E_RUNTIME_WRITE` | 500 | 运行配置写入失败 |
| `E_POLICY_INSTALL` | 500 | 代理策略安装失败 |
| `E_POLICY_RESTORE` | 500 | 代理策略还原失败 |
| `E_EGRESS_EXPECTATION` | 409 | 期望值失效（端口/代数变了） |
| `E_TEST_FAILED` | 502 | 出网探测失败 |
| `E_RATE_LIMITED` | 429 | 读接口限流（可选，默认关闭） |

映射实现只有一处：`host/routes/codes.js` 的 `STATUS[code] ?? 500`。

## 5.4 数据文件 schema

### `profiles.yaml`
```yaml
version: 1
current: r7f3a1c2d      # 任意 item 的 uid，可为空
items:
  - uid: r7f3a1c2d
    type: remote        # remote|local|merge|script|rules|proxies|groups
    name: 订阅 A
    file: r7f3a1c2d.yaml
    url: https://…      # 落盘保存，接口层永不返回（只返回 urlHost）
    updated: 1796135320605
    option:
      userAgent: clash.meta/v1.19.34
      updateIntervalHours: 12
      allowAutoUpdate: true
      merge: m1a2b3c4d5   # 以下五个均为 uid 单跳引用，可空
      script: s9f8e7d6c5
      rules: o1a2b3c4
      proxies: p5d6e7f8a
      groups: g9h8i7j6k
```
`version` 由 `state/persist.js` 的迁移表处理；未知字段保留原样（前向兼容）。

### `profiles/<uid>.yaml`
原样保存订阅/本地内容；`updated` 只在整文件替换时更新。

### `state.json`
```json
{
  "version": 2,
  "updatedAt": 1796135320605,
  "mode": "stopped|starting|running|stopping|error|failed|disabled|unconfigured",
  "health": {"kernel": "unknown|ready|unreachable|exited", "controller": "unknown|ready|unreachable"},
  "ports": {"mixed": 39187, "controller": 41385},
  "kernel": {"version": "v1.19.34", "pid": 1257990, "startedAt": 1796135321040},
  "profile": {"current": "r7f3a1c2d", "updatedAt": 1796135320605},
  "lastError": null
}
```
`version: 1` → `2` 迁移：补 `health`/`ports` 结构，原先 `mixedPort`/`controllerPort` 平铺字段挪入 `ports`。

### `config.generated.yaml`
由 `enhance/pipeline.js` 产出，落盘前必须满足：`mixed-port`/`external-controller`/`secret`/`mode`/`log-level` 与 `state.runtime` 一致（AC-405 校验）。

## 5.5 常量登记（唯一来源，禁止散落）

| 名称 | 值 | 位置 | 说明 |
|---|---|---|---|
| `BODY_LIMIT_JSON` | 32 KiB | `host/routes/http.js` | JSON 体上限 |
| `BODY_LIMIT_YAML` | 16 MiB | `host/routes/http.js` | profile 文件上限 |
| `LOG_RING` | 400 行 | `infra/log.js` | 内存环 |
| `LOG_ROTATE` | 5 MiB × 3 | `infra/log.js` | 落盘轮转 |
| `CTRL_TIMEOUT` | 5s | `control/client.js` | 单次控制面请求 |
| `CTRL_RETRY` | 0 | `control/client.js` | 不做重试（由上层编排） |
| `READY_INTERVAL` | 100ms | `kernel/readiness.js` | 探活间隔 |
| `READY_TOTAL` | 30s | `kernel/readiness.js` | 探活总超时 |
| `READY_PROBE` | 400ms | `kernel/readiness.js` | 单探超时 |
| `RESTART_DELAYS` | 1000/2000/5000 ms | `kernel/health.js` | 自动重启退避 |
| `RESTART_MAX` | 3 | `kernel/health.js` | 超过即 `failed` |
| `HEALTH_INTERVAL` | 60s | `kernel/health.js` | 健康周期 |
| `HEALTH_FAILS` | 3 | `kernel/health.js` | 连续失败阈值 |
| `SUB_TIMEOUT` | 15s | `profile/fetch.js` | 订阅下载 |
| `SUB_REUSE` | 5 min | `profile/fetch.js` | 缓存复用窗口 |
| `SUB_MAX_BYTES` | 16 MiB | `profile/fetch.js` | 订阅体上限 |
| `SCRIPT_TIMEOUT` | 2000ms | `enhance/script.js` | vm 超时 |
| `SUB_UPDATE_FLOOR` | 60 min | `profile/update.js` | 自动更新下限（Verge 为 1440，容器内放宽） |
| `CONFIG_DEBOUNCE` | 300ms | `state/timers.js` | 配置写入合并窗口 |

## 5.6 前端刷新契约（替代 `verge://` 事件）

| 机制 | 规则 |
|---|---|
| 响应头 | 每个响应带 `x-dsh-clash-rev: <rev>`；`rev` 在写操作成功后自增 |
| 轮询 | 客户端每 5s 拉 `status`；`rev` 变化时重拉当前页面数据 |
| 变更提示 | `POST config` / `select` / `profiles/:uid/select` 的响应体带 `applied` 与 `restartNeeded`，前端据此决定是否提示重启 |

## 5.7 脱敏字段（接口层永不出网）

| 字段 | 处理 | 位置 |
|---|---|---|
| `subscription.url` | 仅返回 `urlHost` | `profile/store.js`、handler 层 |
| `controllerSecret` | 永不返回 | `infra/credentials.js` |
| `option.userAgent` | 详情接口返回，列表不返回 | `profile/item.js` |
| `externalProxyUrl` | 返回 `scheme://host:port`，移除 userinfo | `infra/config.js` |
| 日志行 | 抹 `Bearer`/`secret`/`password`/`token`/`?token=`，单行截 400 字 | `infra/log.js` |
| 错误 `message` | 走同一抹除器 | `infra/errors.js` |

## 5.8 工具契约（与路由对齐）

`clash_proxy` 的 `action` 枚举**实测为 12 项**（`src/host/tool.js:4`）：`status`、`start`、`stop`、`restart`、`reload_profile`、`refresh_subscription`、`list_profiles`、`select_profile`、`set_subscription`、`set_profile`、`test`、`diagnose`。与 29+8 条路由相比这是**有意的子集**：路由覆盖 UI 需要的细粒度操作（配置写入、单节点测速、连接批量关闭、规则提供者刷新、备份恢复），工具只暴露模型可直接编排的粗粒度动作。AC-1003 的判据同步改为「工具 `enum` ⊆ 路由能力且包含上述 12 项」。

- `POST test` 的 `name` 可省略：缺省时取 `GLOBAL` 组的当前节点（再退回第一个有 `now` 的组），响应补 `name` 与 `url`；此前该端点缺 `name` 直接抛 `E_PROXY_NODE`，首页「网站测试」卡点了必失败。
