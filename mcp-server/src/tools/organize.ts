import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FigmaBridge } from "../bridge.js";

export function registerOrganizeTools(server: McpServer, bridge: FigmaBridge): void {
  // ─── figma_append_child ───
  server.tool(
    "figma_append_child",
    "Move a node into a parent frame or group",
    {
      nodeId: z.string().describe("The node ID to move"),
      parentId: z.string().describe("The parent node ID to move into"),
    },
    async (params) => {
      const result = await bridge.sendCommand("APPEND_CHILD", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_delete_node ───
  server.tool(
    "figma_delete_node",
    "Delete a node from the Figma canvas",
    {
      nodeId: z.string().describe("The node ID to delete"),
    },
    async (params) => {
      const result = await bridge.sendCommand("DELETE_NODE", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_group_nodes ───
  server.tool(
    "figma_group_nodes",
    "Group multiple nodes together into a group",
    {
      nodeIds: z.array(z.string()).min(1).describe("Array of node IDs to group together"),
    },
    async (params) => {
      const result = await bridge.sendCommand("GROUP_NODES", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_set_selection ───
  server.tool(
    "figma_set_selection",
    "Set the active selection in Figma to the specified nodes",
    {
      nodeIds: z.array(z.string()).describe("Array of node IDs to select. Use empty array to deselect all."),
    },
    async (params) => {
      const result = await bridge.sendCommand("SET_SELECTION", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_zoom_to ───
  server.tool(
    "figma_zoom_to",
    "Scroll and zoom the viewport to fit the specified nodes in view",
    {
      nodeIds: z.array(z.string()).min(1).describe("Array of node IDs to zoom to"),
    },
    async (params) => {
      const result = await bridge.sendCommand("ZOOM_TO", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );
}
