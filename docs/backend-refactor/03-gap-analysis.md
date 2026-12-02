# 03 差异比对矩阵

> 历史基线（重构前）：本文记录 `lib/` + `server/` 单文件时代的现状，用于解释设计取舍。判定词与处置列**不是待办**；逐条落地结果见 `07-acceptance.md`，现状以 `src/**` 为准。


判定词见 `00-index.md §6`。处置列：`补` 补齐、`改` 改写、`删` 删除旧实现、`建` 新建、`保` 保留加测试、`非` 非目标。

## 3.1 能力域比对

| # | 能力域 | 参考实现 | 现行插件 | 判定 | 处置 |
|---|---|---|---|---|---|
| 1 | 内核配置模型 | `IClashTemp` 未类型化 Mapping + `guard()` 覆写（`R:config/clash.rs:20-63,126-160`） | `synthesizeRuntimeConfig` 深拷贝 + 固定列表覆写（`C:lib/profile.js:433-499`） | 偏差 | 改：拆出 `enhance/authoritative.js`，生成器只负责结构归一，控制面交给 enforce |
| 2 | GUI 设置模型 | `IVerge` 全 Option + template 默认（`R:config/verge.rs:13-207,323-395`） | schemastery `Config` + `normalizeConfig` 永不抛（`C:lib/config.js:41-124`） | 等价（更严格） | 保 |
| 3 | profile 索引 | `IProfiles{current, items}`（`R:config/profiles.rs:50-57`），`current_mapping()` 覆写语义（`:372-386`） | `ProfileStore`：`profiles.yaml{current,items}` + 载入/落盘（`C:lib/profile-store.js:65-95,242`） | 降级（未接线） | 补：接线 + `current_mapping` 等价函数 |
| 4 | PrfItem 字段 | 11 字段 + `PrfOption` 12 字段 + 5 个 uid 引用（`R:config/prfitem.rs:32-113`） | 部分字段（uid/type/name/url/file/updated/option 白名单） | 降级 | 补：`option` 加 `merge/script/rules/proxies/groups` 单跳引用 |
| 5 | 伴生条目 | 新建订阅自动补 5 个伴生 item（`R:config/prfitem.rs:176-199`） | 无 | 缺失 | 建 |
| 6 | 删除连带 | 删订阅连带删伴生（`R:config/profiles.rs:331-369`） | 无 | 缺失 | 建 |
| 7 | uid 规则 | 前缀 + `nanoid(11)`（`R:utils/help.rs:204-213`），前缀表 `R/L/m/s/r/p/g` | 前缀 + 8 hex（`C:lib/profile-store.js:NEW_UID`） | 偏差 | 改：对齐前缀语义并放宽长度（不需与 Verge 逐字节一致，需文档声明） |
| 8 | 订阅更新重试 | Configured→Clash→System 三档自动改写选项（`R:feat/profile.rs:246-330`） | 单次抓取，失败即错（`C:lib/profile.js:225-279`） | 缺失 | 建：两档重试（直连→经内核），三档的 System 档无意义 |
| 9 | 订阅抓取限额 | 无显式上限（`R:config/prfitem.rs:242-397`） | 15s 超时、16MiB 上限、5 分钟缓存复用（`C:lib/profile.js:25-32`） | 等价（更严） | 保 |
| 10 | 增强管线顺序 | 12 步（`R:enhance/mod.rs:847-924`） | 5 步：profile → seq → merge → script → enforce（`C:lib/enhance.js:230`） | 偏差 | 改：拆 `pipeline.js` 编排，补齐 builtin/全局-订阅分离/收尾 |
| 11 | seq 覆盖 | `SeqMap` 三键、整串/`name` 匹配、新节点进第一个 selector 组头部（`R:enhance/seq.rs:6-132`） | `applySequence` + `appendProxiesToSelector`（`C:lib/enhance.js:52-96`） | 等价（待核） | 保 + 补回归用例（组选择边角） |
| 12 | merge/script 引用 | 由 `option.merge/script` uid 单跳引用（`R:enhance/mod.rs:186-202`） | 按 profiles 列表顺序，全局在前（`C:lib/enhance.js:230`） | 偏差 | 改：改为引用链 + 保留"全局先于订阅"的顺序 |
| 13 | 控制面权威字段 | 14 键 `capture → enforce`，不存在的键删除、`external-controller` 空串（`R:enhance/mod.rs:302-322,488-533`） | 生成器写死 + `enforceControlPlane` 另一份清单（`C:lib/profile.js:433-499`、`C:lib/enhance.js:26`） | 偏差 | 改：单一真相 `enhance/authoritative.js` |
| 14 | builtin scripts | `use_lowercase` + `builtin_hy_alpn`，开关默认 true（`R:enhance/mod.rs:656-683`） | 无 | 缺失 | 建：首版只做 `lowercase`，`hy_alpn` 视订阅实况 |
| 15 | 脚本沙箱 | 5s 超时、永不失败、返回原配置（`R:enhance/script.rs:120-177`） | `node:vm` 2s 超时、失败返回原配置（`C:lib/enhance.js:98-140`） | 等价（时限差） | 保：时限进契约表，默认 2s，可配 |
| 16 | 内核生命周期 | `start_core_inner` 幂等 + 失败回滚（`R:core/manager/lifecycle.rs:628-698,349-352,683`） | `startInternal` 单飞 + 自动重启 1/2/5s×3（`C:lib/service.js:455-744`） | 降级 | 补：失败必须回滚本地状态；重启策略表化 |
| 17 | 探活 | Sidecar 30×100ms、单探 400ms（`R:core/manager/state.rs:46,99-100`） | `waitForController` 固定轮询（`C:lib/controller.js:78-130`） | 降级 | 补：探活参数入契约（间隔/总超时/单探超时） |
| 18 | 期望值校验（代理应用） | `ProxyRestoreExpectation{mode, readiness generation, owner generation}`，中途失效即 clear（`R:core/manager/lifecycle.rs:550-626,76-114`） | 安装前无期待、失败仅记日志（`C:lib/service.js:817-846`） | 缺失 | 建：`egress/expectation.js` |
| 19 | 状态机 | `RunState{mode,health,pending,sidecar_allowed,is_admin,op_in_flight}` + `RunStateView`（`R:core/runstate/mod.rs:38-46`；`health.rs:123-134`） | 8 值字符串 state + 磁盘 `state.json` 无版本迁移（`C:lib/service.js:336,402-629`） | 偏差 | 改：状态对象化 + 迁移函数 + 与磁盘对齐 |
| 20 | 运行态事件 | 10 类 `verge://*` 事件、20ms 合并、退出丢弃（`R:core/notify/notification.rs:443-464`；`announce.rs:13-43`） | 无服务端推送，前端轮询 HTTP | 非目标（无事件总线） | 非：以轮询 + `x-dsh-refresh` 提示替代，见 `05-contracts.md §5.6` |
| 21 | 事务/乐观锁 | `Draft` COW + `Arc::ptr_eq` 乐观锁（`crates/clash-verge-draft/src/lib.rs:51-118`） | 无；并发 `POST /config` 只靠两次 stale 重试（`C:lib/service.js:895-920`） | 缺失 | 建：`state/locks.js` 串行队列 + 版本号 + 冲突码 |
| 22 | 锁序 | `PROFILE → CONFIG → lifecycle → DNS`（`R:feat/dns.rs:30-31`；`R:core/manager/mod.rs:105-108`） | 无序 | 缺失 | 建：写死顺序表并在调试模式断言 |
| 23 | 系统代理 | 平台分支 + guard + 失败补偿 + 退出阻断（`R:core/sysopt.rs:418-534`；`R:feat/window.rs:41-43`） | 进程 env + dispatcher（`C:lib/proxy-policy.js:46`） | 降级（容器无 OS 代理） | 保 + 补：安装/还原的期待值与失败补偿 |
| 24 | 定时器数值 | 订阅下限 1440 分钟、按完整 interval 重排（`R:core/timer.rs:400-425`；`R:constants.rs:60`） | `autoUpdateProfileHours` 默认 12、`profilePath` 非空即禁用（`C:lib/service.js:793-802`） | 偏差 | 改：允许自定义 profile + 失败不空转 |
| 25 | 错误模型 | `CommandFailure{code,detail,operation}` 全量带码（`R:cmd/mod.rs:6-16`） | 20 声明 / 59 抛出 / 24 映射（`C:lib/errors.js:9-30`；`C:server/routes.js:26-51`） | 偏差 | 改：码表三处对齐（见 `05-contracts.md §5.3`） |
| 26 | 日志 | `CLASH_LOGGER` + 分类 + 环 + 落盘（`R:core/logger`） | 内存环 400 行（`C:lib/supervisor.js:668`），`logPath` 只算不用（`C:lib/config.js:167`） | 降级 | 补：`infra/log.js` 落盘 + 轮转 + 环形 |
| 27 | 诊断导出 | sysinfo 插件 + 诊断包 | `diagnose(lines)` 拼字段（`C:lib/service.js:1348`） | 等价（范围更小） | 保 |
| 28 | TUN | `use_tun` + `gui_tun_keys`（`R:enhance/mod.rs:891,500-533`） | 强制 `tun.enable=false`（`C:lib/profile.js:495-496`） | 非目标（无 `NET_ADMIN`） | 非 |
| 29 | 系统 DNS / PAC | `apply_dns_settings` + `sync_public_dns` + PAC（`R:enhance/mod.rs:892`；`R:core/sysopt.rs`） | 内置 DNS 只做解析、监听关闭（`C:lib/profile.js:475-493`） | 非目标（容器共享） | 非 |
| 30 | 特权 Service IPC | launchd/SCM/systemd + 本地 socket（`R:core/service.rs:691-770,1722-1729`） | 无特权进程，只有子进程 | 非目标 | 非 |

## 3.2 高危缺陷（重构必须一并修，否则验收不通过）

| # | 缺陷 | 证据 | 后果 | 关联 AC |
|---|---|---|---|---|
| G1 | `profile-store` / `enhance` 双轨死代码：已写完、已测试、零引用 | `grep -rn "profile-store\|enhance" lib server index.js` 只命中注释 | 用户看到"订阅/增强"面板但行为仍是单订阅；测试覆盖的是不存在的路径 | AC-305 |
| G2 | 控制面 key 清单两份，需手工同步 | `C:lib/profile.js:433-499` 与 `C:lib/enhance.js:26` | 漏改一处即出现"面板设置被订阅覆盖"或"端口不生效" | AC-405 |
| G3 | 并发写配置无串行化 | `C:lib/service.js:879-953`（无锁，仅 stale 重试） | 双端同时保存导致丢更新；磁盘与内存不一致 | AC-702 |
| G4 | 控制器端口每次 start 重新选，`reloadProfile` 清空指纹 | `C:lib/service.js:529,1046` | 前端缓存的 controllerPort 失效；诊断日志里的端口无意义 | AC-508 |
| G5 | 38 个在用错误码落 500 | `C:lib/errors.js:9-30` vs `C:server/routes.js:26-51` | 前端无法按码分流（如"未连接内核"与"内部错误"同码） | AC-205 |
| G6 | 启动失败不回滚本地状态 | `C:lib/service.js:467-629`（无 rollback 路径） | 状态显示 running 但内核已退出；自动重启叠加 | AC-503 |
| G7 | 无日志落盘，`logPath` 死字段 | `C:lib/config.js:167` | 事后无法定位内核崩溃；`diagnose` 只能看内存环 | AC-804 |
| G8 | `registerRoutes(ctx,{service,config})` 收了 `config` 不读 | `C:server/routes.js:563` | 路由层没有可配置项（如限流、超时），也无法按配置开关端点 | AC-207 |
| G9 | `tool.js` 与 `routes.js` 能力不对齐（tool 无 traffic/connections/rules） | `C:lib/tool.js:80-136` vs 路由表 | Agent 与 UI 看到不同能力面 | AC-1003 |
| G10 | 可选服务 `configEditor` 只 `ctx.get`，不在 inject 列表 | `C:index.js:24`、`C:lib/service.js:887` | 服务缺失时 `POST /config` 返回 409，但插件仍启动 | AC-201 |
| G11 | 测试只覆盖两个未接线模块，无 `test` 脚本 | `C:package.json`、`C:test/` | 任何重构都无法判定回归 | AC-1001 |

## 3.4 缺陷落地结果（重构后回填）

| # | 现状 | 证据 |
|---|---|---|
| G1 | 已消除：`profile/` 与 `enhance/` 是唯一实现，`lib/`+`server/` 已删除 | `index.js` → `src/host/plugin.js`；`test/profile.test.mjs`、`test/enhance.test.mjs` |
| G2 | 已消除：控制面单一清单 `CONTROL_PLANE`（15 键），capture/enforce 同源 | `src/enhance/authoritative.js`、AC-405 |
| G3 | 已消除：`state/locks.js` 原子多键预留 + FIFO 队列，按 id 串行 | `test/concurrency.test.mjs`、`test/locks-discipline.test.mjs` |
| G4 | 已消除：端口在 `init()` 定一次并落盘，重启复用 | `src/app/startup.js:init`、`test/service.test.mjs` |
| G5 | 已消除：64 码全部有 HTTP 映射，表外落 500 + `E_INTERNAL` | `src/host/routes/codes.js`、`tools/xref-check.mjs` |
| G6 | 已消除：启动失败按 §6.6 回滚（杀进程、还原策略、记 `lastError`） | `test/rollback.test.mjs`、AC-503 |
| G7 | 已消除：`Logger` 环 400 行 + 落盘轮转，`GET logs` 与 `diagnose.logEntries` 可读 | `src/infra/log.js`、AC-804 |
| G8 | 已消除：路由表不再收未用参数，超时按路由声明（10s–180s） | `src/host/routes/table.js` |
| G9 | 已消除：tool 12 个 action 覆盖 status/启停/订阅/profile/诊断 | `src/host/tool.js`、`test/tool-contract.test.mjs` |
| G10 | 已消除：不再依赖可选服务——配置写入走 `infra/normalize.js` + `infra/fs-atomic.js`，`inject` 只声明`['subprocess','credentials','tools']`，`webServer`/`connection` 在写路由时才 `ctx.inject` | `src/host/plugin.js`、`src/app/ops/config.js`、`test/plugin.test.mjs` |
| G11 | 已消除：23 份测试文件 170 例 + `pnpm test`/`check` 脚本 | `package.json`、`07-acceptance.md §7.2` |

## 3.3 非目标与理由

| 能力 | 为什么不迁 | 代码层面的处理 |
|---|---|---|
| TUN / 系统路由劫持 | 容器无 `NET_ADMIN`，创建 TUN 设备会失败 | `synthesizeRuntimeConfig` 继续强制 `tun.enable=false`；契约里不暴露 tun 开关 |
| 系统 DNS / PAC | 容器与宿主共享 DNS，改全局会污染其他进程 | 只保留"配置内 DNS 解析"（`dns.enable=true` + `listen=''`，`C:lib/profile.js:481-493`） |
| 特权服务进程 | 无 init 系统与提权模型；DSH 插件本身就跑在用户态 | 只保留子进程 supervisor；不实现 IPC 协议 |
| `verge://` 事件推送 | DSH 客户端走 HTTP 轮询，无宿主事件总线 | 用 `x-dsh-clash-refresh` 响应头 + ETag 语义替代（`05-contracts.md §5.6`） |
| 系统级恢复兜底（GuardMonitor） | 依赖桌面 OS 代理守卫 | 以"进程内期望值校验 + 失败时清理 env"替代（`06-runtime.md §6.7`） |

- G12（重构期回归，已修）：`enhance/pipeline.js` 的 profile overlay 段在 round 95 切到 `applyMerge` 时仍调用已删除的 `mergeDeep`，只要当前 profile 带 `option.merge` 就会 `ReferenceError`；现有用例未覆盖该路径故一直为绿。现状：改为 `applyMerge`，并由 `test/enhance.test.mjs` 的「profile option merge and script run through applyMerge and the sandbox」锁定（含 `notes` 文案与 `option.script` 沙箱结果）。
