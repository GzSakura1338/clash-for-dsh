# 04 目标架构

> 三条硬规则：**一个文件一件事**、**层间单向依赖**、**注释只写理由**。

## 4.1 分层

```
host    →  DSH 接线：插件入口、HTTP 路由、工具注册
app     →  组合根：唯一把各领域拼起来的地方（facade）
domain  →  kernel / control / profile / enhance / state / egress（互不横向调用）
infra   →  config / errors / credentials / fs / yaml / log / ids / paths
```

依赖方向只允许向下：

| 层 | 可 import | 禁止 |
|---|---|---|
| `infra` | 仅 Node 内置 + `yaml` | 任何上层 |
| `domain` | `infra` + 同层同目录的**同级兄弟**（如 `kernel/*` 内部互调） | 跨域（`kernel` ↛ `profile`，`profile` ↛ `control`）、`app`、`host` |
| `app` | 全部 `domain` + `infra` | `host` |
| `host` | `app` + `infra` | 直接 import `domain`（唯一例外：`host/routes/handlers/*` 只拿 `app` 传进来的句柄） |

`domain` 之间需要协作时，由 `app` 注入回调（例如 `profile` 需要读 `state` 的端口，就由 `app` 把 `state.ports()` 作为参数传入），不在模块内 `import` 兄弟域。

## 4.2 目录树（含行数预算）

```
index.js                        ← 15   re-export Config/apply（安装路径不变）
src/
├── index.js                    ← 20   导出 Config、apply
├── app/
│   ├── service.js              ← 180  ClashProxyService：纯转发 + 生命周期收敛
│   ├── context.js              ← 120  组装 infra/domain 实例（依赖注入点）
│   └── startup.js              ← 140  init 决策（autoStart/凭据/陈旧状态清理）
├── host/
│   ├── plugin.js               ← 120  apply(ctx, config)：接线、effect 释放
│   ├── tool.js                 ← 150  clash_proxy 工具（与路由同表驱动）
│   └── routes/
│       ├── register.js         ← 180  注册/卸载、前缀、dispatch
│       ├── table.js            ← 200  路由定义（method/path/write/timeout/code/handler）
│       ├── gate.js             ← 160  请求门 + 同源 + authority 集合
│       ├── http.js             ← 180  body 读取/限额/超时/响应包装/头
│       ├── codes.js            ← 80   code → HTTP 状态（唯一映射表）
│       └── handlers/
│           ├── kernel.js       ← 90   status/start/stop/restart
│           ├── config.js       ← 80   get/patch config
│           ├── profile.js      ← 120  profiles CRUD + 当前切换 + 文件读写
│           ├── subscription.js ← 90   订阅设置/刷新
│           ├── proxies.js      ← 90   组/选择/延迟
│           ├── connections.js  ← 70   列表/关闭
│           ├── rules.js        ← 60   列表/模式
│           ├── logs.js         ← 60   尾部/环形
│           └── diagnostics.js  ← 80   test/diagnose
├── kernel/
│   ├── supervisor.js           ← 220  spawn/stop/单飞/退出码采集
│   ├── readiness.js            ← 90   探活（间隔/总超时/单探超时）
│   ├── health.js               ← 150  周期检查 + 重启策略表 + 退避
│   ├── args.js                 ← 60   argv（-f/-d/-ext-ctl）
│   └── binary/
│       ├── resolve.js          ← 100  版本→路径、可用性探测
│       ├── download.js         ← 140  下载/断点/缓存
│       └── verify.js           ← 90   sha256、可执行位
├── control/
│   ├── client.js               ← 160  HTTP 原语（Bearer、超时、重试=0）
│   ├── ports.js                ← 80   端口选择与复用（持久化）
│   ├── configs.js              ← 70   GET/PUT/PATCH /configs
│   ├── proxies.js              ← 90   组/选择/延迟
│   ├── rules.js                ← 50   规则与 mode
│   ├── connections.js          ← 70   列表/关闭
│   ├── traffic.js              ← 60   流量/内存
│   └── version.js              ← 40   版本探活
├── profile/
│   ├── store.js                ← 220  profiles.yaml 索引 + 原子写 + 删除连带
│   ├── item.js                 ← 140  PrfItem 模型、uid、类型校验、伴生条目
│   ├── fetch.js                ← 220  订阅下载/缓存/限额/UA
│   ├── local.js                ← 80   本地文件读取
│   ├── compose.js              ← 140  base 合成（结构归一，不含控制面）
│   └── update.js               ← 180  更新编排：重试档位、落盘、触发 enhance
├── enhance/
│   ├── pipeline.js             ← 140  12 步顺序（唯一顺序真相）
│   ├── seq.js                  ← 120  SeqOverride 三键语义
│   ├── merge.js                ← 100  深合并（映射递归、数组替换）
│   ├── script.js               ← 120  node:vm 沙箱、超时、失败保底
│   ├── builtin.js              ← 80   lowercase / hy_alpn
│   ├── authoritative.js        ← 140  14 键 capture/enforce（唯一清单）
│   └── dns.js                  ← 90   DNS 归一（enable/listen/nameserver）
├── state/
│   ├── runtime.js              ← 160  运行态对象（mode/health/op 位/代数）
│   ├── persist.js              ← 160  state.json + 版本迁移
│   ├── locks.js                ← 160  串行队列、锁序断言、版本号
│   └── timers.js               ← 120  定时器注册/释放/单飞
├── egress/
│   ├── policy.js               ← 180  env + dispatcher 安装/还原
│   ├── expectation.js          ← 80   期望值（mode+代数+端口）
│   └── dispatcher.js           ← 90   全局 dispatcher 兜底还原
└── infra/
    ├── config.js               ← 170  schema/默认值/归一/paths
    ├── errors.js               ← 120  码枚举 + ClashProxyError（无散码）
    ├── credentials.js          ← 200  凭据存取
    ├── fs-atomic.js            ← 80   tmp+rename+fsync+权限
    ├── yaml.js                 ← 60   yaml 句柄（懒加载）
    ├── log.js                  ← 160  结构化日志：环 + 落盘 + 轮转
    ├── ids.js                  ← 50   uid 生成
    └── paths.js                ← 60   目录布局与 mkdir
```

预算口径：`← N` 为该文件的行数上限。硬上限 350，目标 250 以下；超过即视为拆分失败（AC-101）。

## 4.3 编排层怎么拆（现状 `service.js` 1447 行的去向）

| 现状段落 | 行区间 | 去处 |
|---|---|---|
| 常量与工具函数（`redactText`/`withTimeout`/`coerceInteger`/`normalizePatch`） | `C:lib/service.js:25-254` | `infra/errors.js`、`infra/config.js`、`host/routes/http.js` |
| `constructor` / `log` / 状态读写 | `:255-400` | `app/service.js`、`state/runtime.js`、`state/persist.js`、`infra/log.js` |
| `init` | `:402-454` | `app/startup.js` |
| `start`/`startInternal`/`stop`/`restart`/`teardown` | `:455-697` | `app/service.js`（薄编排）+ `kernel/*` + `egress/*` + `state/*` |
| `onKernelState`/定时器 | `:698-816` | `kernel/health.js`、`state/timers.js` |
| `applyPolicy`/`disposePolicy` | `:817-847` | `egress/policy.js` |
| `getConfig`/`updateConfig`/`resolveConfigEntry` | `:848-975` | `host/routes/handlers/config.js` + `infra/config.js` + `state/locks.js` |
| 订阅三件套 | `:976-1028` | `profile/update.js`、`host/routes/handlers/subscription.js` |
| `reloadProfile` | `:1029-1065` | `app/service.js` + `profile/update.js` |
| 代理组/延迟 | `:1066-1160` | `control/proxies.js` |
| 流量 | `:1161-1220` | `control/traffic.js` |
| 连接 | `:1221-1262` | `control/connections.js` |
| 规则/模式 | `:1263-1308` | `control/rules.js` |
| 日志/诊断/test | `:1309-1399` | `infra/log.js`、`host/routes/handlers/diagnostics.js` |
| `status` | `:1400-1432` | `app/service.js`（只聚合） |
| `dispose` | `:1433-1447` | `app/service.js` |

## 4.4 旧文件处置

| 旧文件 | 处置 | 替代 |
|---|---|---|
| `C:lib/service.js` | 删 | `app/*` + `kernel/*` + `control/*` + `state/*` |
| `C:lib/profile.js` | 删 | `profile/{fetch,local,compose}.js`、`infra/yaml.js` |
| `C:lib/controller.js` | 删 | `control/{client,ports,proxies,rules,connections,traffic,version,configs}.js` |
| `C:lib/supervisor.js` | 删 | `kernel/{supervisor,readiness,args}.js`、`infra/log.js` |
| `C:lib/binary.js` | 删 | `kernel/binary/*` |
| `C:lib/proxy-policy.js` | 删 | `egress/{policy,dispatcher}.js` |
| `C:lib/config.js` | 拆 | `infra/{config,paths}.js` |
| `C:lib/credentials.js` | 保留改名 | `infra/credentials.js`（保持行为，去注释） |
| `C:lib/errors.js` | 改写 | `infra/errors.js`（码枚举改为唯一来源，见 `05 §5.3`） |
| `C:lib/profile-store.js` | 接线 + 拆 | `profile/{store,item}.js` |
| `C:lib/enhance.js` | 接线 + 拆 | `enhance/{pipeline,seq,merge,script,builtin,authoritative,dns}.js` |
| `C:lib/tool.js` | 改写 | `host/tool.js`（与路由共用同一张 action 表） |
| `C:server/routes.js` | 拆 | `host/routes/{register,table,gate,http,codes}.js` + `handlers/*` |
| `C:index.js` | 保留 15 行 | 转发 `src/index.js` |

`client/client.js`（前端，296K 预构建）本次不动；其 HTTP 契约在 `05-contracts.md` 里冻结，前端改造另立批次。

## 4.5 注释政策

| 允许 | 示例 | 说明 |
|---|---|---|
| 不可见约束 | `// external-controller 关闭时写空串：mihomo 不认缺失键` | 解释"为什么"，不带文件/章节编号 |
| 顺序约束 | `// seq 必须早于 merge：merge 追加的节点不应被 delete 过滤` | 引用参考语义即可，不贴行号 |
| 安全决策 | `// Origin 缺失视为同源：DSH 客户端不带 Origin` | 必须能指向验收项 |

| 禁止 | 说明 |
|---|---|
| 逐函数 JSDoc 模板（`@param`/`@returns` 堆砌） | 类型在 `types` 与测试里体现 |
| 复述代码（`// 读取配置`、`// 返回结果`） | 删除 |
| 章节横幅（`// ===== 公共方法 =====`） | 删除 |
| 注释掉的旧代码、无 issue 的 `TODO` | 删除 |
| 注释覆盖率 > 8% | 由检查脚本统计（AC-111） |

实测基线（`node tools/check-structure.mjs lib`）：`lib/` 12 个文件 5196 行，注释 997 行（19.2%）；其中 `service.js` 102 行（7.0%），`proxy-policy.js` 28.8%、`errors.js` 35.4% 最高。重构后注释总量目标 ≤8%（≤480 行，全文 ≤6000 行）。

## 4.6 命名与导出

- 文件 kebab 或单词小写，目录复数化仅用于 `handlers/`；不建 `utils.js`、`helpers.js`、`common.js`（AC-106）。
- 除 `src/index.js` 与 `index.js` 外不导出 default。
- 每个模块导出 ≤ 6 个符号；超出说明职责不单一。
- 跨模块传递的对象用显式形状（`{service, config, state, log}`），禁止把整个 `ctx` 往下传（仅 `host/plugin.js` 可见 `ctx`）。
