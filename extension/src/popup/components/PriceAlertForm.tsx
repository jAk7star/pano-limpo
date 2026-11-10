import React, { useState, useEffect } from 'react';
import {
  Bell,
  Check,
  Loader2,
  Mail,
  Edit3,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { CouponTicket, PriceRadar } from './icons/CustomIcons.tsx';
import { createPriceAlert } from '../../services/api.ts';
import {
  saveProductToCache,
  getSavedProductsFromCache,
  removeProductFromCache,
  type SavedWatchlistItem,
} from '../../services/storage.ts';
import { sendTrackItem, sendDispatchNotification } from '../../services/messaging.ts';
import { parseBrazilianPrice } from '../../services/productUrl.ts';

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

    // 4. Sincronização com schema fortunato.price_alerts no Supabase Cloud
    await createPriceAlert(productId, priceNum, {
      product_name: productName,
      current_price: safePrice,
      category_name: categoryName,
      store_name: 'Mercado Livre',
      email: trimmedEmail || undefined,
      affiliate_url: affiliateUrl,
      coupon,
      lowest_price_90d: lowest90Val > 0 ? lowest90Val : undefined,
      status: safePrice > 0 && safePrice <= priceNum ? 'reached' : 'active',
    });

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
  // CENÁRIO A: PRODUTO JÁ MONITORADO (PALETA SARTORIAL MATTE — ZERO PONTOS NEON)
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
        className="relative bg-[#16181D] p-4 rounded-lg border border-[#C85A32]/40 space-y-4"
      >
        {/* Top Header Editorial sem ponto luminoso pulsante */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PriceRadar size={15} className="text-[#C85A32] shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.08em] text-[#C85A32]">
              Monitorando Preço
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#94A3B8]">
            Mercado Livre
          </span>
        </div>

        {/* Bloco de Preço-Alvo & Economia Projetada */}
        <div className="p-4 bg-[#121316] rounded-lg border border-[#262830] flex items-center justify-between gap-4">
          <div>
            <span className="text-[11px] text-[#94A3B8] font-medium block font-sans">
              Preço-Alvo
            </span>
            <div className="flex items-baseline gap-1 mt-1 whitespace-nowrap">
              <span className="text-xs font-semibold text-[#C85A32] font-sans">R$</span>
              <span className="text-lg font-bold text-[#F1F2F5] font-sans tabular-nums">
                {targetVal.toFixed(2).replace('.', ',')}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-[#94A3B8] font-medium block font-sans">
              {hasReached ? 'Status' : 'Economia Projetada'}
            </span>
            {hasReached ? (
              <span className="text-xs font-bold text-[#D97706] flex items-center justify-end gap-1 mt-1 font-sans whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Meta Atingida
              </span>
            ) : diff > 0 ? (
              <span className="text-xs font-bold text-[#F1F2F5] mt-1 block font-sans tabular-nums whitespace-nowrap">
                R$&nbsp;{diff.toFixed(2).replace('.', ',')}{' '}
                <span className="text-[11px] text-[#D97706] font-mono font-semibold">
                  (-{savingsPercent}%)
                </span>
              </span>
            ) : (
              <span className="text-xs font-semibold text-[#94A3B8] mt-1 block font-sans">
                No Preço Ideal
              </span>
            )}
          </div>
        </div>

        {/* Canais de Notificação Ativos */}
        <div className="space-y-2">
          <span className="text-[11px] text-[#94A3B8] font-medium block font-sans">
            Canais ativos
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#121316] border border-[#262830] text-[11px] text-[#E5E7EB] font-sans">
              <Bell className="w-3 h-3 text-[#C85A32]" aria-hidden="true" />
              <span>Alerta no Chrome</span>
            </div>

            {monitoredItem.email ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#121316] border border-[#262830] text-[11px] text-[#E5E7EB]">
                <Mail className="w-3 h-3 text-[#C85A32]" aria-hidden="true" />
                <span className="truncate max-w-[180px]">{monitoredItem.email}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#121316] border border-[#262830] text-[10px] text-[#94A3B8]">
                <span>Sem e-mail</span>
              </div>
            )}
          </div>
        </div>

        {/* Destaque do Cupom Detectado */}
        {monitoredItem.coupon && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#121316] border border-[#D97706]/30 text-[#D97706] text-[11px]">
            <CouponTicket size={14} className="shrink-0 text-[#D97706]" aria-hidden="true" />
            <span className="truncate text-[#C8CAD2]">
              Cupom rastreado: <strong className="text-[#F1F2F5] font-semibold">{monitoredItem.coupon}</strong>
            </span>
          </div>
        )}

        {/* Ações: Editar Meta e Parar de Monitorar */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            id="btn-edit-target"
            onClick={() => setIsEditing(true)}
            className="w-full h-9 px-3 rounded-lg bg-[#121316] hover:bg-[#1E2028] border border-[#262830] hover:border-[#C85A32]/60 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#F1F2F5] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer btn-authority-secondary js-animate-btn whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
            <span>Editar Meta</span>
          </button>

          <button
            type="button"
            id="btn-stop-tracking"
            onClick={() => setShowDeleteModal(true)}
            className="w-full h-9 px-3 rounded-lg bg-[#121316] hover:bg-[#2A1618] border border-[#262830] hover:border-[#EF4444]/50 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#94A3B8] hover:text-[#EF4444] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer btn-authority-secondary js-animate-btn whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Parar Alerta</span>
          </button>
        </div>

        {/* Modal de Confirmação de Exclusão */}
        {showDeleteModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          >
            <div className="bg-[#16181D] border border-[#262830] rounded-lg p-4 w-full max-w-[304px] shadow-2xl space-y-4 text-center">
              <div className="w-10 h-10 rounded-lg bg-[#121316] border border-[#EF4444]/30 mx-auto flex items-center justify-center text-[#EF4444]">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>

              <div className="space-y-1">
                <h4 id="delete-modal-title" className="text-sm font-bold text-[#F1F2F5]">
                  Cancelar Monitoramento?
                </h4>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                  Você deixará de receber alertas quando este produto atingir o preço-alvo.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  disabled={isDeleting}
                  className="w-full h-9 rounded-lg bg-[#121316] hover:bg-[#1E2028] border border-[#262830] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#F1F2F5] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Manter
                </button>
                <button
                  type="button"
                  id="btn-confirm-delete"
                  onClick={handleStopTrackingConfirm}
                  disabled={isDeleting}
                  className="w-full h-9 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] border border-[#DC2626] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <span>Confirmar</span>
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
  // CENÁRIO B: FORMULÁRIO SARTORIAL MATTE (Grid 8px & Metas Monocromáticas)
  // =========================================================================
  return (
    <form
      id="price-alert-card"
      onSubmit={handleSubmit}
      className="bg-[#16181D] p-4 rounded-lg border border-[#262830] space-y-4 js-animate-card"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PriceRadar size={15} className="text-[#C85A32] shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#F1F2F5] font-sans">
            {isEditing ? 'Editar Meta de Preço' : 'Definir Preço-Alvo'}
          </span>
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            aria-label="Cancelar edição de meta"
            className="text-[11px] text-[#94A3B8] hover:text-[#F1F2F5] flex items-center gap-1 cursor-pointer js-animate-btn font-medium font-sans focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none rounded px-1.5 py-0.5"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            <span>Cancelar</span>
          </button>
        )}
      </div>

      {/* Botões de Preço-Alvo Inteligente (Neutros em repouso; Terracota apenas na seleção) */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          id="btn-target-minus-10"
          data-target={minus10Val}
          aria-pressed={isMinus10Active}
          aria-label="Preço alvo com 10% de desconto"
          onClick={() => handleApplyPrecalculated(minus10Val)}
          className={`px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer btn-authority-target js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none ${
            isMinus10Active
              ? 'bg-[#C85A32]/12 border-[#C85A32]'
              : 'bg-[#121316] hover:bg-[#1A1D24] border-[#262830] hover:border-[#3A3E4B]'
          }`}
        >
          <span
            className={`text-[10px] font-mono font-semibold block ${
              isMinus10Active ? 'text-[#C85A32]' : 'text-[#94A3B8]'
            }`}
          >
            -10%
          </span>
          <span className="text-xs font-bold text-[#F1F2F5] block font-sans tabular-nums whitespace-nowrap mt-0.5">
            R$&nbsp;{minus10Val.toFixed(2).replace('.', ',')}
          </span>
        </button>

        <button
          type="button"
          id="btn-target-minus-20"
          data-target={minus20Val}
          aria-pressed={isMinus20Active}
          aria-label="Preço alvo com 20% de desconto"
          onClick={() => handleApplyPrecalculated(minus20Val)}
          className={`px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer btn-authority-target js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none ${
            isMinus20Active
              ? 'bg-[#C85A32]/12 border-[#C85A32]'
              : 'bg-[#121316] hover:bg-[#1A1D24] border-[#262830] hover:border-[#3A3E4B]'
          }`}
        >
          <span
            className={`text-[10px] font-mono font-semibold block ${
              isMinus20Active ? 'text-[#C85A32]' : 'text-[#94A3B8]'
            }`}
          >
            -20%
          </span>
          <span className="text-xs font-bold text-[#F1F2F5] block font-sans tabular-nums whitespace-nowrap mt-0.5">
            R$&nbsp;{minus20Val.toFixed(2).replace('.', ',')}
          </span>
        </button>

        <button
          type="button"
          id="btn-target-lowest-90d"
          data-target={lowest90Val}
          aria-pressed={isLowest90Active}
          aria-label="Preço alvo menor dos últimos 90 dias"
          onClick={() => handleApplyPrecalculated(lowest90Val)}
          className={`px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer btn-authority-target js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none ${
            isLowest90Active
              ? 'bg-[#C85A32]/12 border-[#C85A32]'
              : 'bg-[#121316] hover:bg-[#1A1D24] border-[#262830] hover:border-[#3A3E4B]'
          }`}
        >
          <span
            className={`text-[10px] font-mono font-semibold block whitespace-nowrap ${
              isLowest90Active ? 'text-[#C85A32]' : 'text-[#94A3B8]'
            }`}
          >
            Menor 90d
          </span>
          <span className="text-xs font-bold text-[#F1F2F5] block font-sans tabular-nums whitespace-nowrap mt-0.5">
            R$&nbsp;{lowest90Val.toFixed(2).replace('.', ',')}
          </span>
        </button>
      </div>

      {/* Inputs Minimalistas (forms.app Subtraction — h-10 = 40px) */}
      <div className="space-y-2">
        <div className="relative">
          <label htmlFor="target-price-input" className="sr-only">
            Preço-alvo desejado em Reais
          </label>
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#94A3B8] font-sans select-none">
            R$
          </span>
          <input
            id="target-price-input"
            type="text"
            inputMode="decimal"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            aria-label="Preço-alvo desejado em Reais"
            aria-required="true"
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={errorMessage ? 'target-price-error' : undefined}
            className="w-full h-10 bg-[#121316] border border-[#262830] rounded-lg pl-9 pr-3 text-xs font-bold text-[#F1F2F5] placeholder-[#94A3B8] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none transition-colors font-sans tabular-nums"
            placeholder="Preço desejado (ex: 224,90)"
            required
          />
        </div>

        <div className="relative flex items-center">
          <label htmlFor="lead-email-input" className="sr-only">
            E-mail para notificações de preço (opcional)
          </label>
          <Mail className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            id="lead-email-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="E-mail para notificações de preço (opcional)"
            aria-required="false"
            className="w-full h-10 bg-[#121316] border border-[#262830] rounded-lg pl-9 pr-3 text-xs text-[#F1F2F5] placeholder-[#94A3B8] focus:outline-none focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none transition-colors font-sans"
            placeholder="E-mail para alertas (opcional)"
          />
        </div>
      </div>

      {errorMessage && (
        <p id="target-price-error" role="alert" aria-live="assertive" className="text-[11px] text-[#EF4444] font-medium font-sans">
          {errorMessage}
        </p>
      )}

      {/* CTA Primário Único — Terracota Sólido (#C85A32), Zero Gradiente */}
      <button
        type="submit"
        id="btn-save-and-track"
        disabled={loading || success}
        aria-busy={loading}
        className="w-full h-10 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#F1F2F5] text-xs font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer btn-authority-primary js-animate-btn"
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : success ? (
          <>
            <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />
            <span>Monitoramento Ativado</span>
          </>
        ) : (
          <>
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEditing ? 'Atualizar Alerta' : 'Monitorar Este Preço'}</span>
          </>
        )}
      </button>
    </form>
  );
};
