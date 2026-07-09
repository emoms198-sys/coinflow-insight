import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const token = authHeader.replace("Bearer ", "");
    const { data: authData, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !authData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = authData.user.id;

    const { word } = await req.json();
    if (!word || typeof word !== "string") {
      return new Response(JSON.stringify({ error: "word is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const bucketName = "audio";
    const safe = word.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 60);
    const objectPath = `${userId}/${safe}.mp3`;

    // Return cached signed URL if it exists
    const { data: existingSigned } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(objectPath, 3600);
    if (existingSigned?.signedUrl) {
      // verify it actually exists by attempting a HEAD via list
      const { data: list } = await supabase.storage
        .from(bucketName)
        .list(userId, { search: `${safe}.mp3` });
      if (list && list.some((f) => f.name === `${safe}.mp3`)) {
        return new Response(JSON.stringify({ url: existingSigned.signedUrl, cached: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(word)}&tl=en&client=tw-ob`;
    const audioResponse = await fetch(ttsUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });
    if (!audioResponse.ok) throw new Error(`TTS fetch failed: ${audioResponse.status}`);
    const audioBuffer = await audioResponse.arrayBuffer();

    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(objectPath, audioBuffer, { contentType: "audio/mpeg", upsert: true });
    if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

    const { data: signed } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(objectPath, 3600);

    return new Response(JSON.stringify({ url: signed?.signedUrl, cached: false }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("TTS error:", error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
