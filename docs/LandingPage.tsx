import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Check,
  X,
  ChevronDown,
  Star,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';

/**
 * Landing Page Oficial FORTUNATO • Radar de Preço Real & Estilo Masculino
 * Desenvolvida e refinada no Elite Motion Studio
 * Tipografia: Plus Jakarta Sans (Títulos) | Inter (Corpo)
 */
export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      question: 'A extensão cobra alguma coisa ou pede cartão de crédito?',
      answer:
        'Não. É 100% gratuita. Você não precisa cadastrar cartão nem criar conta para começar a usar.',
    },
    {
      question: 'Por que o foco principal é no Mercado Livre?',
      answer:
        'Porque o Mercado Livre é o maior marketplace do Brasil, mas sofre com oscilações diárias de preço e promoções maquiadas. Focamos onde conseguimos entregar 100% de precisão nos dados em vez de listar lojas fantasmas que nunca entregam o produto.',
    },
    {
      question: 'A extensão vai deixar meu navegador pesado ou jogar anúncios na minha tela?',
      answer:
        'Nunca. O código foi desenvolvido sob o rigoroso padrão Manifest V3 do Google Chrome. Ele inicia como uma pílula mínima recolhida no rodapé e não executa scripts invasivos.',
    },
    {
      question: 'Como funcionam os cupons testados?',
      answer:
        'Em vez de te fazer testar 30 códigos que dão erro no checkout, o radar valida os cupons ativos direto no carrinho do Mercado Livre com apenas 1 clique.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#0A0C14] text-[#F8FAFC] font-sans antialiased selection:bg-[#3B82F6] selection:text-white">
      {/* Ticker Superior de Credibilidade */}
      <div className="py-4 border-b border-white/5 bg-black/40 overflow-hidden">
        <div className="flex gap-8 whitespace-nowrap animate-marquee justify-center flex-wrap px-4">
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 font-medium">
            Pílula Flutuante Discreta
          </span>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 font-medium">
            Menor Preço de 90 Dias
          </span>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 font-medium">
            Cupons Testados em 1 Clique
          </span>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 font-medium">
            Zero Popups Invasivos
          </span>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 font-medium">
            Sem Cadastro Obrigatório
          </span>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 font-medium">
            Curadoria Independente
          </span>
        </div>
      </div>

      {/* Hero Principal */}
      <section className="py-20 px-6 max-w-4xl mx-auto text-center relative">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-mono text-[#3B82F6] mb-6 backdrop-blur-md shadow-lg">
          <Sparkles className="w-3.5 h-3.5 text-[#3B82F6]" />
          <span>RADAR VERIFICADO • MERCADO LIVRE</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight max-w-3xl mx-auto bg-gradient-to-r from-[#F7E7CE] via-[#D4AF37] to-[#AA7C11] bg-clip-text text-transparent">
          Nunca mais compre no Mercado Livre pelo preço que eles querem te cobrar
        </h1>

        <p className="mt-6 text-base sm:text-lg text-white/70 max-w-2xl mx-auto leading-relaxed">
          Uma extensão ultradiscreta que vigia o histórico real de 90 dias, testa cupons válidos em 1 clique e te avisa quando o preço despenca de verdade — sem popups bloqueando sua tela e sem pedir seu cadastro.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href="#instalar"
            className="px-8 py-4 rounded-xl font-bold text-sm text-white bg-[#3B82F6] hover:bg-blue-600 transition-all flex items-center gap-2 shadow-lg hover:shadow-blue-500/20"
          >
            <span>Adicionar ao Chrome — É Grátis</span>
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href="#demonstracao"
            className="px-6 py-4 rounded-xl font-semibold text-sm text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-all"
          >
            Como a Pílula Funciona
          </a>
        </div>

        <p className="mt-4 text-xs font-mono text-white/40">
          Instalação em 8 segundos • Zero cadastro obrigatório • Compatível com Chrome e Edge
        </p>
      </section>

      {/* Bento Grid: O que as outras extensões escondem */}
      <section className="py-20 px-6 max-w-6xl mx-auto" id="demonstracao">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            O Que as Outras Extensões de Compra Escondem de Você
          </h2>
          <p className="mt-3 text-white/60 max-w-2xl mx-auto">
            A maioria dos plugins de desconto polui sua tela com popups e rouba comissões com códigos expirados. Nós fizemos o oposto.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Design Não-Invasivo */}
          <div className="rounded-2xl p-7 bg-white/[0.03] border border-white/10 md:col-span-2 relative overflow-hidden group hover:border-[#3B82F6]/40 transition-all">
            <span className="text-[11px] font-mono font-semibold uppercase text-[#3B82F6] tracking-wider">
              DESIGN NÃO-INVASIVO
            </span>
            <h3 className="text-xl font-bold text-white mt-3 mb-2">
              A Pílula que respeita o seu espaço
            </h3>
            <p className="text-sm text-white/60 leading-relaxed">
              O assistente vive como uma discreta pílula no rodapé da página (<strong className="text-white">👔 HAM • GUIA</strong>). Se você não clicar, ele não obstrui botões de compra nem galerias de fotos.
            </p>
            <div className="mt-6 pt-4 border-t border-white/5 text-2xl font-bold text-white flex items-baseline gap-2">
              100% <span className="text-xs text-white/40 font-normal">Tela desobstruída</span>
            </div>
          </div>

          {/* Card 2: Histórico 90d */}
          <div className="rounded-2xl p-7 bg-white/[0.03] border border-white/10 relative overflow-hidden group hover:border-amber-500/40 transition-all">
            <span className="text-[11px] font-mono font-semibold uppercase text-amber-400 tracking-wider">
              HISTÓRICO DE 90 DIAS
            </span>
            <h3 className="text-xl font-bold text-white mt-3 mb-2">
              Fim da "metade do dobro"
            </h3>
            <p className="text-sm text-white/60 leading-relaxed">
              Saiba na hora se o vendedor subiu o preço na semana passada para forjar um falso desconto na promoção.
            </p>
            <div className="mt-6 pt-4 border-t border-white/5 text-2xl font-bold text-white flex items-baseline gap-2">
              -32% <span className="text-xs text-white/40 font-normal">Média de economia real</span>
            </div>
          </div>

          {/* Card 3: Alvo em 1 Clique */}
          <div className="rounded-2xl p-7 bg-white/[0.03] border border-white/10 relative overflow-hidden group hover:border-emerald-500/40 transition-all">
            <span className="text-[11px] font-mono font-semibold uppercase text-emerald-400 tracking-wider">
              ALVO EM 1 CLIQUE
            </span>
            <h3 className="text-xl font-bold text-white mt-3 mb-2">
              Defina seu preço ideal
            </h3>
            <p className="text-sm text-white/60 leading-relaxed">
              Ative alertas com um toque para <strong className="text-white">-10%</strong>, <strong className="text-white">-20%</strong> ou o menor valor dos últimos 90 dias.
            </p>
            <div className="mt-6 pt-4 border-t border-white/5 text-xs text-white/40 font-mono">
              Notificação silenciosa no navegador
            </div>
          </div>

          {/* Card 4: Curadoria de Estilo */}
          <div className="rounded-2xl p-7 bg-white/[0.03] border border-white/10 md:col-span-2 relative overflow-hidden group hover:border-copper-400/40 transition-all">
            <span className="text-[11px] font-mono font-semibold uppercase text-copper-300 tracking-wider">
              CURADORIA DE ESTILO
            </span>
            <h3 className="text-xl font-bold text-white mt-3 mb-2">
              Elegância masculina sem afetação
            </h3>
            <p className="text-sm text-white/60 leading-relaxed">
              Seleção focada em matéria-prima de verdade: linho puro, calçados com solado costurado e caimento atemporal que constrói presença.
            </p>
            <div className="mt-6 pt-4 border-t border-white/5 text-2xl font-bold text-white flex items-baseline gap-2">
              Zero <span className="text-xs text-white/40 font-normal">Tecido sintético descartável</span>
            </div>
          </div>
        </div>
      </section>

      {/* Matriz Comparativa */}
      <section className="py-20 px-6 max-w-5xl mx-auto">
        <h2 className="text-3xl font-bold text-center text-white mb-10 tracking-tight">
          Extensões Comuns de Desconto vs. FORTUNATO
        </h2>
        <div className="rounded-2xl border border-white/10 overflow-hidden bg-white/[0.02] shadow-xl">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.04] text-xs font-mono uppercase text-white/50">
                <th className="py-3.5 px-6">Critério</th>
                <th className="py-3.5 px-6 text-[#3B82F6] font-bold">FORTUNATO</th>
                <th className="py-3.5 px-6 text-white/40">Outras Extensões</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              <tr>
                <td className="py-4 px-6 text-white/80 font-medium">Comportamento na tela</td>
                <td className="py-4 px-6 font-semibold text-[#3B82F6]">Pílula mínima discreta no canto inferior</td>
                <td className="py-4 px-6 text-white/50">Popups gigantes que cobrem o botão de compra</td>
              </tr>
              <tr>
                <td className="py-4 px-6 text-white/80 font-medium">Integridade de preços</td>
                <td className="py-4 px-6 font-semibold text-[#3B82F6]">Histórico verificado de 90 dias no Mercado Livre</td>
                <td className="py-4 px-6 text-white/50">Comparadores com lojas fantasmas sem estoque</td>
              </tr>
              <tr>
                <td className="py-4 px-6 text-white/80 font-medium">Privacidade e acesso</td>
                <td className="py-4 px-6 font-semibold text-[#3B82F6]">Zero cadastro prévio — instala e usa na hora</td>
                <td className="py-4 px-6 text-white/50">Obriga login, cria conta e rastreia navegação</td>
              </tr>
              <tr>
                <td className="py-4 px-6 text-white/80 font-medium">Cupons de desconto</td>
                <td className="py-4 px-6 font-semibold text-[#3B82F6]">Apenas códigos ativos testados em 1 clique</td>
                <td className="py-4 px-6 text-white/50">Listas com dezenas de cupons expirados</td>
              </tr>
              <tr>
                <td className="py-4 px-6 text-white/80 font-medium">Alertas de preço</td>
                <td className="py-4 px-6 font-semibold text-[#3B82F6]">Metas inteligentes de -10%, -20% ou menor piso</td>
                <td className="py-4 px-6 text-white/50">Spam diário de promoções na sua caixa postal</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 px-6 max-w-3xl mx-auto">
        <h2 className="text-3xl font-bold text-center text-white mb-10 tracking-tight">
          Perguntas Frequentes Sobre o Radar
        </h2>
        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-xl border border-white/5 bg-white/[0.02] overflow-hidden transition-all"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full p-5 text-left font-semibold text-white flex items-center justify-between gap-4"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-white/40 transition-transform ${
                      isOpen ? 'rotate-180 text-[#3B82F6]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-sm text-white/60 leading-relaxed border-t border-white/5 pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA Final (Aversão à Perda) */}
      <section className="py-20 px-6 max-w-4xl mx-auto text-center" id="instalar">
        <div className="rounded-3xl p-10 sm:p-14 bg-gradient-to-b from-white/10 via-white/[0.03] to-transparent border border-white/10 shadow-2xl relative overflow-hidden">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-mono text-[#3B82F6] mb-6">
            INSTALAÇÃO EM 1 CLIQUE
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight max-w-2xl mx-auto">
            Quanto dinheiro você já deixou no Mercado Livre por preguiça de garimpar?
          </h2>
          <p className="mt-4 text-white/70 max-w-xl mx-auto text-base">
            O vendedor conta com a sua pressa para lucrar no preço cheio. Leva menos de 10 segundos para colocar o radar para trabalhar no seu navegador.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="#instalar"
              className="px-8 py-4 rounded-xl font-bold text-white bg-[#3B82F6] hover:bg-blue-600 transition-all shadow-lg hover:shadow-blue-500/25 flex items-center gap-2"
            >
              <span>Instalar FORTUNATO no Chrome — É Grátis</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
          <p className="mt-4 text-xs font-mono text-white/40">
            Compatível com Google Chrome, Brave, Microsoft Edge e Opera.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-white/5 text-center text-xs text-white/40 font-mono">
        FORTUNATO • Guia do Homem Barato • Todos os direitos reservados.
      </footer>
    </div>
  );
}
