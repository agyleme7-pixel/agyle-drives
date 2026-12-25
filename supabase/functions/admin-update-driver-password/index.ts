import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://agyle-drives-agmea.vercel.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return respond({ error: "Unauthorized" }, 401);
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (!supabaseUrl || !secretKeysRaw) return respond({ error: "Server configuration missing" }, 500);
    const secretKey = JSON.parse(secretKeysRaw).default;
    if (!secretKey) return respond({ error: "Supabase secret key missing" }, 500);
    const adminClient = createClient(supabaseUrl, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const token = authHeader.slice("Bearer ".length);
    const { data: callerData, error: callerError } = await adminClient.auth.getUser(token);
    if (callerError || !callerData.user || callerData.user.app_metadata?.role !== "admin") {
      return respond({ error: "Only an admin can change driver passwords" }, 403);
    }
    const body = await req.json();
    const driverId = String(body.driver_id ?? "").trim();
    const password = String(body.password ?? "");
    if (!driverId) return respond({ error: "Driver record is required" }, 400);
    if (password.length < 12 || password.length > 128) {
      return respond({ error: "Password must be between 12 and 128 characters" }, 400);
    }
    const { data: driver, error: driverError } = await adminClient
      .from("drivers").select("id, user_id, full_name").eq("id", driverId).maybeSingle();
    if (driverError || !driver) return respond({ error: "Driver record not found" }, 404);
    if (!driver.user_id) return respond({ error: "This driver has no login account yet" }, 400);
    const { error: updateError } = await adminClient.auth.admin.updateUserById(driver.user_id, { password });
    if (updateError) return respond({ error: updateError.message }, 400);
    return respond({ success: true, driver: { id: driver.id, full_name: driver.full_name } });
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : "Unexpected server error" }, 500);
  }
});
