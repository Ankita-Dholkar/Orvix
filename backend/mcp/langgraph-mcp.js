import { MCPAdapter } from "@langchain/mcp-adapters";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverPath = path.join(__dirname, "server.js");

// Read configuration on first use, after the API has loaded its environment.
const keys = [
  "MONGODB_URI", "AUTOMATE_MCP_SECRET", "ENCRYPTION_KEY",
  "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI",
  "GOOGLE_API_KEY", "GEMINI_VISION_MODEL", "GROQ_API_KEY", "GROQ_MODEL",
  "INSTAGRAM_ACCOUNT_ID", "INSTAGRAM_ACCESS_TOKEN", "INSTAGRAM_GRAPH_VERSION",
];
let adapter;
let discovery;

export async function getMCPTools() {
  if (!discovery) {
    const env = Object.fromEntries(keys.filter(k => process.env[k]).map(k => [k, process.env[k]]));
    adapter = new MCPAdapter({
      servers: {
        automate: { transport: "stdio", command: process.execPath, args: [serverPath], env,
          restart: { enabled: true, maxAttempts: 3, delayMs: 1000 } },
      },
    });
    discovery = adapter.listTools().catch(async error => {
      await closeMCPAdapter();
      throw error;
    });
  }
  return discovery;
}

export async function closeMCPAdapter() {
  const previous = adapter;
  adapter = discovery = undefined;
  await previous?.close();
}
