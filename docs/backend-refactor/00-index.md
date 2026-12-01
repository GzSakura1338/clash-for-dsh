# 后端重构设计文档集

> 载体：`@local/dsh-clash-proxy`（本仓库根目录 = 插件本体）
> 参考实现：`skid/`（Clash Verge Rev 2.6.0 工作副本，只读对照）
> 状态：设计稿 v1（未实施任何代码改动）

## 1. 目标

把现有后端（`lib/` 13 个模块、5843 行、一个 1447 行的 `service.js` 承担全部编排）重构为**按目录分层、单文件单职责**的结构，并在语义上对齐 Clash Verge Rev 的以下能力：profile 体系、增强管线（seq / merge / script / 控制面权威回写）、内核生命周期与系统代理时序、运行态与事件、错误码契约。

重构不是"照抄 Verge"：Verge 是 Tauri + Rust 桌面应用，涉及特权 Service、TUN、系统 DNS、PAC；本项目是 DSH 的 Node.js 插件，运行在容器内、无 `NET_ADMIN`。凡依赖特权或桌面 OS 的段落一律**显式不迁**，并在差异表里标注为"非目标"，避免留下半成品假设。

## 2. 硬约束（来自操作者）

| 约束 | 落地手段 | 验收锚点 |
|---|---|---|
| 不允许把代码堆进单文件 | 见 `04-target-architecture.md` 的目录树与行数预算；单文件硬上限 350 行，编排层优先 250 行以内 | AC-101、AC-102 |
| 目录必须清晰 | 一目录一领域；目录间只允许单向依赖（`04` 的 import 矩阵） | AC-103 ~ AC-110 |
| 少写注释 | 注释只解释"为什么"和不可见约束；禁止复述代码、禁止逐函数的 JSDoc 模板 | AC-111 ~ AC-113 |

## 3. 十条结论（先看这个）

1. 现状最大的问题是**双轨实现**：`lib/profile-store.js`（290 行）与 `lib/enhance.js`（235 行）已经写完并测试通过，但**没有任何模块 import 它们**（`C:lib/service.js`、`C:server/routes.js` 均未引用），线上仍在走"单订阅 → 单 profile.yaml → 生成器硬编码"的旧路径。重构第一优先级是把这条轨接上并删掉旧路径。
2. 控制面字段存在**两处真相**：生成器 `C:lib/profile.js:433-499` 与 `C:lib/enhance.js:26` 各抄一份 key 清单，必须手工同步。Verge 的做法是 `AuthoritativeFields::capture → enforce`（`R:enhance/mod.rs:894`、`:488-533`），单一真相 + 硬覆盖，重构照这个模型做。
3. 编排层没有串行化：两个并发 `POST /config` 会并行 `configEditor.edit`，只靠两次 stale 重试兜底（`C:lib/service.js:895-920`）。Verge 用 `PROFILE_WRITE_LOCK → CONFIG_WRITE_LOCK → lifecycle_lock → DNS_LOCK`（`R:feat/dns.rs:30-31`）显式定序。重构引入按资源键的串行队列并写死锁序。
4. 错误码三处不一致：声明 20 个（`C:lib/errors.js:9-30`）、实际抛出 59 个、HTTP 映射表 24 项（`C:server/routes.js:26-51`），**38 个在用码落到 500**。Verge 侧是 `CommandFailure{code,detail,operation}` 全量带码（`R:cmd/mod.rs:6-16`）。重构要求码表、抛出点、映射三者对齐且被测试锁定。
5. 端口不稳定：每次 `start` 都 `pickFreePort`（`C:lib/service.js:529`），控制器端口会漂移，`reloadProfile` 之后 fingerprint 被清空（`C:lib/service.js:1046`）。Verge 的控制面在配置里显式 capture/enforce（`external-controller` 关闭时写空串而非删除，`R:enhance/mod.rs:488-498`）。重构把端口作为**已提交状态**的一部分持久化并在重启后复用。
6. profile 体系缺 5 个关键件：`PrfItem` 全字段与 `option.merge/script/rules/proxies/groups` 单跳引用（`R:config/prfitem.rs:32-113`）、新建订阅自动补 5 个伴生条目（`R:config/prfitem.rs:176-199`）、`current` 索引语义（`R:config/profiles.rs:372-386`）、删除连带（`R:config/profiles.rs:331-369`）、uid 规则（前缀 + 11 字符，`R:utils/help.rs:204-213`）。现状 `C:lib/profile-store.js` 有索引与类型，缺伴生条目与删除连带。
7. 增强管线顺序必须与 Verge 一致：seq 最先（`R:enhance/mod.rs:872`）→ 控制面注入（`:877-889`）→ builtin scripts/tun/dns（`:890-892`）→ capture（`:894`）→ 全局 merge/script（`:896-905`）→ 订阅 merge/script（`:907-916`）→ enforce（`:918-919`）→ 收尾（MTU/LAN/组清理/排序，`:920-924`）。现状 `C:lib/enhance.js:230` 的顺序是 profile → seq → merge → script → enforce，缺 builtin、缺全局/订阅两段分离、缺收尾。
8. 生命周期与回滚：Verge 的启动失败必须回滚本地状态（"A failed start must not leave a locally reported running mode"，`R:core/manager/lifecycle.rs:683`），退出时停核失败**禁止退出**（`R:feat/window.rs:41-43,133-165`）。现状 `C:lib/service.js:698-744` 有 1s/2s/5s×3 自动重启，但状态机未与磁盘 state 对齐、无停止失败阻断路径。
9. 观测缺口：`logPath` 只算不用（`C:lib/config.js:167`），日志只在内存环（`C:lib/supervisor.js:668`）；`state.json` 无版本迁移（`C:lib/service.js:336`）；`registerRoutes` 收了 `config` 从不读（`C:server/routes.js:563`）。重构补结构化日志落盘 + 环形 + 诊断导出，并把 state 加版本与迁移函数。
10. 测试只覆盖未接线的两个模块（`C:test/pipeline.test.mjs`，10 例），`service/routes/controller/supervisor/profile/binary/credentials/proxy-policy/tool/config/errors` 零用例，`package.json` 甚至没有 `test` 脚本。重构后的门槛见 `07-acceptance.md` 的 A0–A9 十组。

## 4. 文档地图

| 文件 | 内容 | 读者 |
|---|---|---|
| `01-baseline.md` | 现状基线：模块表、service 方法、20 条路由、错误码、数据文件、并发与测试空白 | 实施者 |
| `02-reference-semantics.md` | Verge 侧语义摘录：四件套、PrfItem、enhance 12 步、seq、控制面、生命周期、IPC、系统代理、定时器数值 | 实施者 |
| `03-gap-analysis.md` | 逐能力域比对矩阵（判定：等价 / 降级 / 缺失 / 偏差 / 非目标）+ 处置 | 评审者 |
| `04-target-architecture.md` | 目标目录树、文件职责与行数预算、import 矩阵、注释政策、删除清单 | 实施者 |
| `05-contracts.md` | 路由契约、service 方法签名、错误码全表、数据 schema、脱敏字段、限额 | 前后端 |
| `06-runtime.md` | 状态机、启停序列、锁序、增强管线、订阅更新、健康与退避、退出清理 | 实施者 |
| `07-acceptance.md` | 85 条验收标准（A0–A9 十组）+ 自动检查脚本规格 + 里程碑门禁 | 评审者 |
| `08-migration.md` | M0–M6 迁移批次、出口条件、回滚 | 实施者 |

## 5. 锚点约定

- `R:` = `skid/src-tauri/src/`（参考实现根）
- `C:` = 本仓库根
- `R:enhance/mod.rs:872` 表示参考实现 `enhance/mod.rs` 第 872 行；`C:lib/service.js:467` 同理。
- 所有数字（超时、重试、上限）在 `05-contracts.md` 与 `06-runtime.md` 里集中登记，正文只引用不重复。

## 6. 判定词

| 词 | 含义 | 处置 |
|---|---|---|
| 等价 | 行为与参考一致（含边界） | 保持，加测试锁定 |
| 降级 | 能力在，但少一层（如无伴生条目/无重试） | 补齐 |
| 缺失 | 完全没有 | 新建 |
| 偏差 | 有实现但语义不同（顺序、字段、默认值） | 改写 |
| 非目标 | 依赖特权或桌面 OS，容器内不可达 | 文档声明，代码不留假设 |
