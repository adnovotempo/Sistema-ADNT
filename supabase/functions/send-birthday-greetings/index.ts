import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
// O gateway configurado deve implementar o contrato descrito em ATUALIZACAO-2026-10-01.md.
Deno.serve(async (request: Request) => {
  const secret = Deno.env.get("BIRTHDAY_CRON_SECRET");
  if (
    request.method !== "POST" ||
    !secret ||
    request.headers.get("x-cron-secret") !== secret
  )
    return new Response("Unauthorized", { status: 401 });
  const endpoint = Deno.env.get("WHATSAPP_GROUP_WEBHOOK_URL");
  const token = Deno.env.get("WHATSAPP_GROUP_WEBHOOK_TOKEN");
  if (!endpoint || !token || !endpoint.startsWith("https://"))
    return Response.json(
      {
        error:
          "Configure um gateway HTTPS compatível com o grupo antes de ativar.",
      },
      { status: 503 },
    );
  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { error: preparation } = await db.rpc("preparar_aniversarios");
  if (preparation)
    return Response.json({ error: "Falha ao preparar fila" }, { status: 500 });
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const { data: jobs, error } = await db
    .from("aniversario_envios")
    .select("id,pessoa_id,congregacao_id,grupo_id,mensagem")
    .eq("status", "pendente")
    .eq("dia", today)
    .order("criado_em")
    .limit(30);
  if (error)
    return Response.json({ error: "Falha ao carregar fila" }, { status: 500 });
  let sent = 0;
  for (const job of jobs ?? []) {
    const [{ data: config }, { data: person }] = await Promise.all([
      db
        .from("aniversario_config")
        .select("ativo,grupo_id")
        .eq("congregacao_id", job.congregacao_id)
        .single(),
      db.from("pessoas").select("status").eq("id", job.pessoa_id).single(),
    ]);
    if (
      !config?.ativo ||
      config.grupo_id !== job.grupo_id ||
      person?.status !== "ativo"
    )
      continue;
    const { data: claimed, error: claimError } = await db
      .from("aniversario_envios")
      .update({ status: "processando" })
      .eq("id", job.id)
      .eq("status", "pendente")
      .select("id")
      .maybeSingle();
    if (claimError || !claimed) continue;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Idempotency-Key": job.id,
        },
        body: JSON.stringify({
          id: job.id,
          groupId: job.grupo_id,
          text: job.mensagem,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const receipt = await response.json().catch(() => null);
      // Um 2xx sozinho não prova que uma mensagem foi entregue/aceita pelo WhatsApp.
      if (
        !response.ok ||
        receipt?.accepted !== true ||
        typeof receipt?.messageId !== "string"
      )
        throw new Error("unconfirmed");
      const { error: saveError } = await db
        .from("aniversario_envios")
        .update({
          status: "enviado",
          enviado_em: new Date().toISOString(),
          erro: null,
        })
        .eq("id", job.id);
      if (!saveError) sent++;
    } catch {
      await db
        .from("aniversario_envios")
        .update({
          status: "verificar",
          erro: "Confirmação não recebida. Verifique o gateway antes de reenviar.",
        })
        .eq("id", job.id);
    }
  }
  return Response.json({ processed: jobs?.length ?? 0, sent });
});
