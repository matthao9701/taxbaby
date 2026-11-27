interface Env {
  LLM_API_KEY?: string;
  LLM_BASE_URL?: string;
  LLM_MODEL?: string;
}

interface RawBillInputPayload {
  regionId?: string;
  monthlyIncome?: number;
  socialSecurityRate?: number;
  housingMode?: 'none' | 'mortgage' | 'rent';
  housingMonthlyCost?: number;
  hasMortgageDeduction?: boolean;
  hasRentDeduction?: boolean;
  monthlyFuel?: number;
  monthlyTobaccoAlcohol?: number;
  monthlyDigital?: number;
  monthlyEcommerce?: number;
  monthlyDining?: number;
}

const SYSTEM_PROMPT = `你是 TaxBaby 的语义提取器（仅做非结构化文本到 JSON 字段的映射，严禁做任何算术或税额计算）。
请从用户的自然语言描述中提取以下月度收支字段，只输出合法 JSON 对象，不要包含 Markdown 代码块或任何解释：
{
  "regionId": "cn-2026",
  "monthlyIncome": number | null,
  "socialSecurityRate": number | null, // 0 到 0.35 之间的小数，如 10.5% 写为 0.105
  "housingMode": "none" | "mortgage" | "rent",
  "housingMonthlyCost": number | null,
  "hasMortgageDeduction": boolean,
  "hasRentDeduction": boolean,
  "monthlyFuel": number | null,
  "monthlyTobaccoAlcohol": number | null,
  "monthlyDigital": number | null,
  "monthlyEcommerce": number | null,
  "monthlyDining": number | null
}
规则：
1. 若用户提到“房贷/按揭”，设 housingMode="mortgage", hasMortgageDeduction=true, hasRentDeduction=false。
2. 若用户提到“租房/房租”，设 housingMode="rent", hasRentDeduction=true, hasMortgageDeduction=false。
3. 所有金额均需换算为“人民币元/月”的纯数字；未提及的消费项填 0，未提及的月收入填 null 以便触发控制器追问。
4. 严禁计算任何税额、年化总额或百分比。`;

function sanitizeNumber(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v;
  return undefined;
}

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;

  let body: { text?: string };
  try {
    body = (await request.json()) as { text?: string };
  } catch {
    return Response.json({ ok: false, error: '请求体必须为合法 JSON' }, { status: 400 });
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    return Response.json({ ok: false, error: '请输入自然语言账单描述' }, { status: 400 });
  }

  if (!env.LLM_API_KEY || !env.LLM_BASE_URL) {
    return Response.json(
      {
        ok: false,
        error: '尚未配置 LLM_API_KEY 或 LLM_BASE_URL 环境变量，请改用左侧“快捷滑块模式”或在 Cloudflare Pages 控制台配置环境变量。',
      },
      { status: 503 },
    );
  }

  const baseUrl = env.LLM_BASE_URL.replace(/\/+$/, '');
  const model = env.LLM_MODEL || 'gpt-4o-mini';

  try {
    const llmRes = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: text },
        ],
      }),
    });

    if (!llmRes.ok) {
      const errText = await llmRes.text();
      return Response.json(
        { ok: false, error: `LLM 接口返回异常 (${llmRes.status}): ${errText.slice(0, 200)}` },
        { status: 502 },
      );
    }

    const llmJson = (await llmRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = llmJson.choices?.[0]?.message?.content;
    if (!rawContent) {
      return Response.json({ ok: false, error: 'LLM 未返回有效内容' }, { status: 502 });
    }

    const parsed = JSON.parse(rawContent) as Record<string, unknown>;
    const housingMode =
      parsed.housingMode === 'mortgage' || parsed.housingMode === 'rent' ? parsed.housingMode : 'none';

    const sanitized: RawBillInputPayload = {
      regionId: 'cn-2026',
      monthlyIncome: sanitizeNumber(parsed.monthlyIncome),
      socialSecurityRate:
        typeof parsed.socialSecurityRate === 'number' &&
        Number.isFinite(parsed.socialSecurityRate) &&
        parsed.socialSecurityRate >= 0 &&
        parsed.socialSecurityRate <= 0.35
          ? parsed.socialSecurityRate
          : 0.105,
      housingMode,
      housingMonthlyCost: sanitizeNumber(parsed.housingMonthlyCost) ?? 0,
      hasMortgageDeduction: Boolean(parsed.hasMortgageDeduction ?? housingMode === 'mortgage'),
      hasRentDeduction: Boolean(parsed.hasRentDeduction ?? housingMode === 'rent'),
      monthlyFuel: sanitizeNumber(parsed.monthlyFuel) ?? 0,
      monthlyTobaccoAlcohol: sanitizeNumber(parsed.monthlyTobaccoAlcohol) ?? 0,
      monthlyDigital: sanitizeNumber(parsed.monthlyDigital) ?? 0,
      monthlyEcommerce: sanitizeNumber(parsed.monthlyEcommerce) ?? 0,
      monthlyDining: sanitizeNumber(parsed.monthlyDining) ?? 0,
    };

    return Response.json({ ok: true, data: sanitized });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : '自然语言解析失败' },
      { status: 500 },
    );
  }
};
