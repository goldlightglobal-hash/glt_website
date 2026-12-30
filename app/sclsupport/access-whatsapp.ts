export function whatsappAccessNotifier() {
  const token = process.env.GLTCHIP_WHATSAPP_TOKEN;
  const senderId = process.env.GLTCHIP_WHATSAPP_PHONE_NUMBER_ID;
  const recipient = process.env.GLTCHIP_WHATSAPP_TO?.replace(/^\+/, "");
  const template = process.env.GLTCHIP_WHATSAPP_TEMPLATE || "gltchip_access_request";
  const language = process.env.GLTCHIP_WHATSAPP_TEMPLATE_LANGUAGE || "en";
  const version = process.env.GLTCHIP_WHATSAPP_GRAPH_VERSION || "v25.0";

  if (!token || !senderId || !recipient) return null;
  return async (name: string, phone: string, code: string) => {
    if (!/^\d+$/.test(senderId) || !/^[1-9]\d{7,14}$/.test(recipient) || !/^v\d+\.\d+$/.test(version)) {
      throw new Error("Invalid GLTchip WhatsApp configuration");
    }

    const response = await fetch(`https://graph.facebook.com/${version}/${senderId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipient,
        type: "template",
        template: {
          name: template,
          language: { code: language },
          components: [{
            type: "body",
            parameters: [name, phone, code].map((text) => ({ type: "text", text })),
          }],
        },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("WhatsApp rejected the access notification");
  };
}
