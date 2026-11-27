interface Env {
  CREEM_API_KEY?: string;
}

const DEV_TEST_KEY = 'TAXBABY-DEV-2026';

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;

  let body: { licenseKey?: string; instanceName?: string };
  try {
    body = (await request.json()) as { licenseKey?: string; instanceName?: string };
  } catch {
    return Response.json({ ok: false, error: '请求体必须为合法 JSON' }, { status: 400 });
  }

  const key = typeof body.licenseKey === 'string' ? body.licenseKey.trim() : '';
  if (!key) {
    return Response.json({ ok: false, error: '请输入激活码（License Key）' }, { status: 400 });
  }

  // 本地开发 / 验收测试激活码
  if (key.toUpperCase() === DEV_TEST_KEY) {
    return Response.json({
      ok: true,
      mode: 'dev',
      licenseKey: DEV_TEST_KEY,
      message: '已通过开发验收模式激活全部明细报告',
    });
  }

  if (!env.CREEM_API_KEY) {
    return Response.json(
      {
        ok: false,
        error: '生产环境尚未配置 CREEM_API_KEY；本地验收请使用测试激活码 TAXBABY-DEV-2026',
      },
      { status: 503 },
    );
  }

  try {
    const creemRes = await fetch('https://api.creem.io/v1/licenses/validate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': env.CREEM_API_KEY,
      },
      body: JSON.stringify({
        key,
        instance_name: body.instanceName || 'taxbaby-web',
      }),
    });

    const creemJson = (await creemRes.json()) as {
      status?: string;
      valid?: boolean;
      message?: string;
    };

    if (!creemRes.ok || (creemJson.status !== 'active' && !creemJson.valid)) {
      return Response.json(
        {
          ok: false,
          error: creemJson.message || '激活码无效或已过期，请检查后重试',
        },
        { status: 403 },
      );
    }

    return Response.json({
      ok: true,
      mode: 'creem',
      licenseKey: key,
      message: 'Creem 激活码校验成功，已解锁完整税负诊断报告',
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'License 校验服务异常' },
      { status: 502 },
    );
  }
};
