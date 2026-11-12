/**
 * Chatwoot API Service & Chrome Storage Integration
 * 
 * Permite suporte ao vivo, CRM e atendimento dentro do Side Panel da extensão Fortunato,
 * comunicando com instâncias Chatwoot (Cloud ou On-Premises) via REST API v1.
 */

export interface ChatwootConfig {
  baseUrl: string;       // ex: 'https://app.chatwoot.com' ou host customizado
  apiAccessToken: string; // Token de usuário/agente ou API access token do Chatwoot
  accountId: string;     // ID da conta do Chatwoot (ex: '1')
  inboxId?: string;      // ID da caixa de entrada do tipo API / Webhook (opcional)
  enabled: boolean;
}

export interface ChatwootContact {
  id: number;
  name: string;
  email?: string;
  phone_number?: string;
  identifier?: string;
  custom_attributes?: Record<string, any>;
}

export interface ChatwootMessage {
  id: number;
  content: string;
  message_type: 'incoming' | 'outgoing' | 'template'; // 0: incoming, 1: outgoing no Chatwoot
  created_at: number | string;
  sender?: {
    id: number;
    name: string;
    avatar_url?: string;
    type?: string;
  };
}

export interface ChatwootConversation {
  id: number;
  account_id: number;
  inbox_id: number;
  status: 'open' | 'resolved' | 'pending' | 'snoozed';
  messages?: ChatwootMessage[];
  custom_attributes?: Record<string, any>;
}

export interface AuditContextPayload {
  produto_auditado: string;
  url_origem: string;
  preco_capturado?: string | number;
  marketplace?: string;
  external_id?: string;
  cupom?: string;
}

const CHATWOOT_STORAGE_KEY = 'fortunato_chatwoot_config';
const CHATWOOT_ACTIVE_CONV_KEY = 'fortunato_chatwoot_active_conv';

// Fallback em memória para ambientes de teste
const memoryStorage = new Map<string, string>();

function getStorageFallback(key: string): string | null {
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem(key);
  }
  return memoryStorage.get(key) ?? null;
}

function setStorageFallback(key: string, val: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(key, val);
  } else {
    memoryStorage.set(key, val);
  }
}

/**
 * Recupera as credenciais do Chatwoot salvas no chrome.storage.local
 */
export async function getChatwootConfig(): Promise<ChatwootConfig> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get(CHATWOOT_STORAGE_KEY);
    if (res[CHATWOOT_STORAGE_KEY]) {
      return res[CHATWOOT_STORAGE_KEY];
    }
  } else {
    const val = getStorageFallback(CHATWOOT_STORAGE_KEY);
    if (val) {
      try {
        return JSON.parse(val);
      } catch {
        // ignora
      }
    }
  }

  return {
    baseUrl: 'https://app.chatwoot.com',
    apiAccessToken: '',
    accountId: '',
    inboxId: '',
    enabled: false,
  };
}

/**
 * Solicita permissão opcional do Chrome MV3 sob demanda se a URL do Chatwoot for um domínio customizado (on-premises)
 */
export async function requestCustomOriginPermission(baseUrl: string): Promise<boolean> {
  if (typeof chrome === 'undefined' || !chrome.permissions || !chrome.permissions.request) {
    return true;
  }
  try {
    const urlObj = new URL(baseUrl);
    const originPattern = `${urlObj.origin}/*`;
    // Se for o domínio padrão já contemplado no manifest, não precisa pedir
    if (urlObj.hostname.includes('chatwoot.com') || urlObj.hostname.includes('supabase.co')) {
      return true;
    }
    return await chrome.permissions.request({ origins: [originPattern] });
  } catch {
    return false;
  }
}

/**
 * Salva ou atualiza a configuração do Chatwoot no storage
 */
export async function saveChatwootConfig(config: Partial<ChatwootConfig>): Promise<ChatwootConfig> {
  const current = await getChatwootConfig();
  const rawBaseUrl = (config.baseUrl ?? current.baseUrl).trim().replace(/\/+$/, '');

  // Se o usuário informou um domínio customizado, solicita permissão sob demanda
  if (config.enabled && rawBaseUrl) {
    await requestCustomOriginPermission(rawBaseUrl);
  }

  const updated: ChatwootConfig = {
    ...current,
    ...config,
    baseUrl: rawBaseUrl,
    apiAccessToken: (config.apiAccessToken ?? current.apiAccessToken).trim(),
    accountId: (config.accountId ?? current.accountId).trim(),
    inboxId: (config.inboxId ?? current.inboxId ?? '').trim(),
  };

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ [CHATWOOT_STORAGE_KEY]: updated });
  } else {
    setStorageFallback(CHATWOOT_STORAGE_KEY, JSON.stringify(updated));
  }

  return updated;
}

/**
 * Recupera o ID da conversa ativa do storage
 */
export async function getActiveConversationId(): Promise<number | null> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get(CHATWOOT_ACTIVE_CONV_KEY);
    return res[CHATWOOT_ACTIVE_CONV_KEY] ? Number(res[CHATWOOT_ACTIVE_CONV_KEY]) : null;
  }
  const val = getStorageFallback(CHATWOOT_ACTIVE_CONV_KEY);
  return val ? Number(val) : null;
}

/**
 * Grava o ID da conversa ativa
 */
export async function setActiveConversationId(convId: number | null): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    if (convId === null) {
      await chrome.storage.local.remove(CHATWOOT_ACTIVE_CONV_KEY);
    } else {
      await chrome.storage.local.set({ [CHATWOOT_ACTIVE_CONV_KEY]: convId });
    }
  } else {
    if (convId === null) {
      memoryStorage.delete(CHATWOOT_ACTIVE_CONV_KEY);
      if (typeof localStorage !== 'undefined') localStorage.removeItem(CHATWOOT_ACTIVE_CONV_KEY);
    } else {
      setStorageFallback(CHATWOOT_ACTIVE_CONV_KEY, String(convId));
    }
  }
}

/**
 * Helper para cabeçalhos de requisição à API v1 do Chatwoot
 */
function buildHeaders(config: ChatwootConfig): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'api_access_token': config.apiAccessToken,
  };
}

/**
 * Busca ou localiza um contato no Chatwoot por email ou telefone
 */
export async function searchContact(
  config: ChatwootConfig,
  query: string
): Promise<ChatwootContact | null> {
  if (!config.enabled || !config.apiAccessToken || !config.accountId || !query.trim()) {
    return null;
  }

  try {
    const url = `${config.baseUrl}/api/v1/accounts/${config.accountId}/contacts/search?q=${encodeURIComponent(query.trim())}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(config),
    });

    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.payload && Array.isArray(data.payload) && data.payload.length > 0) {
      return data.payload[0] as ChatwootContact;
    }
    return null;
  } catch (err) {
    console.warn('[Chatwoot] Erro ao pesquisar contato:', err);
    return null;
  }
}

/**
 * Cria um novo contato no Chatwoot
 */
export async function createContact(
  config: ChatwootConfig,
  contactData: { name: string; email?: string; phone_number?: string; identifier?: string; custom_attributes?: Record<string, any> }
): Promise<ChatwootContact | null> {
  if (!config.enabled || !config.apiAccessToken || !config.accountId) {
    return null;
  }

  try {
    const url = `${config.baseUrl}/api/v1/accounts/${config.accountId}/contacts`;
    const res = await fetch(url, {
      method: 'POST',
      headers: buildHeaders(config),
      body: JSON.stringify(contactData),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return data?.payload?.contact || null;
  } catch (err) {
    console.warn('[Chatwoot] Erro ao criar contato:', err);
    return null;
  }
}

/**
 * Cria uma nova conversa vinculada a um contato e enriched com os dados de auditoria do produto
 */
export async function createConversation(
  config: ChatwootConfig,
  contactId: number,
  initialMessage?: string,
  auditContext?: AuditContextPayload
): Promise<ChatwootConversation | null> {
  if (!config.enabled || !config.apiAccessToken || !config.accountId) {
    return null;
  }

  try {
    const url = `${config.baseUrl}/api/v1/accounts/${config.accountId}/conversations`;
    const body: Record<string, any> = {
      contact_id: contactId,
      status: 'open',
    };

    if (config.inboxId) {
      body.inbox_id = Number(config.inboxId);
    }

    if (auditContext) {
      body.custom_attributes = {
        produto_auditado: auditContext.produto_auditado,
        url_origem: auditContext.url_origem,
        preco_capturado: String(auditContext.preco_capturado || ''),
        marketplace: auditContext.marketplace || 'mercadolivre',
        external_id: auditContext.external_id || '',
        cupom: auditContext.cupom || '',
      };
    }

    if (initialMessage) {
      body.message = {
        content: initialMessage,
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: buildHeaders(config),
      body: JSON.stringify(body),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const conv = data as ChatwootConversation;
    if (conv && conv.id) {
      await setActiveConversationId(conv.id);
    }
    return conv;
  } catch (err) {
    console.warn('[Chatwoot] Erro ao criar conversa:', err);
    return null;
  }
}

/**
 * Busca as mensagens de uma conversa existente
 */
export async function getConversationMessages(
  config: ChatwootConfig,
  conversationId: number
): Promise<ChatwootMessage[]> {
  if (!config.enabled || !config.apiAccessToken || !config.accountId || !conversationId) {
    return [];
  }

  try {
    const url = `${config.baseUrl}/api/v1/accounts/${config.accountId}/conversations/${conversationId}/messages`;
    const res = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(config),
    });

    if (!res.ok) return [];
    const data = await res.json();
    if (data && data.payload && Array.isArray(data.payload)) {
      return data.payload.map((m: any) => ({
        id: m.id,
        content: m.content,
        message_type: m.message_type === 0 ? 'incoming' : m.message_type === 1 ? 'outgoing' : 'template',
        created_at: m.created_at,
        sender: m.sender,
      }));
    }
    return [];
  } catch (err) {
    console.warn('[Chatwoot] Erro ao buscar mensagens:', err);
    return [];
  }
}

/**
 * Envia uma nova mensagem dentro de uma conversa ativa
 */
export async function sendMessage(
  config: ChatwootConfig,
  conversationId: number,
  content: string,
  isPrivateNote: boolean = false
): Promise<ChatwootMessage | null> {
  if (!config.enabled || !config.apiAccessToken || !config.accountId || !conversationId || !content.trim()) {
    return null;
  }

  try {
    const url = `${config.baseUrl}/api/v1/accounts/${config.accountId}/conversations/${conversationId}/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: buildHeaders(config),
      body: JSON.stringify({
        content: content.trim(),
        message_type: isPrivateNote ? 'activity' : 'outgoing',
        private: isPrivateNote,
      }),
    });

    if (!res.ok) return null;
    const m = await res.json();
    return {
      id: m.id,
      content: m.content,
      message_type: m.message_type === 0 ? 'incoming' : 'outgoing',
      created_at: m.created_at,
      sender: m.sender,
    };
  } catch (err) {
    console.warn('[Chatwoot] Erro ao enviar mensagem:', err);
    return null;
  }
}
