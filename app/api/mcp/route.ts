import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { loadMemberAccess } from "@/lib/member-access";
import { callTool, describeTool, toolsFor } from "@/lib/mcp/tools";
import { mcpEnabled, verifyToken } from "@/lib/mcp/tokens";

export const dynamic = "force-dynamic";

/**
 * Servidor MCP (Streamable HTTP, sem estado) do site da PST.
 * Autenticação: `Authorization: Bearer pst_mcp_…` (token pessoal gerado em Definições).
 * Implementa initialize, ping, tools/list e tools/call (JSON-RPC 2.0).
 */
const PROTOCOL = "2025-06-18";
const rpc = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result });
const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });

export async function GET() {
  return new NextResponse("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const unauthorized = () => new NextResponse(JSON.stringify(rpcError(null, -32001, "Token em falta ou inválido.")), { status: 401, headers: { "content-type": "application/json", "WWW-Authenticate": "Bearer" } });
  if (!token || !(await mcpEnabled())) return unauthorized();
  const who = await verifyToken(token);
  if (!who) return unauthorized();
  await loadMemberAccess(); // o role Membro segue o que o Superadmin definiu em Acesso dos membros
  const rl = await rateLimit(`mcp:${who.tokenId}`, 300, 3600_000);
  if (!rl.ok) return NextResponse.json(rpcError(null, -32002, "Demasiados pedidos."), { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });

  let body: { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(rpcError(null, -32700, "JSON inválido."), { status: 400 });
  }
  if (Array.isArray(body) || typeof body?.method !== "string") return NextResponse.json(rpcError(null, -32600, "Pedido inválido."), { status: 400 });

  const { id, method, params } = body;
  if (id === undefined) return new NextResponse(null, { status: 202 }); // notificações (ex.: notifications/initialized)

  switch (method) {
    case "initialize":
      return NextResponse.json(
        rpc(id, {
          protocolVersion: PROTOCOL,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "porto-space-team", version: "1.0.0" },
          instructions: "Ferramentas do site da Porto Space Team (inventário, candidaturas, competições). Só tens as permissões da pessoa dona do token.",
        }),
      );
    case "ping":
      return NextResponse.json(rpc(id, {}));
    case "tools/list":
      return NextResponse.json(rpc(id, { tools: toolsFor(who.role).map(describeTool) }));
    case "tools/call": {
      const name = String(params?.name ?? "");
      console.log("[mcp] call", name, who.tokenId);
      return NextResponse.json(rpc(id, await callTool(who, name, params?.arguments)));
    }
    default:
      return NextResponse.json(rpcError(id, -32601, "Método não suportado."));
  }
}
