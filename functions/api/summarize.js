export const onRequestOptions = async () => {
    return new Response(null, {
        headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        },
    });
};

export async function onRequestPost({ request, env }) {
    const corsHeaders = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
    };

    try {
        const { transcript } = await request.json();

        if (!transcript) {
            return new Response(JSON.stringify({ error: 'Missing transcript' }), {
                status: 400,
                headers: {
                    'Content-Type': 'application/json',
                    ...corsHeaders
                }
            });
        }

        // Use Cloudflare Workers AI
        // Ensure 'AI' binding is set in Cloudflare Dashboard
        if (!env.AI) {
            throw new Error('AI binding not found. Please bind Workers AI to "AI" in Cloudflare Dashboard.');
        }

        const messages = [
            {
                role: "system",
                content: "You are a helpful meeting assistant. Summarize the following meeting transcript into a concise summary and a list of actionable To-Do items. Return ONLY valid JSON in this format: { \"summary\": \"...\", \"todos\": [\"...\", \"...\"] }. Do not output any markdown formatting or explanation, just the JSON."
            },
            {
                role: "user",
                content: transcript
            }
        ];

        const response = await env.AI.run('@cf/meta/llama-3-8b-instruct', {
            messages,
        });

        // The model returns an object, usually { response: "string" }
        // We need to parse the inner string to get our JSON
        let content = response.response || "";

        // Attempt to extract JSON if there's extra text
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            content = jsonMatch[0];
        }

        return new Response(content, {
            headers: {
                'Content-Type': 'application/json',
                ...corsHeaders
            }
        });

    } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), {
            status: 500,
            headers: {
                'Content-Type': 'application/json',
                ...corsHeaders
            }
        });
    }
}
