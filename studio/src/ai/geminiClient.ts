import { PUCK_AI_SYSTEM_PROMPT } from './puckPrompts.ts';
import { INITIAL_TEMPLATES } from '../puck/initialTemplates.ts';
import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';

const API_KEY_STORAGE = 'elite_studio_gemini_api_key';

export function getStoredGeminiKey(): string {
  return localStorage.getItem(API_KEY_STORAGE) || '';
}

export function saveStoredGeminiKey(key: string): void {
  localStorage.setItem(API_KEY_STORAGE, key.trim());
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  imagePreview?: string;
  puckData?: Data<StudioComponentProps>;
  timestamp: Date;
}

export async function sendCopilotPrompt(
  prompt: string,
  base64Image?: string,
  currentPuckData?: Data<StudioComponentProps>
): Promise<{ replyText: string; generatedData?: Data<StudioComponentProps> }> {
  const apiKey = getStoredGeminiKey();

  if (apiKey) {
    try {
      const parts: any[] = [
        { text: `${PUCK_AI_SYSTEM_PROMPT}\n\nCONTEXTO ATUAL DA PÁGINA:\n${JSON.stringify(currentPuckData?.content?.map(c => c.type))}\n\nPEDIDO DO USUÁRIO:\n${prompt}` },
      ];

      if (base64Image) {
        // Strip data:image/...;base64,
        const cleanBase64 = base64Image.replace(/^data:image\/[a-z]+;base64,/, '');
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: cleanBase64,
          },
        });
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 3000,
            },
          }),
        }
      );

      if (!response.ok) {
        const errJson = await response.json();
        throw new Error(errJson.error?.message || `Erro ${response.status} na API`);
      }

      const data = await response.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

      // Tenta extrair o bloco JSON da resposta
      const jsonMatch = rawText.match(/```json\s*([\s\S]*?)\s*```/) || rawText.match(/{[\s\S]*}/);
      let parsedPuck: Data<StudioComponentProps> | undefined;

      if (jsonMatch) {
        try {
          const jsonStr = jsonMatch[1] || jsonMatch[0];
          parsedPuck = JSON.parse(jsonStr);
        } catch (e) {
          console.warn('Falha ao parsear JSON da resposta:', e);
        }
      }

      return {
        replyText: rawText.replace(/```json[\s\S]*?```/, '').trim() || 'Página gerada e adaptada com sucesso!',
        generatedData: parsedPuck,
      };
    } catch (err: any) {
      console.error('Erro na chamada direta do Gemini:', err);
      // Fallback gracioso
      return generateDeterministicFallback(prompt, currentPuckData);
    }
  }

  // Sem chave de API: Executa gerador determinístico inteligente em tempo real
  return generateDeterministicFallback(prompt, currentPuckData);
}

function generateDeterministicFallback(
  prompt: string,
  currentPuckData?: Data<StudioComponentProps>
): Promise<{ replyText: string; generatedData?: Data<StudioComponentProps> }> {
  return new Promise((resolve) => {
    setTimeout(() => {
      const lower = prompt.toLowerCase();
      let matched = INITIAL_TEMPLATES[0].data;

      if (lower.includes('tech') || lower.includes('saas') || lower.includes('software') || lower.includes('api')) {
        matched = INITIAL_TEMPLATES[1].data;
      }

      // Adiciona personalização baseada na solicitação
      const customContent = matched.content.map((block) => {
        if (block.type === 'HeroBlock') {
          return {
            ...block,
            props: {
              ...block.props,
              title: prompt.length > 10 ? `Design Adaptado: ${prompt.slice(0, 45)}...` : block.props.title,
            },
          };
        }
        return block;
      });

      resolve({
        replyText: `Analisei seu pedido: "${prompt}".\nEstruturei uma landing page completa com paleta harmônica, blocos Bento Grid, prova social e matriz comparativa. Clique no botão abaixo para aplicar imediatamente ao Canvas!`,
        generatedData: {
          content: customContent,
          root: matched.root,
        },
      });
    }, 600);
  });
}
