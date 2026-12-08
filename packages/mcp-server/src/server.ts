import { createServer } from "node:http";
import { getStore, withWorkspace } from "@agepay/core";

const PORT = Number(process.env.AGEPAY_MCP_PORT ?? 3847);

function json(res: import("node:http").ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body, null, 2));
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

  if (req.method === "GET" && url.pathname === "/health") {
    return json(res, 200, { ok: true, service: "agepay-mcp" });
  }

  if (req.method === "GET" && url.pathname === "/mcp/tools") {
    return json(res, 200, {
      name: "agepay-agent-registry",
      version: "0.1.0",
      tools: [
        {
          name: "lookup_agent",
          description: "Resolve an AgePay agent identity and Concordium verification status.",
          inputSchema: {
            type: "object",
            properties: { agentId: { type: "string" } },
            required: ["agentId"],
          },
        },
        {
          name: "verify_agent_badge",
          description: "Check whether an agent carries a Verified by Concordium badge.",
          inputSchema: {
            type: "object",
            properties: { agentId: { type: "string" } },
            required: ["agentId"],
          },
        },
      ],
    });
  }

  if (req.method === "POST" && url.pathname === "/mcp/tools/lookup_agent") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      void withWorkspace(() => {
        const store = getStore();
        const parsed = JSON.parse(body || "{}") as { agentId?: string };
        const agent = parsed.agentId ? store.agents.get(parsed.agentId) : undefined;
        if (!agent) {
          json(res, 404, { error: "Agent not found" });
          return;
        }
        json(res, 200, {
          agent: {
            id: agent.id,
            name: agent.name,
            status: agent.status,
            verifiedByConcordium: agent.verifiedByConcordium,
            registryRef: agent.registryRef,
            walletAddress: agent.walletAddress,
          },
        });
      }).catch(() => {
        json(res, 400, { error: "Invalid JSON body" });
      });
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/mcp/tools/verify_agent_badge") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      void withWorkspace(() => {
        const store = getStore();
        const parsed = JSON.parse(body || "{}") as { agentId?: string };
        const agent = parsed.agentId ? store.agents.get(parsed.agentId) : undefined;
        if (!agent) {
          json(res, 404, { error: "Agent not found" });
          return;
        }
        json(res, 200, {
          agentId: agent.id,
          verifiedByConcordium: agent.verifiedByConcordium,
          badge: agent.verifiedByConcordium ? "Verified by Concordium" : "unverified",
        });
      }).catch(() => {
        json(res, 400, { error: "Invalid JSON body" });
      });
    });
    return;
  }

  json(res, 404, { error: "Not found" });
});

server.listen(PORT, () => {
  console.log(`AgePay MCP registry listening on http://localhost:${PORT}`);
});