# 06 运行时语义

本文件规定"同一件事只有一条路径"：状态迁移、启停序列、锁序、增强管线、健康退避、退出清理。任何实现改动若与本文件冲突，改本文件而不是加旁路。

## 6.1 状态机

状态值（`state/runtime.js`）：

```
unconfigured ──配置完整──▶ stopped ◀──stop── running
     │                      │  ▲            │
     │ reset                │  └─start──┐    │ 内核退出/健康失败
     ▼                      ▼           │    ▼
  disabled ◀──外部模式──── stopped      │  error ──restart/自愈──▶ running
                                          └────────starting
```

| 状态 | 含义 | 允许的操作 |
|---|---|---|
| `unconfigured` | 无可用 profile 或无订阅 | `config`、`profiles`、`refresh`；`start` 返回 `E_STATE` |
| `stopped` | 无内核进程 | `start`、`config`、`profiles`、`subscription` |
| `starting` | 已拉起进程、探活未完成 | 仅 `status`；其余 `E_STATE` |
| `running` | 探活通过 | 全部 |
| `stopping` | 正在停进程 | 仅 `status`；其余 `E_STATE` |
| `error` | 就绪失败/启动异常，进程可能残留 | `stop`、`restart`、`status`、`diagnose` |
| `failed` | 自动重启耗尽（`RESTART_MAX`） | `restart`、`status`、`diagnose` |
| `disabled` | 配置 `mode=external`，内核由外部管理 | `config`、`status`、代理类只读接口 |

硬规则：

- **单飞**：`start()`/`stop()`/`restart()`/`selectProfile`/`refreshProfile` 在同一 `kernel` 锁上串行；`starting`/`stopping` 时重复请求返回 `E_STATE`，不排队（`host/routes/http.js` 只等 180s）。
- **代（generation）**：每次 `start` 自增 `state.runtime.generation`；内核退出回调、健康检查、探活回调都携带发起时的 `generation`，不匹配则丢弃。这是"旧内核退出把新内核标坏"的唯一防线。
- **落盘**：启动成功（`#persist`）与停止（清 `pid`）两个里程碑写 `state.json`，不做逐状态防抖（没有 `CONFIG_DEBOUNCE`）；写失败只记日志，不改状态。
- **外部模式优先**：配置 `mode=external` 时不 spawn 内核，`state` 直接为 `disabled`，控制面端口沿用 `external-controller` 配置。
- 状态只由 `app/startup.js`（Engine）写；`app/service.js` 只负责取锁与委托，`kernel/*` 只回报事件、不写状态。

## 6.2 启动序列（13 步，任一步失败按 §6.6 回滚）

| # | 步 | 入口 | 失败码 |
|---|---|---|---|
| 1 | 取 `profile` 锁，读 `profiles.yaml` 与当前 profile | `profile/store.js` | `E_PROFILE_INDEX`/`E_PROFILE_NOT_FOUND` |
| 2 | 拉取/复用订阅（`SUB_REUSE` 内不重下） | `profile/fetch.js` | `E_SUBSCRIPTION_FETCH` |
| 3 | 结构归一（删监听面、`port/socks-port/...` 置 0） | `profile/compose.js` | `E_PROFILE_YAML` |
| 4 | 跑增强管线 14 步 | `enhance/pipeline.js` | `E_PROFILE_ENHANCE`（脚本错误不致命，记录 notes） |
| 5 | 定端口：`mixed`/`controller` 取已持久化值，被占用则 +1 探到可用 | `control/ports.js` | `E_CONTROLLER_PORT` |
| 6 | 注入控制面 15 键（`mixed-port`/`external-controller`/`secret`/`mode`/`log-level`/`allow-lan`/`bind-address`/`ipv6`/`unified-delay`/四个端口/`tun`/`profile`，见 `CONTROL_PLANE`） | `enhance/authoritative.js` | `E_PROFILE_ENHANCE` |
| 7 | 校验生成的 YAML 可解析、控制面键与 `state.runtime` 一致 | `enhance/pipeline.js` | `E_RUNTIME_WRITE` |
| 8 | 原子写 `config.generated.yaml`（`fs-atomic`，0600） | `infra/fs-atomic.js` | `E_RUNTIME_WRITE` |
| 9 | 解析二进制（不自动下载，缺失即报） | `kernel/binary/resolve.js` | `E_BINARY_RESOLVE` |
| 10 | spawn：`-f <config> -d <dataDir> -ext-ctl 127.0.0.1:<ctl>`，stdout/stderr 接日志环 | `kernel/supervisor.js` `kernel/args.js` | `E_KERNEL_SPAWN` |
| 11 | 探活：`READY_INTERVAL` 轮询 `GET /version`，单探 `READY_PROBE`，总 `READY_TOTAL` | `kernel/readiness.js` | `E_KERNEL_TIMEOUT` |
| 12 | 装 egress 策略（`installPolicy`）、按控制面写 `mode`、`verifyEgress()` 建基线 | `egress/policy.js`、`control/rules.js`、`app/startup.js` | `E_POLICY_INSTALL`/`E_CONTROLLER_HTTP` |
| 13 | 起健康定时器与自动更新定时器、落盘 `state.json`、置 `running`、跑启动脚本 | `app/startup.js`、`kernel/startup-script.js` | 不致命（脚本失败只记日志） |

顺序约束：3 必须在 4 之前（归一后的结构是 merge 的基线）；6 必须在 4 之后（增强产出的控制面键会被第 6 步覆盖，反向则被脚本改掉）；9 必须在 8 之后（二进制缺失时不要留下半新配置）。

## 6.3 停止序列（5 步）

1. 清健康/自动更新定时器，`generation++`（使在途回调失效）。
2. 还原 egress 策略（`egress/policy.js`，先于杀进程，避免流量落空）。
3. `SIGTERM` → 等 `KERNEL_STOP_GRACE`(5s) → `SIGKILL`；进程组同杀。
4. 清 `state.json` 的 `kernel.pid`，状态置 `stopped`。
5. 释放 `kernel` 锁。

失败处理：若 3 之后进程仍在，返回 `E_KERNEL_STOP`，状态置 `error`，不谎报 `stopped`。

## 6.4 锁序

资源串行队列（`state/locks.js`）只有四种键，**固定顺序**，逆序获取立即抛 `E_PROFILE_LOCKED` 并记 `lock-order-violation`：

```
profile  →  config  →  kernel  →  egress
```

| 操作 | 获取顺序 | 说明 |
|---|---|---|
| `updateConfig` | `config` | 只碰配置 |
| `createProfile`/`deleteProfile`/`writeProfileFile`/`reorderProfiles` | `profile` | 只碰 profile 库 |
| `selectProfile` | `profile → config` | 先切索引，再触发重启判定 |
| `start` | `profile → config → kernel` | §6.2 全序列 |
| `stop`/`restart` | `kernel → egress` | rest 时 egress 在 kernel 之后释放 |
| 配置项触发重启（`KEY_RESTART_FIELDS`） | `config → kernel` | 校验顺序：config 先，kernel 后 |

规则：

- 锁内不做 HTTP 等待（控制面调用放到锁外，用"期望值 + 代"比对），否则 `start` 的 180s 预算会被控制面拖死。
- 锁粒度是"资源"不是"请求"：`getRules` 之类读接口不取锁，直接读 `state` 快照。
- 任何 `await` 跨锁边界必须显式重取，禁止"拿锁 → await → 继续用旧句柄"（AC-703 用 `grep` 检查 `state/locks.js` 之外的 `await withLock` 嵌套）。

## 6.5 增强管线 14 步（`enhance/pipeline.js`）

`base` 由调用方经 `profile/compose.js` 产出（删监听面、端口置 0、`allow-lan:false`、`bind-address 127.0.0.1`、`proxyGroups → proxy-groups`）；管线自身只接收 `{base, settings, store, ports}`。

| # | 步（`ENHANCE_STEPS`） | 模块 | 输入 | 失败语义 |
|---|---|---|---|---|
| 1 | `seq:rules`（prepend/append/delete） | `enhance/seq.js` | base | 致命（形状错） |
| 2 | `seq:proxies` | 同上 | 同上 | 同上 |
| 3 | `seq:groups` | 同上 | 同上 | 同上 |
| 4 | `capture` 控制面权威值 | `enhance/authoritative.js` | settings + 端口 | 致命 |
| 5 | `builtin` 脚本（`lowercase`/`hy_alpn`） | `enhance/builtin.js` | config | 非致命 |
| 6 | `dns` 归一（`enable:true`、`listen:''`、nameserver 兜底；ipv6 + fake-ip 时补 `fake-ip-range6: 2001:2::0/64`） | `enhance/dns.js` | config | 致命 |
| 7 | `merge:global`（全局 merge） | `enhance/merge.js` | config | 致命（YAML 错） |
| 8 | `script:global`（全局 script） | `enhance/script.js` | config | 非致命（保留上一步结果） |
| 9 | `merge:profile`（当前 profile 的 `option.merge` 链） | `enhance/merge.js` | config | 非致命 |
| 10 | `script:profile`（`option.script` 链） | `enhance/script.js` | config | 非致命 |
| 11 | `enforce`：把 capture 的控制面键写回；`external-controller` 为空时写空串 | `enhance/authoritative.js` | config | 致命 |
| 12 | `cleanup`：把组内 `proxies`/`use` 里已不存在或已失效的名字剔掉（内置策略与 `proxy-providers` 豁免） | `enhance/cleanup.js` | config | 非致命 |
| 13 | `tail`：清掉空 `proxies` 组 | `enhance/pipeline.js` | config | 非致命 |
| 14 | `sort`：控制面 12 键前置、集合类 5 键后置（`HANDLE_FIELDS`/`DEFAULT_FIELDS`） | `enhance/field.js` | config | 非致命 |

不变量（AC-405 校验）：

- 第 11 步之后，`mixed-port`/`external-controller`/`secret`/`mode`/`log-level`/`allow-lan`/`bind-address`/`ipv6`/`unified-delay` 必须等于本次 capture 的结果。
- 任何脚本返回非映射或抛错，只进 `notes`/`errors`，产出配置仍可用。
- 管线不写任何文件；`merge`/`script` 类 overlay 的正文由 `readScript(store, item)` 从 `ProfileStore` 读出（读文件发生在管线内，但只读 profile 库里的 overlay 文件，不碰数据目录其他位置）。

## 6.6 失败回滚

| 失败点 | 回滚动作 | 对外状态 |
|---|---|---|
| 任一阶段失败（尚未装策略，含探活超时 `E_KERNEL_TIMEOUT`） | `restorePolicy`（空操作）、`supervisor.stop()`（**半启动的内核必须杀掉**）、清 pid、`setLastError` | `health.kernel=failed`/`controller=down` + 原错误码（裸错误包装成 `E_KERNEL_START`） |
| 任一阶段失败（已装策略） | `restorePolicy(policy)`、`supervisor.stop()`、`policyHandle` 复位、`setLastError` | 同上 |
| `stop()` 时策略还原失败 | 记 `E_POLICY_RESTORE` 到 `lastError`，**仍继续停内核** | `stopped` + `lastError` |
| 8 写配置失败 | 删临时文件，保留旧 `config.generated.yaml` | `stopped` + 原错误码 |
| 10 spawn 失败 | 不装策略，清 pid | `stopped` + `E_KERNEL_SPAWN` |
| 11 探活超时 | 杀进程、还原策略、删新配置、恢复上一份配置、`generation++` | `error` + `E_KERNEL_TIMEOUT` |
| 11 通过但策略安装失败 | 不杀内核（内核可用），记 `E_POLICY_INSTALL` 到 `lastError`，状态仍 `running` | `running` + `lastError` |
| 运行期内核退出 | 按 §6.7 退避重启；耗尽置 `failed` | `failed` |

证据：`test/rollback.test.mjs` 覆盖「拉起失败不装策略」「策略已装后失败必还原并停内核」「`stop()` 还原失败仍停机且记 `lastError`」三条；错误码透传语义与 `05-contracts.md §5.1` 的 `start` 一行一致。

"启动失败必须回到启动前状态"是硬要求：不允许留下跑着的孤儿内核、也不允许留下半新配置（AC-503 用假二进制返回非零码验证）。

## 6.7 健康与重启

| 触发 | 判定 | 动作 |
|---|---|---|
| 定时健康检查（`HEALTH_INTERVAL`） | `GET /version` 连续 `HEALTH_FAILS` 次失败 | 视为内核僵死 → `stop()` → 重启序列 |
| 进程退出事件 | `generation` 匹配、期望状态为 `running` | 记 `E_KERNEL_EXITED`，按退避重启 |
| 退避 | `RESTART_DELAYS[attempt]`（1000/2000/5000） | attempt ≥ `RESTART_MAX` 置 `failed`，停定时器 |
| 手动 `restart` | 任意状态（`starting`/`stopping` 除外） | 重置 attempt 计数 |
| 自动更新订阅（`autoUpdateProfileHours`） | 距上次更新 ≥ 值且 ≥ `SUB_UPDATE_FLOOR` | `refreshSubscription()`；仅当 `running` 时热重载 |

健康检查与控制面共用 `control/client.js`，不另开 socket。

## 6.8 退出清理（`dispose()`）

顺序固定，任一失败只记日志继续：

1. 停全部定时器（`state/timers.js` 统一登记，单个 `stopAll`）。
2. `stop()` 内核（若在跑）——**先还原 egress，再杀进程**。
3. 关控制面 HTTP agent / keep-alive。
4. flush 日志（`infra/log.js`）与最后一次 `state.json`。
5. 置 `E_DISPOSED`；之后任何方法调用返回该码，不再抛异常。

`ctx.effect` 注册的释放函数只调 `service.dispose()`，不重复各步（避免双杀）。

## 6.9 并发写配置

`updateConfig(patch)`：

1. 取 `config` 锁；读当前 `rev`。
2. 白名单校验（`EDITABLE_FIELDS`），未知键 `E_CONFIG_FIELD`，值域错 `E_CONFIG_VALUE`。
3. 与磁盘现值比对得出 `changedFields`；空集合直接返回（不写盘、不自增 `rev`）。
4. 写盘（原子）；`rev++`。
5. 若 `changedFields ∩ KEY_RESTART_FIELDS` 非空且 `running`：锁外触发 `restart()`，响应带 `restartNeeded:true`、`restartFields`。
6. 客户端传 `ifRev` 且与当前不符 → `E_CONFIG_CONFLICT`。

`profiles.yaml` 的写入走同一把 `profile` 锁与同一套 `rev` 语义（`state.runtime.rev` 全局单调），保证前端 `x-dsh-clash-rev` 能发现任何后端变更。
