import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Image as ImageIcon,
  Key,
  CheckCircle,
  ArrowRight,
  Bot,
  User,
  Trash2,
  X,
} from 'lucide-react';
import {
  sendCopilotPrompt,
  getStoredGeminiKey,
  saveStoredGeminiKey,
  ChatMessage,
} from './geminiClient.ts';
import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';
import { playMicroSound } from '../tokens/themeStore.ts';

interface CopilotPanelProps {
  currentData: Data<StudioComponentProps>;
  onApplyPuckData: (data: Data<StudioComponentProps>) => void;
}

export const CopilotPanel: React.FC<CopilotPanelProps> = ({
  currentData,
  onApplyPuckData,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Olá! Sou o Elite Copilot. Posso gerar páginas inteiras a partir do seu briefing, sugerir layouts, reescrever textos persuasivos ou analisar uma imagem de referência que você colar ou anexar.',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(getStoredGeminiKey());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSend = async (customPrompt?: string) => {
    const textToSend = customPrompt || input.trim();
    if (!textToSend && !imagePreview) return;

    playMicroSound('click');
    const userMsg: ChatMessage = {
      id: String(Date.now()),
      sender: 'user',
      text: textToSend,
      imagePreview: imagePreview || undefined,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    const currentImg = imagePreview;
    setImagePreview(null);
    setIsLoading(true);

    try {
      const response = await sendCopilotPrompt(
        textToSend,
        currentImg || undefined,
        currentData
      );

      playMicroSound('generate');
      const assistantMsg: ChatMessage = {
        id: String(Date.now() + 1),
        sender: 'assistant',
        text: response.replyText,
        puckData: response.generatedData,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImagePreview(event.target?.result as string);
        playMicroSound('toggle');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveKey = () => {
    saveStoredGeminiKey(apiKeyInput);
    setShowKeyModal(false);
    playMicroSound('toggle');
  };

  const QUICK_PROMPTS = [
    '✨ Gerar Landing Page Luxo & Alfaiataria',
    '⚡ Lançamento de Ferramenta Tech / SaaS',
    '🎯 Otimizar Copy para Alta Conversão',
    '❓ Adicionar Seção Completa de FAQ',
  ];

  return (
    <div className="flex flex-col h-full text-xs">
      {/* Top Header do Copilot */}
      <div className="p-3 border-b border-white/5 flex items-center justify-between bg-[#101218]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-copper-500/20 text-copper-400 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="font-semibold text-white flex items-center gap-1.5">
              Elite Copilot
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="text-[10px] text-white/40">Multimodal • Gemini 2.5</div>
          </div>
        </div>

        <button
          onClick={() => setShowKeyModal(true)}
          title="Configurar Chave da API Gemini"
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors flex items-center gap-1 text-[11px]"
        >
          <Key className="w-3 h-3 text-copper-400" />
          <span>API Key</span>
        </button>
      </div>

      {/* Modal / Banner de Chave de API */}
      {showKeyModal && (
        <div className="p-3 bg-[#161922] border-b border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">Chave de API Gemini (Opcional)</span>
            <button
              onClick={() => setShowKeyModal(false)}
              className="text-white/40 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[10px] text-white/50">
            Adicione sua chave do Google AI Studio para IA real e análise de imagens. Se vazia, usará o gerador determinístico inteligente integrado.
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              placeholder="AIzaSy..."
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              className="w-full glass-input px-2.5 py-1.5 rounded text-[11px] font-mono"
            />
            <button
              onClick={handleSaveKey}
              className="px-3 py-1.5 bg-copper-500 hover:bg-copper-600 text-white rounded font-medium"
            >
              Salvar
            </button>
          </div>
        </div>
      )}

      {/* Chat Messages Stream */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${
              m.sender === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div className="flex items-center gap-1 mb-1 text-[10px] text-white/40 font-mono">
              {m.sender === 'user' ? (
                <>
                  <span>Você</span>
                  <User className="w-3 h-3 text-cyan-400" />
                </>
              ) : (
                <>
                  <Bot className="w-3 h-3 text-copper-400" />
                  <span>Elite Copilot</span>
                </>
              )}
            </div>

            <div
              className={`p-3 rounded-xl max-w-[92%] leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-copper-500/20 border border-copper-500/30 text-white'
                  : 'bg-[#151720] border border-white/5 text-white/80'
              }`}
            >
              {m.imagePreview && (
                <img
                  src={m.imagePreview}
                  alt="Referência"
                  className="w-full max-h-36 object-cover rounded-lg mb-2 border border-white/10"
                />
              )}
              <div className="whitespace-pre-wrap">{m.text}</div>

              {/* Botão de Aplicar ao Canvas se gerou dados Puck */}
              {m.puckData && (
                <div className="mt-3 pt-2.5 border-t border-white/10">
                  <button
                    onClick={() => {
                      playMicroSound('generate');
                      onApplyPuckData(m.puckData!);
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-copper-500 hover:bg-copper-600 text-white font-semibold flex items-center justify-center gap-2 shadow-glow-copper transition-all"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Aplicar Design ao Canvas</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-white/50 text-[11px] p-2 bg-[#151720] rounded-lg border border-white/5 w-fit">
            <Sparkles className="w-3.5 h-3.5 text-copper-400 animate-spin" />
            <span>Gerando estrutura com proporções de alta conversão...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Sugestões Rápidas */}
      <div className="p-2 border-t border-white/5 bg-[#0D0E13] flex gap-1.5 overflow-x-auto no-scrollbar">
        {QUICK_PROMPTS.map((qp, i) => (
          <button
            key={i}
            onClick={() => handleSend(qp.replace(/^[^\s]+\s/, ''))}
            className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/5 text-[10px] text-white/60 hover:text-white transition-colors"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Input de Envio & Anexo de Imagem */}
      <div className="p-3 border-t border-white/5 bg-[#12141C] space-y-2">
        {imagePreview && (
          <div className="relative inline-block">
            <img
              src={imagePreview}
              alt="Prévia"
              className="w-16 h-16 object-cover rounded-lg border border-white/20"
            />
            <button
              onClick={() => setImagePreview(null)}
              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageUpload}
            accept="image/*"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Anexar Imagem de Inspiração ou Print"
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          <input
            type="text"
            placeholder="Ex: Crie um hero com tom luxuoso e FAQ..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            className="flex-1 glass-input px-3 py-2 rounded-lg text-xs"
          />

          <button
            onClick={() => handleSend()}
            disabled={isLoading || (!input.trim() && !imagePreview)}
            className="p-2 rounded-lg bg-copper-500 hover:bg-copper-600 disabled:opacity-40 text-white transition-all shadow-glow-copper"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
