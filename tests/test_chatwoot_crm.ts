import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getChatwootConfig,
  saveChatwootConfig,
  getActiveConversationId,
  setActiveConversationId,
  searchContact,
  createContact,
  createConversation,
  getConversationMessages,
  sendMessage,
} from '../extension/src/services/chatwoot.ts';

describe('Suite: Chatwoot CRM & Side Panel Integration', () => {
  it('gerencia configuração padrão e atualização de credenciais do Chatwoot', async () => {
    const initialConfig = await getChatwootConfig();
    assert.strictEqual(initialConfig.enabled, false);
    assert.strictEqual(typeof initialConfig.baseUrl, 'string');

    const updated = await saveChatwootConfig({
      baseUrl: 'https://crm.meudominio.com/',
      apiAccessToken: 'tok_test_12345',
      accountId: '42',
      inboxId: '10',
      enabled: true,
    });

    assert.strictEqual(updated.baseUrl, 'https://crm.meudominio.com');
    assert.strictEqual(updated.apiAccessToken, 'tok_test_12345');
    assert.strictEqual(updated.accountId, '42');
    assert.strictEqual(updated.inboxId, '10');
    assert.strictEqual(updated.enabled, true);

    const reloaded = await getChatwootConfig();
    assert.strictEqual(reloaded.baseUrl, 'https://crm.meudominio.com');
    assert.strictEqual(reloaded.apiAccessToken, 'tok_test_12345');
    assert.strictEqual(reloaded.enabled, true);
  });

  it('gerencia id da conversa ativa no storage', async () => {
    await setActiveConversationId(9876);
    const active = await getActiveConversationId();
    assert.strictEqual(active, 9876);

    await setActiveConversationId(null);
    const cleared = await getActiveConversationId();
    assert.strictEqual(cleared, null);
  });

  it('trata requisições com configuração desabilitada com segurança', async () => {
    const disabledConfig = {
      baseUrl: 'https://app.chatwoot.com',
      apiAccessToken: '',
      accountId: '',
      enabled: false,
    };

    const contact = await searchContact(disabledConfig, 'teste@email.com');
    assert.strictEqual(contact, null);

    const newContact = await createContact(disabledConfig, { name: 'Cliente Teste' });
    assert.strictEqual(newContact, null);

    const conv = await createConversation(disabledConfig, 123);
    assert.strictEqual(conv, null);

    const msgs = await getConversationMessages(disabledConfig, 123);
    assert.deepStrictEqual(msgs, []);

    const sent = await sendMessage(disabledConfig, 123, 'Olá');
    assert.strictEqual(sent, null);
  });

  it('formata adequadamente payload de auditoria do produto no Chatwoot', async () => {
    let interceptedUrl = '';
    let interceptedBody: any = null;

    // Mock temporário global do fetch
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (url: any, init: any) => {
      interceptedUrl = String(url);
      interceptedBody = init?.body ? JSON.parse(init.body) : null;
      return {
        ok: true,
        json: async () => ({
          id: 555,
          account_id: 42,
          inbox_id: 10,
          status: 'open',
          custom_attributes: interceptedBody?.custom_attributes,
        }),
      } as any;
    }) as any;

    try {
      const activeConfig = {
        baseUrl: 'https://app.chatwoot.com',
        apiAccessToken: 'tok_active_999',
        accountId: '42',
        inboxId: '10',
        enabled: true,
      };

      const conv = await createConversation(
        activeConfig,
        888,
        'Gostaria de tirar uma dúvida sobre esta camisa de linho.',
        {
          produto_auditado: 'Camisa Linho Puro Masculina',
          url_origem: 'https://produto.mercadolivre.com.br/MLB-123456',
          preco_capturado: 'R$ 139,90',
          marketplace: 'mercadolivre',
          external_id: 'MLB123456',
          cupom: '10% OFF',
        }
      );

      assert.ok(conv);
      assert.strictEqual(conv.id, 555);
      assert.strictEqual(interceptedUrl, 'https://app.chatwoot.com/api/v1/accounts/42/conversations');
      assert.strictEqual(interceptedBody.contact_id, 888);
      assert.strictEqual(interceptedBody.inbox_id, 10);
      assert.strictEqual(interceptedBody.message.content, 'Gostaria de tirar uma dúvida sobre esta camisa de linho.');
      assert.strictEqual(interceptedBody.custom_attributes.produto_auditado, 'Camisa Linho Puro Masculina');
      assert.strictEqual(interceptedBody.custom_attributes.preco_capturado, 'R$ 139,90');
      assert.strictEqual(interceptedBody.custom_attributes.marketplace, 'mercadolivre');
      assert.strictEqual(interceptedBody.custom_attributes.cupom, '10% OFF');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
