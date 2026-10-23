import React, { useState, useEffect } from 'react';
import {
  Bell,
  Check,
  Loader2,
  Bookmark,
  Tag,
  Mail,
  TrendingDown,
  Edit3,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { createPriceAlert } from '../../services/api.ts';
import {
  saveProductToCache,
  getSavedProductsFromCache,
  removeProductFromCache,
  type SavedWatchlistItem,
} from '../../services/storage.ts';
import { sendTrackItem, sendDispatchNotification } from '../../services/messaging.ts';
import { parseBrazilianPrice } from '../../content-script/index.ts';

interface PriceAlertFormProps {
  productId: string;
  currentPrice: number;
  productName?: string;
  categoryName?: string;
  imageUrl?: string;
  affiliateUrl?: string;
  lowestPrice90d?: number;
  coupon?: string;
}

export const PriceAlertForm: React.FC<PriceAlertFormProps> = ({
  productId,
  currentPrice,
  productName = 'Produto Selecionado',
  categoryName,
  imageUrl,
  affiliateUrl,
  lowestPrice90d,
  coupon,
}) => {
  // Cálculo prévio dos preços-alvo inteligentes (-10%, -20% e Menor 90d)
  const safePrice = Number(currentPrice) > 0 ? Number(currentPrice) : 0;
  const minus10Val = Number((safePrice * 0.9).toFixed(2));
  const minus20Val = Number((safePrice * 0.8).toFixed(2));
  const lowest90Val =
    lowestPrice90d && lowestPrice90d > 0
      ? Number(lowestPrice90d.toFixed(2))
      : Number((safePrice * 0.85).toFixed(2));

  const [targetPrice, setTargetPrice] = useState<string>(
    lowest90Val > 0 ? lowest90Val.toFixed(2) : minus10Val.toFixed(2)
  );
  const [email, setEmail] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Estados do Card de Status Ativo
  const [monitoredItem, setMonitoredItem] = useState<SavedWatchlistItem | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Sincroniza o estado de monitoramento a partir do cache local
  const checkMonitoredStatus = async () => {
    try {
      const saved = await getSavedProductsFromCache();
      const found = saved.find(
        (p) =>
          p.id === productId ||
          (affiliateUrl && p.affiliateUrl && p.affiliateUrl === affiliateUrl)
      );

      if (found) {
        setMonitoredItem(found);
        setTargetPrice(found.targetPrice.toFixed(2));
        if (found.email) {
          setEmail(found.email);
        }
      } else {
        setMonitoredItem(null);
        setIsEditing(false);
      }
    } catch (err) {
      console.warn('[PriceAlertForm] Erro ao carregar status de monitoramento:', err);
    }
  };

  useEffect(() => {
    checkMonitoredStatus();
  }, [productId, affiliateUrl]);

  // Sincroniza o preço-alvo pré-calculado quando o produto ou preço muda se não estiver monitorado
  useEffect(() => {
    if (!monitoredItem && !isEditing) {
      const defaultVal = lowest90Val > 0 ? lowest90Val : minus10Val;
      if (defaultVal > 0) {
        setTargetPrice(defaultVal.toFixed(2));
      }
    }
  }, [productId, safePrice, lowestPrice90d, monitoredItem, isEditing]);

  const handleApplyPrecalculated = (val: number) => {
    setErrorMessage(null);
    setTargetPrice(val.toFixed(2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseBrazilianPrice(targetPrice);
    if (priceNum <= 0) {
      setErrorMessage('Informe um preço-alvo válido maior que zero.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (trimmedEmail !== '') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        setErrorMessage(
          'Informe um e-mail válido (ex: seuemail@exemplo.com) ou deixe em branco.'
        );
        setLoading(false);
        return;
      }
    }

    const itemToSave: SavedWatchlistItem = {
      id: productId,
      name: productName,
      targetPrice: priceNum,
      currentBestPrice: safePrice,
      imageUrl,
      categoryName,
      affiliateUrl,
      coupon,
      email: trimmedEmail || undefined,
      savedAt: Date.now(),
      targetReached: safePrice <= priceNum,
    };

    // 1. Salva na Persistência Local do Cache do App (chrome.storage.local)
    await saveProductToCache(itemToSave);

    // 2. Registra o lead e o item monitorado no Supabase (user_tracked_items + notification_queue)
    try {
      const trackRes = await sendTrackItem({
        p_product_id: productId,
        product_id: productId,
        p_target_price: priceNum,
        target_price: priceNum,
        p_whatsapp: '11999998888',
        whatsapp: '11999998888',
        p_email: trimmedEmail || null,
        email: trimmedEmail || null,
        coupon,
      });

      if (!trackRes.success && trackRes.error) {
        console.warn('[PriceAlertForm] Aviso do Supabase:', trackRes.error);
      }
    } catch (err: any) {
      console.warn('[PriceAlertForm] Erro ao sincronizar com Supabase:', err);
    }

    // 3. Entrega Híbrida: Disparo de Notificação Nativa do Chrome se meta atingida
    if (safePrice > 0 && safePrice <= priceNum) {
      const discountPct =
        priceNum > safePrice
          ? Math.round(((priceNum - safePrice) / priceNum) * 100)
          : 0;

      sendDispatchNotification({
        title: productName,
        promoPrice: safePrice,
        discountPercent: discountPct > 0 ? discountPct : undefined,
        url: affiliateUrl || 'https://www.mercadolivre.com.br',
        coupon,
      }).catch(() => {});
    }

    // 4. Compatibilidade legado com rotas REST
    await createPriceAlert(productId, priceNum);

    setMonitoredItem(itemToSave);
    setLoading(false);
    setSuccess(true);
    setIsEditing(false);
    setTimeout(() => setSuccess(false), 3000);
  };

  const handleStopTrackingConfirm = async () => {
    setIsDeleting(true);
    try {
      await removeProductFromCache(productId);
      setMonitoredItem(null);
      setIsEditing(false);
      setShowDeleteModal(false);
      // Reseta inputs para valores padrão
      const defaultVal = lowest90Val > 0 ? lowest90Val : minus10Val;
      setTargetPrice(defaultVal.toFixed(2));
      setEmail('');
    } catch (err) {
      console.warn('[PriceAlertForm] Erro ao remover do monitoramento:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const currentTargetNum = parseBrazilianPrice(targetPrice);
  const isMinus10Active = currentTargetNum > 0 && Math.abs(currentTargetNum - minus10Val) < 0.005;
  const isMinus20Active = currentTargetNum > 0 && Math.abs(currentTargetNum - minus20Val) < 0.005;
  const isLowest90Active = currentTargetNum > 0 && Math.abs(currentTargetNum - lowest90Val) < 0.005;

  // =========================================================================
  // CENÁRIO A: PRODUTO JÁ MONITORADO (CARD VERDE DE STATUS ATIVO)
  // =========================================================================
  if (monitoredItem && !isEditing) {
    const targetVal = monitoredItem.targetPrice;
    const diff = safePrice - targetVal;
    const hasReached = safePrice > 0 && safePrice <= targetVal;
    const savingsPercent =
      safePrice > 0 && diff > 0 ? Math.round((diff / safePrice) * 100) : 0;

    return (
      <div
        id="price-alert-active-card"
        className="relative bg-gradient-to-br from-[#064E3B]/25 via-[#14151A] to-[#1A1C22] p-4 rounded-xl border border-[#10B981]/40 shadow-lg shadow-[#10B981]/5 space-y-3"
      >
        {/* Top Header com Badge Ativo */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#10B981]"></span>
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#34D399]">
              MONITORANDO PREÇO
            </span>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/30">
            Mercado Livre
          </span>
        </div>

        {/* Bloco de Preço-Alvo & Economia Projetada */}
        <div className="p-3 bg-[#121316]/80 rounded-xl border border-[#282B34] flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] text-[#94A3B8] font-medium block">
              Preço-Alvo Definido
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xs font-bold text-[#10B981]">R$</span>
              <span className="text-lg font-black text-white">
                {targetVal.toFixed(2).replace('.', ',')}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-[#94A3B8] font-medium block">
              {hasReached ? 'Status do Preço' : 'Economia Esperada'}
            </span>
            {hasReached ? (
              <span className="text-xs font-bold text-[#10B981] flex items-center justify-end gap-1 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Meta Atingida!
              </span>
            ) : diff > 0 ? (
              <span className="text-xs font-bold text-[#F3F4F6] mt-0.5 block">
                R$ {diff.toFixed(2).replace('.', ',')}{' '}
                <span className="text-[10px] text-[#34D399]">({savingsPercent}%)</span>
              </span>
            ) : (
              <span className="text-xs font-bold text-[#94A3B8] mt-0.5 block">
                No Preço Ideal
              </span>
            )}
          </div>
        </div>

        {/* Canais de Notificação e Newsletter Ativos */}
        <div className="space-y-1.5 pt-0.5">
          <span className="text-[10px] text-[#A1A1AA] font-semibold block">
            Canais de Alerta e Newsletter:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#121316] border border-[#282B34] text-[11px] text-[#F3F4F6]">
              <Bell className="w-3 h-3 text-[#38BDF8]" />
              <span>Notificação no Chrome</span>
            </div>

            {monitoredItem.email ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#121316] border border-[#282B34] text-[11px] text-[#F3F4F6]">
                <Mail className="w-3 h-3 text-[#38BDF8]" />
                <span className="truncate max-w-[210px]">{monitoredItem.email}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#121316]/50 border border-[#282B34]/60 text-[10px] text-[#6B7280]">
                <span>E-mail não informado</span>
              </div>
            )}
          </div>
        </div>

        {/* Destaque do Cupom Detectado */}
        {monitoredItem.coupon && (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] text-[11px]">
            <Tag className="w-3.5 h-3.5 shrink-0 text-[#10B981]" />
            <span className="truncate">
              Cupom rastreado: <strong className="text-white font-bold">{monitoredItem.coupon}</strong>
            </span>
          </div>
        )}

        {/* Ações: Editar Meta e Parar de Monitorar */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            id="btn-edit-target"
            onClick={() => setIsEditing(true)}
            className="w-full py-2 px-3 rounded-xl bg-[#1A1C22] hover:bg-[#282B34] border border-[#282B34] hover:border-[#38BDF8] text-[#F3F4F6] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer btn-authority-secondary js-animate-btn"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Editar Meta</span>
          </button>

          <button
            type="button"
            id="btn-stop-tracking"
            onClick={() => setShowDeleteModal(true)}
            className="w-full py-2 px-3 rounded-xl bg-[#1A1C22] hover:bg-[#7F1D1D]/30 border border-[#282B34] hover:border-[#EF4444]/60 text-[#EF4444] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer btn-authority-secondary js-animate-btn"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#EF4444]" />
            <span>Parar de Monitorar</span>
          </button>
        </div>

        {/* Modal de Confirmação de Exclusão */}
        {showDeleteModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-[#1A1C22] border border-[#282B34] rounded-2xl p-4 w-full max-w-[320px] shadow-2xl space-y-3.5 text-center animate-in fade-in zoom-in-95 duration-150">
              <div className="w-10 h-10 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/30 mx-auto flex items-center justify-center text-[#EF4444]">
                <AlertTriangle className="w-5 h-5" />
              </div>

              <div className="space-y-1">
                <h4 className="text-sm font-bold text-white">Cancelar Monitoramento?</h4>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                  Tem certeza que deseja cancelar o alerta para este produto? Você deixará de receber notificações quando o preço cair.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  disabled={isDeleting}
                  className="w-full py-2 rounded-xl bg-[#121316] hover:bg-[#282B34] border border-[#282B34] text-white text-xs font-bold transition-all cursor-pointer"
                >
                  Manter Alerta
                </button>
                <button
                  type="button"
                  id="btn-confirm-delete"
                  onClick={handleStopTrackingConfirm}
                  disabled={isDeleting}
                  className="w-full py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>Sim, Parar</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // CENÁRIO B: FORMULÁRIO DE CADASTRO OU EDIÇÃO DE META
  // =========================================================================
  return (
    <form
      id="price-alert-card"
      onSubmit={handleSubmit}
      className="bg-[#1A1C22]/90 backdrop-blur-sm p-4 rounded-2xl border border-[#282B34] space-y-3.5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] js-animate-card"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Bookmark className="w-3.5 h-3.5 text-[#C85A32]" />
          <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F3F4F6]">
            {isEditing ? 'EDITAR PREÇO PRETENDIDO' : 'DEFINIR PREÇO PRETENDIDO'}
          </span>
        </div>
        {isEditing ? (
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="text-[10px] text-[#94A3B8] hover:text-white flex items-center gap-0.5 cursor-pointer js-animate-btn font-medium"
          >
            <X className="w-3 h-3" />
            Cancelar
          </button>
        ) : (
          <span className="text-[10px] text-[#94A3B8] font-mono">
            Alerta no App + E-mail
          </span>
        )}
      </div>

      {/* Botões de Preço-Alvo Inteligente em 1 clique (-10%, -20% e Menor 90d) */}
      <div className="space-y-1.5">
        <span className="text-[10px] text-[#A1A1AA] font-bold uppercase tracking-wider flex items-center gap-1">
          <TrendingDown className="w-3 h-3 text-[#C85A32]" />
          Preço-Alvo Inteligente (1 clique):
        </span>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            id="btn-target-minus-10"
            data-target={minus10Val}
            onClick={() => handleApplyPrecalculated(minus10Val)}
            className={`px-2 py-1.5 rounded-xl border text-center transition-all cursor-pointer group btn-authority-target js-animate-btn ${
              isMinus10Active
                ? 'bg-[#282B34] border-[#C85A32] ring-1 ring-[#C85A32]/60 shadow-sm'
                : 'bg-[#121316] hover:bg-[#282B34] border-[#282B34] hover:border-[#C85A32]'
            }`}
          >
            <span className="text-[9.5px] font-bold text-[#C85A32] block tracking-wide">-10%</span>
            <span className="text-[11px] font-extrabold text-[#F3F4F6] block group-hover:text-white font-mono tabular-nums">
              R$ {minus10Val.toFixed(2).replace('.', ',')}
            </span>
          </button>

          <button
            type="button"
            id="btn-target-minus-20"
            data-target={minus20Val}
            onClick={() => handleApplyPrecalculated(minus20Val)}
            className={`px-2 py-1.5 rounded-xl border text-center transition-all cursor-pointer group btn-authority-target js-animate-btn ${
              isMinus20Active
                ? 'bg-[#282B34] border-[#10B981] ring-1 ring-[#10B981]/60 shadow-sm'
                : 'bg-[#121316] hover:bg-[#282B34] border-[#282B34] hover:border-[#10B981]'
            }`}
          >
            <span className="text-[9.5px] font-bold text-[#10B981] block tracking-wide">-20%</span>
            <span className="text-[11px] font-extrabold text-[#F3F4F6] block group-hover:text-white font-mono tabular-nums">
              R$ {minus20Val.toFixed(2).replace('.', ',')}
            </span>
          </button>

          <button
            type="button"
            id="btn-target-lowest-90d"
            data-target={lowest90Val}
            onClick={() => handleApplyPrecalculated(lowest90Val)}
            className={`px-2 py-1.5 rounded-xl border text-center transition-all cursor-pointer group btn-authority-target js-animate-btn ${
              isLowest90Active
                ? 'bg-[#282B34] border-[#38BDF8] ring-1 ring-[#38BDF8]/60 shadow-sm'
                : 'bg-[#121316] hover:bg-[#282B34] border-[#282B34] hover:border-[#38BDF8]'
            }`}
          >
            <span className="text-[9.5px] font-bold text-[#38BDF8] block tracking-wide">Menor 90d</span>
            <span className="text-[11px] font-extrabold text-[#F3F4F6] block group-hover:text-white font-mono tabular-nums">
              R$ {lowest90Val.toFixed(2).replace('.', ',')}
            </span>
          </button>
        </div>
      </div>

      {/* Inputs de Preço e E-mail Opcional */}
      <div className="space-y-2">
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#94A3B8] font-mono">
            R$
          </span>
          <input
            id="target-price-input"
            type="text"
            inputMode="decimal"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            className="w-full bg-[#121316] border border-[#282B34] rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-[#F3F4F6] focus:outline-none focus:border-[#C85A32] transition-colors font-mono tabular-nums shadow-inner"
            placeholder="Preço desejado (ex: 224,90)"
            required
          />
        </div>

        <div className="relative flex items-center">
          <Mail className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="lead-email-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-[#121316] border border-[#282B34] rounded-xl pl-9 pr-3 py-2 text-xs text-[#F3F4F6] placeholder-[#52525B] focus:outline-none focus:border-[#C85A32] transition-colors shadow-inner"
            placeholder="Seu e-mail para receber o alerta de preço (opcional)"
          />
        </div>
        <div className="text-[9.5px] text-[#71717A] px-1 flex items-center gap-1">
          <span>🔒</span>
          <span>Notificações enviadas exclusivamente por e-mail com proteção LGPD.</span>
        </div>
      </div>

      {/* Destaque do Cupom Detectado */}
      {coupon && (
        <div
          id="alert-coupon-notice"
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-950/20 border border-emerald-500/30 text-emerald-400 text-[11px]"
        >
          <Tag className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
          <span className="truncate">
            Cupom no anúncio: <strong className="text-white font-bold">{coupon}</strong>
          </span>
        </div>
      )}

      {errorMessage && (
        <p className="text-[10px] text-[#EF4444] font-semibold">{errorMessage}</p>
      )}

      {/* Botão de Envio / Ação com Animação de Alta Qualidade */}
      <button
        type="submit"
        id="btn-save-and-track"
        disabled={loading || success}
        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#C85A32] to-[#B8522B] text-white text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-[#C85A32]/25 btn-authority-primary js-animate-btn"
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : success ? (
          <>
            <Check className="w-3.5 h-3.5 text-white" />
            <span>Monitoramento Ativado com Sucesso!</span>
          </>
        ) : (
          <>
            <Bell className="w-3.5 h-3.5" />
            <span>{isEditing ? 'Atualizar Alerta' : 'Monitorar Este Produto'}</span>
          </>
        )}
      </button>
    </form>
  );
};
