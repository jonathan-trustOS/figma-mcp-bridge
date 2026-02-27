# Figma MCP Bridge — Implementation Plan

## Architecture

```
Claude Code ←stdio→ MCP Server ←WebSocket→ Figma Plugin UI ←postMessage→ Figma Plugin Code
```

You talk to Claude Code in the terminal. Claude calls MCP tools. The MCP server
sends commands over WebSocket to a Figma plugin running in your open file. The
plugin executes Figma API calls and returns results.

## Project Structure

```
Figma Plugin/
├── figma-plugin/           # Figma plugin (runs inside Figma)
│   ├── manifest.json       # Plugin config (network access to localhost)
│   ├── code.js             # Plugin sandbox code (Figma API calls)
│   └── ui.html             # Plugin UI (WebSocket client + status display)
│
├── mcp-server/             # MCP bridge server (runs locally)
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts        # Entry point: MCP server (stdio) + WebSocket server
│       ├── bridge.ts       # Request/response routing with unique IDs + timeouts
│       └── tools.ts        # All MCP tool definitions
│
└── PLAN.md
```

## Components

### 1. Figma Plugin (`figma-plugin/`)

**manifest.json** — Registers the plugin with Figma. Key settings:
- `editorType`: `["figma"]`
- `documentAccess`: `"dynamic-page"` (required for new plugins)
- `networkAccess.devAllowedDomains`: `["http://localhost:3055"]` for WebSocket
- `ui`: `"ui.html"`
- `main`: `"code.js"`

**ui.html** — Minimal UI shown in Figma:
- Connects to `ws://localhost:3055` on load
- Displays connection status (connected/disconnected/reconnecting)
- Auto-reconnects with exponential backoff on disconnect
- Relays messages between WebSocket ↔ plugin code via `postMessage`

**code.js** — Plugin sandbox code:
- Opens UI via `figma.showUI(__html__, { width: 300, height: 200 })`
- **Never calls `figma.closePlugin()`** — must stay running to keep the bridge alive
- Receives commands from UI via `figma.ui.onmessage`
- Executes Figma API calls (create nodes, set fills, read tree, etc.)
- **Loads fonts before any text operations** via `figma.loadFontAsync()`
- Sends results back to UI via `figma.ui.postMessage()`
- Handles all Figma API operations as a command dispatcher

### 2. MCP Server (`mcp-server/`)

**index.ts** — Sets up:
- MCP server on stdio (so Claude Code can connect)
- WebSocket server on port 3055 (so the Figma plugin can connect)
- **All logging goes to stderr** (stdout is reserved for MCP protocol)
- Registers all tools

**bridge.ts** — Request/response routing:
- Each tool call gets a unique request ID (via `crypto.randomUUID()`, no extra deps)
- Sends `{ id, command, params }` to plugin via WebSocket
- Returns a Promise that resolves when the matching `{ id, result }` comes back
- 30-second timeout per request
- Returns clear error if plugin is not connected

**tools.ts** — MCP tool definitions:

#### Read Tools
| Tool | Description |
|------|-------------|
| `figma_get_page_info` | Current page name, ID, and child count |
| `figma_get_selection` | Selected nodes with type, name, position, size |
| `figma_get_node_tree` | Node tree of current page (or subtree by node ID), with depth limit |
| `figma_get_node` | Full details of a specific node by ID |

#### Create Tools
All create tools accept an optional `parentId` to insert into a specific frame
(defaults to current page root).

| Tool | Description |
|------|-------------|
| `figma_create_frame` | Create a frame with name, position, size, optional fill |
| `figma_create_rectangle` | Create a rectangle with position, size, fill, corner radius |
| `figma_create_ellipse` | Create an ellipse with position, size, fill |
| `figma_create_text` | Create a text node with content, font, size, color. Loads font automatically. |
| `figma_create_line` | Create a line with start/end points, stroke |

#### Modify Tools
| Tool | Description |
|------|-------------|
| `figma_set_properties` | Set x, y, width, height, rotation, opacity, name on a node |
| `figma_set_fill` | Set solid fill color (hex) on a node |
| `figma_set_stroke` | Set stroke color, weight, alignment on a node |
| `figma_set_corner_radius` | Set corner radius on a node |
| `figma_set_text` | Change text content and/or font properties. Loads font automatically. |
| `figma_set_auto_layout` | Configure auto layout (direction, spacing, padding, sizing) |
| `figma_set_effects` | Add drop shadow, inner shadow, or blur |

#### Organize Tools
| Tool | Description |
|------|-------------|
| `figma_append_child` | Move a node into a parent frame/group |
| `figma_delete_node` | Delete a node by ID |
| `figma_group_nodes` | Group multiple nodes together |
| `figma_set_selection` | Set the active selection |
| `figma_zoom_to` | Scroll and zoom viewport to a specific node |

## Message Protocol

Every message between MCP server and Figma plugin follows this format:

```json
// Request (MCP → Plugin)
{
  "id": "req_abc123",
  "command": "CREATE_FRAME",
  "params": {
    "name": "Header",
    "x": 0, "y": 0,
    "width": 1440, "height": 80,
    "fill": "#1E1E1E"
  }
}

// Response (Plugin → MCP)
{
  "id": "req_abc123",
  "result": {
    "nodeId": "42:17",
    "type": "FRAME",
    "name": "Header"
  }
}

// Error response
{
  "id": "req_abc123",
  "error": "Node not found: 99:1"
}
```

## Implementation Steps

### Step 1: MCP Server scaffold
- Initialize Node.js project with TypeScript
- Install `@modelcontextprotocol/sdk`, `ws` (and their type packages)
- Set up `index.ts` with MCP stdio transport + WebSocket server on port 3055
- Implement `bridge.ts` request/response routing

### Step 2: Figma Plugin
- Create `manifest.json` with localhost network access
- Build `ui.html` with WebSocket client, auto-reconnect, status display
- Build `code.js` command dispatcher handling all Figma API operations

### Step 3: MCP Tools — Read operations
- Implement `figma_get_page_info`, `figma_get_selection`, `figma_get_node_tree`, `figma_get_node`
- Test by reading canvas state

### Step 4: MCP Tools — Create operations
- Implement `figma_create_frame`, `figma_create_rectangle`, `figma_create_ellipse`, `figma_create_text`, `figma_create_line`
- Test by creating shapes from Claude Code

### Step 5: MCP Tools — Modify operations
- Implement property setters (fill, stroke, text, auto layout, effects, corner radius)
- Test by modifying existing nodes

### Step 6: MCP Tools — Organize operations
- Implement `figma_append_child`, `figma_delete_node`, `figma_group_nodes`, `figma_set_selection`

### Step 7: Claude Code MCP configuration
- Add the server to `.claude/mcp.json` so Claude Code auto-starts it
- Test end-to-end: ask Claude to design something and watch it appear in Figma

## Key Implementation Details

- **Font loading**: Text operations must call `figma.loadFontAsync({ family, style })`
  before setting characters. The plugin code handles this transparently — defaults
  to Inter Regular if no font specified.
- **Plugin stays alive**: The plugin never calls `figma.closePlugin()`. It stays
  running as long as the user keeps it open, maintaining the WebSocket bridge.
- **Fills are read-only arrays**: Figma node properties like `fills`, `strokes`,
  and `effects` are read-only. Must assign a new array (not mutate in place).
- **Colors are 0-1 range**: Figma uses `{ r, g, b }` with values 0–1, not 0–255.
  The plugin code converts hex strings to Figma's format.
- **stderr for logs**: The MCP server logs connection status and errors to stderr
  only, since stdout is the MCP protocol channel.

## MVP Scope & Future Additions

**In scope (MVP):** All tools listed above — enough to create full page layouts
with frames, shapes, text, auto layout, colors, and effects.

**Future additions (not in this build):**
- Image placement (requires image bytes or URL fetching)
- Gradient fills (MVP supports solid fills only)
- Component instances and variants
- Styles and variables
- Boolean operations (union, subtract, intersect)
- Vector/path editing
- Export to PNG/SVG
- Multi-page support

## Setup & Usage (after implementation)

1. **Install the Figma plugin**: In Figma → Plugins → Development → Import plugin from manifest → select `figma-plugin/manifest.json`
2. **Start the MCP server**: Configured in Claude Code's MCP settings, starts automatically
3. **Run the plugin**: In your Figma file, run the plugin from the Plugins menu
4. **Talk to Claude**: Ask Claude Code to create designs and watch them appear in Figma
