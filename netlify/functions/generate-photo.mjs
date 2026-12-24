const MODEL = "gemini-3.1-flash-image";
const PROMPT = `Edite a fotografia enviada e transforme-a em um retrato natalino fotorrealista, com acabamento de fotografia publicitária profissional.

PRESERVAÇÃO DA PESSOA: mantenha a identidade da pessoa fotografada. Preserve com máxima fidelidade o rosto, formato facial, olhos, nariz, boca, tom e textura de pele, idade aparente, cabelo, óculos, expressão e características individuais. Não embeleze, não rejuvenesça, não afine o rosto e não altere a aparência. A pessoa deve continuar claramente reconhecível.

TRANSFORMAÇÃO: coloque um chapéu tradicional de Papai Noel vermelho, de tecido aveludado, com barra de pelo branco e pompom, naturalmente ajustado à cabeça. Substitua integralmente o ambiente original por uma sala de Natal elegante e acolhedora, com árvore iluminada, lareira acesa, presentes e decoração sofisticada. Iluminação quente e cinematográfica, sombras coerentes, profundidade de campo natural e textura fotográfica realista.

COMPOSIÇÃO: retrato vertical 9:16, pessoa centralizada, enquadramento da cintura para cima, cabeça inteira e chapéu sem cortes, com espaço visual acima da cabeça. Preserve a roupa original sempre que possível. Não inclua textos, logotipos, molduras ou marcas d'água.

O resultado deve parecer uma fotografia real feita em um estúdio profissional, não uma ilustração nem uma colagem.`;

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Método não permitido." }, { status: 405 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "A chave GEMINI_API_KEY ainda não foi configurada nas variáveis de ambiente do Netlify." },
      { status: 500 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Não foi possível ler a fotografia enviada." }, { status: 400 });
  }

  const { imageBase64, mimeType = "image/jpeg" } = body || {};
  if (typeof imageBase64 !== "string" || imageBase64.length < 100) {
    return Response.json({ error: "A fotografia não foi recebida corretamente." }, { status: 400 });
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    return Response.json({ error: "Formato de imagem não suportado." }, { status: 415 });
  }
  // Keep requests bounded to avoid oversized uploads.
  if (imageBase64.length > 10_000_000) {
    return Response.json({ error: "A fotografia ficou muito grande. Tente novamente." }, { status: 413 });
  }

  try {
    const apiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        model: MODEL,
        input: [
          { type: "image", mime_type: mimeType, data: imageBase64 },
          { type: "text", text: PROMPT }
        ],
        response_format: {
          type: "image",
          mime_type: "image/jpeg",
          aspect_ratio: "9:16",
          image_size: "1K"
        }
      })
    });

    const result = await apiResponse.json().catch(() => ({}));
    if (!apiResponse.ok) {
      console.error("Gemini API error:", apiResponse.status, result?.error?.message || "unknown");
      const apiMessage = result?.error?.message || "O serviço de IA recusou a solicitação.";
      const status = apiResponse.status === 429 ? 429 : (apiResponse.status === 401 || apiResponse.status === 403 ? 502 : 502);
      return Response.json({
        error: apiResponse.status === 429
          ? "Limite de uso do Gemini atingido. Aguarde um pouco e tente novamente."
          : `Falha na API Gemini: ${apiMessage}`
      }, { status });
    }

    let image = result?.output_image;
    if (!image?.data && Array.isArray(result?.steps)) {
      for (const step of result.steps) {
        if (step?.type === "model_output" && Array.isArray(step.content)) {
          const found = step.content.find(part => part?.type === "image" && part?.data);
          if (found) { image = { data: found.data, mime_type: found.mime_type }; break; }
        }
      }
    }
    if (!image?.data) {
      console.error("Gemini response did not contain output image.");
      return Response.json({ error: "O Gemini respondeu, mas não retornou uma imagem. Tente novamente." }, { status: 502 });
    }

    return Response.json({
      imageBase64: image.data,
      mimeType: image.mime_type || "image/jpeg"
    });
  } catch (error) {
    console.error("Gemini request failed:", error);
    return Response.json({ error: "Não foi possível conectar ao serviço de IA. Verifique a conexão e tente novamente." }, { status: 502 });
  }
};
