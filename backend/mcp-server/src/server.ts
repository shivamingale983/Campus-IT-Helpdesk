import { McpServer } from '@modelcontextprotocol/server'
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio'
import { z } from 'zod'

const server = new McpServer({
  name: 'campus-it-helpdesk',
  version: '1.0.0',
})

const knowledgeBase = [
  {
    category: 'Internet Problem',
    keywords: ['internet', 'wifi', 'network', 'connection'],
    solution:
      'Check whether Wi-Fi is enabled. Restart the computer and check the network connection. If the problem continues, contact college IT staff.',
  },
  {
    category: 'Computer Problem',
    keywords: ['computer', 'pc', 'not starting', 'black screen'],
    solution:
      'Check the monitor power and cable connections. If the computer still does not start, contact college IT staff.',
  },
  {
    category: 'Printer Problem',
    keywords: ['printer', 'printing', 'paper'],
    solution:
      'Check printer power, paper and connection. Confirm that the correct printer is selected.',
  },
  {
    category: 'Software Problem',
    keywords: ['software', 'application', 'program'],
    solution:
      'Restart the application. If the problem continues, contact college IT staff for installation or repair support.',
  },
  {
    category: 'Login Problem',
    keywords: ['login', 'password', 'account'],
    solution:
      'Check your username and keyboard settings. If you cannot log in, contact college IT staff. Do not share your password.',
  },
]

server.registerTool(
  'search_knowledge_base',
  {
    title: 'Search Campus IT Knowledge Base',
    description: 'Search for solutions to common college IT problems.',
    inputSchema: {
      issue: z.string().min(1).max(1000),
    },
  },
  async ({ issue }) => {
    const text = issue.toLowerCase()

    const match = knowledgeBase.find((item) =>
      item.keywords.some((keyword) => text.includes(keyword)),
    )

    if (!match) {
      return {
        content: [
          {
            type: 'text',
            text: 'No matching solution found. Please contact college IT staff.',
          },
        ],
      }
    }

    return {
      content: [
        {
          type: 'text',
          text: `Category: ${match.category}\nSolution: ${match.solution}`,
        },
      ],
    }
  },
)

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

main().catch((error) => {
  console.error('MCP Server Error:', error)
  process.exit(1)
})