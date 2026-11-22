import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';
import { INITIAL_TEMPLATES } from '../puck/initialTemplates.ts';

const ACTIVE_PROJECT_KEY = 'elite_studio_active_project_data';
const SAVED_PROJECTS_KEY = 'elite_studio_saved_projects_list';

export interface SavedProjectMeta {
  id: string;
  name: string;
  updatedAt: string;
  blockCount: number;
}

export function loadCurrentProject(): Data<StudioComponentProps> {
  try {
    const raw = localStorage.getItem(ACTIVE_PROJECT_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Erro ao carregar projeto ativo:', e);
  }
  return INITIAL_TEMPLATES[0].data;
}

export function saveCurrentProject(data: Data<StudioComponentProps>): void {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Erro ao salvar projeto:', e);
  }
}

export function downloadJsonFile(data: Data<StudioComponentProps>, filename = 'elite-motion-page.json'): void {
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseJsonFile(file: File): Promise<Data<StudioComponentProps>> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        resolve(parsed);
      } catch (err) {
        reject(new Error('Arquivo JSON inválido. Certifique-se de que é um template do Puck.'));
      }
    };
    reader.onerror = () => reject(new Error('Erro ao ler arquivo.'));
    reader.readAsText(file);
  });
}
