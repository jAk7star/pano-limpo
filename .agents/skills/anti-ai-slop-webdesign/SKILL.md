---
name: anti-ai-slop-webdesign
description: Strict negative constraints and engineering rules for design, UX, copywriting, WebGL/3D canvases, and frontend architecture to eliminate generic "AI-slop" interfaces in React, Vite, Astro, and vanilla web apps, fully integrated with Antigravity's native Google guides (web-app-development, modern-web-guidance, and build-application). Activate whenever generating, refactoring, or auditing landing pages, WebGL/shader scenes, UI components, layouts, or stylesheets.
---
# Anti-AI Slop Web Design + WebGL (Integrado aos Guias Nativos Google / Antigravity)

Diretriz de **bloqueio estrito** contra vícios visuais, estruturais, de copywriting e de GPU/WebGL comuns em interfaces geradas por IA, unificada aos guias nativos do Google no Antigravity (`web-app-development`, `modern-web-guidance` e `build-application`). Ao criar, refatorar ou revisar qualquer UI (React, Vite, Astro ou HTML/CSS/JS puro), priorize função real, hierarquia intencional, desempenho mensurável e identidade própria.

## 0. Protocolo Nativo Antigravity (Executar Antes de Codar UI)
1. **Consulta ao `modern-web-guidance` primeiro:** Em tarefas de HTML, CSS, WebGL/Canvas ou JS client-side, busque padrões Baseline atualizados antes de improvisar (`npx -y modern-web-guidance@latest search "<capability>"` seguido de `retrieve "<id>"`).
2. **Design Guiado pela Função (`web-app-development`):** Identifique a utilidade primária do produto antes de escolher estética ou 3D. Se um componente, animação ou canvas não acelera a compreensão ou a tarefa do usuário, remova-o.
3. **Zero Callout de Tech Stack na UI (`build-application`):** Proibido exibir a stack ou infraestrutura na interface final (*"Built with React & WebGL"*, *"Powered by Cloud Run & Firestore"*, *"Feito com Astro"*). Mantenha apenas rótulos funcionais reais (ex.: *"Entrar com Google"* ou atribuições obrigatórias de mapa).

## 1. Visual, Cores e Mídia (PROIBIDO / OBRIGATÓRIO)
- **Sem gradientes clichês nem "bege genérico":** Proibido usar degradês roxo-para-azul, roxo/violeta sobre fundo escuro, neon, fundos escuros com *glow* radial, texto com gradiente CSS (`background-clip: text`) em palavras-chave de títulos ou o bege/creme pasteurizado de template de IA. **Troque o bege por cor intencional:** use paleta curada (HSL/OKLCH) da marca com superfícies sólidas, textura sutil deliberada e alto contraste.
- **Sem excesso de *glassmorphism* e sombras:** Evite `backdrop-blur`, `shadow-2xl`, contornos brilhantes coloridos e `rounded-3xl`/`rounded-full` em todo container. Separe blocos com contraste de superfície ou bordas sutis de `1px`.
- **Foto grande do produto (zero placeholder vazio):** Em páginas de produto ou serviço, priorize uma imagem principal grande, real e bem enquadrada (ou gere um ativo visual concreto com `generate_image` quando necessário) em vez de ilustrações abstratas, caixas cinzas de placeholder ou mockups minúsculos.
- **Sem poluição de ícones, grades de fundo e emojis:** Não espalhe emojis em títulos/listas, não use fundos de linhas de grade (*grid patterns*) e não coloque ícones genéricos dentro de quadradinhos coloridos no topo de cada card ou *bento box*. Use ícone apenas quando acelerar a leitura.

## 2. Layout, Navegação e Conversão
- **Nome da marca visível:** O nome/logo da marca deve estar claro e legível logo no topo (sem símbolos abstratos mudos ou tipografia apagada).
- **Menu enxuto (máx. 3 links):** Limite a barra de navegação principal a **no máximo 3 links** essenciais (+ 1 CTA, se necessário). Não lote o header com opções secundárias.
- **Um botão só no Hero:** Evite empilhar 2 ou 3 CTAs concorrentes na dobra inicial (*"Saiba mais"* + *"Ver demo"* + *"Falar com vendas"*). Deixe **uma única ação principal** clara.
- **Render-first sem *login wall* gratuito (`build-application`):** A menos que o usuário peça explicitamente tela de bloqueio, mostre a interface útil/interativa primeiro e solicite login (Google Sign-In) apenas no momento de salvar ou persistir dados reais (nunca simule sessão com `localStorage` ou `local_guest`).
- **Quebre os cards iguais e o "Dashboard por reflexo":** Não transforme páginas comuns em dashboard sem necessidade e não repita automaticamente *"Hero gigante centralizado + grid simétrico de 3 cards idênticos"*. Varie com assimetria intencional, *split layouts*, listas comparativas ou grades editoriais.
- **Sem "boneca russa" nem borda lateral colorida:** Proibido aninhar cards arredondados em 3+ níveis ou caixas com borda dentro de caixas com borda, e proibido usar linha vertical grossa colorida apenas no lado esquerdo de blocos de texto.

## 3. Tipografia (Alinhada ao `modern-web-guidance`)
- **Apaga a etiqueta (*eyebrow* / *headline biscuit pill*):** Proibido colocar pequenas *badges*/pílulas arredondadas (especialmente com bolinha pulsante) acima do `h1`/`h2` por padrão.
- **Títulos muito maiores, fluidos e acessíveis:** Crie contraste real de escala usando unidades relativas (`rem`, nunca `px` fixo para texto) e `clamp()` onde o máximo não exceda `2.5x` o mínimo para preservar zoom de 200% (WCAG 1.4.4) — ex.: `clamp(2.25rem, 1.2rem + 4vw, 4.5rem)` com `letter-spacing` ajustado em tamanhos display. Corpo mínimo de `1rem` (`16px`), `line-height` sem unidade (`1.5`) e largura de leitura limitada a `60ch–75ch`.
- **Quebra de linha equilibrada e zero caixa truncada:** Use `text-wrap: balance` em títulos curtos (sem caixa de borda/fundo justa) e `text-wrap: pretty` em parágrafos. Nunca trave `height` fixo em botões, badges ou cards com texto (use `min-block-size` para suportar WCAG 1.4.12).
- **Tira o itálico artificial:** Não use palavras em itálico no meio de títulos ou subtítulos para simular "ênfase editorial" de template.
- **Fonte com a cara da marca e fallback estável:** Não misture serifas clichês de startup com monoespaçadas fracas apenas para parecer moderno. Escolha tipografia coerente com o domínio e ajuste métricas de fallback para zero CLS.

## 4. Copywriting e Prova Social
- **Fala o que a empresa faz:** O `<h1>` (único por página) e a primeira frase devem dizer objetivamente o que é o produto/serviço e para quem serve — zero metáforas ou jargões (*"soluções inovadoras"*, *"empodere seu fluxo"*, *"próximo nível"*).
- **Texto pela metade:** Corte parágrafos longos pela metade. Use frases curtas, diretas e escaneáveis.
- **Mostra o preço:** Sempre que aplicável (SaaS, produto, extensão, serviço), deixe o preço ou a faixa de valor visível em vez de esconder tudo atrás de *"Consulte-nos"*.
- **Apaga número inventado:** Proibido gerar métricas falsas ou genéricas (*"+10.000 clientes"*, *"99,9% de satisfação"*, *"3x mais rápido"*). Sem dado real fornecido, não exiba contador.
- **Avaliação de verdade:** Não invente depoimentos fictícios com nomes genéricos e fotos de banco. Use apenas provas sociais reais ou omita a seção.

## 5. Guia WebGL, Shaders & 3D Anti-Slop (Nativo Google / Antigravity)
- **Proibido "WebGL de enfeite" (AI 3D Slop):** Nunca adicione globos/esferas de partículas girando, *particle meshes*, ondas wireframe neon, túneis cyber ou shaders abstratos genéricos no fundo do Hero apenas para "parecer tecnológico". Toda cena WebGL/3D deve representar o produto, dado espacial, mapa real ou material físico do domínio com propósito claro.
- **Trava de Features Voláteis (`canvas-html` no `modern-web-guidance`):** Os guias `apply-webgl-shaders`, `interactive-content-in-3d-scenes`, `expose-canvas-content-to-browser-features` e `export-html-media-from-canvas` cobrem `canvas-html` (feature volátil restrita a um único motor). **Nunca burle o gate** rodando `set-allow-volatile-features` por conta própria ou lendo `.md` brutos: se o usuário não pediu explicitamente `canvas-html` nem habilitou features voláteis no projeto, implemente WebGL2 / Three.js / Canvas cross-browser padrão com HTML semântico sincronizado.
- **Orçamento estrito de GPU e Core Web Vitals (LCP / CLS / INP):**
  - **CLS zero e LCP livre:** Reserve espaço explícito no container do `<canvas>` (`aspect-ratio` / dimensões de layout definidas) antes do boot do JS. Carregue engines 3D (Three.js, R3F, OGL, regl) de forma assíncrona fora do caminho crítico do `<h1>` e CTA; em **Astro**, isole todo canvas WebGL em ilha `client:visible` ou `client:idle` (nunca `client:load` travando a página inteira sem necessidade estrita).
  - **Trava de Pixel Ratio e Loop On-Demand:** Limite a resolução do buffer a `Math.min(window.devicePixelRatio, 2)`. Renderize sob demanda em cenas estáticas e **pause obrigatoriamente** o `requestAnimationFrame` quando o canvas sair da viewport (`IntersectionObserver`) ou a aba ficar oculta (`document.hidden` via `visibilitychange`).
  - **Gerenciamento de Memória e Context Loss:** Libere geometrias, materiais, texturas, buffers e programas de shader no unmount (`dispose()` / `gl.delete*`). Trate `webglcontextlost` e `webglcontextrestored` exibindo fallback estático limpo do produto (nunca um retângulo preto ou quebrado).
- **Acessibilidade, Tema e Mapas WebGL:**
  - **Movimento reduzido:** Sob `@media (prefers-reduced-motion: reduce)`, cancele rotações automáticas, distorções contínuas de shader e parallax de câmera — renderize um único quadro estático estável ou imagem real equivalente.
  - **Sem texto preso em pixels:** Nunca prenda títulos, preços, navegação ou CTAs exclusivamente dentro de texturas/shaders WebGL. Mantenha HTML semântico real acessível a leitores de tela, tradução do navegador e indexação (`aria-label` descritivo no `<canvas>` ou camada DOM espelhada).
  - **Sincronia de tema e Google Maps 3D:** Sincronize a cor de limpeza/iluminação do `<canvas>` com `prefers-color-scheme` (ouvindo o evento `change` de `matchMedia` e `themechange`). Em cenas WebGL com `google-maps-platform`, nunca invente coordenadas mockadas e exiba qualquer erro de API/chave em banner visível com `role="alert"`.

## 6. Restrições Técnicas — React, Vite, Astro, CSS e Cloud Run
- **Astro (Islands primeiro):** Mantenha header, footer, hero textual e seções estáticas em `.astro` puro (zero JS no cliente). Hidrate apenas ilhas interativas ou canvases WebGL com `client:visible` ou `client:idle`.
- **React & Vite (Zero bloat + IDs testáveis):** Não instale bibliotecas pesadas de animação para efeitos simples e não prenda listeners contínuos de `scroll` na *main thread* (prefira CSS `animation-timeline`, `IntersectionObserver` ou transições CSS nativas). Atribua `id`s únicos e descritivos a todos os controles interativos (`web-app-development`).
- **CSS / Tokens Limpos e Dark Mode Nativo (`modern-web-guidance`):**
  - Prefira Vanilla CSS com tokens em `:root` (`web-app-development`); use Tailwind apenas quando o projeto já o adotar ou o usuário pedir, centralizando tokens no tema e proibindo classes arbitrárias repetidas (`bg-[#1a1a2e]`, `p-[17px]`).
  - Quando houver suporte a tema claro/escuro, declare `<meta name="color-scheme" content="light dark">` no `<head>` e `color-scheme: light dark;` em `:root`, usando `light-dark()` com fallback `@media (prefers-color-scheme: dark)` em variáveis CSS para evitar *flash* (FOUC) e adaptar scrollbars/controles nativos automaticamente.
- **Acessibilidade Obrigatória:**
  - Nunca remova o foco (`outline-none`) sem aplicar `:focus-visible` com contraste mínimo de **3:1**.
  - Respeite `@media (prefers-reduced-motion: reduce)` em CSS e JS/WebGL.
  - Estados de erro e validação de formulários nunca devem depender apenas da cor da borda; exiba mensagem textual e indicador claro vinculados via `aria-describedby` / `aria-invalid`.
- **Servidor & Deploy Nativo (`build-application`, quando houver backend Node):** Escute em `process.env.PORT || 8080` (`127.0.0.1` localmente e `0.0.0.0` quando `process.env.K_SERVICE` existir), com `"start": "node ..."` no `package.json` e sem criar `Dockerfile` a menos que solicitado.

## 7. Design de Diagramas Técnicos & Editoriais Anti-Slop
Baseado nos padrões abertos de C4 Model, Ilograph, D2, Mermaid (`elk`/`grid`) e W3C WAI / WCAG 2.1:
- **Escolha de implementação (DOM primeiro):**
  - Use **HTML + CSS Grid / Flexbox** para fluxos lineares ou matrizes simples (≤ 8 nós): quebra de linha real, tipografia nativa, acessibilidade completa e *reflow* vertical automático no mobile.
  - Use **SVG inline semântico** ou **Mermaid** (`theme: 'base'` com CSS custom properties `--mermaid-*`, `layout: 'elk'` ou `grid`, `lineHops: 'arc'`) para arquiteturas maiores e grafos com conectores.
  - Reserve **Canvas / WebGL** apenas para grafos massivos (milhares de nós com pan/zoom em 60fps) ou visualização 3D real do domínio.
- **Disciplina de layout e conectores:**
  - Fluxo unidirecional consistente (`LR` ou `TB`), roteamento ortogonal (90°) ancorado em portas cardinais e zero setas bidirecionais genéricas (`<-->`).
  - **Um nível de abstração por diagrama:** não misture rede/DNS, CI/CD, runtime e código em um único "diagrama mestre". Mantenha título (tipo + escopo) e legenda curta para linhas contínuas vs. tracejadas.
  - Proibido "esteira falsa" (`A → B → C → D`) para interações com ida e volta real (use diagrama de sequência).
- **Superfícies, cores e contraste:**
  - Preenchimentos sólidos neutros para 80–90% dos nós, bordas de `1px` a `1.5px` (contraste gráfico mínimo **3:1** — WCAG 1.4.11; evitar linhas finas `<=1px` no limite do *anti-aliasing*) e **no máximo 1 cor de destaque** (ou combinação cor + estilo de traço para daltonismo).
  - Proibido gradientes neon/roxo, *glow*, *drop-shadow* exagerado e animações decorativas (ex.: tracejado "marchando" sem significado).
  - Adapte ao tema claro/escuro via CSS variables (`@media (prefers-color-scheme)` ou `theme: 'auto'`).
- **Rótulos, tipografia e acessibilidade:**
  - Cada nó deve trazer **nome de domínio + tipo/tecnologia** (nunca apenas `"Database"` ou `"Lambda"`). Cada seta precisa de **verbo ou protocolo claro** (evite `"Uses"`).
  - Contraste de texto ≥ **4.5:1**, títulos curtos (2–4 palavras), pilhas sans-serif métrico-compatíveis e `ui-monospace` para portas/endpoints. Nunca encolha texto abaixo de `11px–12px` no mobile (use *reflow* vertical ou container com scroll horizontal).
  - Envolva o SVG em `<figure role="group">` com `<figcaption>` estruturado; no `<svg>`, use `role="img"` + `<title>` como primeiro filho + `<desc>` ligados via `aria-labelledby`.

## Checklist Rápido Antes de Entregar a UI
1. O `<h1>` (único) diz exatamente o que o produto faz, usa escala fluida em `rem`, sem itálico, sem texto com gradiente, sem pílula acima e sem menção à stack técnica?
2. O menu tem no máximo 3 links, o Hero tem apenas 1 botão principal e não há *login wall* bloqueando a tela inicial sem necessidade?
3. Todos os números, preços, coordenadas e avaliações são reais (zero dado ou depoimento inventado, zero placeholder vazio)?
4. Os cards iguais/aninhados foram quebrados, o bege/roxo-neon/glassmorphism excessivo foi eliminado e o texto foi cortado pela metade?
5. Se há WebGL/3D: ele tem função real no produto (zero *particle mesh* decorativo), limita `devicePixelRatio <= 2`, pausa fora da tela, respeita `prefers-reduced-motion`, limpa memória (`dispose`), trata `webglcontextlost`, respeita a trava de `canvas-html` do `modern-web-guidance` e não prende texto/CTAs fora do DOM acessível?
6. Em Astro, o JS do cliente ficou restrito às ilhas interativas (`client:visible` / `client:idle`) e o tema usa `color-scheme` em `:root` + `<meta name="color-scheme">` sem FOUC?
7. Se há diagramas: usam HTML Grid/SVG/Mermaid limpo (zero neon/glow/marcha decorativa), conectores ortogonais rotulados, contraste ≥ 3:1 (traço) / 4.5:1 (texto), `<figure>` + `<figcaption>` + `<title>`/`<desc>` e leitura legível no mobile?