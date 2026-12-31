/**
 * DHAMI AI PHOTO EDITOR — Cloudflare Worker
 * Deploy as a NEW Worker named: dhami-ai-photo-api
 * Add secret: FAL_KEY (fal.ai API key)
 */
const ALLOWED_ORIGIN = "https://dhamidil007-pixel.github.io";
const MODEL_URL = "https://fal.run/fal-ai/flux-2/flash/edit";

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = cors(origin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405, headers });
    }
    if (origin && origin !== ALLOWED_ORIGIN) {
      return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
    }
    if (!env.FAL_KEY) {
      return Response.json({ error: "Photo editor is not configured yet. Add the FAL_KEY secret to this Worker." }, { status: 503, headers });
    }

    try {
      const body = await request.json();
      const prompt = String(body.prompt || "").trim();
      const image = String(body.image_data || "");
      if (!prompt) return Response.json({ error: "Please enter an editing instruction." }, { status: 400, headers });
      if (!image.startsWith("data:image/") || !/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(image)) {
        return Response.json({ error: "Upload a JPG, PNG, or WebP image." }, { status: 400, headers });
      }
      if (image.length > 5_600_000) {
        return Response.json({ error: "Image is too large. Please use an image under 4 MB." }, { status: 413, headers });
      }

      const response = await fetch(MODEL_URL, {
        method: "POST",
        headers: {
          "Authorization": "Key " + env.FAL_KEY,
          "Content-Type": "application/json",
          "X-Fal-Store-IO": "0",
          "X-Fal-Object-Lifecycle-Preference": JSON.stringify({ expiration_duration_seconds: 3600 })
        },
        body: JSON.stringify({
          prompt: prompt + ". Preserve the person's identity and facial features as closely as possible. Keep the same person, face shape, eyes, nose, lips, skin tone and age. Do not replace or redesign the face.",
          image_urls: [image],
          image_size: "auto",
          output_format: "png",
          enable_safety_checker: true
        })
      });

      const data = await response.json();
      if (!response.ok) {
        return Response.json({ error: data.detail || data.error || "Image editing service returned an error.", provider: data }, { status: response.status, headers });
      }
      return Response.json(data, { status: 200, headers });
    } catch (error) {
      return Response.json({ error: "Could not process the image. " + (error?.message || "Please try again.") }, { status: 500, headers });
    }
  }
};
