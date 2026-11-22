import React from 'react';

export type AestheticThemeId = 'obsidian' | 'cyber' | 'minimalist' | 'modern-saas';

export interface DesignTokens {
  themeId: AestheticThemeId;
  name: string;
  fontHeading: string;
  fontBody: string;
  borderRadius: number; // in px
  backdropBlur: number; // in px
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  soundFeedback: boolean;
}

export const THEME_PRESETS: Record<AestheticThemeId, DesignTokens> = {
  obsidian: {
    themeId: 'obsidian',
    name: 'Obsidian Luxury',
    fontHeading: 'Syne, sans-serif',
    fontBody: 'Inter, sans-serif',
    borderRadius: 14,
    backdropBlur: 20,
    primaryColor: '#C85A32', // Terracotta Luxury
    secondaryColor: '#D4AF37', // Champagne Gold
    backgroundColor: '#090A0D',
    surfaceColor: '#12141A',
    textColor: '#F1F2F6',
    mutedColor: '#94A3B8',
    soundFeedback: true,
  },
  cyber: {
    themeId: 'cyber',
    name: 'Cyber Stealth',
    fontHeading: '"Space Grotesk", sans-serif',
    fontBody: '"JetBrains Mono", monospace',
    borderRadius: 6,
    backdropBlur: 14,
    primaryColor: '#06B6D4', // Cyan Neon
    secondaryColor: '#10B981', // Emerald
    backgroundColor: '#060709',
    surfaceColor: '#0E1117',
    textColor: '#ECFEFF',
    mutedColor: '#67E8F9',
    soundFeedback: true,
  },
  minimalist: {
    themeId: 'minimalist',
    name: 'Minimalist Editorial',
    fontHeading: 'Inter, sans-serif',
    fontBody: 'Inter, sans-serif',
    borderRadius: 8,
    backdropBlur: 8,
    primaryColor: '#18181B',
    secondaryColor: '#71717A',
    backgroundColor: '#FAFAF9',
    surfaceColor: '#FFFFFF',
    textColor: '#18181B',
    mutedColor: '#71717A',
    soundFeedback: false,
  },
  'modern-saas': {
    themeId: 'modern-saas',
    name: 'Modern Tech SaaS',
    fontHeading: '"Plus Jakarta Sans", sans-serif',
    fontBody: 'Inter, sans-serif',
    borderRadius: 18,
    backdropBlur: 24,
    primaryColor: '#3B82F6', // Indigo Blue
    secondaryColor: '#8B5CF6', // Purple
    backgroundColor: '#0A0C14',
    surfaceColor: '#131726',
    textColor: '#F8FAFC',
    mutedColor: '#94A3B8',
    soundFeedback: false,
  },
};

const THEME_STORAGE_KEY = 'elite_studio_active_tokens';

export function loadSavedTokens(): DesignTokens {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load saved tokens:', e);
  }
  return THEME_PRESETS.obsidian;
}

export function saveTokens(tokens: DesignTokens): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(tokens));
  } catch (e) {
    console.error('Failed to save tokens:', e);
  }
}

// Subtle sound effects using Web Audio API (zero audio file dependencies)
export function playMicroSound(type: 'click' | 'toggle' | 'generate' | 'whoosh') {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.04);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.04);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (type === 'generate') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === 'toggle') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.setValueAtTime(500, now + 0.02);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  } catch (e) {
    // Ignore audio permission errors
  }
}
