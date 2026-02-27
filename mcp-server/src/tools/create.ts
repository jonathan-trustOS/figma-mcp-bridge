import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FigmaBridge } from "../bridge.js";

export function registerCreateTools(server: McpServer, bridge: FigmaBridge): void {
  // ─── figma_create_frame ───
  server.tool(
    "figma_create_frame",
    "Create a frame (container) in Figma. Frames are the primary layout building block.",
    {
      x: z.number().describe("X position"),
      y: z.number().describe("Y position"),
      width: z.number().positive().describe("Width in pixels"),
      height: z.number().positive().describe("Height in pixels"),
      name: z.string().optional().describe("Frame name"),
      fill: z.string().optional().describe("Fill color as hex (e.g. '#FFFFFF')"),
      parentId: z.string().optional().describe("Parent node ID. Defaults to page root."),
    },
    async (params) => {
      const result = await bridge.sendCommand("CREATE_FRAME", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_create_rectangle ───
  server.tool(
    "figma_create_rectangle",
    "Create a rectangle in Figma",
    {
      x: z.number().describe("X position"),
      y: z.number().describe("Y position"),
      width: z.number().positive().describe("Width in pixels"),
      height: z.number().positive().describe("Height in pixels"),
      name: z.string().optional().describe("Node name"),
      fill: z.string().optional().describe("Fill color as hex (e.g. '#FF5733')"),
      cornerRadius: z.number().min(0).optional().describe("Corner radius in pixels"),
      parentId: z.string().optional().describe("Parent node ID. Defaults to page root."),
    },
    async (params) => {
      const result = await bridge.sendCommand("CREATE_RECTANGLE", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_create_ellipse ───
  server.tool(
    "figma_create_ellipse",
    "Create an ellipse (circle/oval) in Figma",
    {
      x: z.number().describe("X position"),
      y: z.number().describe("Y position"),
      width: z.number().positive().describe("Width in pixels"),
      height: z.number().positive().describe("Height in pixels"),
      name: z.string().optional().describe("Node name"),
      fill: z.string().optional().describe("Fill color as hex (e.g. '#3498DB')"),
      parentId: z.string().optional().describe("Parent node ID. Defaults to page root."),
    },
    async (params) => {
      const result = await bridge.sendCommand("CREATE_ELLIPSE", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_create_text ───
  server.tool(
    "figma_create_text",
    "Create a text node in Figma. Automatically loads the specified font.",
    {
      x: z.number().describe("X position"),
      y: z.number().describe("Y position"),
      content: z.string().describe("The text content"),
      fontSize: z.number().positive().optional().describe("Font size in pixels. Default: 16"),
      fontFamily: z.string().optional().describe("Font family name. Default: 'Inter'"),
      fontWeight: z.string().optional().describe("Font weight/style. Default: 'Regular'. Examples: 'Bold', 'Medium', 'Light'"),
      fill: z.string().optional().describe("Text color as hex. Default: '#000000'"),
      name: z.string().optional().describe("Node name"),
      parentId: z.string().optional().describe("Parent node ID. Defaults to page root."),
    },
    async (params) => {
      const result = await bridge.sendCommand("CREATE_TEXT", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_create_line ───
  server.tool(
    "figma_create_line",
    "Create a line in Figma between two points",
    {
      x1: z.number().describe("Start X position"),
      y1: z.number().describe("Start Y position"),
      x2: z.number().describe("End X position"),
      y2: z.number().describe("End Y position"),
      stroke: z.string().optional().describe("Stroke color as hex. Default: '#000000'"),
      strokeWeight: z.number().positive().optional().describe("Stroke weight in pixels. Default: 1"),
      name: z.string().optional().describe("Node name"),
      parentId: z.string().optional().describe("Parent node ID. Defaults to page root."),
    },
    async (params) => {
      const result = await bridge.sendCommand("CREATE_LINE", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_clone_node ───
  server.tool(
    "figma_clone_node",
    "Clone (duplicate) an existing node. The clone is placed near the original with an optional offset.",
    {
      nodeId: z.string().describe("The node ID to clone"),
      offsetX: z.number().optional().describe("Horizontal offset from original. Default: 20"),
      offsetY: z.number().optional().describe("Vertical offset from original. Default: 20"),
    },
    async (params) => {
      const result = await bridge.sendCommand("CLONE_NODE", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );
}
