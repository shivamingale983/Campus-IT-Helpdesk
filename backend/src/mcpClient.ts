import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import path from 'node:path'
import process from 'node:process'

const client = new Client({
  name: 'campus-helpdesk-client',
  version: '1.0.0',
})

const mcpFolder = path.resolve(process.cwd(), 'mcp-server')

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [
    path.join(mcpFolder, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
    'src/server.ts',
  ],
  cwd: mcpFolder,
  stderr: 'pipe',
})

transport.stderr?.on('data', (data) => {
  console.error('[MCP STDERR]', data.toString())
})

transport.onerror = (error) => {
  console.error('[MCP TRANSPORT ERROR]', error)
}

export async function connectMCP() {
  await client.connect(transport)
  console.log('Connected to Campus IT MCP Server!')
}

export async function searchKnowledgeBase(issue: string) {
  const result = await client.callTool({
    name: 'search_knowledge_base',
    arguments: { issue },
  })

  return result
}
