import { createFileRoute } from "@tanstack/react-router";
import { runOracleQuery } from "@/lib/oracle-engine/index.server";

export const Route = createFileRoute("/api/chat")({
  server: { handlers: { POST: async ({ request }) => {
    try {
      const body: unknown = await request.json();
      const messages = body && typeof body === "object" && "messages" in body && Array.isArray(body.messages) ? body.messages : [];
      const last = messages.slice(-32).reverse().find((m) => m && m.role === "user");
      const query = typeof last?.content === "string" ? last.content : Array.isArray(last?.parts) ? last.parts.filter((p: any) => p?.type === "text" && typeof p.text === "string").map((p: any) => p.text).join(" ") : "";
      return Response.json(await runOracleQuery(query.trim()));
    } catch {
      return Response.json({ text: "Please send a valid Oracle command.", ui_action: null, ui_actions: [], engine: "deterministic" }, { status: 400 });
    }
  } } },
});
