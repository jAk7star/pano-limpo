# Product Marketing Context

**Document version:** v4
**Last updated:** 2026-11-17

## Product Overview
**One-liner:** Fortunato • Radar de Oportunidades: Moda custo-benefício para um visual de autoridade no Mercado Livre.
**What it does:** O Fortunato é uma extensão Chrome Manifest V3 que vigia oportunidades reais de preço no Mercado Livre, detecta cupons ocultos e entrega curadoria de estilo masculino minimalista assinada por Jaques (Guia do Guarda-Roupa Essencial). Permite criar alertas de preço com 1 clique (`-10%`, `-20%`, `Menor 90d`) através de uma pílula discreta no canto da tela (`👔 FORTUNATO • RADAR`) e um SidePanel sóbrio.
**Brand Architecture:**
- **Software / Extensão:** *Fortunato • Radar de Oportunidades*
- **Curadoria & Linha Editorial:** *Jaques • Guia do Guarda-Roupa Essencial*
- **Tese de Valor:** Moda custo-benefício para um visual de autoridade (minimalismo funcional e peças curinga no Mercado Livre).
**Product category:** Extensão Chrome de Compras / Radar de Preços & Curadoria de Estilo Masculino
**Product type:** Extensão Chrome (MV3) + Plataforma de Curadoria Editorial e Alertas (B2C / Affiliate & Newsletter)
**Business model:** Gratuito para o usuário final (monetizado via links de afiliados verificados do Mercado Livre com Auto-Healing e newsletter de estilo).

## Target Audience
**Target Audience (B2C):** Homens brasileiros (20 a 45 anos) que compram moda masculina, calçados, relógios, perfumes e cosméticos/grooming online.
**Primary use case:** Comprar itens de estilo e cuidado pessoal no Mercado Livre no momento exato de menor preço ou com cupom ativo, sem cair em falsas promoções ("metade do dobro") ou perder tempo em comparadores poluídos.
**Jobs to be done:**
- Saber instantaneamente se o preço atual de um produto no Mercado Livre está caro ou em oportunidade real.
- Configurar um alerta rápido de preço-alvo (`-10%`, `-20%` ou menor preço em 90 dias) sem cadastro burocrático.
- Encontrar cupons aplicáveis diretamente na página do produto sem testar códigos expirados.
**Use cases:**
- Comprador avaliando um perfume importado, bota de couro ou camisa de alfaiataria no Mercado Livre que quer ser avisado quando o preço cair 15%.
- Usuário navegando no Mercado Livre que vê a pílula discreta no canto inferior direito mostrando o preço monitorado e abre o painel para salvar o item na lista de desejos.

## Problems & Pain Points
**Core problem:** Os preços no e-commerce oscilam diariamente e as extensões tradicionais de cupom/preço são invasivas, lentas, cheias de popups que tampam o botão de compra e cheias de links quebrados de lojas irrelevantes.
**Why alternatives fall short:**
- Extensões genéricas de cashback/cupom injetam modais agressivos sobre a galeria de fotos e botões de compra.
- Comparadores multi-loja exibem preços desatualizados (cache velho) ou redirecionam para páginas mortas.
- Falta de foco no público masculino (misturam eletrodomésticos e itens genéricos sem curadoria estética).
**What it costs them:** Dinheiro perdido pagando preço cheio por falta de timing, tempo desperdiçado caçando cupons falsos e frustração visual ao navegar.
**Emotional tension:** Dúvida ("Será que semana que vem baixa mais?") e desconfiança de extensões que parecem spam.

## Competitive Landscape
**Direct:** Buscapé / Zoom / Méliuz (extensões) — falham por serem pesadas, exibirem comparativos multi-loja artificiais ou desatualizados e poluírem a interface da loja.
**Secondary:** Grupos de ofertas no Telegram/WhatsApp — exigem acompanhamento constante do feed e geram ansiedade, em vez de monitorar especificamente o item que o homem já escolheu.
**Indirect:** Planilhas manuais ou deixar o produto esquecido no carrinho do Mercado Livre — não notificam proativamente quedas históricas nem detectam cupons ocultos.

## Differentiation
**Key differentiators:**
- **Single-Store Focus (Mercado Livre):** Dados 100% diretos e verificados da aba ativa do Mercado Livre, zero falsas comparações multi-loja e zero redirecionamentos quebrados.
- **Discrete Floating Pill Protocol:** Começa sempre como uma pílula flutuante minimalista (`👔 HAM • GUIA R$ X,XX ▲`) no canto inferior direito que nunca obstrui botões de compra ou seletores de quantidade.
- **Tab-First Sync (Zero Cache Velho):** Extrai o contexto ao vivo da URL ativa sem exibir produtos antigos em cache quando o usuário troca de aba.
- **1-Click Smart Targets:** Botões rápidos de meta (`-10%`, `-20%`, `Menor 90d`) + captura opcional de e-mail para alertas e newsletter de estética masculina.
**How we do it differently:** Design dark mode de alto contraste, grid matemático de 8px, isolamento completo via Shadow DOM e engenharia leve sem bloat.
**Why that's better:** Respeita a experiência de compra do usuário, carrega instantaneamente e entrega utilidade real em menos de 3 segundos.
**Why customers choose us:** Confiança, estética sóbria masculina e precisão cirúrgica nos preços do Mercado Livre.

## Objections
| Objection | Response |
|-----------|----------|
| "Essa extensão vai deixar meu navegador lento ou cheio de propaganda?" | O Elite-Bot roda em Shadow DOM isolado com uma única pílula discreta no canto da tela. Zero popups automáticos, zero anúncios intrusivos e zero rastreamento fora do produto ativo. |
| "Preciso criar conta com senha para monitorar um preço?" | Não. Você define metas de preço (`-10%`, `-20%`) com 1 clique diretamente na extensão e só informa o e-mail se quiser receber alertas externos e curadoria. |
| "Os preços mostrados são reais ou links patrocinados?" | Lemos diretamente o DOM e o anúncio ativo do Mercado Livre na sua aba em tempo real — sem lojas fantasmas ou links quebrados. |

**Anti-persona:** Caçadores de bugs/cupons de centavos em dezenas de lojas desconhecidas ou usuários que buscam cashback genérico em supermercados.

## Switching Dynamics
**Push:** Cansado de extensões barulhentas que abrem sozinhas, falham nos cupons e atrapalham o checkout.
**Pull:** Interface dark mode elegante, feita sob medida para o homem que valoriza estilo e compra com inteligência no Mercado Livre.
**Habit:** Deixar produtos salvos apenas nos favoritos do navegador e esquecer de checar o preço.
**Anxiety:** Receio de instalar mais uma extensão que polua a tela do navegador.

## Customer Language
**How they describe the problem:**
- "Nunca sei se esse preço no Mercado Livre está bom de verdade ou se subiram ontem."
- "Essas extensões de cupom só abrem propaganda na frente do botão de comprar."
**How they describe us:**
- "O radar discreto no canto da tela que avisa a hora certa de comprar no Mercado Livre."
**Words to use:** Preço-alvo, queda real, curadoria masculina, cupom detectado, menor preço 90d, discreto, direto ao ponto, custo-benefício inteligente.
**Words to avoid:** "Imperdível!", "Última chance!", "Milagroso", jargões técnicos robóticos, promessas exageradas de desconto garantido.
**Glossary:**
| Term | Meaning |
|------|---------|
| Pílula HAM (`👔 HAM • GUIA`) | Widget flutuante compacto no canto inferior direito da página de produto no Mercado Livre |
| Smart Target (`-10%`, `-20%`, `Menor 90d`) | Atalhos de 1 clique para definir o preço desejado de alerta |
| Guia do Homem Barato | Marca e ecossistema editorial de estilo masculino acessível ligado ao Elite-Bot |

## Brand Voice
| Attribute | Means | Doesn't mean | Example line |
|-----------|-------|--------------|--------------|
| Sóbrio & Direto | Vai direto ao número, ao cupom e à decisão de compra com clareza | Frio, robótico ou acadêmico | "Cupom ativo detectado. Defina seu alvo em 1 clique." |
| Confiável & Verificado | Mostra apenas dados reais extraídos do anúncio ativo | Criar urgência falsa ou contadores regressivos mentirosos | "Preço atual monitorado direto no Mercado Livre. Sem taxas ocultas." |
| Estética Minimalista | Texto curto, escaneável, respeitando o respiro visual (grid 8px) | Blocos longos de texto ou excesso de emojis | "👔 HAM • GUIA R$ 189,90 ▲" |

**Tone by context:**
- Support / UI: Claro, prestativo e conciso (máximo 1-2 frases por instrução).
- Launch / Landing Page: Confiante, focado em estilo masculino inteligente e economia sem esforço.
- Errors / Empty States: Transparente e acionável ("Abra um anúncio do Mercado Livre para monitorar o preço em tempo real.").
- Social / Newsletter: Conversa de igual para igual, como um amigo que entende de estilo masculino e sabe onde comprar bem.
**Terms we own:** Guia do Homem Barato, Pílula HAM, Alerta de 1 Clique, Compra Inteligente Masculina.
**Never use (and why):** Termos de "hype" de afiliados genéricos ("BUGOU!", "CORRE!") — destroem a percepção de marca masculina premium/acessível.

## Email & SMS Positioning (Natural Voice & Tone)

### 1. Filosofia de Conversa (Zero AI/Affiliate Tells)
- **Quem fala:** Jaques (curador e criador do *Guia do Guarda-Roupa Essencial*), não um bot genérico de cupons ou disparador automático.
- **Como fala:** Como um amigo que entende de proporção, caimento e tecidos nobres, orientando o homem a ter um visual de autoridade gastando pouco no Mercado Livre.
- **O que elimina:** Emojis apelativos (`⚡`, `🔥`, `🚨`), palavras de infoproduto ("Oportunidade!", "Última chance!", "Imperdível!"), botões agressivos ("GARANTIR DESCONTO AGORA") e títulos de 80 caracteres copiados do anúncio do Mercado Livre.

### 2. Anatomia do E-mail Natural
- **Assunto (Subject):** Minúsculas ou caixa natural, nome curto da peça e valor sem enrolação:
  - *Exemplo:* `aquela camisa de linho no ML baixou pra R$ 132`
  - *Exemplo:* `a peça que você salvou no radar bateu a meta (R$ 132)`
- **Abertura:** Direta e despretensiosa:
  - *"Fala meu caro, passando rápido só pra te avisar que aquela peça que você deixou no radar do Mercado Livre acabou de bater o preço que você queria."*
- **Apresentação de Preço:** Limpa, discreta e integrada ao design Dark Mode (sem caixas de preço berrantes estilo varejo tradicional).
- **CTA Sóbrio:**
  - *"Conferir o anúncio no Mercado Livre →"* ou *"Ver no Mercado Livre →"*.
- **Dica Prática de Estilo (O Diferencial de Autoridade):**
  - Breve conselho consultivo sobre combinação, tecido ou caimento (ex: *"Dica rápida: essa peça funciona muito bem com jeans escuro ou calça de sarja; confira a tabela de medidas do vendedor antes de fechar."*).
- **Assinatura Pessoal:**
  - *"Abraço,<br>Jaques • Guia do Guarda-Roupa Essencial"*

### 3. Anatomia do SMS & WhatsApp (Ping Rápido de Bolso)
- **Formato:** 1 a 2 linhas diretas, sem links encurtados suspeitos ou caps lock:
  - *"Fala [Nome]! Aquela camisa de linho que você salvou no radar bateu seu alvo: tá R$ 132 agora. Link direto com estoque e cupom: [link] — Jaques • Guia do Guarda-Roupa Essencial"*
- **Frequência:** Apenas para quedas reais de preço e gatilhos solicitados pelo usuário, respeitando quiet hours (9h às 20h).

## Lead Magnet Strategy: "O Dossiê das 12 Peças Curinga do Mercado Livre"

### 1. Proposta de Valor do Lead Magnet
- **Promessa:** 12 peças fundamentais do Mercado Livre que geram 30+ combinações para um visual de autoridade, gastando menos de R$ 900 no total.
- **Formato:** Página Interativa Mobile-First de leitura em 3 minutos + links diretos para cada anúncio oficial com botão de 1-clique para ativar o Radar do Fortunato.
- **As 12 Peças Estratégicas:**
  1. Camisa de linho puro manga longa (areia/branca)
  2. Camiseta algodão pima gola redonda (preta/off-white)
  3. Calça chino de sarja com elastano (marinho ou cáqui)
  4. Calça alfaiataria em poliéster com viscose (cinza chumbo)
  5. Jeans escuro clássico corte reto sem puídos
  6. Blazer estruturado casual desconstruído
  7. Jaqueta overshirt em sarja pesada
  8. Suéter / Tricot gola careca em ponto fino
  9. Tênis de couro legítimo branco minimalista
  10. Bota chelsea em couro legítimo marrom café
  11. Cinto de couro legítimo com fivela retangular fosca
  12. Perfume amadeirado aromático versátil assinatura

### 2. Sequência de Nurturing (3 Pings Sóbrios)
- **Ping 0 (Imediato):** Entrega do link do Dossiê interativo + boas-vindas do Jaques explicando a tese do visual de autoridade sem gastar fortuna.
- **Ping 1 (48h depois):** O segredo do caimento da Peça nº 3 (como escolher calça de sarja/alfaiataria no ML sem errar no quadril e na bainha).
- **Ping 2 (Sábado 10h):** Radar de Oportunidades da Semana: 3 achados do Guarda-Roupa Essencial que atingiram a mínima de 90 dias no Mercado Livre.

## Proof Points
**Metrics:** 53 asserções automatizadas de qualidade (E2E harness), zero impacto de layout (Shadow DOM isolado), sincronização instantânea Tab-First.
**Value themes:**
| Theme | Proof |
|-------|-------|
| Zero Intrusão Visual | Widget inicia 100% recolhido na pílula discreta sem cobrir botões do Mercado Livre |
| Precisão em Tempo Real | Extração direta da URL/DOM ativo (`extractProductFromTabUrl`) eliminando cache obsoleto |
| Autoridade & Custo-Benefício | Curadoria do Guarda-Roupa Essencial focada em tecidos duráveis e corte alinhado |

## Goals
**Business goal:** Aumentar a base de usuários ativos da extensão Chrome, a retenção de produtos monitorados e a captura de e-mails qualificados para a newsletter estética.
**Conversion action:** Instalar a extensão / Clicar na pílula do radar para definir um alerta de preço (`Salvar Alerta`) e cadastrar o e-mail.

## Learnings
*Decisions and tested lessons. Newest first. Keep it to about 20 active entries.*
| Date | Learning | Evidence | Applies to | Status |
|------|----------|----------|------------|--------|
| 2026-11-17 | Exibir a economia em Reais no botão primário (`Ativar Alerta • Economizar R$ X,XX`) elimina esforço cognitivo de cálculo mental (Nielsen H6 + Loss Aversion) | Implementado em `PriceAlertForm.tsx` após auditoria Nielsen + CRO | SidePanel, Popup, CRO | active |
| 2026-11-17 | Explicitar que o alerta nativo do Chrome já está incluso e posicionar o e-mail opcional com o benefício do Dossiê Semanal reduz fricção de dúvida (Nielsen H10 + Hormozi Value Stack) | Implementado em `PriceAlertForm.tsx` | SidePanel, Lead Capture | active |
| 2026-11-17 | Reposicionamento para "Fortunato • Radar de Oportunidades" assinado por "Jaques • Guia do Guarda-Roupa Essencial" eleva a percepção de autoridade e afasta conotações populares de "descontão" | Decisão /grill-me & Lead Magnet | Branding, E-mails, Ads | active |
| 2026-11-17 | E-mails com tom pessoal assinado e assuntos em minúsculas naturais geram mais engajamento do que templates promocionais com emojis de choque | Alinhamento /grill-me & Skill Product-Marketing | E-mails, SMS, WhatsApp | active |
| 2026-11-17 | Foco exclusivo no Mercado Livre gera mais confiança do que cards multi-loja com links quebrados | Auditoria de UX & Arquitetura Elite-Bot | Popup, SidePanel, Landing Page | active |
| 2026-11-17 | Iniciar o widget como pílula flutuante discreta evita rejeição por obstrução de botões de compra | Contrato Clean UX (`AGENTS.md`) | Content Script, CRO | active |

## Changelog
*Newest first. One line per revision: what changed and why.*
- v4 (2026-11-17) — Aplicados Quick Wins da auditoria combinada Nielsen + Marketing Skills em `PriceAlertForm.tsx` e `initialLandingData.ts` (ancoragem de economia em R$ no CTA, legenda de alerta nativo do Chrome incluso e alinhamento do Hero da Landing Page).
- v3 (2026-11-17) — Reposicionamento oficial: Software "Fortunato • Radar de Oportunidades", Guia editorial "Jaques • Guia do Guarda-Roupa Essencial", promessa "Moda custo-benefício para um visual de autoridade" e especificação do Lead Magnet "O Dossiê das 12 Peças Curinga do Mercado Livre" com sequência de 3 pings sóbrios.
- v2 (2026-11-17) — Adicionada seção de Email & SMS Positioning definindo voz natural, eliminação de "AI tells" e ping rápido no WhatsApp/SMS.
- v1 (2026-11-17) — Initial context auto-drafted from Elite-Bot architecture and Clean UX contract.
