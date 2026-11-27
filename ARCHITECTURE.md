# TaxBaby 架构规范：冯·诺依曼 × Agent Harness

## 1. 核心铁律
1. **零大模型算术原则**：严禁使用大模型（LLM）进行任何税额、税率、比例、合计等算术运算。所有数字计算必须由确定性纯函数（ALU）完成；LLM 仅在输入层（经 Cloudflare Worker 代理）负责将非结构化自然语言账单提取、映射为严格符合 Schema 的结构化 JSON。
2. **规则与引擎解耦**：所有税率表、起征点、专项附加扣除标准及估算口径均存放在 `src/memory/rules/` 的 JSON 固件中。扩展新国家/地区或年度调表时，只新增或更新规则 JSON，不修改 ALU 引擎逻辑。
3. **无后端数据库**：全应用无账号注册体系、无服务端持久化，用户账单草稿、测算历史与激活状态均保存在浏览器 `Local Storage` 中。

---

## 2. 冯·诺依曼五大部件映射

### 2.1 存储器（Memory）
* **固件区 / 规则库 (`src/memory/rules/*.json`)**：
  * `cn-2026.json`：中国 2026 口径公开税率固件（个税 7 级超额累进税率表与 60,000 元/年基本减除费用、住房贷款利息/住房租金互斥专项附加扣除、增值税 13%/9%/6% 含税倒算口径、成品油/烟酒/数码/日常消费隐形流转税口径、城建税 7% + 教育费附加 3% + 地方教育附加 2% = 12% 附加税率、官方来源与版本号）。
* **判例门禁区 (`tests/golden-cases.json`)**：
  * 存放 15 条边界场景标准判例（覆盖低/中/高收入、有无房贷/租房、高频加油/烟酒/网购、零收入、超高压税率等）及手工验算标准答案，作为每次迭代的回归门禁。
* **运行内存 (`src/memory/local-store.ts`)**：
  * 封装浏览器 `Local Storage`，管理用户输入草稿、测算历史记录与 License Key 激活状态。

### 2.2 运算器（ALU - `src/alu/tax-engine.ts`）
* **纯 TypeScript 模块**：无副作用、无网络请求、无全局可变状态、不依赖 DOM/Browser API。
* **输入**：标准化的 `TaxInputOperand`（年度或月度换算后的结构化收支对象）+ `TaxRuleFirmware`（规则库 JSON）。
* **输出**：精确到分（两位小数）的 `TaxCalculationResult`：
  * 个人所得税（`iit`）与应纳税所得额、适用税率档位、速算扣除数、专项扣除与专项附加扣除明细；
  * 消费端隐形流转税明细：按消费品类（`fuel` 加油、`tobaccoAlcohol` 烟酒、`dining` 餐饮外卖、`ecommerce` 日常网购、`digital` 数码电子、`housing` 房租/房贷）拆解的增值税（`vat`）、消费税（`excise`）、城建及教育附加税（`surtax`）；
  * 汇总指标：已缴总税额（`totalTax`）、隐形流转税总额（`totalIndirectTax`）、总税负占总收入比例、隐形税占总收入比例、消费品类税负排行与洞察提示。

### 2.3 控制器（CU / Agent Harness - `src/cu/harness.ts`）
强制执行四步指令周期（Instruction Cycle）：
1. **Fetch**：根据 `regionId`（如 `cn-2026`）从固件区加载并校验规则库 JSON。
2. **Decode**：将用户表单或 LLM 提取的原始输入 `RawBillInput` 解码映射为标准操作数 `TaxInputOperand`；若关键字段缺失、为负或存在互斥冲突（如同时勾选房贷利息和住房租金扣除），返回结构化追问（`ClarificationRequest`）并阻断执行。
3. **Execute**：将标准操作数与规则固件送入 ALU（`calculateTax`）执行纯函数计算。
4. **Verify**：执行守恒与边界校验：
   * `| (iit + vat + excise + surtax) - totalTax | < 0.01`
   * `| sum(categoryBreakdowns.totalTax) - totalIndirectTax | < 0.01`
   * 各分项税额非负、占比合法；若任一校验失败则拦截输出并抛出明确审计异常。

### 2.4 输入设备（Input - `src/components/InputPanel.tsx`）
* **快捷滑块/表单模式（默认，零 API 成本）**：月收入、五险一金比例、住房类型（无/首套房贷/租房）及月供/月租、加油、烟酒、餐饮外卖、日常网购、数码消费滑块与数值输入。
* **一句话账单解析模式**：用户粘贴大白话收支描述，通过 Cloudflare Worker（`POST /api/parse-bill`）调用 OpenAI 兼容接口提取结构化 JSON，再送入 CU `Decode` 阶段校验与追问。

### 2.5 输出设备（Output）与付费门禁
* **免费钩子层**：年度已交隐形税总额 + 占总收入比例大字卡片 + 1 条核心税负洞察。
* **付费解锁层**：逐笔隐形税拆解明细表、各消费品类税负占比图、合法消费与扣除优化建议；未激活时显示模糊遮罩，点击弹出 Checkout 购买引导与 License Key 输入框（通过 `POST /api/verify-license` 校验，开发模式支持 `TAXBABY-DEV-2026`）。
* **合规底栏**：固定展示“本工具基于公开税务信息进行估算，不构成正式税务申报或法律建议”与当前规则库版本号。
