# 08 迁移与批次

原则：**绞杀式替换**（strangler）——新模块先落地并带测试，接线改动单独一次提交，旧文件最后删除。不允许"一次性大改 + 事后补测试"。

## 8.1 批次总览

| 批次 | 内容 | 新增 | 删除 | 出口（`07 §7.2`） |
|---|---|---|---|---|
| M0 | 工具与夹具 | `tools/check-structure.mjs`、`test/fixtures/fake-mihomo.sh`、`test/fixtures/fake-controller.mjs` | – | 脚本可跑、夹具可起停 |
| M1 | `infra` + `app` 骨架 | `src/infra/*`（8）、`src/app/{context,service,startup}.js`、`src/index.js`、根 `index.js` 改转发 | – | M1 门禁 |
| M2 | `profile` + `enhance` | `src/profile/*`（6）、`src/enhance/*`（7）、`test/{profiles,enhance}.test.mjs` | – | M2 门禁 |
| M3 | `kernel` + `state` | `src/kernel/*`（5+3）、`src/state/*`（4）、`test/{kernel,concurrency}.test.mjs` | – | M3 门禁 |
| M4 | `control` + `egress` | `src/control/*`（8）、`src/egress/*`（3）、`test/control.test.mjs` | – | M4 门禁 |
| M5 | `host` 接线 + 切流 | `src/host/*`（plugin/tool/routes+9 handler）、`test/{contract,security,compat}.test.mjs` | 旧 `lib/*.js`、`server/routes.js`、根 `index.js` 旧体 | M5 门禁 |
| M6 | 收口 | `docs/backend-refactor/*` 定稿、README 目录树同步 | `lib/`、`server/` 空目录 | 全表通过 |

M5 是唯一的"切流点"：此前 `apply()` 仍用旧 `lib/` 实现，新代码只被测试引用；M5 提交里 `app/service.js` 成为唯一入口，旧文件同批删除。M1–M4 期间线上行为零变化（这是可回滚的关键）。

## 8.2 各批次的落地顺序（文件级）

### M1（infra → app）
1. `src/infra/errors.js`（60 码枚举，无逻辑）→ `test/` 先断言表内码全集
2. `src/infra/paths.js`、`fs-atomic.js`、`yaml.js`、`ids.js`（无依赖，可并行）
3. `src/infra/config.js`（搬 `C:lib/config.js` 的 `DEFAULTS`/`normalizeConfig`/`dataPaths`）
4. `src/infra/credentials.js`（搬现状，删注释）
5. `src/infra/log.js`（环 + 落盘 + 轮转 + 脱敏器；脱敏器先行，供 errors 复用）
6. `src/app/context.js`（组装上述实例）
7. `src/app/service.js`（先只有 `init/status/getConfig/updateConfig/dispose` 五个方法，其余抛 `E_STATE` 占位，逐步填）
8. `src/app/startup.js`（autoStart 决策、陈旧状态清理）
9. `src/index.js` + 根 `index.js` 转发；`__testing` 暴露 `Config`

### M2（profile → enhance）
1. `profile/item.js`（uid/类型/选项校验）→ `profile/store.js`（搬 `C:lib/profile-store.js`，加 `rev`）
2. `profile/fetch.js`（搬 `C:lib/profile.js` 订阅段，拆出下载/缓存/限额）
3. `profile/local.js`、`profile/compose.js`（结构归一，搬 `synthesizeRuntimeConfig` 的"删监听面"部分）
4. `enhance/authoritative.js`（14 键清单，唯一来源）→ `enhance/seq.js` → `merge.js` → `script.js` → `builtin.js` → `dns.js`
5. `enhance/pipeline.js`（12 步编排，纯函数）
6. `profile/update.js`（更新编排 + 三档重试 + 触发管线）
7. 迁移 `test/pipeline.test.mjs`（10 例）到 `test/enhance.test.mjs` 并补 AC-401/405/406/407/408

### M3（kernel → state）
1. `state/runtime.js`（纯数据 + 迁移函数）
2. `state/persist.js`（`state.json` v1→v2 迁移：备份 `state.json.bak`）
3. `state/locks.js`（4 键串行队列 + 锁序断言）
4. `state/timers.js`（登记/停止全部）
5. `kernel/args.js`、`kernel/binary/{resolve,download,verify}.js`（搬 `C:lib/binary.js`，拆三块）
6. `kernel/supervisor.js`（spawn/stop/单飞；**不含**健康策略）
7. `kernel/readiness.js`（探活）
8. `kernel/health.js`（周期 + 退避 + `failed` 判定）
9. `app/service.js` 接 `start/stop/restart`，按 `06 §6.2/6.3/6.6`

### M4（control → egress）
1. `control/client.js`（5s/0 重试/Bearer）
2. `control/{version,configs,proxies,rules,connections,traffic}.js`（一文件一资源）
3. `control/ports.js`（占用探测 + 持久化）
4. `egress/expectation.js` → `egress/dispatcher.js` → `egress/policy.js`（搬 `C:lib/proxy-policy.js`，拆期望值与安装）
5. `app/service.js` 接代理/连接/规则/流量/test/diagnose

### M5（host 切流）
1. `host/routes/codes.js`（映射表）→ `http.js`（body/限额/超时/响应）→ `gate.js`（同源 + 请求门）
2. `host/routes/table.js`（29 条表）→ `register.js`（按表注册）
3. `handlers/*`（9 个文件，每个 ≤120 行）
4. `host/tool.js`（20 action，共用 `table.js` 的能力清单）
5. `host/plugin.js`（`apply` 接线：normalize → context → service.init → `ctx.effect` 释放 → tool → `ctx.inject(['webServer','connection'])` → routes）
6. 删除 `lib/`、`server/`；根 `index.js` 只剩转发
7. 冒烟：`plugin_manager set_plugin include:dsh-clash-proxy false && true` + 刷新页面 + `GET /api/status` 为 `running`

### M6
- 定稿文档、`README.md` 目录树、`docs/DETAIL.md` 路径引用同步
- 全量 `node --test test/`；`node tools/check-structure.mjs`

## 8.3 回滚

| 场景 | 回滚动作 | 数据影响 |
|---|---|---|
| 批次内代码有问题 | 该批次未切流 → `git revert` 单提交，线上无感 | 无 |
| M5 切流后功能缺失 | `git revert <M5 提交>` 恢复旧 `lib/`+`server/`，`plugin_manager` 停用→启用 | 无（`state.json` 兼容 v1 读取，见 AC-1004） |
| `state.json` 迁移写坏 | 用 `state.json.bak`（迁移前自动备份）覆盖 | 丢失最近状态，不影响 profile |
| `profiles.yaml` 写坏 | `fs-atomic` 保证旧文件仍在；必要时用 `.bak` | 索引回退 |
| 内核起不来（配置坏） | 保留 `config.generated.yaml.prev`（写新配置前保留上一份），回滚该文件并 `restart` | 无 |

提交粒度：一个批次一个提交（`refactor(backend): m1 infra and app skeleton` …），M5 单独一个 `refactor(backend): switch apply to src tree`。

## 8.4 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| 「少写注释」被执行成"零注释" | 不可见约束丢失（写空串、锁序、顺序） | 只允许三类注释（`04 §4.5`），审查时按类型打勾 |
| 拆得过细导致文件爆炸 | 结构更乱 | 行数预算下限 40 行；低于 40 行的文件必须合并回父模块 |
| 纯函数管线无法覆盖 `package`/`provider` 用例 | 增强语义缺失 | `test/enhance.test.mjs` 增加 provider 用例；管线只做结构归一，不解析远端 provider |
| `ctx.inject` 时序导致路由注册晚于 webServer | 首屏 404 | `host/plugin.js` 单点 `inject`，`register.js` 幂等（重复注册替换） |
| 前端仍调旧接口名 | 页面空数据 | AC-1002/1005 保证旧路由全保留 |
| 本机无 cargo/rust | 不影响（本工程纯 JS） | – |

## 8.5 工作量与验收证据

| 批次 | 文件数 | 预估行数 | 证据 |
|---|---|---|---|
| M0 | 3 | ~300 | 脚本 stdout、夹具起停日志 |
| M1 | 11 | ~900 | `node --test test/observability.test.mjs` |
| M2 | 15 | ~1600 | `test/enhance.test.mjs` 全绿 + 真配置 `mihomo -t` |
| M3 | 11 | ~1200 | `test/kernel.test.mjs`（假二进制） |
| M4 | 11 | ~1000 | `test/control.test.mjs`（假控制面） |
| M5 | 14 | ~1500 | `test/contract.test.mjs` + 页面冒烟截图 |
| M6 | 4 | ~200 | 全量命令输出 |

最终态：`src/` 约 6500 行、48 文件、单文件最大 ≤350 行，注释 ≤8%；线上行为与现状一致，新增 9 条 profile 路由与 11 条缺陷修复（`03 §G1–G11`）。
