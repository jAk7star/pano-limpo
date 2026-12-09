# Pano Limpo

**Extensão Chrome para comprar moda masculina e perfumaria no Mercado Livre pelo que a peça realmente vale: raio-X de etiqueta e tecido na página, reputação do vendedor, cupom aplicado e menor preço real dos últimos 90 dias.**

---

## O problema que ninguém vê na foto do anúncio

Você abre um anúncio de *"Camisa de Linho Masculina — 35% OFF"* no Mercado Livre. A foto está bem iluminada, o preço riscado parece vantajoso e o botão **Comprar agora** fica logo abaixo. Só três rolagens para baixo, escondido na ficha técnica, aparece o dado que muda a compra: **Composição: 100% Poliéster**. E o desconto de 35% veio de um preço inflado na véspera.

Extensões comuns de cupom ignoram isso. Elas jogam popups pesados em cima da galeria de fotos, mostram preços velhos de outras lojas ou empurram códigos expirados.

O **Pano Limpo** nasce para entregar **mais do que um rastreador de preço comum**. Você instala esperando um alerta silencioso para quando a peça baixar de valor — e, já no primeiro anúncio aberto, recebe leitura direta da etiqueta, verificação do vendedor, cupom detectado e metas de preço em 1 clique, sem criar conta nem poluir sua tela.

---

## Por que manter o Pano Limpo instalado

| Problema comum no Mercado Livre | O que o Pano Limpo entrega na prática |
| :--- | :--- |
| **Poliéster vendido como linho ou algodão** | Lê a composição real da ficha técnica antes do checkout e sinaliza fibras sintéticas ou couro PU. |
| **Popups cobrindo o botão de compra** | Fica recolhido em uma barra discreta no canto da tela e abre no painel lateral só quando você quer. |
| **Desconto artificial ("metade do dobro")** | Compara o valor atual com a mínima de 90 dias e define metas em 1 clique (`-10%`, `-20%`, `Menor 90d`) sem exigir cadastro. |
| **Dados trocados ao alternar entre abas** | Sincroniza automaticamente título, preço e cupom da aba aberta no momento, sem misturar produtos anteriores. |
| **Busca perdida em anúncios genéricos** | Traz termos refinados por matéria-prima (linho puro, algodão pima, couro legítimo) e peças complementares para montar o guarda-roupa. |

---

## Pano Limpo em uso real no Mercado Livre

### 1. Painel lateral ao vivo com cupom e metas em 1 clique
Ao abrir um anúncio real no Mercado Livre, a extensão identifica o produto, mostra o cupom disponível (`20% OFF Pix`) e permite definir o preço-alvo em 1 clique (`-10%`, `-20%` ou `Menor 90d`):

![SidePanel Pano Limpo em uso real no Mercado Livre](docs/screenshots/02_sidepanel_real_ml.jpg)

### 2. Base Monitorada, Acervo Seed e Peças Complementares
| Base Monitorada & Salvos | Acervo Seed & Critério Têxtil | Peças Complementares & Categorias |
| :---: | :---: | :---: |
| ![Aba Salvos com monitoramento ativo](docs/screenshots/06_salvos_monitoramento_real.png) | ![Acervo Seed e Critério Têxtil](docs/screenshots/07_acervo_seed_criterio_textil.png) | ![Peças Complementares e Categorias no ML](docs/screenshots/08_termos_e_pecas_complementares.png) |

---

## Como testar no Chrome (60 segundos)

### 1. Gerar a extensão
```bash
npm --prefix extension install
npm --prefix extension run build
```

### 2. Carregar no navegador
1. Acesse `chrome://extensions/` e ative o **Modo do desenvolvedor**.
2. Clique em **Carregar sem compactação** e selecione a pasta `extension/dist/`.
3. Abra qualquer página de produto de moda masculina ou perfumaria no **Mercado Livre** para acompanhar preço, cupom e composição em tempo real.

---

## Licença

Projeto proprietário **Pano Limpo**. Todos os direitos reservados.
