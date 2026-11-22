import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  X,
  Sparkles,
  Copy,
  Plus,
  Check,
  Code2,
  Layers,
  Flame,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import {
  COMPONENT_CATALOG,
  ComponentCategory,
  CatalogItem,
} from '../catalog/componentCatalog.tsx';
import { playMicroSound } from '../tokens/themeStore.ts';

interface ComponentHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertToCanvas: (item: CatalogItem) => void;
}

export const ComponentHubModal: React.FC<ComponentHubModalProps> = ({
  isOpen,
  onClose,
  onInsertToCanvas,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<ComponentCategory>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Fecha com ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Filtragem dinâmica
  const filteredItems = useMemo(() => {
    return COMPONENT_CATALOG.filter((item) => {
      const matchesCategory =
        activeCategory === 'all' || item.category === activeCategory;
      const matchesSearch =
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.tags.some((t) => t.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [searchTerm, activeCategory]);

  if (!isOpen) return null;

  const handleCopyCode = (item: CatalogItem) => {
    playMicroSound('generate');
    navigator.clipboard.writeText(item.tsxCode);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleInsert = (item: CatalogItem) => {
    playMicroSound('click');
    onInsertToCanvas(item);
    onClose();
  };

  const CATEGORIES: { id: ComponentCategory; label: string; count: number }[] = [
    { id: 'all', label: 'Todos os Componentes', count: COMPONENT_CATALOG.length },
    {
      id: 'astryx',
      label: 'Astryx & Meta Patterns',
      count: COMPONENT_CATALOG.filter((c) => c.category === 'astryx').length,
    },
    {
      id: 'typography',
      label: 'Tipografia & Textos',
      count: COMPONENT_CATALOG.filter((c) => c.category === 'typography').length,
    },
    {
      id: 'shaders',
      label: 'Shaders WebGL & Botões',
      count: COMPONENT_CATALOG.filter((c) => c.category === 'shaders').length,
    },
    {
      id: 'conversion',
      label: 'Alta Conversão & Finanças',
      count: COMPONENT_CATALOG.filter((c) => c.category === 'conversion').length,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md select-none animate-fadeIn">
      <div className="w-full max-w-5xl bg-[#0F1118] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header de Busca estilo Spotlight / Command Palette */}
        <div className="p-4 border-b border-white/10 bg-[#0C0E14] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-copper-500/20 text-copper-400 flex items-center justify-center shrink-0">
            <Search className="w-4 h-4" />
          </div>

          <input
            type="text"
            placeholder="Pesquisar componentes, shaders, headings metálicos, navbars Astryx... (Ctrl+K)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoFocus
            className="flex-1 bg-transparent text-sm font-medium text-white placeholder-white/30 focus:outline-none"
          />

          <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded bg-white/5 border border-white/10 text-[10px] font-mono text-white/40">
            ESC para fechar
          </kbd>

          <button
            onClick={() => {
              playMicroSound('click');
              onClose();
            }}
            className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Filtros de Categoria */}
        <div className="flex border-b border-white/10 bg-[#0E1017] px-4 py-2 gap-2 overflow-x-auto no-scrollbar">
          {CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  playMicroSound('toggle');
                  setActiveCategory(cat.id);
                }}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-copper-500 text-white shadow-glow-copper'
                    : 'bg-white/5 hover:bg-white/10 text-white/60 hover:text-white border border-transparent'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-white/5 text-white/40'
                  }`}
                >
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Grid de Componentes com Prévia ao Vivo e Duplo Fluxo */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#090A0D]">
          {filteredItems.length === 0 ? (
            <div className="col-span-full py-16 text-center text-white/40 space-y-2">
              <Sparkles className="w-8 h-8 text-copper-400/40 mx-auto" />
              <p className="text-sm font-medium">Nenhum componente encontrado para "{searchTerm}"</p>
              <p className="text-xs text-white/30">Tente buscar por "shader", "heading", "astryx", "bento" ou "tabela".</p>
            </div>
          ) : (
            filteredItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-[#12141C] p-4 flex flex-col justify-between hover:border-copper-500/40 transition-all group"
              >
                <div>
                  {/* Topo do Card */}
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-white group-hover:text-copper-300 transition-colors">
                      {item.name}
                    </span>
                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-white/5 text-white/70 uppercase">
                      {item.badge}
                    </span>
                  </div>

                  <p className="text-xs text-white/60 leading-relaxed mb-3">
                    {item.description}
                  </p>

                  {/* Prévia Visual Interativa */}
                  <div className="p-3 rounded-lg bg-[#0A0C10] border border-white/5 mb-3 flex items-center justify-center min-h-[70px] overflow-hidden">
                    {item.preview}
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1 mb-4">
                    {item.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded bg-white/[0.03] text-[10px] font-mono text-white/40"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Duplo Fluxo de Ações */}
                <div className="pt-3 border-t border-white/5 flex items-center gap-2">
                  <button
                    onClick={() => handleCopyCode(item)}
                    className="flex-1 py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/80 hover:text-white flex items-center justify-center gap-1.5 transition-all"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Código Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Code2 className="w-3.5 h-3.5 text-copper-400" />
                        <span>Copiar TSX</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => handleInsert(item)}
                    className="flex-1 py-2 px-3 rounded-lg bg-copper-500 hover:bg-copper-600 text-xs font-semibold text-white flex items-center justify-center gap-1.5 shadow-glow-copper transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Inserir no Canvas</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer do Hub */}
        <div className="p-3 border-t border-white/10 bg-[#0C0E14] flex items-center justify-between text-xs text-white/40">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-copper-400" />
            <span>Biblioteca inspirada no Astryx Design System da Meta e 21st.dev</span>
          </div>
          <span className="font-mono text-[11px]">
            {filteredItems.length} componente{filteredItems.length === 1 ? '' : 's'} disponível{filteredItems.length === 1 ? '' : 'is'}
          </span>
        </div>
      </div>
    </div>
  );
};
