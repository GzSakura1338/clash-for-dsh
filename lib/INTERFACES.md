# dsh-clash-proxy 模块接口契约（v1 实施基线）

> 本文件是并行实现的**唯一接口契约**。每个子任务的写文件范围互斥；只能改自己范围内的文件。
> 规格来源：`../DESIGN.md`（v0.3，先读 §4–§13 + 附录 A）。运行环境：DSH 0.2.2-rc.5，Node v24，Debian 12 aarch64 容器。
> 全包 ESM（`"type":"module"`），禁止 `require`；Node 内建模块按需 import。第三方依赖一律不新增；DSH 安装内包（`@deepseek-ai/*`、`yaml`、`schemastery`）用动态 `import()` 访问，失败必须优雅降级（返回错误码，不得 crash 进程）。

## 通用约定

- 所有 lib 模块只导出函数/类；共享错误类型 `ClashProxyError`（code 字符串，见 DESIGN §12 错误码表）定义在 `lib/errors.js`（由 A 负责写）。
- `ctx` 是 Host Cordis context；可选服务用 `ctx.get('name')` / `ctx.inject([...], cb)`，禁止在 apply 顶层直接解引用可选服务。
- 日志统一 `ctx.logger('dsh-clash-proxy')` 或传入 logger，禁止裸 `console.log`（允许 `console.error` 兜底）。
- 敏感值（订阅 URL token、controller secret、proxy auth）禁止写入日志/状态/HTTP 响应；日志必须经 `redact()`。
- 所有异步操作带超时（AbortSignal.timeout），错误映射为 `ClashProxyError` code。

## 包名 / 行 id

- 包名 `@local/dsh-clash-proxy`，bundle 行 id `dsh-clash-proxy`。
- 数据目录：`$DSH_HOME/data/clash-proxy/`（状态、日志、快照），`$DSH_HOME/cache/clash-proxy/`（mihomo 二进制、订阅缓存）。`DSH_HOME` 环境变量优先，缺省 `~/.dsh`。运行目录必须位于可执行挂载（`/data/dsh` 是 ext4；`/tmp` 是 noexec）。

## lib/errors.js（A 负责）

```js
export class ClashProxyError extends Error {
  constructor(code, message, cause) // this.code = code; this.name = 'ClashProxyError'
}
export function errorCode(err) // ClashProxyError -> code；其他 -> 'E_INTERNAL'
```

## lib/config.js（A 负责）

```js
export const Config            // @deepseek-ai/schemastery z.object，字段/默认值严格按 DESIGN §6.1
export const DEFAULTS          // 普通对象，与 Config 默认一致
export function normalizeConfig(config) // 合并默认值 + 类型兜底，返回普通对象；不抛错（非法值回落默认）
export function dataPaths()    // { home, dataDir, cacheDir, runDir, logPath }，mkdir -p 由调用方按需做
```

Config 字段（DESIGN §6.1）：`mode`('mihomo'|'external'，默认'mihomo')、`externalProxyUrl`('')、`profilePath`('')、`subscriptionUrl`('')、`subscriptionUserAgent`('')、`mixedPort`(0)、`clashMode`('rule')、`autoStart`(true)、`failMode`('open')、`noProxyExtra`([])、`binaryVersion`('v1.19.34')、`logLevel`('info')、`healthIntervalMs`(60000)、`autoUpdateProfileHours`(12)、`testUrl`('https://www.gstatic.com/generate_204')。

## lib/credentials.js（A 负责）

真实 API 必须先查 `/usr/local/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-credentials`（README + `lib/index.js`）与 `dsh-api-settings-controller` 的用法。要求对外接口：

```js
export async function getSubscriptionUrl(ctx)        // string | undefined
export async function setSubscriptionUrl(ctx, url)   // 写 credentials（secret），不落 config；校验 scheme http(s)
export async function clearSubscription(ctx)
export async function getControllerSecret(ctx)       // 不存在则随机生成（crypto.randomBytes）、持久化、返回；进程内缓存
export async function clearControllerSecret(ctx)
export function redactUrl(url)                       // 只回显 scheme://host，隐藏 path/token
```

scope/id 命名遵循 `ctx.credentials` 契约（记录键形如 `<scope>/<id>`；scope 用插件标识、id 用 `subscription` / `controller-secret`）。不得把 secret 写进 config。

## lib/binary.js（A 负责）

```js
export function binaryAssetName(version)   // 当前 arch 的 GitHub 资产名，如 mihomo-linux-arm64-v1.19.34.gz
export async function ensureBinary({ version, log })  // -> { path, version, downloaded:boolean }
export async function findUsableBinary(version)        // 已存在且可执行则返回 path，否则 undefined
export async function downloadBinary({ version, destPath, expectedSha256, log }) // 下载 + gzip 解压 + sha256 校验 + chmod 0o755，失败抛 ClashProxyError('E_BINARY_*')
export async function verifySha256(filePath, expectedSha256) // -> boolean
```

- 已知 sha256 只 pin v1.19.34 arm64：`daaf78a6240a282cdfd75bcbf98fe321f6bd52765cc29e79f344191198f0b50f`（DESIGN 附录 B）；其他版本从 GitHub API per-asset digest 取（`https://api.github.com/repos/MetaCubeX/mihomo/releases/tags/<version>`，未带 token 有速率限制，失败给可读错误）。
- 解压用 `node:zlib` + `node:stream/promises`，不 spawn gzip。
- 安装前必须 `access(path, X_OK)`（`/tmp` noexec 陷阱）。
- 版本 pin 同时写 `$DSH_HOME/data/clash-proxy/binary.json` 记录。

## lib/profile.js（A 负责）

```js
export async function resolveProfileSource({ ctx, config, force }) 
// -> { text, source: 'subscription'|'file', updatedAt, etag?, urlRedacted? }；无订阅/文件抛 E_NO_PROFILE
export async function fetchSubscription({ ctx, url, userAgent }) // 下载订阅文本，超时 15s，非 2xx 抛 E_SUBSCRIPTION_HTTP
export async function readLocalProfile(path)
export function synthesizeRuntimeConfig(sourceYaml, { mixedPort, controllerPort, controllerSecret, mode, logLevel })
// -> 运行期 YAML 文本（解析失败抛 E_PROFILE_YAML）
export async function writeRuntimeConfig({ path, text }) // 0600 写入，返回 path
export function profileSummary(yamlText) // -> { proxies, groups, rules }
```

- YAML 用 `yaml` 包：`import('yaml')`（DSH 安装 node_modules 里有；失败时抛 `E_YAML_UNAVAILABLE`，由 Host 降级为 external 模式）。用 `parse`/`stringify`。
- 覆盖键清单严格按 DESIGN §8.2（含 `external-controller-tls: ""`、`dns.enable:false`、`listeners:[]`、`external-ui:''`、`external-ui-url:''`、`authentication:[]` 等监听面清理），并设 `mixed-port`、`allow-lan:false`、`bind-address:127.0.0.1`、`tun:{enable:false}`、`mode`、`external-controller:127.0.0.1:<port>`、`secret`、`log-level`。不得删除用户的 `proxies`/`proxy-groups`/`rules`。
- 订阅下载使用 global fetch；`subscriptionUserAgent` 为空用 `clash.meta/v1.19.34`。

## lib/controller.js（B 负责）

```js
export async function pickFreePort(host = '127.0.0.1') // 起临时 server 拿 port 0 后关闭
export async function waitForController({ port, secret, timeoutMs = 8000, intervalMs = 100 }) // 轮询 GET /version，成功返回 version 对象，超时抛 E_CONTROLLER_TIMEOUT
export class ControllerClient {
  constructor({ port, secret })
  async request(method, path, body?, timeoutMs = 15000) // -> parsed JSON；非 2xx 抛 E_CONTROLLER_HTTP(code)
  async version(); async configs(); async proxies(); async rules(); async delay({ name, url, timeout });
  async select(group, node); async setMode(mode); async reload(); async close();
}
```

- 用 global fetch `http://127.0.0.1:<port>` + `Authorization: Bearer <secret>`（loopback 永不被代理）。
- 失败时错误信息不得含 secret。

## lib/supervisor.js（B 负责）

```js
export class MihomoSupervisor {
  constructor({ ctx, binaryPath, configPath, controllerPort, controllerSecret, logLevel, ringSize = 400, onState })
  get state()        // 'stopped'|'starting'|'running'|'stopping'|'error'
  get lastError()    // { code, message, at } | undefined
  async start({ readyTimeoutMs = 8000 }) // 幂等；argv [binaryPath, '-f', configPath, '-d', runDir]
  async stop({ timeoutMs = 5000 })      // SIGTERM -> grace -> SIGKILL；等待退出
  async restart(...)
  logs(lines = 200)  // 环形日志文本数组（已脱敏）
  dispose()          // 同步/异步停止 + 清 timer
}
```

- 必须用 `ctx.subprocess.spawn`（禁 `child_process`）：`{ argv, cwd: runDir, stdio: {stdin:'ignore', stdout:{collect:{maxBytes:...}}, stderr:{collect:{maxBytes:...}}}, graceMs }`（真实字段查 `dsh-subprocess` README）。
- 子进程 env 覆盖用 `{}`（dsh-subprocess 会 scrub 凭据型并移除 ambient `DSH_*`）；**禁止**把 proxy env 传给 mihomo。
- 启动 `waitForController` + `controllerClient.version()` 成功才算 running；stdout/stderr 同时进环形缓冲与 logger（debug 级别才透传 info）。进程退出要更新 state/lastError，非 user-stop 的结束标记 `E_KERNEL_EXITED`。
- 日志行脱敏（redact secret/URL token/Authorization）。

## lib/proxy-policy.js（B 负责）

```js
export async function installProxyPolicy({ proxyUrl, noProxyExtra, report }) 
// -> { dispose(): Promise<void>, childEnv: Record<string,string> }
export async function probeProxyPolicy({ proxyUrl }) // 可选：临时安装+dispose 校验，返回布尔（P0 已验证能力，不必实现）
```

- 动态 `import('@deepseek-ai/dsh-http-proxy')`（ESM-only；导出 `installProxyFromEnvironment`、`proxyEnvironmentForChild`、`clearedProxyEnv`）。
- `EnvLookup`: `{ get(name){ const v = process.env[name]; return v === undefined ? undefined : { value: v } } }`，基于**当前 env 快照**逐字段构造，先注入 `HTTP_PROXY/HTTPS_PROXY/ALL_PROXY` 与 `NO_PROXY`（loopback + `noProxyExtra`，host/后缀写法）再调用 `installProxyFromEnvironment(env, report)`。
- 返回 disposer 必须可重入/幂等；`childEnv` 用 `proxyEnvironmentForChild()` 结果（含 `NODE_USE_ENV_PROXY:'1'`）。
- 错误码：E_PROXY_POLICY_UNAVAILABLE（包 import 失败）、E_PROXY_POLICY_INSTALL。

## lib/service.js + index.js + lib/tool.js + server/routes.js（C 负责）

`ClashProxyService`（`lib/service.js`）对外方法（routes 与 tool 都调用它）：

```js
new ClashProxyService(ctx, normalizedConfig)
await service.init()   // 非阻塞：读 credentials、清理陈旧状态、按 autoStart 尝试 start（失败只记录 lastError）
async service.status() // { enabled, state, mixedPort, controllerPort, mode, clashMode, binaryVersion, kernelVersion, subscription:{configured, host, updatedAt}, policyInstalled, failMode, lastError, logsTail? }
async service.start() / stop() / restart()
async service.reloadProfile({ force })
async service.getConfig() / updateConfig(patch)   // configEditor.edit 持久化；返回脱敏副本
async service.getSubscriptionSummary() / setSubscription(url) / refreshSubscription()
async service.getProxies() / selectNode(group, node) / delayNodes([])
async service.getRules() / setMode(mode)
async service.getLogs(lines)
async service.testProxy()
async service.diagnose(lines)
service.dispose()
```

- `index.js`：`export const name = 'dsh-clash-proxy'`；`export const Config`（re-export）；`export function apply(ctx, config)`：normalize -> service -> `ctx.effect(() => () => service.dispose())` -> `registerClashTool(ctx, service)` -> `ctx.inject(['webServer','connection'], (uiCtx) => uiCtx.effect(() => registerRoutes(uiCtx, { service, config })))`。
- 代理安装：`start()` 成功后（`mode==='external'` 时用 externalProxyUrl；mihomo 时用 `http://127.0.0.1:<mixedPort>`）调用 `installProxyPolicy` 并保存 disposer；`stop()` 先 dispose 策略再停内核（failMode='closed' 时策略保留并指向不可用端口？v1 按 DESIGN §12：closed 即停止时保留策略导致请求失败，open 即直连）。
- `lib/tool.js`：`registerClashTool(ctx, service)`，`import { defineTool } from '@deepseek-ai/dsh-tools'`（失败时可回退为最小 ToolDefinition 对象，但必须能注册；查 `dsh-tools/lib/index.js` 的 `defineTool`/`ToolsService.register`）。工具名 `clash_proxy`，参数 `action`（enum：status/start/stop/restart/reload_profile/set_subscription/set_profile/test/diagnose）+ `url`/`path`/`group`/`node`/`lines`/`force` 可选；描述遵循 DESIGN §13.5。
- `server/routes.js`：`registerRoutes(ctx, { service, config })` 返回 disposer；`ctx.webServer.register({ kind:'prefix', path:'/dsh-clash-proxy/api', handler })`；按 DESIGN §13.3 实现 13 个接口；每个请求先过请求门（0.2.2-rc.5 `connection.requestRejection(request)`；0.2.3+ `connection.admit(facts)` 兜底探测，真实 API 查 `dsh-client-connection`）；写操作 same-origin 校验（Origin==Host 或缺失；authority 集合 = `connection.trustedHosts` + `webServer.host`）；`cache-control:no-store`；JSON body ≤32KiB；统一 `{ok:true,data}` / `{ok:false,error:{code,message}}`；错误不外泄 secret。**参考实现**：`/data/dsh/profiles/web/node_modules/dshmarket/lib/http.js` 与 `lib/routes.js`。

## client/client.js（D 负责）

- 浏览器预构建模块：`window.__ModuleLoader__.load({ id: "@local/dsh-clash-proxy", factory: require => { ...; return module }) })`。
- 导出 `apply(ctx)`、`inject = ['slots','locale']`、`name = 'dsh-clash-proxy'`；所有 slot 注册用 `ctx.effect` 持有。
- 注册 `sidebar.panellist` 入口（id/key `clash-proxy`，order 10，label `t('panelLabel')`）+ 自绘 SVG 图标组件（props `{size, active}`，颜色 `--dsw-alias-*`），以及 `main` keyed 页面注册 `{ name:'main', key:'clash-proxy', locale:NS, children:{ 'clashProxy.tab': {kind:'list',scope:'root'} } }`。
- 页面：五页签（概览/订阅/节点/规则/设置），React state + fetch `/dsh-clash-proxy/api/*`（`credentials:'same-origin'`），`ctx.locale.register(NS,{zh,en})` + `bind`。仅 require `react`、`react-dom`、`react/jsx-runtime`（禁止 primitives/Harness 客户端包）。必要时 `ctx.layout.selectPanel('clash-proxy')` 亦可从概览按钮触发导航（非必须）。
- 详见 DESIGN §13.1/§13.2/§13.4；class 前缀 `clash-proxy-`；窄屏自适应；错误内联 banner、危险操作二次确认。

## locale/{en,zh}.json · docs/DETAIL.md · icon.svg · README.md（E 负责）

- locale 文件形如 `{"meta":{"title":"Clash Proxy","description":"...","detail":"..."}, ...}`；zh 与 en 同构。安装器展示用；meta 之外可放面板不用的文案（面板文案在 client 内）。
- `docs/DETAIL.md` ≤1MiB：概述、功能、使用（订阅/节点/规则）、安全隔离说明（只作用于本容器 DSH 进程树）、已知限制（TUN 不可用、SOCKS 不支持、模型调用经 bili 网关 loopback 不代理）、故障排查。
- `icon.svg` ≤256KiB 原创简单图标（Clash 风格双色盾/闪电，透明底）。
- `README.md`：安装/验证方法、面板入口位置、工具用法。

## 验收（每个子任务自测）

1. `node --check <所有自己写的 .js>` 通过。
2. 纯离线单测放 `/tmp/clash-impl-test/<agent>/`，不得写 bundle 目录外的持久文件；不得改 profile、不得启动 DSH 重启、不得安装插件（安装由 Lead 做）。
3. 报告：写了哪些文件、实现的精确导出签名、与契约的偏差、证据（命令+输出摘要）。

---

## 附录 A：v1.1 增量契约（面板 v0.6 / 2026-11-27）

面板重做为 8 页控制台后新增的后端能力，签名与路由如下（其余前述契约不变）。

### lib/controller.js（B 负责）

```js
async connections()                          // GET /connections -> { uploadTotal, downloadTotal, memory, connections[] }
async closeConnections(id)                   // DELETE /connections 或 /connections/<id>；id 省略=全部
async traffic()                              // GET /traffic 的 NDJSON 首帧
async memory()                               // GET /memory 的 NDJSON 首帧（需 inuse>0 断言）
// 私有：async #readFirstJsonLine(path, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, accept)
```

`#readFirstJsonLine` 只读流式 NDJSON 的首个符合 `accept` 的文档并主动 `cancel()` body（防止长连接泄漏）；`accept` 缺省取首个可解析文档，`memory()` 传入 `(doc) => Number(doc?.inuse) > 0` 以跳过 mihomo 的全零预热帧。

### lib/service.js（C 负责）

```js
async getTraffic()      // { up, down, upTotal, downTotal, memoryBytes, memoryLimitBytes }
async getConnections()  // { uploadTotal, downloadTotal, memoryBytes, connections: [...] }
async closeConnections(id)  // { closed: id | 'all' }
```

- `getTraffic()` 不复用 mihomo `/traffic` 流（首帧延迟 ~2 s），而是由两次 `getConnections()` 快照的 `uploadTotal`/`downloadTotal` 差值与 `Date.now()` 间隔算速率；采样字段 `lastTrafficSample`。
- 内存走缓存：`refreshMemoryInBackground()` 最多每 30 s 调一次 `client.memory()`，字段 `lastMemoryBytes`/`memoryRefreshAt`。

### server/routes.js（C 负责）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `traffic` | 速率/累计/内存 |
| GET | `connections` | 实时连接 |
| POST | `connections/close` | `write:true`；body `{ id? }`；`id` 非字符串 → `E_CONFIG_VALUE` |

### client/client.js（D 负责）

- 8 页 `[data-clash-page]`：`home|proxies|subscription|connections|rules|logs|test|settings`；单 `<style data-clash-proxy="panel-styles">`；仅 `require('react')`。
- 展示层 `sanitizeLabel()`：区域指示符对 → 国家码 chip，其他象形符号/变体选择符剔除；API 与 DOM 钩子用原始值。
- 新增 DOM 钩子：`data-clash-conn`（连接行）、`data-clash-traffic-up`/`data-clash-traffic-down`（悬浮条速率）、`data-clash-test-node`（测试页节点行）。
- 主色固定 Verge 蓝（深 `#0A84FF` / 浅 `#007AFF`），不再继承皮肤主色；延迟分档绿 <250 / 蓝 250–399 / 橙 ≥400 / 红超时。

