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
      return respond({ error: "Only an existing admin can create driver accounts" }, 403);
    }
    const body = await req.json();
    const full_name = String(body.full_name ?? "").normalize("NFKC").trim().replace(/\s+/g, " ");
    const employee_code = String(body.employee_code ?? "").trim();
    const phone = String(body.phone ?? "").trim() || null;
    const license_number = String(body.license_number ?? "").trim() || null;
    const license_expiry = String(body.license_expiry ?? "").trim() || null;
    const password = String(body.password ?? "");
    if (!full_name || full_name.length > 120 || !employee_code || employee_code.length > 40) {
      return respond({ error: "A valid driver name and employee code are required" }, 400);
    }
    if (password.length < 12 || password.length > 128) {
      return respond({ error: "Password must be between 12 and 128 characters" }, 400);
    }
    if (license_expiry && !/^\d{4}-\d{2}-\d{2}$/.test(license_expiry)) {
      return respond({ error: "Invalid licence expiry date" }, 400);
    }
    const normalizedName = full_name.toLowerCase();
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalizedName));
    const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const internalEmail = "driver-" + hash + "@drivers.agyleme.com";
    const { data: userData, error: userError } = await adminClient.auth.admin.createUser({
      email: internalEmail, password, email_confirm: true,
      app_metadata: { role: "driver" }, user_metadata: { full_name, employee_code },
    });
    if (userError) return respond({ error: userError.message }, 400);
    const { data: driver, error: driverError } = await adminClient.from("drivers").insert({
      user_id: userData.user.id, full_name, employee_code, phone,
      license_number, license_expiry: license_expiry || null,
    }).select("id, full_name, employee_code, phone, license_number, license_expiry").single();
    if (driverError) {
      await adminClient.auth.admin.deleteUser(userData.user.id);
      return respond({ error: driverError.code === "23505" ? "This driver name or employee code is already registered" : driverError.message }, 400);
    }
    return respond({ success: true, driver, account: { id: userData.user.id, role: "driver" } });
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : "Unexpected server error" }, 500);
  }
});