// Claude MCP Bridge — Figma Plugin Code
// Runs in Figma's sandbox. Receives commands from ui.html via postMessage.

figma.showUI(__html__, { width: 300, height: 140 });

// ─── Helpers ─────────────────────────────────────────────────────────────────

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const bigint = parseInt(h.length === 3
    ? h.split("").map(c => c + c).join("")
    : h, 16);
  return {
    r: ((bigint >> 16) & 255) / 255,
    g: ((bigint >> 8) & 255) / 255,
    b: (bigint & 255) / 255,
  };
}

function hexToRgba(hex, opacity) {
  const rgb = hexToRgb(hex);
  return { ...rgb, a: opacity !== undefined ? opacity : 1 };
}

async function loadFont(family, style) {
  const f = family || "Inter";
  const s = style || "Regular";
  try {
    await figma.loadFontAsync({ family: f, style: s });
  } catch (err) {
    // Fallback to Inter Regular
    console.warn(`Font "${f} ${s}" not found, falling back to Inter Regular`);
    await figma.loadFontAsync({ family: "Inter", style: "Regular" });
    return { family: "Inter", style: "Regular" };
  }
  return { family: f, style: s };
}

function serializeNode(node, depth) {
  const d = depth !== undefined ? depth : 0;
  const base = {
    nodeId: node.id,
    type: node.type,
    name: node.name,
  };

  // Add position/size for scene nodes
  if ("x" in node) {
    base.x = node.x;
    base.y = node.y;
  }
  if ("width" in node) {
    base.width = node.width;
    base.height = node.height;
  }

  // Add children for container types
  if ("children" in node && d > 0) {
    base.children = node.children.map(child => serializeNode(child, d - 1));
  } else if ("children" in node) {
    base.childCount = node.children.length;
  }

  return base;
}

function serializeNodeFull(node) {
  const base = serializeNode(node, 0);

  // Position & size
  if ("x" in node) {
    base.x = node.x;
    base.y = node.y;
  }
  if ("width" in node) {
    base.width = node.width;
    base.height = node.height;
  }
  if ("rotation" in node) base.rotation = node.rotation;
  if ("opacity" in node) base.opacity = node.opacity;
  if ("visible" in node) base.visible = node.visible;

  // Fills
  if ("fills" in node && Array.isArray(node.fills)) {
    base.fills = node.fills.map(f => ({
      type: f.type,
      color: f.color ? {
        r: Math.round(f.color.r * 255),
        g: Math.round(f.color.g * 255),
        b: Math.round(f.color.b * 255),
      } : undefined,
      opacity: f.opacity,
    }));
  }

  // Strokes
  if ("strokes" in node && Array.isArray(node.strokes)) {
    base.strokes = node.strokes.map(s => ({
      type: s.type,
      color: s.color ? {
        r: Math.round(s.color.r * 255),
        g: Math.round(s.color.g * 255),
        b: Math.round(s.color.b * 255),
      } : undefined,
      opacity: s.opacity,
    }));
    if ("strokeWeight" in node) base.strokeWeight = node.strokeWeight;
    if ("strokeAlign" in node) base.strokeAlign = node.strokeAlign;
  }

  // Corner radius
  if ("cornerRadius" in node) {
    if (typeof node.cornerRadius === "number") {
      base.cornerRadius = node.cornerRadius;
    } else {
      base.topLeftRadius = node.topLeftRadius;
      base.topRightRadius = node.topRightRadius;
      base.bottomRightRadius = node.bottomRightRadius;
      base.bottomLeftRadius = node.bottomLeftRadius;
    }
  }

  // Text
  if (node.type === "TEXT") {
    base.characters = node.characters;
    base.fontSize = node.fontSize;
    if (node.fontName && typeof node.fontName === "object") {
      base.fontFamily = node.fontName.family;
      base.fontWeight = node.fontName.style;
    }
    base.textAlignHorizontal = node.textAlignHorizontal;
  }

  // Auto layout
  if ("layoutMode" in node && node.layoutMode !== "NONE") {
    base.autoLayout = {
      direction: node.layoutMode,
      spacing: node.itemSpacing,
      paddingTop: node.paddingTop,
      paddingRight: node.paddingRight,
      paddingBottom: node.paddingBottom,
      paddingLeft: node.paddingLeft,
      primaryAxisSizing: node.primaryAxisSizingMode,
      counterAxisSizing: node.counterAxisSizingMode,
    };
  }

  // Effects
  if ("effects" in node && Array.isArray(node.effects) && node.effects.length > 0) {
    base.effects = node.effects.map(e => ({
      type: e.type,
      visible: e.visible,
      color: e.color ? {
        r: Math.round(e.color.r * 255),
        g: Math.round(e.color.g * 255),
        b: Math.round(e.color.b * 255),
        a: e.color.a,
      } : undefined,
      offset: e.offset,
      radius: e.radius,
      spread: e.spread,
    }));
  }

  // Children info
  if ("children" in node) {
    base.childCount = node.children.length;
    base.childNames = node.children.map(c => ({ nodeId: c.id, type: c.type, name: c.name }));
  }

  return base;
}

async function getNodeById(nodeId) {
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node) throw new Error(`Node not found: ${nodeId}`);
  return node;
}

function getParentOrPage(parentId) {
  if (parentId) {
    return figma.getNodeByIdAsync(parentId).then(node => {
      if (!node) throw new Error(`Parent node not found: ${parentId}`);
      if (!("appendChild" in node)) throw new Error(`Node ${parentId} (${node.type}) cannot contain children`);
      return node;
    });
  }
  return Promise.resolve(figma.currentPage);
}

// ─── Command Handlers ────────────────────────────────────────────────────────

const handlers = {
  // ── Read ──

  async GET_PAGE_INFO() {
    const page = figma.currentPage;
    return {
      name: page.name,
      id: page.id,
      childCount: page.children.length,
    };
  },

  async GET_SELECTION() {
    return figma.currentPage.selection.map(node => ({
      nodeId: node.id,
      type: node.type,
      name: node.name,
      x: "x" in node ? node.x : undefined,
      y: "y" in node ? node.y : undefined,
      width: "width" in node ? node.width : undefined,
      height: "height" in node ? node.height : undefined,
    }));
  },

  async GET_NODE_TREE({ nodeId, depth }) {
    let root;
    if (nodeId) {
      root = await getNodeById(nodeId);
    } else {
      root = figma.currentPage;
    }
    return serializeNode(root, depth || 3);
  },

  async GET_NODE({ nodeId }) {
    const node = await getNodeById(nodeId);
    return serializeNodeFull(node);
  },

  // ── Create ──

  async CREATE_FRAME({ x, y, width, height, name, fill, parentId }) {
    const frame = figma.createFrame();
    frame.x = x;
    frame.y = y;
    frame.resize(width, height);
    if (name) frame.name = name;
    if (fill) {
      frame.fills = [{ type: "SOLID", color: hexToRgb(fill) }];
    }
    const parent = await getParentOrPage(parentId);
    parent.appendChild(frame);
    return { nodeId: frame.id, type: frame.type, name: frame.name };
  },

  async CREATE_RECTANGLE({ x, y, width, height, name, fill, cornerRadius, parentId }) {
    const rect = figma.createRectangle();
    rect.x = x;
    rect.y = y;
    rect.resize(width, height);
    if (name) rect.name = name;
    if (fill) {
      rect.fills = [{ type: "SOLID", color: hexToRgb(fill) }];
    }
    if (cornerRadius !== undefined) {
      rect.cornerRadius = cornerRadius;
    }
    const parent = await getParentOrPage(parentId);
    parent.appendChild(rect);
    return { nodeId: rect.id, type: rect.type, name: rect.name };
  },

  async CREATE_ELLIPSE({ x, y, width, height, name, fill, parentId }) {
    const ellipse = figma.createEllipse();
    ellipse.x = x;
    ellipse.y = y;
    ellipse.resize(width, height);
    if (name) ellipse.name = name;
    if (fill) {
      ellipse.fills = [{ type: "SOLID", color: hexToRgb(fill) }];
    }
    const parent = await getParentOrPage(parentId);
    parent.appendChild(ellipse);
    return { nodeId: ellipse.id, type: ellipse.type, name: ellipse.name };
  },

  async CREATE_TEXT({ x, y, content, fontSize, fontFamily, fontWeight, fill, name, parentId }) {
    const text = figma.createText();
    const font = await loadFont(fontFamily, fontWeight);
    text.fontName = font;
    text.x = x;
    text.y = y;
    text.characters = content;
    text.fontSize = fontSize || 16;
    if (fill) {
      text.fills = [{ type: "SOLID", color: hexToRgb(fill) }];
    }
    if (name) text.name = name;
    const parent = await getParentOrPage(parentId);
    parent.appendChild(text);
    return { nodeId: text.id, type: text.type, name: text.name };
  },

  async CREATE_LINE({ x1, y1, x2, y2, stroke, strokeWeight, name, parentId }) {
    const line = figma.createLine();
    // Lines are created at origin, then positioned and rotated
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);

    line.x = x1;
    line.y = y1;
    line.resize(length, 0);
    line.rotation = -angle;
    line.strokes = [{ type: "SOLID", color: hexToRgb(stroke || "#000000") }];
    line.strokeWeight = strokeWeight || 1;
    if (name) line.name = name;
    const parent = await getParentOrPage(parentId);
    parent.appendChild(line);
    return { nodeId: line.id, type: line.type, name: line.name };
  },

  async CLONE_NODE({ nodeId, offsetX, offsetY }) {
    const node = await getNodeById(nodeId);
    const clone = node.clone();
    if ("x" in clone) clone.x += (offsetX !== undefined ? offsetX : 20);
    if ("y" in clone) clone.y += (offsetY !== undefined ? offsetY : 20);
    return { nodeId: clone.id, type: clone.type, name: clone.name };
  },

  // ── Modify ──

  async SET_PROPERTIES({ nodeId, x, y, width, height, rotation, opacity, name, visible }) {
    const node = await getNodeById(nodeId);
    if (x !== undefined && "x" in node) node.x = x;
    if (y !== undefined && "y" in node) node.y = y;
    if (width !== undefined && height !== undefined && "resize" in node) {
      node.resize(width, height);
    } else if (width !== undefined && "resize" in node) {
      node.resize(width, node.height);
    } else if (height !== undefined && "resize" in node) {
      node.resize(node.width, height);
    }
    if (rotation !== undefined && "rotation" in node) node.rotation = rotation;
    if (opacity !== undefined && "opacity" in node) node.opacity = opacity;
    if (name !== undefined) node.name = name;
    if (visible !== undefined && "visible" in node) node.visible = visible;
    return { nodeId: node.id, type: node.type, name: node.name, updated: true };
  },

  async SET_FILL({ nodeId, hex, opacity }) {
    const node = await getNodeById(nodeId);
    if (!("fills" in node)) throw new Error(`Node ${nodeId} (${node.type}) does not support fills`);
    const color = hexToRgb(hex);
    node.fills = [{ type: "SOLID", color, opacity: opacity !== undefined ? opacity : 1 }];
    return { nodeId: node.id, updated: true };
  },

  async SET_STROKE({ nodeId, hex, weight, alignment, opacity }) {
    const node = await getNodeById(nodeId);
    if (!("strokes" in node)) throw new Error(`Node ${nodeId} (${node.type}) does not support strokes`);
    const color = hexToRgb(hex);
    node.strokes = [{ type: "SOLID", color, opacity: opacity !== undefined ? opacity : 1 }];
    if (weight !== undefined && "strokeWeight" in node) node.strokeWeight = weight;
    if (alignment !== undefined && "strokeAlign" in node) node.strokeAlign = alignment;
    return { nodeId: node.id, updated: true };
  },

  async SET_CORNER_RADIUS({ nodeId, radius, topLeft, topRight, bottomRight, bottomLeft }) {
    const node = await getNodeById(nodeId);
    if (!("cornerRadius" in node)) throw new Error(`Node ${nodeId} (${node.type}) does not support corner radius`);
    if (radius !== undefined) {
      node.cornerRadius = radius;
    } else {
      // Individual corners
      if (topLeft !== undefined) node.topLeftRadius = topLeft;
      if (topRight !== undefined) node.topRightRadius = topRight;
      if (bottomRight !== undefined) node.bottomRightRadius = bottomRight;
      if (bottomLeft !== undefined) node.bottomLeftRadius = bottomLeft;
    }
    return { nodeId: node.id, updated: true };
  },

  async SET_TEXT({ nodeId, content, fontSize, fontFamily, fontWeight, fill, textAlign }) {
    const node = await getNodeById(nodeId);
    if (node.type !== "TEXT") throw new Error(`Node ${nodeId} is ${node.type}, not TEXT`);

    // Load the target font before making changes
    const currentFamily = (fontFamily || (node.fontName && typeof node.fontName === "object" ? node.fontName.family : "Inter"));
    const currentStyle = (fontWeight || (node.fontName && typeof node.fontName === "object" ? node.fontName.style : "Regular"));
    const font = await loadFont(currentFamily, currentStyle);

    if (fontFamily || fontWeight) {
      node.fontName = font;
    }
    if (content !== undefined) node.characters = content;
    if (fontSize !== undefined) node.fontSize = fontSize;
    if (fill) {
      node.fills = [{ type: "SOLID", color: hexToRgb(fill) }];
    }
    if (textAlign) node.textAlignHorizontal = textAlign;
    return { nodeId: node.id, updated: true };
  },

  async SET_AUTO_LAYOUT({ nodeId, direction, spacing, paddingTop, paddingRight, paddingBottom, paddingLeft, primaryAxisSizing, counterAxisSizing }) {
    const node = await getNodeById(nodeId);
    if (node.type !== "FRAME" && node.type !== "COMPONENT" && node.type !== "COMPONENT_SET") {
      throw new Error(`Node ${nodeId} (${node.type}) does not support auto layout. Must be a FRAME, COMPONENT, or COMPONENT_SET.`);
    }
    node.layoutMode = direction;
    if (spacing !== undefined) node.itemSpacing = spacing;
    if (paddingTop !== undefined) node.paddingTop = paddingTop;
    if (paddingRight !== undefined) node.paddingRight = paddingRight;
    if (paddingBottom !== undefined) node.paddingBottom = paddingBottom;
    if (paddingLeft !== undefined) node.paddingLeft = paddingLeft;
    if (primaryAxisSizing) node.primaryAxisSizingMode = primaryAxisSizing;
    if (counterAxisSizing) node.counterAxisSizingMode = counterAxisSizing;
    return { nodeId: node.id, updated: true };
  },

  async SET_EFFECTS({ nodeId, effects }) {
    const node = await getNodeById(nodeId);
    if (!("effects" in node)) throw new Error(`Node ${nodeId} (${node.type}) does not support effects`);

    node.effects = effects.map(e => {
      const base = { type: e.type, visible: true };

      if (e.type === "DROP_SHADOW" || e.type === "INNER_SHADOW") {
        const rgba = e.color ? hexToRgba(e.color, 0.25) : { r: 0, g: 0, b: 0, a: 0.25 };
        return {
          ...base,
          color: rgba,
          offset: { x: e.offsetX || 0, y: e.offsetY || 4 },
          radius: e.blur !== undefined ? e.blur : 4,
          spread: e.spread || 0,
        };
      }

      if (e.type === "LAYER_BLUR" || e.type === "BACKGROUND_BLUR") {
        return {
          ...base,
          radius: e.blur !== undefined ? e.blur : 4,
        };
      }

      return base;
    });

    return { nodeId: node.id, updated: true };
  },

  // ── Organize ──

  async APPEND_CHILD({ nodeId, parentId }) {
    const node = await getNodeById(nodeId);
    const parent = await getNodeById(parentId);
    if (!("appendChild" in parent)) throw new Error(`Node ${parentId} (${parent.type}) cannot contain children`);
    parent.appendChild(node);
    return { nodeId: node.id, parentId: parent.id, updated: true };
  },

  async DELETE_NODE({ nodeId }) {
    const node = await getNodeById(nodeId);
    const name = node.name;
    node.remove();
    return { deleted: true, nodeId, name };
  },

  async GROUP_NODES({ nodeIds }) {
    const nodes = [];
    for (const id of nodeIds) {
      nodes.push(await getNodeById(id));
    }
    if (nodes.length === 0) throw new Error("No nodes to group");
    const group = figma.group(nodes, figma.currentPage);
    return { nodeId: group.id, type: group.type, name: group.name, childCount: group.children.length };
  },

  async SET_SELECTION({ nodeIds }) {
    if (nodeIds.length === 0) {
      figma.currentPage.selection = [];
      return { selected: 0 };
    }
    const nodes = [];
    for (const id of nodeIds) {
      nodes.push(await getNodeById(id));
    }
    figma.currentPage.selection = nodes;
    return { selected: nodes.length };
  },

  async ZOOM_TO({ nodeIds }) {
    const nodes = [];
    for (const id of nodeIds) {
      nodes.push(await getNodeById(id));
    }
    if (nodes.length === 0) throw new Error("No nodes to zoom to");
    figma.viewport.scrollAndZoomIntoView(nodes);
    return { zoomed: true, nodeCount: nodes.length };
  },
};

// ─── Message Handler ─────────────────────────────────────────────────────────

figma.ui.onmessage = async (msg) => {
  // Handle file name request from UI (for handshake)
  if (msg.type === "GET_FILE_NAME") {
    figma.ui.postMessage({
      type: "FILE_NAME_RESPONSE",
      fileName: figma.root.name,
    });
    return;
  }

  // Handle commands from bridge
  if (msg.id && msg.command) {
    const handler = handlers[msg.command];
    if (!handler) {
      figma.ui.postMessage({
        id: msg.id,
        error: `Unknown command: ${msg.command}`,
      });
      return;
    }

    try {
      const result = await handler(msg.params || {});
      figma.ui.postMessage({ id: msg.id, result });
    } catch (err) {
      figma.ui.postMessage({
        id: msg.id,
        error: err.message || String(err),
      });
    }
  }
};
