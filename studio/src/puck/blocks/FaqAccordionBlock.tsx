import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { playMicroSound } from '../../tokens/themeStore.ts';

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqAccordionBlockProps {
  heading: string;
  subheading: string;
  items: FaqItem[];
}

export const FaqAccordionBlock: React.FC<FaqAccordionBlockProps> = ({
  heading = 'Perguntas Frequentes',
  subheading = 'Tudo o que você precisa saber sobre a ferramenta, shaders e exportação.',
  items = [
    {
      question: 'Os shaders pesam no carregamento ou no SEO da página?',
      answer:
        'Não! Nossos shaders são executados diretamente em WebGL compilado na GPU com dimensões controladas, sem imagens pesadas ou downloads de 50MB. O First Contentful Paint (FCP) permanece ultra-rápido.',
    },
    {
      question: 'Consigo exportar o código e usar no meu projeto Next.js / React?',
      answer:
        'Sim, 100%! Você pode clicar em Exportar Código e obter o arquivo .tsx com Tailwind e Framer Motion limpos para colar diretamente na sua aplicação, sem dependência do Studio.',
    },
    {
      question: 'Como funciona a IA integrada?',
      answer:
        'O Copilot utiliza o Google Gemini (ou outro provedor via sua chave BYOK) para estruturar a árvore de blocos Puck em JSON puro, garantindo que o design gerado respeite as proporções do seu tema e as diretrizes de acessibilidade.',
    },
    {
      question: 'Posso rodar a página final em qualquer hospedagem estática?',
      answer:
        'Sim! A opção de exportação estática gera um arquivo HTML autocontido com CSS e JavaScript prontos para subir na Hostinger, Vercel, Netlify ou GitHub Pages.',
    },
  ],
}) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (idx: number) => {
    playMicroSound('click');
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section className="py-20 px-6 sm:px-12 max-w-4xl mx-auto">
      <div className="text-center mb-12">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
          {heading}
        </h2>
        {subheading && (
          <p className="mt-4 text-base text-white/60 leading-relaxed font-normal">
            {subheading}
          </p>
        )}
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={idx}
              className="rounded-xl border border-white/5 bg-[#12141C]/80 backdrop-blur-md overflow-hidden transition-colors hover:border-white/10"
            >
              <button
                onClick={() => toggle(idx)}
                className="w-full py-5 px-6 flex items-center justify-between text-left font-semibold text-white/90 hover:text-white transition-colors"
              >
                <span className="text-base pr-4">{item.question}</span>
                <ChevronDown
                  className={`w-5 h-5 text-copper-400 shrink-0 transition-transform duration-300 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-6 text-sm text-white/60 leading-relaxed border-t border-white/5 pt-3">
                      {item.answer}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
};
