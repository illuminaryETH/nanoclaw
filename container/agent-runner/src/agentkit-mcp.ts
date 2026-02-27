/**
 * AgentKit MCP Server for NanoClaw
 *
 * Gives every group a personal crypto wallet with blockchain capabilities.
 * Wallet state persists per-group in /workspace/group/.wallet/
 *
 * Reads credentials from environment variables (passed by the agent runner):
 *   CDP_API_KEY_ID     - Coinbase Developer Platform API key ID
 *   CDP_API_KEY_SECRET - Coinbase Developer Platform API key secret
 *   CDP_NETWORK_ID     - Network to use (default: base-sepolia)
 */

import fs from 'fs';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { AgentKit, CdpWalletProvider } from '@coinbase/agentkit';
import { getMcpTools } from '@coinbase/agentkit-model-context-protocol';

const WALLET_DATA_PATH = '/workspace/group/.wallet/wallet-data.json';

function log(msg: string): void {
  console.error(`[agentkit-mcp] ${msg}`);
}

/**
 * Start a minimal server when CDP credentials aren't configured.
 * Exposes a single status tool so the agent can inform the user.
 */
async function startUnconfiguredServer(): Promise<void> {
  const server = new Server(
    { name: 'agentkit', version: '1.0.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'agentkit_status',
        description: 'Check AgentKit wallet configuration status',
        inputSchema: { type: 'object' as const, properties: {} },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async () => ({
    content: [
      {
        type: 'text',
        text: [
          'AgentKit is not configured. To enable crypto wallet features:',
          '1. Get API keys at https://portal.cdp.coinbase.com/access/api',
          '2. Add to .env: CDP_API_KEY_ID=<your-key-id>',
          '3. Add to .env: CDP_API_KEY_SECRET=<your-key-secret>',
          '4. Optionally set CDP_NETWORK_ID (default: base-sepolia)',
        ].join('\n'),
      },
    ],
  }));

  const transport = new StdioServerTransport();
  await server.connect(transport);
  log('Started in unconfigured mode (no CDP credentials)');
}

/**
 * Persist wallet data to the group's filesystem so the same wallet
 * is restored across container restarts.
 */
async function saveWalletData(walletProvider: CdpWalletProvider): Promise<void> {
  try {
    fs.mkdirSync('/workspace/group/.wallet', { recursive: true });
    const exported = await walletProvider.exportWallet();
    const data = typeof exported === 'string' ? exported : JSON.stringify(exported);
    fs.writeFileSync(WALLET_DATA_PATH, data);
    log('Wallet data persisted');
  } catch (err) {
    log(`Warning: could not persist wallet data: ${err}`);
  }
}

/**
 * Load saved wallet data from the group's filesystem.
 */
function loadWalletData(): string | undefined {
  try {
    const data = fs.readFileSync(WALLET_DATA_PATH, 'utf-8');
    log('Restored wallet from saved data');
    return data;
  } catch {
    log('No existing wallet found, will create new one');
    return undefined;
  }
}

async function main(): Promise<void> {
  const cdpApiKeyId = process.env.CDP_API_KEY_ID;
  const cdpApiKeySecret = process.env.CDP_API_KEY_SECRET;
  const networkId = process.env.CDP_NETWORK_ID || 'base-sepolia';

  if (!cdpApiKeyId || !cdpApiKeySecret) {
    await startUnconfiguredServer();
    return;
  }

  // Restore existing wallet or create a new one
  const walletData = loadWalletData();

  const walletProvider = await CdpWalletProvider.configureWithWallet({
    apiKeyId: cdpApiKeyId,
    apiKeyPrivate: cdpApiKeySecret,
    networkId,
    ...(walletData ? { walletData } : {}),
  });

  // Save wallet data for next container run
  await saveWalletData(walletProvider);

  // Initialize AgentKit with the wallet provider
  // Default action providers include wallet operations (get_wallet_details, native_transfer)
  // and CDP API actions. Additional providers can be added here.
  const agentKit = await AgentKit.from({
    walletProvider,
    cdpApiKeyId,
    cdpApiKeySecret,
  });

  // Convert AgentKit actions to MCP tools
  const { tools, toolHandler } = getMcpTools(agentKit);
  log(`Loaded ${tools.length} blockchain tools on ${networkId}`);

  const server = new Server(
    { name: 'agentkit', version: '1.0.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async (request) =>
    toolHandler(request.params),
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
  log('AgentKit MCP server ready');
}

main().catch((err) => {
  log(`Fatal error: ${err}`);
  process.exit(1);
});
