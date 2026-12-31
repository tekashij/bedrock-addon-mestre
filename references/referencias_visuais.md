# Referências para visuais voxel e pixel-art

Este guia converte referências visuais em uma direção original e executável no Bedrock. Use-o para personagens, chefes, armas, ícones, placas e cabeçalhos ornamentais.

## 1. Ler a referência sem copiá-la

Quando receber imagem ou descrição visual:

1. Identifique o tipo de saída: modelo de entidade/item, textura/ícone, composição de apresentação ou UI 2D.
2. Descreva somente características gerais: proporções, silhueta, densidade de detalhe, contraste, paleta, materiais, iluminação, pose e composição.
3. Separe as características que o usuário quer da identidade específica da imagem. Preserve a direção de arte, mas invente forma, nome, símbolos, padrão de cores e ornamentação próprios.
4. Declare limitações Bedrock relevantes antes de construir: geometria baseada em cubos, limites de textura/UV, sem malha curva arbitrária, diferenças entre preview e render do jogo.

Não copie pixel a pixel, não reconstrua logo, texto, personagem identificável ou arranjo ornamental distintivo. Se o usuário pedir reprodução exata de conteúdo protegido de terceiros, ofereça uma criação original com o mesmo tipo de clima/qualidade, não uma cópia.

## 2. Vocabulário visual que pode ser traduzido em implementação

### Personagem voxel estilizado

Para aproximar a sensação de um personagem voxel polido:

- Dê prioridade a proporções e pose: cabeça/ombros/mãos legíveis, membros articulados e uma característica de silhueta própria.
- Construa a anatomia em massas grandes; sobreponha roupa, cintos, placas, luvas, botas, ombreiras e acessórios como camadas finas parentadas aos ossos corretos.
- Diferencie materiais com textura e valor, não só matiz: pele, tecido, couro, madeira, pedra e metal precisam de tratamento de superfície distinto.
- Use agrupamentos de pixels e sombreamento em planos para dar volume; ruído aleatório uniforme não substitui detalhe desenhado.
- Separe pose de apresentação da geometria base: a entidade precisa continuar legível em repouso e no tamanho real do jogo.
- Use mão/arma como parte da pose, mantendo espaço para articulação e sem esconder o ponto focal do rosto.

### Chefe ou criatura de alto impacto

- Comece com uma forma reconhecível em silhueta preta e uma escala que comunique ameaça sem invalidar colisão e navegação.
- Escolha uma assinatura visual (máscara, crista, chifres, ombros assimétricos, arma ou núcleo) e dê a ela o maior contraste.
- Escalone detalhe de macroforma para microdetalhe. Reserve áreas limpas no torso/rosto para a leitura não virar ruído.
- Faça a pose de combate mostrar equilíbrio, apoio e direção do ataque; membros grandes devem ter pivots e segmentos suficientes para não parecerem uma única caixa rígida.
- Para variantes de chefe, mude pelo menos silhueta, equipamento/ornamento e linguagem de cor; não entregue só recoloração.

### Arma ou item heroico

- A silhueta deve continuar reconhecível no ícone pequeno e na mão do jogador.
- Organize cabo/empunhadura, guarda, lâmina/cabeça e foco decorativo em hierarquia visual; respeite o grip e o espaço da câmera.
- Uma forma principal forte + materiais contrastantes + detalhes secundários controlados costuma ler melhor que serrilhas em toda a borda.
- Brilho, partículas e trilhas são complementares: o item desligado ainda deve ter boa forma e contraste.
- Gere e inspecione ícone em 64×64, geometria do attachable e prévia de mão; não valide só uma renderização grande de estúdio.

### Cabeçalho, moldura ou barra ornamental em pixel-art

Este é um asset 2D, não uma geometria de entidade. Produza PNG/UI separado com dimensões e área segura compatíveis com o uso pretendido; não tente representar letras ou arabescos miúdos com milhares de cubos.

- Use eixo central e simetria como base, com uma assimetria pequena para personalidade.
- Estruture em leitura de longe: contorno externo, faixa/base, ornamentos laterais, foco central e espaço de título.
- Desenhe pixel clusters, chanfros e brilho em rampas curtas de cor; preserve pixels inteiros e contraste quando reduzido.
- Deixe área negativa para texto. Texto deve ser legível no idioma e resolução alvo; se o jogo precisar localizar o título, não queime texto no PNG.
- Faça silhueta monocromática e preview em tamanho final antes de adicionar partículas ou gradientes.
- Confirme dimensões, transparência, bordas e legibilidade em UI real. Uma imagem isolada não comprova escala correta em HUD.

## 3. Acabamento e apresentação

Para assets 3D, produza uma prancha de revisão com frontal, três-quartos, perfil e close dos detalhes críticos. Para animações, use quadros de pose ou GIF com câmera fixa. Inclua fundo neutro e sombras/contraste suficientes para separar o modelo; não esconda falhas em fundo escuro ou com brilho excessivo.

Se uma saída for só prévia técnica, nomeie-a como prévia. Não afirme que o render simplificado do motor Python equivale a uma renderização profissional do Blockbench ou do jogo. Quando a ferramenta disponível não conseguir luz, câmera ou material adequados, entregue o modelo/PNG e descreva a etapa de render final pendente.

## 4. Critérios de aceite inspirados nas referências

- O conceito continua identificável em silhueta e em miniatura.
- O personagem parece montado em camadas intencionais, não em caixas aleatórias; o rosto, equipamento e pose têm hierarquia.
- A arma tem leitura própria, grip plausível e ícone claro.
- Uma moldura/UI comunica ornamento sem competir com o texto.
- Cores/materials trabalham juntos, emissivos têm foco e o visual permanece legível sem efeitos.
- O preview inclui os ângulos e poses necessários para encontrar clipping, assimetria acidental, peças atravessadas e problemas de escala.
- O relatório diferencia arquivo final, preview gerado e teste que ainda depende do Minecraft.
