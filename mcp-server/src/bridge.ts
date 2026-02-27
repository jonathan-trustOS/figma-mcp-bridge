import { WebSocketServer, WebSocket } from "ws";
import crypto from "node:crypto";

interface PendingRequest {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface PluginMessage {
  id?: string;
  type?: string;
  result?: unknown;
  error?: string;
  fileName?: string;
  pluginVersion?: string;
}

const REQUEST_TIMEOUT_MS = 30_000;

export class FigmaBridge {
  private wss: WebSocketServer;
  private activeSocket: WebSocket | null = null;
  private pendingRequests = new Map<string, PendingRequest>();
  private connectedFileName: string | null = null;
  private connectedPluginVersion: string | null = null;

  constructor(port: number) {
    this.wss = new WebSocketServer({ port });

    this.wss.on("connection", (ws) => {
      // Single-connection policy: replace old connection
      if (this.activeSocket) {
        console.error("[bridge] Replacing existing plugin connection");
        this.activeSocket.close();
        this.rejectAllPending("Plugin reconnected — previous connection dropped");
      }

      this.activeSocket = ws;
      console.error(`[bridge] Figma plugin connected`);

      ws.on("message", (raw) => {
        try {
          const msg: PluginMessage = JSON.parse(raw.toString());
          this.handleMessage(msg);
        } catch (err) {
          console.error("[bridge] Failed to parse message:", err);
        }
      });

      ws.on("close", () => {
        if (this.activeSocket === ws) {
          console.error(
            `[bridge] Figma plugin disconnected (${this.connectedFileName ?? "unknown file"})`
          );
          this.activeSocket = null;
          this.connectedFileName = null;
          this.connectedPluginVersion = null;
          this.rejectAllPending("Figma plugin disconnected");
        }
      });

      ws.on("error", (err) => {
        console.error("[bridge] WebSocket error:", err.message);
      });
    });

    this.wss.on("error", (err) => {
      console.error("[bridge] WebSocket server error:", err.message);
    });

    console.error(`[bridge] WebSocket server listening on port ${port}`);
  }

  private handleMessage(msg: PluginMessage): void {
    // Handle handshake
    if (msg.type === "HELLO") {
      this.connectedFileName = msg.fileName ?? "unknown";
      this.connectedPluginVersion = msg.pluginVersion ?? "unknown";
      console.error(
        `[bridge] Plugin handshake: file="${this.connectedFileName}", version=${this.connectedPluginVersion}`
      );
      return;
    }

    // Handle command responses
    if (msg.id) {
      const pending = this.pendingRequests.get(msg.id);
      if (!pending) {
        console.error(`[bridge] Received response for unknown request ID: ${msg.id}`);
        return;
      }

      clearTimeout(pending.timer);
      this.pendingRequests.delete(msg.id);

      if (msg.error) {
        pending.reject(new Error(msg.error));
      } else {
        pending.resolve(msg.result);
      }
    }
  }

  /**
   * Send a command to the Figma plugin and wait for the response.
   */
  async sendCommand(command: string, params: Record<string, unknown> = {}): Promise<unknown> {
    if (!this.activeSocket || this.activeSocket.readyState !== WebSocket.OPEN) {
      throw new Error(
        "Figma plugin is not connected. Open Figma and run the Claude MCP Bridge plugin."
      );
    }

    const id = crypto.randomUUID();

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error("Request timed out after 30s. The Figma plugin may be unresponsive."));
      }, REQUEST_TIMEOUT_MS);

      this.pendingRequests.set(id, { resolve, reject, timer });

      const message = JSON.stringify({ id, command, params });
      this.activeSocket!.send(message);
    });
  }

  /**
   * Whether a plugin is currently connected.
   */
  get isConnected(): boolean {
    return this.activeSocket !== null && this.activeSocket.readyState === WebSocket.OPEN;
  }

  /**
   * Info about the connected plugin.
   */
  get connectionInfo(): { fileName: string | null; pluginVersion: string | null } {
    return {
      fileName: this.connectedFileName,
      pluginVersion: this.connectedPluginVersion,
    };
  }

  /**
   * Reject all pending requests with a given reason.
   */
  private rejectAllPending(reason: string): void {
    for (const [id, pending] of this.pendingRequests) {
      clearTimeout(pending.timer);
      pending.reject(new Error(reason));
    }
    this.pendingRequests.clear();
  }

  /**
   * Gracefully shut down the bridge.
   */
  close(): void {
    this.rejectAllPending("Bridge shutting down");
    if (this.activeSocket) {
      this.activeSocket.close();
    }
    this.wss.close();
  }
}
