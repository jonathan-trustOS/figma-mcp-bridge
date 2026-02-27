import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { FigmaBridge } from "./bridge.js";
import { registerReadTools } from "./tools/read.js";
import { registerCreateTools } from "./tools/create.js";
import { registerModifyTools } from "./tools/modify.js";
import { registerOrganizeTools } from "./tools/organize.js";

const WEBSOCKET_PORT = 3055;

// Create the MCP server
const server = new McpServer({
  name: "figma-mcp-bridge",
  version: "1.0.0",
});

// Create the WebSocket bridge to Figma
const bridge = new FigmaBridge(WEBSOCKET_PORT);

// Register all tools
registerReadTools(server, bridge);
registerCreateTools(server, bridge);
registerModifyTools(server, bridge);
registerOrganizeTools(server, bridge);

// Connect MCP server via stdio
const transport = new StdioServerTransport();
await server.connect(transport);

console.error("[mcp] Figma MCP Bridge server running");
console.error(`[mcp] WebSocket server on port ${WEBSOCKET_PORT}`);
console.error("[mcp] Waiting for Figma plugin to connect...");

// Graceful shutdown
process.on("SIGINT", () => {
  console.error("[mcp] Shutting down...");
  bridge.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.error("[mcp] Shutting down...");
  bridge.close();
  process.exit(0);
});
