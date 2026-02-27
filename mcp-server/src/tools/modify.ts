import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FigmaBridge } from "../bridge.js";

export function registerModifyTools(server: McpServer, bridge: FigmaBridge): void {
  // ─── figma_set_properties ───
  server.tool(
    "figma_set_properties",
    "Set general properties on a node: position, size, rotation, opacity, name, visibility",
    {
      nodeId: z.string().describe("The node ID to modify"),
      x: z.number().optional().describe("X position"),
      y: z.number().optional().describe("Y position"),
      width: z.number().positive().optional().describe("Width in pixels"),
      height: z.number().positive().optional().describe("Height in pixels"),
      rotation: z.number().optional().describe("Rotation in degrees"),
      opacity: z.number().min(0).max(1).optional().describe("Opacity from 0 (transparent) to 1 (opaque)"),
      name: z.string().optional().describe("Node name"),
      visible: z.boolean().optional().describe("Whether the node is visible"),
    },
    async (params) => {
      const result = await bridge.sendCommand("SET_PROPERTIES", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_set_fill ───
  server.tool(
    "figma_set_fill",
    "Set the fill color on a node",
    {
      nodeId: z.string().describe("The node ID to modify"),
      hex: z.string().describe("Fill color as hex (e.g. '#FF5733')"),
      opacity: z.number().min(0).max(1).optional().describe("Fill opacity. Default: 1"),
    },
    async (params) => {
      const result = await bridge.sendCommand("SET_FILL", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_set_stroke ───
  server.tool(
    "figma_set_stroke",
    "Set the stroke (border) on a node",
    {
      nodeId: z.string().describe("The node ID to modify"),
      hex: z.string().describe("Stroke color as hex (e.g. '#000000')"),
      weight: z.number().positive().optional().describe("Stroke weight in pixels. Default: 1"),
      alignment: z.enum(["CENTER", "INSIDE", "OUTSIDE"]).optional().describe("Stroke alignment. Default: 'CENTER'"),
      opacity: z.number().min(0).max(1).optional().describe("Stroke opacity. Default: 1"),
    },
    async (params) => {
      const result = await bridge.sendCommand("SET_STROKE", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_set_corner_radius ───
  server.tool(
    "figma_set_corner_radius",
    "Set corner radius on a node. Use 'radius' for uniform corners, or individual corner values.",
    {
      nodeId: z.string().describe("The node ID to modify"),
      radius: z.number().min(0).optional().describe("Uniform corner radius for all corners"),
      topLeft: z.number().min(0).optional().describe("Top-left corner radius"),
      topRight: z.number().min(0).optional().describe("Top-right corner radius"),
      bottomRight: z.number().min(0).optional().describe("Bottom-right corner radius"),
      bottomLeft: z.number().min(0).optional().describe("Bottom-left corner radius"),
    },
    async (params) => {
      const result = await bridge.sendCommand("SET_CORNER_RADIUS", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_set_text ───
  server.tool(
    "figma_set_text",
    "Change text content and/or text style on an existing text node. Automatically loads the required font.",
    {
      nodeId: z.string().describe("The text node ID to modify"),
      content: z.string().optional().describe("New text content"),
      fontSize: z.number().positive().optional().describe("Font size in pixels"),
      fontFamily: z.string().optional().describe("Font family (e.g. 'Inter', 'Roboto')"),
      fontWeight: z.string().optional().describe("Font weight/style (e.g. 'Bold', 'Regular', 'Medium')"),
      fill: z.string().optional().describe("Text color as hex"),
      textAlign: z.enum(["LEFT", "CENTER", "RIGHT"]).optional().describe("Horizontal text alignment"),
    },
    async (params) => {
      const result = await bridge.sendCommand("SET_TEXT", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_set_auto_layout ───
  server.tool(
    "figma_set_auto_layout",
    "Configure auto layout on a frame. Auto layout automatically arranges child elements.",
    {
      nodeId: z.string().describe("The frame node ID to modify"),
      direction: z.enum(["HORIZONTAL", "VERTICAL"]).describe("Layout direction"),
      spacing: z.number().min(0).optional().describe("Spacing between items in pixels"),
      paddingTop: z.number().min(0).optional().describe("Top padding"),
      paddingRight: z.number().min(0).optional().describe("Right padding"),
      paddingBottom: z.number().min(0).optional().describe("Bottom padding"),
      paddingLeft: z.number().min(0).optional().describe("Left padding"),
      primaryAxisSizing: z.enum(["FIXED", "AUTO"]).optional().describe("Primary axis sizing. 'AUTO' = hug content, 'FIXED' = fixed size"),
      counterAxisSizing: z.enum(["FIXED", "AUTO"]).optional().describe("Counter axis sizing. 'AUTO' = hug content, 'FIXED' = fixed size"),
    },
    async (params) => {
      const result = await bridge.sendCommand("SET_AUTO_LAYOUT", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  // ─── figma_set_effects ───
  server.tool(
    "figma_set_effects",
    "Set effects (shadows, blur) on a node. Replaces all existing effects.",
    {
      nodeId: z.string().describe("The node ID to modify"),
      effects: z.array(z.object({
        type: z.enum(["DROP_SHADOW", "INNER_SHADOW", "LAYER_BLUR", "BACKGROUND_BLUR"]).describe("Effect type"),
        color: z.string().optional().describe("Effect color as hex (for shadows). Default: '#00000040'"),
        offsetX: z.number().optional().describe("Horizontal offset (for shadows). Default: 0"),
        offsetY: z.number().optional().describe("Vertical offset (for shadows). Default: 4"),
        blur: z.number().min(0).optional().describe("Blur radius. Default: 4"),
        spread: z.number().optional().describe("Spread radius (for shadows). Default: 0"),
      })).describe("Array of effects to apply"),
    },
    async (params) => {
      const result = await bridge.sendCommand("SET_EFFECTS", params);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );
}
