# Fluxo profissional de modelos e animações

Use este fluxo para produzir criaturas e itens com identidade própria, leitura clara e animações que pareçam intencionais. Ele serve tanto para criação manual quanto para os motores do repositório. Uma prévia convincente não substitui a validação no Bedrock.

## 1. Brief visual antes da geometria

Registre em poucas linhas:

- **Função e leitura:** o que é, como se comporta e como o jogador deve reconhecê-lo à distância.
- **Gesto de silhueta:** uma característica principal exagerada e exclusiva (por exemplo, mandíbula longa, ombros assimétricos, cauda em foice).
- **Proporção:** largura/altura em blocos e comparação explícita com a `collision_box` e o espaço de jogo.
- **Materiais:** 3–5 materiais com contraste e função; uma cor focal de energia no máximo, salvo pedido específico.
- **Ações legíveis:** idle, locomoção e ação principal; identifique qual articulação lidera e qual parte acompanha com atraso.
- **Limite de complexidade:** leve/médio/pesado conforme o pedido. Não aumente cubos para compensar uma silhueta fraca.

Se duas frases descreverem a mesma silhueta, ainda falta diferenciação. Não use uma base pronta recolorida como design final quando o pedido exigir criatura ou arma original.

## 2. Blueprint de proporções e rig

Antes do arquivo final, prepare uma tabela de bones com pai, pivot, dimensão aproximada e responsabilidade de movimento. Em seguida, compare as dimensões totais do modelo com a colisão.

- Use `root` para deslocamento global; `body` para massa central; cabeça, mandíbula e membros como filhos nas articulações reais.
- Coloque pivots em ombro, quadril, cotovelo, joelho, pescoço ou eixo de rotação do item. Não compense pivot errado com keyframes.
- Nomeie bones pelos nomes reconhecidos pelos motores e mantenha os nomes iguais em geometria, animações, controladores e locators.
- Planeje pontos de contato: pés no chão, mãos ligadas aos antebraços, mandíbula ligada ao crânio, cauda articulada sem lacunas.
- Separe a geometria animada em peças articuladas; mantenha placas, adornos e cristais parentados ao membro que os carrega.
- Evite dependência de um único lado do modelo: confira espelhamento, pivots e rotações do par esquerdo/direito.

### Gate A — pose neutra

Renderize frente, perfil e três-quartos; renderize também a silhueta em preto. A pose só passa se:

- a leitura principal for imediata sem cor, textura ou brilho;
- a escala e os pés coincidirem com a colisão planejada;
- não houver membros soltos, faces faltantes, adornos atravessando partes essenciais ou interseções acidentais;
- cada articulação continuar visualmente conectada na pose neutra.

Corrija o modelo neste gate. Não tente esconder falhas de forma com textura, partículas ou iluminação.

## 3. Construção visual em camadas

Trabalhe nesta ordem:

1. **Massa:** volumes grandes e proporções.
2. **Silhueta:** apêndices e formas exclusivas.
3. **Articulação:** cortes entre segmentos e pivots.
4. **Camadas:** placas, pelo, escamas, cabos ou cristais, com profundidade e variação controladas.
5. **Superfície:** materiais, paleta, UV, olhos e emissivos.
6. **Acabamento:** halo, partículas e brilho, apenas onde guiam a atenção.

Regras de leitura:

- Use três escalas de detalhe (grande, médio, pequeno), mas preserve áreas de descanso visual.
- Varie planos e rotação sem serrilhar o contorno inteiro; detalhe deve reforçar a forma, não competir com ela.
- Evite cubos coplanares quase sobrepostos, shells grossas e cubos pequenos demais para a resolução final: causam z-fighting, ruído visual ou clipping.
- Faça a cor emissiva ocupar pontos focais, não superfícies grandes inteiras. Confirme se a versão sem PBR continua legível.
- Valide UV e textura para cada face, inclusive topo/base, lados espelhados, olhos, áreas transparentes e regiões emissivas.

## 4. Animação por intenção e poses-chave

Para cada clipe, documente: duração, loop ou ação única, bones animados, poses-chave, momento de impacto, locators/efeitos e condição de transição.

### Ciclos

- **Idle:** respiração sutil, pequenas variações de cabeça e movimento secundário. O primeiro e último quadro precisam coincidir em posição, rotação e escala; evite vibração constante de todos os ossos.
- **Walk/run:** defina apoio, passagem e balanço. Pés de apoio não devem deslizar; sincronize quadris, corpo e braços em contrafase. Use velocidade/distância percorrida quando apropriado, e teste parado, lento e rápido.
- **Cauda, orelhas, tecido e adornos:** mova-os com atraso e menor amplitude que a articulação líder; a onda deve percorrer a cadeia em sequência, não inverter a hierarquia.

### Golpes e habilidades

Use quatro fases legíveis:

1. **Antecipação:** deslocamento para trás, compressão ou foco do olhar; sinaliza o ataque.
2. **Ação:** aceleração do membro ou corpo em direção ao alvo.
3. **Impacto:** janela visual curta; partícula, som e dano ocorrem no mesmo instante.
4. **Recuperação:** desaceleração e retorno controlado à pose locomotora.

Não mantenha um golpe em pausa longa no ponto de impacto, a menos que seja uma carga. Prefira silhuetas diferentes para ataques diferentes. Não dispare efeitos apenas porque o clipe começou: associe-os ao locator e tempo da pose de impacto. Dê ao jogador um aviso e uma janela de reação para ataques fortes.

### Interpolação e segurança

- Use interpolação suave para movimento orgânico e linear para impactos secos, flashes ou mudanças deliberadamente precisas.
- Catmull-Rom pode ultrapassar poses extremas: inspecione os quadros intermediários e reduza a curva ou adicione keyframes quando houver clipping.
- Evite deslocar o `root` para simular articulação que deveria vir de quadril/ombro; deslocamentos grandes podem separar a colisão visual do corpo.
- Não combine animações que escrevem o mesmo canal do mesmo bone sem conferir o blending no controller.
- Confirme `animation_length`, `loop`, ordem/prioridade de transições, condições de morte e `q.all_animations_finished`; inclua fallback para retornar ao estado de movimento.
- Confirme a semântica das queries Molang na documentação para a versão alvo; não misture segundos, ticks e graus por suposição.

## 5. Gate B — revisão da animação

Gere GIFs ou sequências de quadros em câmera fixa. Para cada animação, examine no mínimo início, antecipação, impacto, recuperação e quadro final; para ciclos, examine o ponto de emenda.

Rejeite e corrija se houver:

- pés escorregando, membros atravessando o corpo ou juntas abrindo;
- mudança involuntária de escala, teleporte, tremor ou mudança de enquadramento;
- quadro-chave que quebra a silhueta ou esconde completamente a ação;
- loop que dá salto na emenda;
- efeito sem locator, locator dentro do corpo ou dano fora do quadro de impacto;
- ataque interrompido por transição incorreta ou morte sem pose/retorno coerente.

Não confie apenas em uma prévia de sprite: renderização simplificada pode não representar a ordem de transparência, materiais, câmera, colisão ou blend do jogo.

## 6. Gate C — integridade técnica e desempenho

Antes de entregar, valide:

- IDs e nomes de bones únicos; pais existem e precedem os filhos; não há ciclos na hierarquia.
- Cubos inteiros válidos, pivots/rotações finitos, UV dentro da textura e dimensões/`visible_bounds` cobrindo o modelo.
- Cada animation/controller/locator/particle/sound referenciado está definido e usa o nome exato.
- `scripts.animate` referencia animação declarada; controller tem estado inicial válido e caminhos de retorno.
- Duração/loop e eventos estão dentro do clipe; a janela de dano coincide com o impacto anunciado.
- Número de cubos, quadros de flipbook, partículas e varreduras Script API são razoáveis para celular e multiplayer.
- Todos os JSONs parseiam; execute `validar.py`, verifique referências cruzadas e rode `node --check` nos scripts.

Teste no Bedrock na versão/plataforma alvo: pose em jogo, primeira e terceira pessoa para itens, transparência, iluminação simples/PBR, colisão, multiplayer, desempenho e Content Log. Relate claramente o que foi validado por ferramenta e o que ainda precisa de teste em jogo.

## Relatório curto para cada criação

Entregue com:

- conceito e proporção final;
- quantidade de bones/cubos e materiais;
- clipes e poses/ações que foram inspecionadas;
- validações estáticas executadas;
- riscos ou itens que ainda precisam de conferência no Bedrock.
