# 07 验收标准

每条可判定、可自动化、有证据。判定为"不通过"的实现一律不回主线。编号固定，正文引用只写编号。

## A0 结构与注释（对应 m00400 的三条硬约束）

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-101 | 不存在超出 350 行的源文件 | `node tools/check-structure.mjs` 输出 `max-lines` 表，全 ≤350 |
| AC-102 | 目标态下 90% 文件 ≤250 行 | 同上，统计直方图并打印百分比 |
| AC-103 | 目录与 `04 §4.2` 逐项一致；无多余目录、无遗漏文件 | 脚本对比白名单树，多/少一项即失败 |
| AC-104 | `src/` 顶层只有 `host/app/kernel/control/profile/enhance/state/egress/infra` 九个目录 | `ls src` 精确比对 |
| AC-105 | 无"一个大文件兜底"：每个 `src/**/*.js` 的导出 ≤6 个符号 | 脚本 `import` 解析计数 |
| AC-106 | 不存在 `utils.js`/`helpers.js`/`common.js`/`misc.js` | 脚本按文件名黑名单 |
| AC-107 | `index.js` ≤15 行，且只有 re-export | 行数 + 正则 |
| AC-108 | 删除旧 13 个文件（`01 §1.2` 清单） | `test -f` 全部不存在 |
| AC-109 | import 矩阵无违规（`infra` 不 import 上层；`kernel` 不 import `profile/control`；`host` 不直接 import `domain`） | 脚本解析 import 路径后缀比对 |
| AC-110 | 领域间协作只经 `app` 注入，无跨域 `import` | 同上（跨域边全部报错） |
| AC-111 | 注释行数 ≤ 源文件总行 8%，且无 JSDoc 模板块（`/** … @param … */`） | 脚本统计 `//`/`/*` 行，正则查 `@param` |
| AC-112 | 无注释掉的代码（连续 `//` 行含 `=`/`(` 且被注释 ≥2 行）与无 issue 的 `TODO`/`FIXME` | 脚本正则 |
| AC-113 | 除 `index.js`/`src/index.js` 外无 default export | 脚本正则 |
| AC-114 | `package.json` 的 `exports`/`files`/`dsh` 段未被破坏；`skid/` 不进包 | `npm pack --dry-run` 检查清单 |
| AC-115 | 源码树总量 ≤6000 行（现 `lib/` 约 5300 行 + `server/` 约 600 行，允许 +15%） | 脚本统计 |

## A1 路由与契约

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-201 | `05 §5.1` 的 29 条路由全部注册，且 method+path 完全一致 | `test/contract.test.mjs` 用 `__testing.ROUTES` 快照比对 |
| AC-202 | 每个响应都带 `x-dsh-clash-rev` 与 `cache-control:no-store` | 逐个路由 `fetch` 断言头 |
| AC-203 | 未注册路径返回 404 + `E_BAD_REQUEST` 语义（`{ok:false,error}`），不返回 HTML | `fetch /api/nope` |
| AC-204 | 写路由缺同源被拒 403 `E_SAME_ORIGIN`；`Origin` 缺失视为同源 | 双用例：带跨域 `Origin`、不带 `Origin` |
| AC-205 | 所有路由 `code` 都在 `05 §5.3` 表内；表外码不会出现 | `grep -rn "E_[A-Z]" src` 结果集 ⊆ 表 |
| AC-206 | 超时统一 504 `E_TIMEOUT`；超时后不再写响应、不泄漏定时器 | 注入慢 handler 断言 `GET` 5s 后 504 且进程无残留 timer |
| AC-207 | JSON 体 >32KiB 返回 413 `E_BODY_TOO_LARGE`；`profiles/:uid/file` 允许至 16MiB | 两用例 |
| AC-208 | `:uid` 非法（`../../etc`、大写、超长）返回 400 `E_PROFILE_UID`，不触碰文件系统 | 用例 + 目录清单快照不变 |
| AC-209 | 响应体结构 `{ok:true,data}`/`{ok:false,error:{code,message}}` 100% 一致 | 快照测试覆盖每条路由（含失败分支） |
| AC-210 | 每写操作成功后 `rev` 单调自增 ±1 | 连续 5 次写，读头断言递增 |

## A2 配置与 Profile 库

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-301 | `config` 只暴露 `EDITABLE_FIELDS` 的 27 键；未知键 `E_CONFIG_FIELD` | 判例 + 列表快照 |
| AC-302 | 空变更（patch 与现值相同）不写盘、不自增 `rev`、返回 `changedFields:[]` | 用例断言 mtime 不变 |
| AC-303 | `KEY_RESTART_FIELDS` 变更后 `running` 态自动重启，响应含 `restartNeeded:true` 与字段名 | 用例 + 内核 PID 变化 |
| AC-304 | `ifRev` 过期 → `E_CONFIG_CONFLICT`，磁盘内容不变 | 用例 |
| AC-305 | `profiles.yaml` 支持 7 种类型创建/读回；`uid` 前缀与类型对应 | 循环 7 类往返 |
| AC-306 | 删除当前 profile 返回 `E_PROFILE_CURRENT`，且索引不变 | 用例 |
| AC-307 | 删除非当前 profile 后 `profiles/<uid>.yaml` 同删，索引同步 | 目录快照 |
| AC-308 | `PUT profiles/:uid/file` 只接受合法 YAML；非法返回 `E_PROFILE_YAML` 且原文件字节不变 | 用例 + `sha256` 前后比对 |
| AC-309 | `remote` 类型写文件被拒 `E_PROFILE_READONLY` | 用例 |
| AC-310 | 所有写盘都经 `fs-atomic`（tmp+rename+0600），无直接 `writeFile` 落盘 | `grep` 断言 `fs.writeFile` 只出现在 `infra/fs-atomic.js` |
| AC-311 | `reorderProfiles` 传入集合 ≠ 现有集合 → `E_PROFILE_REORDER`，索引不变 | 用例 |
| AC-312 | `option.merge/script/rules/proxies/groups` 五个 uid 引用：指向不存在 uid 时 `E_PROFILE_ENHANCE`（或 notes 警告，按 06 §6.5 非致命项处理），不产生悬空引用 | 用例 |
| AC-313 | 接口响应中永不出现订阅 URL 与 `controllerSecret`；列表项只含 `urlHost` | 响应体正则断言 `https://` 计数 |

## A3 增强管线

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-401 | 12 步顺序与 `06 §6.5` 完全一致；`test/enhance.test.mjs` 用打桩记录调用次序断言 | 用例 |
| AC-402 | seq 三键（rules/proxies/groups）的 prepend/append/delete 语义与参考一致，含按 name 与规则首段匹配 | 参数化用例 ≥12 例 |
| AC-403 | 深合并：映射递归、数组替换、`null` 不被合并吞掉 | 用例 |
| AC-404 | 脚本沙箱：超时 2s 中断、抛错保留原配置、返回非映射保留原配置，三类都进 `errors` | 3 用例且进程不死 |
| AC-405 | 第 11 步（enforce）后五个控制面键等于 `state.runtime`；关闭 `external-controller` 写空串而非删除键 | 产物 YAML 断言 |
| AC-406 | 管线为纯函数：同输入两次调用产出字节相同，且不产生文件写入 | 双侧 `sha256` 相同 + `fs` 调用桩零命中 |
| AC-407 | 全局 merge/script 与订阅 `option.merge/script` 的先后（10 步内）与 uid 单跳解析正确 | 用例（含两级引用只解析一跳） |
| AC-408 | 产出配置能被 mihomo 加载（`mihomo -t -f cfg` 通过）或 `yaml` 解析后键形状校验通过 | CI 用解析校验；本机用真二进制 `-t` |

## A4 内核生命周期

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-501 | 状态机只出现 `06 §6.1` 的 8 个值；非法迁移抛 `E_STATE` 并记日志 | 状态迁移表单测 |
| AC-502 | `starting`/`stopping` 期间并发 `start`/`stop` 返回 `E_STATE`，不排队、不双 spawn | 并发 5 次断言 PID 唯一 |
| AC-503 | 探活失败时按 `06 §6.6` 回滚：进程被杀、策略还原、旧配置恢复、状态 `error` | 假二进制（exit 1 / 不响应）用例 |
| AC-504 | `generation` 机制：旧内核退出事件不能把新内核标 `error` | 用例：杀旧进程后状态仍 `running` |
| AC-505 | 自动重启退避 1000/2000/5000，第 4 次起置 `failed` 并停定时器 | 假二进制连崩用例，断言时间戳 |
| AC-506 | `stop` 后 5s 内进程消失（含子进程组）；仍在则 `E_KERNEL_STOP` 且状态 `error` | 用例 |
| AC-507 | `mode=external` 不 spawn、状态 `disabled`、控制面走外部端口 | 用例 |
| AC-508 | 端口占用自动 +1 探到可用，并把结果持久化；重启后复用同端口 | 占位端口用例 |
| AC-509 | 卸载/释放 `dispose()` 后无存活子进程、无残留 timer、后续调用 `E_DISPOSED` | `process.children` 与 timer 计数断言 |

## A5 控制面与功能面

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-601 | 控制面客户端统一 5s 超时、0 重试、Bearer 取自凭据；失败映射 `E_CONTROLLER_*` 三码 | 用例（挂起 / 500 / 不可达） |
| AC-602 | `selectNode` 后 `GET proxies` 反映选择；组不存在 `E_PROXY_GROUP`、节点不存在 `E_PROXY_NODE` | 真内核联调用例 |
| AC-603 | `delayNodes` 支持组与节点目标，结果含 `delay`/`alive` 字段；超时 `E_CONTROLLER_TIMEOUT` | 联调 |
| AC-604 | `connections` 与 `close`：关闭后列表消失该 id；不存在 id `E_CONNECTION_NOT_FOUND` | 联调 |
| AC-605 | `rules`/`mode`：`mode` 三值（rule/global/direct），非法 `E_MODE` | 用例 |
| AC-606 | `logs` 返回环内最近 N 行，`lines` 越界 `E_LINES_RANGE`；日志落盘按 `LOG_ROTATE` 轮转 | 断言 400 行与轮转文件数 3 |
| AC-607 | `test`（出网探测）失败返回 `E_TEST_FAILED`，成功返回延迟；不阻塞其他接口 | 用例 |
| AC-608 | `diagnose` 汇总内核/控制面/策略/配置/最近错误，字段与 `05` 快照一致 | 快照 |

## A6 并发与锁

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-701 | 锁序固定 `profile→config→kernel→egress`；逆序立即 `E_PROFILE_LOCKED` | 单测构造逆序 |
| AC-702 | 20 并发 `start` 只产生 1 个子进程；20 并发 `updateConfig` 全部成功且无丢写（`rev` 递增 20 次或按空变更跳过） | 压力用例 |
| AC-703 | 锁内无 HTTP await（控制面调用移到锁外） | `grep` 断言 `control/` 不在 `withLock` 回调内 |
| AC-704 | 读接口不取锁、读 `state` 快照，`running` 期内核高负载下 `status` p95 < 50ms | 本地基准 |
| AC-705 | 死锁不可能：脚本化随机 200 次并发操作 60s 内全部返回（无挂起） | 随机用例 |

## A7 可观测性与错误

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-801 | 64 码的 HTTP 映射只存在于 `host/routes/codes.js`；表外码落 500 并带 `E_INTERNAL` | `grep` + 用例 |
| AC-802 | 所有错误 `message` 经同一脱敏器；不出现 URL 的 query/token、不出现 secret | 正则用例 |
| AC-803 | 日志结构化：`time/level/scope/msg/ctx`；`scope` 限定 9 个域，不得自由字符串 | 采样校验 |
| AC-804 | 日志静态上限：环 400 行、落盘 5MiB×3；超限不增长 | 灌 1000 行后文件大小断言 |
| AC-805 | `lastError` 在 `status` 中可见（code + 时间），且一次成功操作后清除 | 用例 |

## A8 安全

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-901 | 路径参数不可穿越（`uid` 白名单 + 拼接后 `path.resolve` 前缀校验） | 目录逃逸用例 |
| AC-902 | 脚本沙箱不暴露 `require`/`process`/`fs`/网络；`vm` 只注入白名单全局 | 用例：脚本内 `require` 未定义 |
| AC-903 | 订阅下载只允许 http/https、禁 userinfo、限制 16MiB、15s 超时、重定向上限 3 | 用例 |
| AC-904 | 控制面只绑 `127.0.0.1`；`allow-lan` 关闭；`port`/`socks-port`/`redir-port`/`tproxy-port` 恒 0 | 产物 YAML 断言 |
| AC-905 | 凭据存储 0600；不进 `status`/`diagnose`/日志 | 文件权限 + 响应正则 |
| AC-906 | 写路由同源校验覆盖全部写路由（表驱动：路由表 `write:true` 与校验集合一致） | 表驱动断言无遗漏 |

## A9 回归与兼容

| 编号 | 判定 | 验证 |
|---|---|---|
| AC-1001 | 现有 `test/pipeline.test.mjs` 10 例在重构后仍通过（迁到 `test/enhance.test.mjs`） | `node --test` |
| AC-1002 | 现有 20 条路由语义不变；实现共 **47 条**（29 目标 + 18 增量），响应字段只增不删 | `test/api-surface.test.mjs`（含 `ROUTES.length === 47`）+ 旧快照对比 |
| AC-1003 | tool 的 **12 个 action**（实测 `src/host/tool.js:4`）与 `05 §5.8` 对齐，缺一失败；参数名固定为 `action/url/path/uid/group/node/name`；未知 action 抛 `ToolArgsError` 且不触达 service | `test/tool-contract.test.mjs`（3 例：枚举、schema/render、非法 action） |
| AC-1004 | 数据目录布局不变：`$DSH_HOME/data/clash-proxy/{config.yaml,state.json,config.generated.yaml,profiles.yaml,profiles/}`；v1 `state.json` 自动迁移 | 旧文件启动用例 |
| AC-1005 | 前端 `client/client.js` 不改也能工作（新增接口未被调用不报错；旧接口全部保留） | 刷新页面手测 + 抓 `/api/*` 无 4xx |
| AC-1006 | 安装路径不变：`link:/data/dsh/home/dsh-clash-proxy` 符号链接解析到工作区根，`install_bundle` 可用 | `node -e "require.resolve"` + `plugin_manager` 列表 |

## 7.1 自动化检查脚本规格

### `tools/check-structure.mjs`（AC-101/102/103/104/105/106/107/109/110/111/113/115）

输入：`src/`、白名单树（`04 §4.2` 解析成结构）；输出：JSON + 非零退出码。

```
1. 遍历 src/**/*.js → 行数表 → 断言 ≤350；统计 ≤250 比例 ≥90%
2. 目录/文件集合对比白名单（缺/多分别报）
3. 每文件导出符号计数（解析 `export` 语句）≤6
4. 文件名黑名单（utils/helpers/common/misc）
5. import 解析：按目录前缀判定层；跨域边 → 违规
6. 注释统计：`//` 行 + `/* */` 块行 → 覆盖率 ≤8%；正则 `@param`/`@returns` 出现即失败
7. 连续注释掉的代码块正则、`TODO` 无 issue 号正则
8. default export 检查（除两个 index）
9. 总量行数 ≤6000
```

退出码：`0` 全通过 / `1` 有违反（stdout 打印 `AC-101 lines=412 file=src/app/service.js` 形式）。

### 测试文件与验收映射（实测存在的 23 份）

| 测试文件 | 例数 | 覆盖 |
|---|---|---|
| `test/infra.test.mjs` | 11 | AC-201…210 的脱敏/UID/原子写/YAML/配置夹逼/路径布局（AC-101/102/111 由 `tools/check-structure.mjs` 覆盖） |
| `test/profile.test.mjs` | 10 | AC-305…312（profile 库、UID、只读、YAML、订阅缓存、`subscription-userinfo`） |
| `test/enhance.test.mjs` | 9 | AC-401…408、AC-1001（seq/merge/script/builtin/dns/capture/enforce/12 步管线） |
| `test/kernel.test.mjs` | 8 | AC-501…509（args、readiness、健康退避、supervisor 真进程、resolve/record/verify） |
| `test/control.test.mjs` | 11 | AC-601…608（真 http 假控制器：Bearer、超时、错误映射、分组/节点/规则/连接/速率、端口探测、geo） |
| `test/service.test.mjs` | 24 | AC-201…210、AC-301…304、AC-601、AC-801…805（facade、锁序、诊断八项、漂移、字段枚举、外观持久化） |
| `test/host.test.mjs` | 15 | AC-901…906、AC-1002（路由门、同源、坏 JSON、405/allow、参数解析、码表） |
| `test/plugin.test.mjs` | 4 | AC-1006（cordis effect/inject 接线、槽与工具注册） |
| `test/profiles-api.test.mjs` | 10 | AC-305…312 的 HTTP 面（列表/创建/改名/写读文件/select/reorder/删除/option/导入） |
| `test/api-surface.test.mjs` | 5 | AC-1002（47 条路由、无内核读端点、内核端点 409/503、写端点校验） |
| `test/tool-contract.test.mjs` | 3 | AC-1003（12 个 action、schema/render、非法 action 不触达 service） |
| `test/rollback.test.mjs` | 7 | AC-503…505（seam 驱动的启动回滚：spawn/探活/模式/二进制失败各路径） |
| `test/concurrency.test.mjs` | 4 | AC-701…705（并发写、`start` 单飞、锁表 FIFO） |
| `test/locks-discipline.test.mjs` | 3 | AC-703…704（锁内无委托之外的代码、读接口不取锁、`status` p95） |
| `test/backup.test.mjs` | 3 | AC-1004 扩展（导出/恢复/拒绝异种 bundle） |
| `test/backup-schedule.test.mjs` | 3 | 自动备份水位、历史列表、按名回滚 |
| `test/webdav.test.mjs` | 6 | WebDAV 上传/下载/列表与凭据 |
| `test/media.test.mjs` | 7 | 媒体解锁 13 站与 `network/ip`（AC-801 扩展） |
| `test/egress.test.mjs` | 4 | AC-801…805（期望值比对、Dispatcher 快照、策略安装/还原） |
| `test/system.test.mjs` | 2 | `GET system` 字段面 |
| `test/tunnels.test.mjs` | 4 | `GET tunnels` 校验（proxy 存在性、缺字段、空表） |
| `test/startup-script.test.mjs` | 3 | 启动脚本成功/失败/空路径 |
| `test/client-logic.test.mjs` | 11 | 前端纯函数（排序/过滤/用量文案/环境变量导出） |
| `test/engine-integration.test.mjs` | 3 | 端到端（`DSH_ITEST=1`）：干净 home → 真 mihomo → 控制器 → 服务门面 → 停止 |

运行：`node --test test/*.test.mjs`（全离线；真内核联调用 `DSH_ITEST=1 node --test test/engine-integration.test.mjs`）。

## 7.2 里程碑门禁

| 里程碑 | 出口条件（全部满足才进入下一个） |
|---|---|
| M1 infra+app 骨架 | AC-101…110、115、AC-801/802/805、AC-1006 |
| M2 profile+enhance | AC-305…313、401…408、901…903、1001 |
| M3 kernel+state | AC-501…509、701…705 |
| M4 control+egress | AC-601…608、904 |
| M5 host 路由与工具 | AC-201…210、906、1003 |
| M6 清理与收口 | 全表通过 + `node --test` 0 失败 + 手测 `running` 态冒烟（`/api/status`、切换节点、刷新订阅、切 profile） |

任一门禁未过不得提交下一步代码；每个里程碑单独一个提交（Conventional Commits：`refactor(backend): m1 …`）。

## 实现证据（重构落地后回填）

- 端到端：`test/engine-integration.test.mjs`（`DSH_ITEST=1`）在临时 home 建 profile → 组合/增强 → 落 `runtime.yaml` → 用真实 mihomo 二进制拉起内核 → 控制器 `GET /version` → `stop()` 清理。该用例发现并修正了二进制缓存布局漂移（`mihomo-<version>` → `mihomo/<version>`，与旧实现一致，避免重复下载 57 MB）。

`node --test test/*.test.mjs` → 170 tests / 168 pass / 1 skipped（`DSH_ITEST=1` 额外两例真内核）；`node tools/check-structure.mjs src` → no violations（84 文件、5263 行、注释 0.2%、最大 `app/startup.js` 288 行）；`node tools/xref-check.mjs` → 64 码与 64 条 HTTP 映射一一对齐。

| 测试文件 | 覆盖验收组 |
| --- | --- |
| `test/infra.test.mjs` | A0 结构、A8 安全（脱敏）、A2 配置校验 |
| `test/profile.test.mjs` | A2 profile 库、A8 凭据不落盘 |
| `test/enhance.test.mjs` | A3 增强管线与不变量 |
| `test/kernel.test.mjs` | A4 内核启停、就绪、健康退避 |
| `test/control.test.mjs` | A5 控制面客户端与错误映射 |
| `test/service.test.mjs` | A2/A6 锁序与重启触发、A1 facade |
| `test/host.test.mjs` | A1 路由表、A8 请求门与同源、A7 响应头 |
| `test/plugin.test.mjs` | A0 组合根、工具 action 面、bundle 元数据 |
| `test/api-surface.test.mjs` | A1 路由表（47 条）、A5 停止态错误面 |
| `test/tool-contract.test.mjs` | A0 工具契约 |
| `test/profiles-api.test.mjs` | A2 profile HTTP 面 |
| `test/rollback.test.mjs` | A4 启动回滚各路径 |
| `test/concurrency.test.mjs` | A6 并发写与 `start` 单飞 |
| `test/locks-discipline.test.mjs` | A6 锁纪律与 `status` 延迟 |
| `test/egress.test.mjs` | A5 出口策略安装/还原与期望值 |
| `test/backup.test.mjs` | A2 备份导入导出 |
| `test/backup-schedule.test.mjs` | A2 自动备份 |
| `test/webdav.test.mjs` | A2 WebDAV 备份 |
| `test/media.test.mjs` | A5 解锁检测与出口信息 |
| `test/tunnels.test.mjs` | A3 隧道校验 |
| `test/system.test.mjs` | A5 宿主信息 |
| `test/startup-script.test.mjs` | A4 启动脚本 |
| `test/client-logic.test.mjs` | A0 前端纯函数 |
| `test/engine-integration.test.mjs` | A4/A5 端到端（`DSH_ITEST=1`） |
