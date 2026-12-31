# Blockbench

## Sem conexão (qualquer chat, inclusive no celular)
O motor gera `blockbench/<mob>.bbmodel` com textura embutida. Abra no Blockbench (app de PC ou web.blockbench.net).
Depois de editar, exporte "Bedrock Geometry" e o PNG e substitua os arquivos em `RP/`. Não rode o motor de novo
por cima sem salvar essas edições.

## Ao vivo, por MCP (somente PC, com cliente que aceite MCP local, como Claude Desktop ou Claude Code)
Só use se ferramentas do Blockbench aparecerem na sua lista; caso contrário não finja que controla o programa.
- https://github.com/sosadly/blockbench-mcp (MIT): plugin + servidor Node em 127.0.0.1.
- https://github.com/jasonjgardner/blockbench-mcp-plugin (GPL-3.0): plugin com servidor HTTP embutido;
  URL do plugin: https://jasonjgardner.github.io/blockbench-mcp-plugin/mcp.js
Instalar plugin dá ao programa acesso à máquina: o usuário decide e instala. Siga o README atual do projeto.

Fluxo: criar projeto Bedrock -> ossos com pivots -> cubos -> textura -> animações -> screenshot para conferir.
