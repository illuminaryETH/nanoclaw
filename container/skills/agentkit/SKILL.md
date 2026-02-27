---
name: agentkit
description: Crypto wallet and blockchain tools powered by Coinbase AgentKit. Check balances, transfer tokens, get price feeds, deploy contracts, and interact with DeFi protocols — all via natural language.
---

# Crypto Wallet & Blockchain (AgentKit)

You have a personal crypto wallet for this group, powered by Coinbase AgentKit. The wallet persists across conversations — it's the same wallet every time.

## Available capabilities

Your blockchain tools are available as MCP tools (prefixed `mcp__agentkit__`). Use them directly when the user asks about crypto, tokens, balances, prices, or onchain operations.

### Wallet basics
- **Get wallet details** — address, network, balances
- **Transfer native tokens** — send ETH, MATIC, etc.
- **Wrap/unwrap ETH** — convert between ETH and WETH

### Token operations
- **ERC-20 tokens** — check balances, transfer, approve
- **ERC-721 NFTs** — view, transfer

### Price data
- **Pyth price feeds** — real-time crypto prices
- **DefiLlama** — DeFi protocol TVL and analytics

### CDP platform actions
- **Request testnet funds** — get test ETH from faucet (on testnets)
- **Deploy contracts** — deploy ERC-20 tokens, NFTs, and custom contracts

## Network

The default network is `base-sepolia` (Base testnet). This can be changed via the `CDP_NETWORK_ID` environment variable.

## Important guidelines

1. **Always confirm before sending transactions** — show the user what you're about to do (amount, recipient, token) and ask for explicit confirmation before executing transfers or swaps.

2. **Show the wallet address** when users ask about their wallet — they may need it to receive funds or check on a block explorer.

3. **Use testnet for experimentation** — if on a testnet, mention this to the user so they know funds aren't real.

4. **Price checks are free** — checking prices, balances, and wallet info doesn't cost gas. Only transactions (transfers, swaps, deployments) require gas.

5. **If AgentKit isn't configured**, the `agentkit_status` tool will explain what's needed. Guide the admin to add CDP API keys.

## Example interactions

- "What's my wallet address?" → use get_wallet_details
- "How much ETH do I have?" → use get_wallet_details or get balance
- "What's the price of ETH?" → use Pyth price feed
- "Send 0.01 ETH to 0x..." → confirm with user first, then transfer
- "Get me some test ETH" → use faucet (testnet only)
- "Deploy a token called MyCoin with 1M supply" → use deploy contract
