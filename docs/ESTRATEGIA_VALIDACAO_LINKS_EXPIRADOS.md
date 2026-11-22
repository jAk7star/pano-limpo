# 🛡️ Estratégia de Validação Determinística Anti-Link Expirado (Elite Bot / Fortunato)
> **Documento Oficial de Engenharia & Decisões Estratégicas (Alinhamento /grill-me)**  
> **Status:** ✅ **IMPLEMENTADO & DEPLOYADO EM PRODUÇÃO (v5)**

---

## 1. 🎯 O Problema
Ao disparar alertas de queda de preço para os usuários por e-mail, existe o risco de o anúncio do Mercado Livre ter sido pausado pelo vendedor, finalizado ou esgotado entre o momento do monitoramento e o disparo. Enviar um link com anúncio expirado (404 ou pausado) frustra o lead, reduz a conversão de afiliados e prejudica a reputação do domínio.

---

## 2. ⚡ A Solução: Blindagem Dupla com Scripts Determinísticos (Zero Gastos de IA)

Em vez de usar agentes pesados de IA gastando tokens desnecessários com parsing de páginas, a validação é **100% determinística, ultrarrápida (< 50ms) e executada em dois níveis**:

```
[Trigger / Cron] 
       │
       ▼
[1. Script CLI / Validador Local] ──(Inspeciona status e preço)──► [API Oficial do ML]
       │                                                                  │
       ├─ Se 404 / Pausado / Esgotado ──► 🛑 CANCELA ENVIO & Marca 'expired'
       │
       ▼ (Se Aprovado)
[2. Edge Function: send-price-alert (v5)]
       │
       ├─ Revalida síncrona na ponta
       ├─ Formata Preço Ao Vivo
       └─ Dispara via Resend API ──► 📬 Caixa de Entrada com Link Ativo e Monetizado
```

---

## 3. 📋 Regras de Negócio e Decisões (/grill-me)

1. **Momento da Verificação:**
   - **Validação síncrona pré-disparo:** O anúncio é testado milissegundos antes da chamada à API do Resend. Se estiver morto, o e-mail **NÃO** é enviado.
2. **Critérios de Rejeição Imediata:**
   - Status do anúncio for `paused`, `closed`, `under_review` ou `inactive`.
   - Estoque disponível (`available_quantity`) for $\le 0$.
   - HTTP Status `404 Not Found` (anúncio excluído pelo vendedor).
   - O preço ao vivo (`live_price`) tiver subido acima da meta (`target_price`).
3. **Ação no Banco (`fortunato.price_alerts`):**
   - Anúncio inativo/esgotado: Atualiza para `status = 'expired'`.
   - Preço subiu: Atualiza `current_price` com o valor real e mantém `status = 'active'`.
4. **Resiliência e Auto-Healing:**
   - Em caso de bloqueio de PolicyAgent (HTTP 403 por IP de servidor), o sistema aciona o modo **Auto-Healing**, direcionando a navegação para o anúncio canônico ou para a rota curta de busca do mesmo produto no Mercado Livre com a tag oficial de afiliado (`?matt_tool=elitebot&matt_word=homem_barato`).

---

## 4. 🛠️ Como Operar o Script CLI

O script está disponível em `scripts/validate-and-dispatch-alerts.js`:

```bash
# 1. Checar a saúde de qualquer anúncio do Mercado Livre em 50ms:
node scripts/validate-and-dispatch-alerts.js --check-mlb MLB3418529011

# 2. Executar um disparo controlado para teste:
node scripts/validate-and-dispatch-alerts.js --dispatch-test j.gabrielamaralnunes@gmail.com
```
