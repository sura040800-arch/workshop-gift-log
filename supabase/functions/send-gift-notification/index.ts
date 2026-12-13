import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY")!;
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY")!;
  const subject = Deno.env.get("VAPID_SUBJECT") || "https://sura040800-arch.github.io/workshop-gift-log/";

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...cors, "Content-Type": "application/json" } });

    const { gift_id } = await req.json();
    if (typeof gift_id !== "string") return new Response(JSON.stringify({ error: "gift_id is required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });

    const admin = createClient(url, serviceKey);
    const { data: gift, error: giftError } = await admin.from("gifts").select("id,item_name,received_date,created_by,notification_sent_at").eq("id", gift_id).maybeSingle();
    if (giftError || !gift) return new Response(JSON.stringify({ error: "Gift record not found" }), { status: 404, headers: { ...cors, "Content-Type": "application/json" } });
    if (gift.created_by !== authData.user.id) return new Response(JSON.stringify({ error: "You can only notify for a record you just created" }), { status: 403, headers: { ...cors, "Content-Type": "application/json" } });
    if (gift.notification_sent_at) return new Response(JSON.stringify({ sent: 0, message: "Notification already sent" }), { headers: { ...cors, "Content-Type": "application/json" } });

    const { data: targets, error: targetError } = await admin.from("staff_profiles").select("user_id").eq("is_active", true).eq("notification_enabled", true);
    if (targetError) throw targetError;
    if (!targets?.length) return new Response(JSON.stringify({ sent: 0, message: "No notification recipients" }), { headers: { ...cors, "Content-Type": "application/json" } });

    const ids = targets.map((x: { user_id: string }) => x.user_id);
    const { data: subscriptions, error: subError } = await admin.from("push_subscriptions").select("id,subscription").in("user_id", ids);
    if (subError) throw subError;
    if (!subscriptions?.length) return new Response(JSON.stringify({ sent: 0, message: "Recipients have no registered devices" }), { headers: { ...cors, "Content-Type": "application/json" } });

    webpush.setVapidDetails(subject, publicKey, privateKey);
    const payload = JSON.stringify({
      title: "いただき物が登録されました",
      body: "品物："+(gift.item_name || "新しい記録")+" ／ 登録日："+(gift.received_date || ""),
      url: "./",
      tag: "gift-" + gift.id
    });

    let sent = 0;
    const expired: string[] = [];
    const results = await Promise.allSettled(subscriptions.map(async (row: { id: string; subscription: unknown }) => {
      try {
        await webpush.sendNotification(row.subscription, payload);
        sent++;
      } catch (error) {
        const status = Number((error as { statusCode?: number }).statusCode || 0);
        if (status === 404 || status === 410) expired.push(row.id);
        else console.error("Web push send failed", status, error);
      }
    }));
    if (expired.length) await admin.from("push_subscriptions").delete().in("id", expired);
    if (sent > 0) await admin.from("gifts").update({ notification_sent_at: new Date().toISOString() }).eq("id", gift.id).is("notification_sent_at", null);
    return new Response(JSON.stringify({ sent, attempted: subscriptions.length, expired: expired.length }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (error) {
    console.error(error);
    return new Response(JSON.stringify({ error: (error as Error).message || "Internal error" }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
