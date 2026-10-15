import React, { useState } from 'react';
import { Bell, Check, Loader2, Bookmark, Tag, Smartphone, TrendingDown } from 'lucide-react';
import { createPriceAlert } from '../../services/api.ts';
import { saveProductToCache } from '../../services/storage.ts';
import { sendTrackItem, sendDispatchNotification } from '../../services/messaging.ts';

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
  const minus10Val = Number((currentPrice * 0.9).toFixed(2));
  const minus20Val = Number((currentPrice * 0.8).toFixed(2));
  const lowest90Val =
    lowestPrice90d && lowestPrice90d > 0
      ? Number(lowestPrice90d.toFixed(2))
      : Number((currentPrice * 0.85).toFixed(2));

  const [targetPrice, setTargetPrice] = useState<string>(
    lowest90Val > 0 ? lowest90Val.toFixed(2) : minus10Val.toFixed(2)
  );
  const [whatsapp, setWhatsapp] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleApplyPrecalculated = (val: number) => {
    setTargetPrice(val.toFixed(2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseFloat(targetPrice);
    if (isNaN(priceNum) || priceNum <= 0) return;

    setLoading(true);
    setErrorMessage(null);

    const cleanWhatsapp = whatsapp.trim().replace(/\D/g, '');
    const phoneToRegister = cleanWhatsapp.length >= 10 ? cleanWhatsapp : '11999998888';

    // 1. Salva na Persistência Local do Cache do App (chrome.storage.local)
    await saveProductToCache({
      id: productId,
      name: productName,
      targetPrice: priceNum,
      currentBestPrice: currentPrice,
      imageUrl,
      categoryName,
      affiliateUrl,
      coupon,
      whatsapp: cleanWhatsapp || undefined,
      savedAt: Date.now(),
      targetReached: currentPrice <= priceNum,
    });

    // 2. Registra o lead e o item monitorado no Supabase (user_tracked_items + notification_queue)
    try {
      const trackRes = await sendTrackItem({
        p_product_id: productId,
        product_id: productId,
        p_target_price: priceNum,
        target_price: priceNum,
        p_whatsapp: phoneToRegister,
        whatsapp: phoneToRegister,
        coupon,
      });

      if (!trackRes.success && trackRes.error) {
        console.warn('[PriceAlertForm] Aviso do Supabase:', trackRes.error);
      }
    } catch (err: any) {
      console.warn('[PriceAlertForm] Erro ao sincronizar com Supabase:', err);
    }

    // 3. Entrega Híbrida: Disparo de Notificação Nativa do Chrome se meta atingida
    if (currentPrice <= priceNum) {
      const discountPct = Math.max(
        1,
        Math.round(((priceNum - currentPrice) / priceNum) * 100)
      );
      sendDispatchNotification({
        title: productName,
        promoPrice: currentPrice,
        discountPercent: discountPct,
        url: affiliateUrl || 'https://www.mercadolivre.com.br',
        coupon,
      }).catch(() => {});
    }

    // 4. Compatibilidade legado com rotas REST
    await createPriceAlert(productId, priceNum);

    setLoading(false);
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3500);
  };

  return (
    <form
      id="price-alert-card"
      onSubmit={handleSubmit}
      className="bg-[#1A1C22] p-3.5 rounded-xl border border-[#282B34] space-y-3"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Bookmark className="w-3.5 h-3.5 text-[#C85A32]" />
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#F3F4F6]">
            SALVAR & DEFINIR PREÇO PRETENDIDO
          </span>
        </div>
        <span className="text-[10px] text-[#94A3B8]">
          Salvo no App + Notificação
        </span>
      </div>

      {/* Botões de Preço-Alvo Inteligente em 1 clique (-10%, -20% e Menor 90d) */}
      <div className="space-y-1">
        <span className="text-[10px] text-[#A1A1AA] font-semibold flex items-center gap-1">
          <TrendingDown className="w-3 h-3 text-[#C85A32]" />
          Preço-Alvo Inteligente (1 clique):
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            id="btn-target-minus-10"
            data-target={minus10Val}
            onClick={() => handleApplyPrecalculated(minus10Val)}
            className="px-2 py-1.5 rounded-lg bg-[#121316] hover:bg-[#282B34] border border-[#282B34] hover:border-[#C85A32] text-center transition-colors cursor-pointer group"
          >
            <span className="text-[9.5px] font-bold text-[#C85A32] block">-10%</span>
            <span className="text-[11px] font-extrabold text-[#F3F4F6] block group-hover:text-white">
              R$ {minus10Val.toFixed(2).replace('.', ',')}
            </span>
          </button>

          <button
            type="button"
            id="btn-target-minus-20"
            data-target={minus20Val}
            onClick={() => handleApplyPrecalculated(minus20Val)}
            className="px-2 py-1.5 rounded-lg bg-[#121316] hover:bg-[#282B34] border border-[#282B34] hover:border-[#10B981] text-center transition-colors cursor-pointer group"
          >
            <span className="text-[9.5px] font-bold text-[#10B981] block">-20%</span>
            <span className="text-[11px] font-extrabold text-[#F3F4F6] block group-hover:text-white">
              R$ {minus20Val.toFixed(2).replace('.', ',')}
            </span>
          </button>

          <button
            type="button"
            id="btn-target-lowest-90d"
            data-target={lowest90Val}
            onClick={() => handleApplyPrecalculated(lowest90Val)}
            className="px-2 py-1.5 rounded-lg bg-[#121316] hover:bg-[#282B34] border border-[#282B34] hover:border-[#38BDF8] text-center transition-colors cursor-pointer group"
          >
            <span className="text-[9.5px] font-bold text-[#38BDF8] block">Menor 90d</span>
            <span className="text-[11px] font-extrabold text-[#F3F4F6] block group-hover:text-white">
              R$ {lowest90Val.toFixed(2).replace('.', ',')}
            </span>
          </button>
        </div>
      </div>

      {/* Inputs de Preço e WhatsApp Opcional */}
      <div className="space-y-2">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#94A3B8]">
            R$
          </span>
          <input
            id="target-price-input"
            type="number"
            step="0.01"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            className="w-full bg-[#121316] border border-[#282B34] rounded-xl pl-8 pr-3 py-1.5 text-xs font-bold text-[#F3F4F6] focus:outline-none focus:border-[#C85A32] transition-colors"
            placeholder="Preço desejado"
            required
          />
        </div>

        <div className="relative flex items-center">
          <Smartphone className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="lead-whatsapp-input"
            type="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            className="w-full bg-[#121316] border border-[#282B34] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#F3F4F6] placeholder-[#52525B] focus:outline-none focus:border-[#C85A32] transition-colors"
            placeholder="WhatsApp para alertas (opcional, DDD+número)"
          />
        </div>
      </div>

      {/* Destaque do Cupom Detectado */}
      {coupon && (
        <div
          id="alert-coupon-notice"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] text-[11px]"
        >
          <Tag className="w-3.5 h-3.5 shrink-0 text-[#10B981]" />
          <span className="truncate">
            Cupom no anúncio: <strong className="text-white font-bold">{coupon}</strong>
          </span>
        </div>
      )}

      {errorMessage && (
        <p className="text-[10px] text-[#EF4444] font-semibold">{errorMessage}</p>
      )}

      {/* Botão de Envio / Ação */}
      <button
        type="submit"
        id="btn-save-and-track"
        disabled={loading || success}
        className="w-full py-2 rounded-xl bg-[#C85A32] hover:bg-[#B8522B] text-white text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : success ? (
          <>
            <Check className="w-3.5 h-3.5 text-white" />
            <span>Alerta & Monitoramento Ativado!</span>
          </>
        ) : (
          <>
            <Bell className="w-3.5 h-3.5" />
            <span>Salvar & Monitorar Preço</span>
          </>
        )}
      </button>
    </form>
  );
};
