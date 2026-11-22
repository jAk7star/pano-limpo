export type ShaderType =
  | 'mesh'
  | 'grain'
  | 'waves'
  | 'swirl'
  | 'smoke'
  | 'voronoi'
  | 'godrays'
  | 'paper'
  | 'none';

export interface ShaderTuning {
  id: string;
  name: string;
  type: ShaderType;
  color1: string;
  color2: string;
  color3?: string;
  color4?: string;
  speed: number;
  noiseScale: number;
  distortion: number;
  grain: number;
  reactiveMouse: boolean;
  opacity: number;
  bloom: number;
}

export const DEFAULT_SHADER_TUNING: ShaderTuning = {
  id: 'amber-eclipse',
  name: 'Âmbar Eclipse & Terracota',
  type: 'mesh',
  color1: '#C85A32', // Terracotta
  color2: '#D97706', // Amber
  color3: '#181A20', // Dark Charcoal
  color4: '#FFB59C', // Soft Copper
  speed: 0.8,
  noiseScale: 1.2,
  distortion: 0.6,
  grain: 0.15,
  reactiveMouse: true,
  opacity: 0.85,
  bloom: 0.35,
};

export const SHADER_PRESETS: ShaderTuning[] = [
  DEFAULT_SHADER_TUNING,
  {
    id: 'cyber-emerald',
    name: 'Cyber Emerald Matrix',
    type: 'waves',
    color1: '#06B6D4', // Cyan
    color2: '#10B981', // Emerald
    color3: '#060709', // Dark
    color4: '#34D399', // Mint
    speed: 1.1,
    noiseScale: 1.8,
    distortion: 0.7,
    grain: 0.22,
    reactiveMouse: true,
    opacity: 0.9,
    bloom: 0.5,
  },
  {
    id: 'obsidian-champagne',
    name: 'Obsidian & Champagne Gold',
    type: 'grain',
    color1: '#D4AF37', // Gold
    color2: '#78591A', // Deep Gold
    color3: '#0E1015', // Onyx
    color4: '#F7E7CE', // Champagne
    speed: 0.5,
    noiseScale: 0.8,
    distortion: 0.3,
    grain: 0.35,
    reactiveMouse: false,
    opacity: 0.75,
    bloom: 0.2,
  },
  {
    id: 'electric-violet',
    name: 'Electric Neon Violet',
    type: 'swirl',
    color1: '#8B5CF6', // Purple
    color2: '#EC4899', // Pink
    color3: '#0A0C14', // Dark Navy
    color4: '#3B82F6', // Blue
    speed: 1.3,
    noiseScale: 1.5,
    distortion: 0.8,
    grain: 0.12,
    reactiveMouse: true,
    opacity: 0.88,
    bloom: 0.6,
  },
  {
    id: 'minimalist-paper',
    name: 'Editorial Texture & Light Grain',
    type: 'paper',
    color1: '#F4F4F5',
    color2: '#E4E4E7',
    color3: '#D4D4D8',
    speed: 0.2,
    noiseScale: 0.5,
    distortion: 0.1,
    grain: 0.45,
    reactiveMouse: false,
    opacity: 0.5,
    bloom: 0.05,
  },
];
