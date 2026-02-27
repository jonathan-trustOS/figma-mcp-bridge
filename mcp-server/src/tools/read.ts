import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FigmaBridge } from "../bridge.js";

export function registerReadTools(server: McpServer, bridge: FigmaBridge): void {
  // ─── figma_get_page_info ───
  server.tool(
    "figma_get_page_info",
    "Get the current Figma page name, ID, and child count",
    {},
    async () => {
      const result = await bridge.sendCommand("GET_PAGE_INFO");
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_get_selection ───
  server.tool(
    "figma_get_selection",
    "Get the currently selected nodes in Figma with their type, name, position, and size",
    {},
    async () => {
      const result = await bridge.sendCommand("GET_SELECTION");
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_get_node_tree ───
  server.tool(
    "figma_get_node_tree",
    "Get the node tree of the current page or a specific node. Returns recursive tree of { nodeId, type, name, children[] }",
    {
      nodeId: z.string().optional().describe("Node ID to get tree from. Defaults to current page root."),
      depth: z.number().int().min(1).max(10).optional().describe("Maximum depth to traverse. Default: 3"),
    },
    async ({ nodeId, depth }) => {
      const result = await bridge.sendCommand("GET_NODE_TREE", {
        nodeId: nodeId ?? null,
        depth: depth ?? 3,
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_get_node ───
  server.tool(
    "figma_get_node",
    "Get full details of a specific node by ID: position, size, fills, strokes, effects, text content, auto layout config",
    {
      nodeId: z.string().describe("The Figma node ID (e.g. '42:17')"),
    },
    async ({ nodeId }) => {
      const result = await bridge.sendCommand("GET_NODE", { nodeId });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );
}
