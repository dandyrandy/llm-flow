export async function runMcp(): Promise<void> {
  const { Server } = await import('@modelcontextprotocol/sdk/server/index.js');
  const { StdioServerTransport } = await import(
    '@modelcontextprotocol/sdk/server/stdio.js'
  );
  const { CallToolRequestSchema, ListToolsRequestSchema } = await import(
    '@modelcontextprotocol/sdk/types.js'
  );
  const { fanOut, doctor } = await import('../core/fanout.js');
  const { PROVIDER_NAMES } = await import('../providers/index.js');

  const server = new Server(
    { name: 'llm-flow-multi-model', version: '0.1.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'query',
        description:
          'Run a prompt against multiple AI provider CLIs in parallel. Returns session id, ' +
          'session directory, and per-provider results.',
        inputSchema: {
          type: 'object',
          required: ['providers', 'prompt'],
          properties: {
            providers: {
              type: 'array',
              items: { type: 'string', enum: PROVIDER_NAMES },
              description: 'Subset of provider names to query',
            },
            prompt: { type: 'string', description: 'Prompt text' },
            profile: { type: 'string', enum: ['balanced', 'max-quality'] },
            sessionId: { type: 'string' },
            sessionRoot: {
              type: 'string',
              description: 'Base dir for sessions (default .llm-flow/sessions)',
            },
            timeoutMs: { type: 'number' },
            cwd: { type: 'string' },
          },
        },
      },
      {
        name: 'doctor',
        description:
          'Check which provider CLIs are installed and on PATH. Returns availability per provider.',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'list-providers',
        description: 'List the provider names this server supports.',
        inputSchema: { type: 'object', properties: {} },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params.name;
    const args = (req.params.arguments ?? {}) as Record<string, unknown>;

    if (name === 'list-providers') {
      return {
        content: [{ type: 'text', text: JSON.stringify(PROVIDER_NAMES) }],
      };
    }

    if (name === 'doctor') {
      const report = await doctor();
      return {
        content: [{ type: 'text', text: JSON.stringify(report, null, 2) }],
      };
    }

    if (name === 'query') {
      const result = await fanOut({
        providers: args.providers as never,
        prompt: String(args.prompt ?? ''),
        profile: args.profile as never,
        sessionId: typeof args.sessionId === 'string' ? args.sessionId : undefined,
        sessionRoot: typeof args.sessionRoot === 'string' ? args.sessionRoot : undefined,
        timeoutMs: typeof args.timeoutMs === 'number' ? args.timeoutMs : undefined,
        cwd: typeof args.cwd === 'string' ? args.cwd : undefined,
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }

    throw new Error(`Unknown tool: ${name}`);
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
