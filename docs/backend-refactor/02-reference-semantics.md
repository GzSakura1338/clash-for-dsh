# 02 参考实现语义摘录

> 历史基线（重构前）：本文记录 `lib/` + `server/` 单文件时代的现状，用于解释设计取舍。判定词与处置列**不是待办**；逐条落地结果见 `07-acceptance.md`，现状以 `src/**` 为准。


> 只摘"复刻必须对齐的部分"。桌面/特权段落（IPС 服务、TUN、系统 DNS、PAC）摘录到"时序与不变量"层面，实现细节见 `03-gap-analysis.md` 的非目标区。

## 2.1 四件套配置

| 结构 | 定义 | 形态 | 落盘文件 |
|---|---|---|---|
| `IClashTemp` | 内核配置 | 未类型化 `Mapping`，`new()` 用 `template()` 补缺键，`guard()` 强制覆写端口/控制器 | `config.yaml`（`R:config/clash.rs:20-21,29-63,126-160`；`R:utils/dirs.rs:20,101`） |
| `IVerge` | GUI 设置 | 全 `Option` + `#[serde(default)]`，`template()` 给默认 | `verge.yaml`（`R:config/verge.rs:13-207,323-395`） |
| `IProfiles` | profile 索引 | `{current: Option<String>, items: Option<Vec<PrfItem>>}` | `profiles.yaml`（`R:config/profiles.rs:50-57`） |
| `IRuntime` | 运行态 | `{config, dns_override, exists_keys, chain_logs}`，**纯内存** | 派生出 `clash-verge.yaml`（`R:config/runtime.rs:11-17`；`R:constants.rs:64`；`R:config/config.rs:221-226`） |

四者由 `Config{clash_config, verge_config, profiles_config, runtime_config}` 各持一个 `Draft`（`R:config/config.rs:20-25`）。

## 2.2 PrfItem

```rust
// R:config/prfitem.rs:32-65
uid, #[serde(rename="type")] itype, name, file, desc, url,
selected: Vec<PrfSelected{name, now}>,        // :67-72
extra: PrfExtra{upload, download, total, expire},  // :74-80
updated: usize, option: PrfOption, home, #[serde(skip)] file_data
```

- `PrfOption`（`R:config/prfitem.rs:82-113`）12 字段，其中 `merge/script/rules/proxies/groups` 均为 `Option<String>`，值是**另一个 PrfItem 的 uid**；`PrfOption::merge` 右覆盖左（`:115-138`）。
- `itype` 无 enum，纯字符串约定：`remote|local|script|merge|rules|proxies|groups`（`from_rules:448`、`from_proxies`、`from_groups`）。
- uid = 前缀 + `nanoid!(11, 62 字符集)`（`R:utils/help.rs:204-213`）；前缀 `R/L`（`:242`/`:202`）、`m/s`（`:399`/`:417`）、`r/p/g`（`:448-458`）。
- `current` 指向 item 的 `uid`；`current_mapping()` = current → item.file → `read_mapping`，current 缺失返回空 Mapping（`R:config/profiles.rs:372-386`）。
- 新建订阅**自动补齐 5 个伴生条目**（Merge/Script/Rules/Proxies/Groups，`R:config/prfitem.rs:176-199`）；删除订阅**连带删除**这 5 个（`R:config/profiles.rs:331-369`）。

合成的角色分工：`remote|local` 只提供 base 配置；`merge` 走 `use_merge`；`script` 走 `use_script`；`rules|proxies|groups` 构成 `SeqMap` 由 `use_seq` 施加到 `rules/proxies/proxy-groups`（`R:enhance/mod.rs:280-299`）。

## 2.3 订阅更新链路

`cmd update_profile`（`R:cmd/profile.rs:143-152`）→ `feat::update_profile`（`R:feat/profile.rs:335-374`）：

1. `should_update_profile`（`:204-241`）：非 remote → 跳过；无 url → 报 `failed to get the profile item url`；`allow_auto_update=false` 且非手动 → 跳过。
2. `perform_profile_update`（`:246-330`）：**按 Configured → Clash → System 三档策略重试**（自动改写 `option.self_proxy` / `with_proxy`）→ 下载 → `profiles_update_item_safe(uid, item)`（写 `{uid}.yaml` + 索引）→ 若 is_current 或强制手刷 → `update_config_with_force` → `announce(Refresh::Clash)`。
3. 定时器自动更新复用同一函数，`is_mannual_trigger=false`（`R:core/timer.rs:475`）。

引用**只有一层、不递归**：enhance 从 current item 的 `option` 读 5 个 uid，取不到回落字面 uid `"Merge"/"Script"/"Rules"/"Proxies"/"Groups"`（`R:enhance/mod.rs:186-202`），再并发加载 7 个 ChainItem（`:217-225`）。

## 2.4 enhance() 的 12 步（`R:enhance/mod.rs:847`）

| 步 | 动作 | 锚点 |
|---|---|---|
| 1 | 读 GUI 开关 | `:115-168` |
| 2 | 收集 7 条 chain item | `:856`、`:171-238` |
| 3 | 建 `DnsOverrideState` | `:857-862` |
| 4 | **seq 覆盖**（最先，作用于 `rules/proxies/proxy-groups`） | `:872` |
| 5 | 记 `exists_keys` / `gui_tun_keys` | `:874-875` |
| 6 | **控制面注入**（GUI 值写入配置） | `:877-889`、`:585-655` |
| 7 | builtin scripts → tun → dns | `:890`、`:891`、`:892` |
| 8 | `AuthoritativeFields::capture`（冻结控制面/tun/dns/hosts + 指纹） | `:894` |
| 9 | **全局** merge / script | `:896-905` |
| 10 | **订阅** merge / script（覆盖全局） | `:907-916` |
| 11 | 告警被丢弃键 + `enforce` 回写 | `:918-919`、`:488-533` |
| 12 | MTU 默认、LAN bind 修正、组清理、`use_sort` | `:920-924` |

关键细节：

- 控制面注入时，`socks-port`/`port` 在关闭状态下**删除键**；`external-controller` 关闭时写**空串**而非删除（`:488-498`）——兼容性关键。
- `enforce` 语义：快照里不存在的控制面键从结果中**删除**，再 extend 快照值；`tun` 只回写 `gui_tun_keys`（固定含 `enable`）；`hosts` 原样写回（`:372-385`、`:500-533`）。
- 被覆盖的键只告警 `` `{key}` is managed by Settings... ``（`:436-441`）。
- builtin scripts 只有两个：`use_lowercase`（整份键小写，`:656-665`）与 `builtin_hy_alpn`（hysteria 的 `alpn` 字符串包成单元素序列，`:667-683`），由 `enable_builtin_enhanced` 控制（默认 true）。
- 全局 Merge/Script 先于订阅级（`:896` vs `:907`）。

## 2.5 SeqOverride

`SeqMap{prepend, append, delete}`（`R:enhance/seq.rs:6-10`），结果 = `prepend + (原序列过滤 delete) + append`（`:48-73`）。

- delete 匹配：字符串项按**整串相等**，mapping 项按 `name` 字段相等（`:53-67`）→ 对 proxies 按节点名、对 rules 按整行文本、对 proxy-groups 按组名。
- 新节点入组：仅 `field == "proxies"` 时收集 prepend/append 的 `name`（`:12-20,29-45`），对**第一个 type 为 select/selector 的组**（大小写不敏感）**插到组列表最前**，只做一次（`:112-132`）。测试断言 `group1 = ["proxy3","proxy4","proxy1"]`、`group2` 不变（`:230-297`）。

## 2.6 错误模型

`CmdResult<T> = Result<T, CommandFailure>`，`CommandFailure{code: Option<String>, detail, operation}`（`R:cmd/mod.rs:6-16`）；`coded_error` 与 `WithErrorCode` 保 anyhow 链（`:75,160-166`）。

码位：`PROFILE_ENHANCE_FAILED`（`R:cmd/profile.rs:65`）、`PROFILE_IMPORT_FAILED`（`:78,84,89`）、`PROFILE_REORDER_FAILED`（`:119`）、`PROFILE_CREATE_FAILED`（`:133,137`）、`PROFILE_UPDATE_FAILED`（`:149,447`）、`PROFILE_DELETE_FAILED`（`:182,187`）、`PROFILE_SWITCH_FAILED`。

被吞掉的错误（有意为之）：

- 读 chain item 文件失败 → 默认值（`R:enhance/mod.rs:102-113`）。
- `use_script` 永不失败：超时 5s / panic 都返回原配置 + 日志（`R:enhance/script.rs:120-177`）。
- 非手动刷新遇 `Busy`/`Skipped` 只记日志（`R:feat/profile.rs:355-360`）。

上抛：缺 url、非 2xx、无 `proxies`/`proxy-providers`（`R:config/prfitem.rs:242-397`）；uid 未命中（`R:config/profiles.rs:160-174`）。

## 2.7 事务与锁

- `Draft` copy-on-write：`data_arc`（已提交）、`latest_arc`（draft 优先），`Arc::make_mut` 写时复制（`R:../../../crates/clash-verge-draft/src/lib.rs:51-73`），`apply:79` / `discard:88`。读不阻塞写。
- 乐观锁：`with_data_modify` 捕获原始 `Arc`，await 后 `Arc::ptr_eq` 不符即报 `"Optimistic lock failed: Committed data has changed during async operation"`（`lib.rs:93-118`）。
- `DraftTransaction::begin` 独占 claim 多层，未 commit 则 `Drop` 里 `discard_draft` + release 自动回滚（`lib.rs:217-260`）。
- 全局写锁：`CONFIG_WRITE_LOCK`（`R:config/config.rs:27`）、`try_lock_config_write`（`:72-82`）、`ConfigUpdateGuard`（`R:core/manager/config.rs:135-148`）、`PROFILE_WRITE_LOCK`（`R:config/profiles.rs:34`）。
- **锁序**：`PROFILE_WRITE_LOCK → CONFIG_WRITE_LOCK → config update 位 → lifecycle_lock → DNS_LOCK`（`R:feat/dns.rs:30-31`；`R:core/manager/mod.rs:105-108`）。
- 文件级回滚：`capture_config_files` / `restore_files`（`R:config/snapshot.rs:33,45`）。

## 2.8 生命周期状态机

- `RunningMode{Service, Sidecar, NotRunning}`（`R:core/manager/mod.rs:61-65`）。
- 运行态 `RunState{mode, health, pending, sidecar_allowed, is_admin, op_in_flight}`（`R:core/runstate/mod.rs:38-46`），`pending` 与 `sidecar_allowed` 互斥（`:136-143`）。
- `ServiceHealth{Unknown, Ready, NotInstalled, VersionMismatch, Unavailable(String)}`（`R:core/runstate/health.rs:5-13`）。
- 迁移入口：`core_started(mode)` / `core_stopped()`（`R:core/manager/mod.rs:185-207`，先 `invalidate_core_readiness`）；`enter_mode`（`R:core/runstate/mod.rs:414-424`）。
- 不存在 `Service → Sidecar` 直迁：Windows 回退条件是"Service 仍 NotRunning 才 allow_sidecar"（`R:core/manager/lifecycle.rs:334-347`）。

## 2.9 启动与停止序列

启动（`R:core/manager/lifecycle.rs:628-698`）：

1. `try_start_config_update` 抢占（`R:core/manager/mod.rs:275`）。
2. 生成/写入运行配置（`R:core/manager/state.rs:181-190`、`R:core/manager/config.rs:347-366`）。
3. 拉起：Sidecar 走 `reserve_sidecar` + spawn（`-ext-ctl-pipe`/`-ext-ctl-unix`，`state.rs:162-235`）；Service 走 `start_clash(credentials, {runtime, proposed_session_token})`（`R:core/service.rs:691-770`）。
4. 探活：Sidecar 30×100ms、单探 400ms（`state.rs:46,99-100`）；Service 61×500ms（`service.rs:1691-1716`）。
5. `mark_core_ready` + `core_started(mode)` + `restore_selected_nodes`（`state.rs:306-310,367-381,83-95`）。
6. `apply_proxy_after_start`（`lifecycle.rs:550-626`）：capture expectation → macOS 先 DNS → apply → 两次 `is_valid` → `refresh_guard` → `refresh_verge`。

失败一律 `rollback_failed_start`（stop_guard + `core_stopped`，`:349-352`），注释写明"A failed start must not leave a locally reported running mode"（`:683`）。

停止（`:117-141`）：`stop_guard` → `proxy_control::clear()` → 停核（Sidecar 路径 `:233-243`）→ `CLASH_LOGGER.clear_logs()` → macOS 仅最终 NotRunning 才 `sync_public_dns`（`:777-791`）。

幂等：`start_core_inner` 在退出中返回 Ok、mode 非 NotRunning 时 debug no-op（`:630-640`）；stop 遇 NotRunning 只 stop 不清 guard。

## 2.10 特权服务 IPC（非目标，仅记时序）

外部 crate `clash_verge_service_ipc`；socket 由 `mihomo_ipc_path(current_owner_identity())` 生成（`R:utils/dirs.rs:187-192`）；Sidecar 通道 `verge-mihomo.sock` / 命名管道（`:194-266`）。响应统一 `{code, message, data}`，`code > 0` 即拒绝，错误码 `NotActive|StaleOwnerSession|AppDataRootNotOwned|ProxyClearFailed|InvalidRuntimeAsset|InvalidInstallLocation`；`IpcConfig{timeout 1s, retry 500ms, max_retries 20}`（`R:core/service.rs:1722-1729`）。

Service 侧动作集合：启动/停止内核、`stage_runtime`（原地换配置）、`set_system_proxy(Disabled|Global|Pac)`、`update_writer`、`get_status`。

## 2.11 系统代理

- 路由：仅 macOS + Service 走 helper，其余走 Local（`R:core/proxy_control.rs:306-317`）。
- Local 实现 `Sysopt::update_sysproxy`（`R:core/sysopt.rs:418-534`）：持 `proxy_state_lock` + `guard_operation_lock`，先 drain guard（10s），写序"纯 global 先关 PAC"（`:28-38`），每步 `spawn_blocking`，失败 `recover_from_failed_write` → `disable_all_proxies` 补偿，成功才 `set_guard_type`。
- 平台差异：bypass 分隔符 Windows `;`、其余 `,`（`:262-271`）；macOS 先读现状，一致则跳过写（`:471-478`）；Linux setter 成功不算写证据（`:51-53`）。
- 时机：起核成功后 apply（`lifecycle.rs:550`）；停核前 clear（`:117-141`）；owner 丢失 clear 3×100ms（`service.rs:1662-1685`）；退出时停核失败**取消退出**（`R:feat/window.rs:45-60,133-200`）。
- 无跨进程看门狗：`GuardMonitor` 是进程内线程（30s 周期，3 连败 → `GuardStopped`，`sysopt.rs:243-367`、`proxy_control.rs:656-672`）；进程崩溃后靠下次启动 apply 覆盖。

## 2.12 运行态与事件

- `RUN_STATE: LazyLock<RunStateStore<RealEnv>>`（`R:core/runstate/mod.rs:35-36`）；字段 `service: Mutex<VersionedService{...,generation,observation}>`、`mode: ArcSwap<RunningMode>`、`operation_running: AtomicBool`、`operation_done: Notify`（`:53-79`）。
- `announce` 释放锁后再 publish（`:447-449`）；发布 = `set_app_core_mode(mode)` + `Handle::notify_run_state`（`R:core/runstate/env.rs:94-106`）。
- 事件名（`R:core/notify/notification.rs:443-464`）：`verge://run-state-changed`（载荷 `RunStateView{mode, service, service_unavailable_reason, pending_action, sidecar_allowed, is_admin, op_in_flight, service_usable, tun_capable, service_needs_attention}`）、`refresh-clash-config`、`refresh-verge-config`、`refresh-profiles`、`refresh-proxy-config`、`notice-message`、`timer-updated`、`pending-failures-changed`、`profile-changed`、`profile-update-started/completed`。全部回主线程 emit（`:333-350`）。
- 节流：`announce` 20ms 固定窗口合并去重（`R:core/notify/announce.rs:13-43`）；退出中一律丢弃（`R:core/notify/handle.rs:100-106`）。

## 2.13 定时器与退避数值

| 任务 | 参数 | 锚点 |
|---|---|---|
| 订阅自动更新 | `update_interval` 分钟级，下限 1440 分钟；`first_delay = interval - 已过去`；到点等 resolve ≤5s；完成后按**完整 interval** 重排（不从 `updated` 算，防失败空转）；迟到任务立即补跑 | `R:core/timer.rs:41-53,400-425,429,489-500,155-173`；`R:constants.rs:60` |
| 静默更新检查 | 起 10s 后 `loop {check; sleep 24h}` | `R:core/updater.rs:656-668` |
| Service owner 采样 | 5s | `R:core/service.rs:1452` |
| Windows 服务就绪 | 200ms × 150 | `R:core/manager/lifecycle.rs:853-886` |
| 服务交接窗口 | 2s × 61，硬窗 120s | `:888-945` |
| 配置防抖 | 300ms | `R:constants.rs:27`；`R:core/manager/config.rs:279-291` |
| provider 同步 | 15s，settle 2s | `R:constants.rs:34-37` |
| 清理代理 | 3×100ms | `R:core/proxy_control.rs:29-30,533-563` |
| Sidecar 就绪 | 30×100ms / 单探 400ms | `R:core/manager/state.rs:46,99-100` |
| Service IPC 等待 | 61×500ms | `R:core/service.rs:1691-1716` |

全仓只有 `RetryPolicy::fixed`，**无指数退避**。
