import React, { useState, useEffect } from 'react';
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
  ChatwootConfig,
  ChatwootMessage,
} from '../../services/chatwoot.ts';
import { ActiveProductContext } from '../../services/storage.ts';
import {
  MessageSquare,
  Send,
  Settings,
  User,
  ShoppingBag,
  ExternalLink,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  X,
} from 'lucide-react';

interface ChatwootPanelProps {
  activeProduct: ActiveProductContext | null;
  onClose?: () => void;
}

export const ChatwootPanel: React.FC<ChatwootPanelProps> = ({
  activeProduct,
  onClose,
}) => {
  const [config, setConfig] = useState<ChatwootConfig>({
    baseUrl: 'https://app.chatwoot.com',
    apiAccessToken: '',
    accountId: '',
    inboxId: '',
    enabled: false,
  });

  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<ChatwootMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);

  // Form de contato inicial
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [hasStartedChat, setHasStartedChat] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Carrega configurações e conversa ativa
  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const conf = await getChatwootConfig();
        setConfig(conf);

        if (!conf.enabled || !conf.apiAccessToken || !conf.accountId) {
          setIsConfigOpen(true);
          setLoading(false);
          return;
        }

        const convId = await getActiveConversationId();
        if (convId) {
          setActiveConvId(convId);
          setHasStartedChat(true);
          const msgs = await getConversationMessages(conf, convId);
          setMessages(msgs);
        }
      } catch (err) {
        console.error('[ChatwootPanel] Falha na inicialização:', err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // Polling leve para novas mensagens se a conversa estiver aberta
  useEffect(() => {
    if (!config.enabled || !activeConvId) return;

    const interval = setInterval(async () => {
      try {
        const msgs = await getConversationMessages(config, activeConvId);
        if (msgs.length > 0) {
          setMessages(msgs);
        }
      } catch (err) {
        // silencioso
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [config, activeConvId]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await saveChatwootConfig(config);
      setConfig(updated);
      setIsConfigOpen(false);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg('Erro ao salvar as credenciais.');
    }
  };

  const handleStartConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) {
      setErrorMsg('Por favor informe seu nome.');
      return;
    }

    setSending(true);
    setErrorMsg('');

    try {
      // 1. Procura ou cria contato
      let contact = null;
      if (userEmail.trim()) {
        contact = await searchContact(config, userEmail.trim());
      } else if (userPhone.trim()) {
        contact = await searchContact(config, userPhone.trim());
      }

      if (!contact) {
        contact = await createContact(config, {
          name: userName.trim(),
          email: userEmail.trim() || undefined,
          phone_number: userPhone.trim() || undefined,
        });
      }

      if (!contact || !contact.id) {
        throw new Error('Não foi possível identificar ou criar o contato no Chatwoot.');
      }

      // 2. Prepara o contexto de auditoria do produto ativo
      const auditPayload = activeProduct
        ? {
            produto_auditado: activeProduct.title,
            url_origem: activeProduct.url,
            preco_capturado: activeProduct.price ? `R$ ${activeProduct.price.toFixed(2)}` : undefined,
            marketplace: activeProduct.marketplace,
            external_id: activeProduct.externalId,
            cupom: activeProduct.coupon,
          }
        : undefined;

      const initialText = activeProduct
        ? `Olá! Estou analisando o produto "${activeProduct.title.slice(0, 80)}" e gostaria de suporte.`
        : 'Olá! Gostaria de conversar com a equipe de curadoria.';

      // 3. Cria a conversa
      const conv = await createConversation(config, contact.id, initialText, auditPayload);
      if (conv && conv.id) {
        setActiveConvId(conv.id);
        setHasStartedChat(true);
        const msgs = await getConversationMessages(config, conv.id);
        setMessages(msgs.length > 0 ? msgs : [
          {
            id: Date.now(),
            content: initialText,
            message_type: 'outgoing',
            created_at: Date.now(),
          }
        ]);
      } else {
        throw new Error('Falha ao abrir a conversa na API do Chatwoot.');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Falha ao iniciar o chat.');
    } finally {
      setSending(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConvId) return;

    const content = inputText.trim();
    setInputText('');
    setSending(true);

    try {
      const msg = await sendMessage(config, activeConvId, content);
      if (msg) {
        setMessages((prev) => [...prev, msg]);
      } else {
        // Mock visual temporário para manter a UI reativa
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now(),
            content,
            message_type: 'outgoing',
            created_at: Date.now(),
          },
        ]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  const handleEndChat = async () => {
    await setActiveConversationId(null);
    setActiveConvId(null);
    setHasStartedChat(false);
    setMessages([]);
  };

  return (
    <div className="flex flex-col h-full bg-[#0F1012] text-[#F1F2F5] select-none font-sans">
      {/* Topo do painel Chatwoot */}
      <div className="px-4 py-3 bg-[#16181D] border-b border-[#22242B] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#C85A32]/10 border border-[#C85A32]/30 flex items-center justify-center text-[#C85A32]">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold font-display uppercase tracking-wider text-[#F1F2F5]">
              Consultor & Suporte
            </h3>
            <p className="text-[10px] text-[#94A3B8]">
              {config.enabled ? 'Chatwoot Conectado' : 'Configuração Necessária'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsConfigOpen(!isConfigOpen)}
            className="w-7 h-7 rounded-lg bg-[#1E2028] hover:bg-[#262830] border border-[#2E313B] text-[#94A3B8] hover:text-[#F1F2F5] flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
            title="Configurações da Conexão Chatwoot"
            aria-label="Configurações da Conexão Chatwoot"
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg bg-[#1E2028] hover:bg-[#262830] border border-[#2E313B] text-[#94A3B8] hover:text-[#F1F2F5] flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
              title="Fechar painel do Chatwoot"
              aria-label="Fechar painel do Chatwoot"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Mini Card do Produto Auditado (se houver) */}
      {activeProduct && (
        <div className="px-4 py-2 bg-[#121316] border-b border-[#22242B] flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded bg-[#1A1C22] border border-[#262830] overflow-hidden flex items-center justify-center shrink-0">
            {activeProduct.imageUrl ? (
              <img
                src={activeProduct.imageUrl}
                alt={activeProduct.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <ShoppingBag className="w-4 h-4 text-[#94A3B8]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[9px] font-mono uppercase tracking-wider text-[#C85A32]">
              Contexto do Produto
            </span>
            <p className="text-[11px] font-medium text-[#F1F2F5] truncate leading-tight">
              {activeProduct.title}
            </p>
          </div>
          {activeProduct.price && (
            <span className="text-xs font-mono font-bold text-[#22C55E] shrink-0">
              R$ {activeProduct.price.toFixed(2).replace('.', ',')}
            </span>
          )}
        </div>
      )}

      {/* Conteúdo Principal */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col justify-between">
        {isConfigOpen ? (
          /* Formulário de Configuração do Chatwoot */
          <form onSubmit={handleSaveConfig} className="space-y-3">
            <div className="p-3 rounded-xl bg-[#16181D] border border-[#262830] space-y-3">
              <h4 className="text-xs font-semibold text-[#F1F2F5] flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-[#C85A32]" />
                Credenciais Chatwoot (REST v1)
              </h4>

              <div>
                <label htmlFor="chatwoot-base-url" className="block text-[10px] font-mono uppercase text-[#94A3B8] mb-1">
                  Base URL (Chatwoot Cloud ou On-Premise)
                </label>
                <input
                  id="chatwoot-base-url"
                  type="text"
                  value={config.baseUrl}
                  onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                  placeholder="https://app.chatwoot.com"
                  aria-label="Chatwoot Base URL"
                  className="w-full h-8 px-2.5 rounded-lg bg-[#0F1012] border border-[#262830] text-xs text-[#F1F2F5] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32]"
                />
              </div>

              <div>
                <label htmlFor="chatwoot-access-token" className="block text-[10px] font-mono uppercase text-[#94A3B8] mb-1">
                  API Access Token (Agente ou Conta)
                </label>
                <input
                  id="chatwoot-access-token"
                  type="password"
                  value={config.apiAccessToken}
                  onChange={(e) => setConfig({ ...config, apiAccessToken: e.target.value })}
                  placeholder="Seu token de API do Chatwoot"
                  aria-label="API Access Token do Chatwoot"
                  className="w-full h-8 px-2.5 rounded-lg bg-[#0F1012] border border-[#262830] text-xs text-[#F1F2F5] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="chatwoot-account-id" className="block text-[10px] font-mono uppercase text-[#94A3B8] mb-1">
                    Account ID
                  </label>
                  <input
                    id="chatwoot-account-id"
                    type="text"
                    value={config.accountId}
                    onChange={(e) => setConfig({ ...config, accountId: e.target.value })}
                    placeholder="1"
                    aria-label="Account ID do Chatwoot"
                    className="w-full h-8 px-2.5 rounded-lg bg-[#0F1012] border border-[#262830] text-xs text-[#F1F2F5] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32]"
                  />
                </div>

                <div>
                  <label htmlFor="chatwoot-inbox-id" className="block text-[10px] font-mono uppercase text-[#94A3B8] mb-1">
                    Inbox ID (Opcional)
                  </label>
                  <input
                    id="chatwoot-inbox-id"
                    type="text"
                    value={config.inboxId || ''}
                    onChange={(e) => setConfig({ ...config, inboxId: e.target.value })}
                    placeholder="ex: 12"
                    aria-label="Inbox ID do Chatwoot (opcional)"
                    className="w-full h-8 px-2.5 rounded-lg bg-[#0F1012] border border-[#262830] text-xs text-[#F1F2F5] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                  aria-label="Habilitar Integração Chatwoot"
                  className="rounded border-[#262830] text-[#C85A32] focus:ring-0 focus-visible:ring-2 focus-visible:ring-[#C85A32]"
                />
                <span className="text-xs text-[#CBD5E1]">Habilitar Integração Chatwoot</span>
              </label>
            </div>

            {errorMsg && (
              <p className="text-xs text-red-400 bg-red-950/20 border border-red-800/30 p-2 rounded-lg" role="alert">
                {errorMsg}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 h-8 rounded-lg bg-[#C85A32] hover:bg-[#D96B43] text-white text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
              >
                Salvar Credenciais
              </button>
              <button
                type="button"
                onClick={() => setIsConfigOpen(false)}
                className="px-3 h-8 rounded-lg bg-[#1E2028] hover:bg-[#262830] text-xs text-[#94A3B8] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
              >
                Voltar
              </button>
            </div>
          </form>
        ) : !config.enabled || !config.apiAccessToken ? (
          /* Aviso de configuração ausente */
          <div className="text-center py-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#C85A32]/10 border border-[#C85A32]/20 flex items-center justify-center text-[#C85A32] mx-auto">
              <Settings className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[#F1F2F5]">Conecte seu CRM Chatwoot</h4>
            <p className="text-xs text-[#94A3B8] max-w-xs mx-auto leading-relaxed">
              Atenda leads, fornecedores ou tire dúvidas sobre peças do acervo diretamente no Side Panel.
            </p>
            <button
              type="button"
              onClick={() => setIsConfigOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#C85A32] hover:bg-[#D96B43] text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              Configurar Token do Chatwoot
            </button>
          </div>
        ) : !hasStartedChat ? (
          /* Formulário de Identificação Inicial */
          <form onSubmit={handleStartConversation} className="space-y-3 my-auto">
            <div className="p-4 rounded-xl bg-[#16181D] border border-[#262830] space-y-3">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#C85A32]" />
                <h4 className="text-xs font-bold text-[#F1F2F5]">
                  Falar com um Consultor de Estilo
                </h4>
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                Envie seus dados para vincular os produtos auditados ao seu atendimento no Chatwoot.
              </p>

              <div>
                <label htmlFor="chatwoot-user-name" className="block text-[10px] font-mono uppercase text-[#94A3B8] mb-1">
                  Seu Nome *
                </label>
                <input
                  id="chatwoot-user-name"
                  type="text"
                  required
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Ex: Carlos Eduardo"
                  aria-label="Seu Nome completo"
                  className="w-full h-8 px-2.5 rounded-lg bg-[#0F1012] border border-[#262830] text-xs text-[#F1F2F5] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32]"
                />
              </div>

              <div>
                <label htmlFor="chatwoot-user-contact" className="block text-[10px] font-mono uppercase text-[#94A3B8] mb-1">
                  E-mail ou WhatsApp
                </label>
                <input
                  id="chatwoot-user-contact"
                  type="text"
                  value={userEmail || userPhone}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v.includes('@')) {
                      setUserEmail(v);
                      setUserPhone('');
                    } else {
                      setUserPhone(v);
                      setUserEmail('');
                    }
                  }}
                  placeholder="exemplo@email.com ou (11) 99999-9999"
                  aria-label="E-mail ou WhatsApp para contato"
                  className="w-full h-8 px-2.5 rounded-lg bg-[#0F1012] border border-[#262830] text-xs text-[#F1F2F5] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32]"
                />
              </div>

              {errorMsg && (
                <p className="text-xs text-red-400 bg-red-950/20 border border-red-800/30 p-2 rounded-lg" role="alert">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={sending}
                className="w-full h-9 rounded-lg bg-[#C85A32] hover:bg-[#D96B43] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer mt-2 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
              >
                {sending ? 'Iniciando...' : 'Iniciar Conversa & Anexar Produto'}
              </button>
            </div>
          </form>
        ) : (
          /* Janela de Chat Ativa */
          <div className="flex flex-col h-full space-y-3">
            {/* Histórico de Mensagens */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1" role="log" aria-live="polite">
              {messages.length === 0 ? (
                <div className="text-center py-6 text-xs text-[#94A3B8]">
                  Nenhuma mensagem ainda. Inicie o diálogo abaixo.
                </div>
              ) : (
                messages.map((m) => {
                  const isUser = m.message_type === 'outgoing';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                          isUser
                            ? 'bg-[#C85A32] text-white rounded-br-xs'
                            : 'bg-[#1E2028] text-[#F1F2F5] border border-[#2E313B] rounded-bl-xs'
                        }`}
                      >
                        {m.content}
                      </div>
                      <span className="text-[9px] text-[#64748B] mt-0.5 px-1 font-mono">
                        {typeof m.created_at === 'number'
                          ? new Date(m.created_at * 1000).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Ações inferiores e envio */}
            <div className="pt-2 border-t border-[#22242B] space-y-2 shrink-0">
              <form onSubmit={handleSendMessage} className="flex gap-1.5">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Escreva sua mensagem..."
                  aria-label="Mensagem para o consultor"
                  className="flex-1 h-9 px-3 rounded-lg bg-[#16181D] border border-[#262830] text-xs text-[#F1F2F5] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32]"
                />
                <button
                  type="submit"
                  disabled={sending || !inputText.trim()}
                  aria-label="Enviar mensagem"
                  className="w-9 h-9 rounded-lg bg-[#C85A32] hover:bg-[#D96B43] disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <div className="flex justify-between items-center text-[10px] text-[#64748B]">
                <span>Atendimento Chatwoot Ativo</span>
                <button
                  type="button"
                  onClick={handleEndChat}
                  className="hover:text-red-400 transition-colors underline cursor-pointer focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:outline-none rounded"
                >
                  Encerrar conversa
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
