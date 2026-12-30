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
    id: 'graphite-forest',
    name: 'Grafite & Verde Mineral',
    type: 'waves',
    color1: '#1F6F5B', // Mineral Green
    color2: '#134E4A', // Deep Pine
    color3: '#0B0E11', // Graphite
    color4: '#5EA394', // Muted Sage
    speed: 0.45,
    noiseScale: 1.2,
    distortion: 0.35,
    grain: 0.22,
    reactiveMouse: false,
    opacity: 0.82,
    bloom: 0,
  },
  {
    id: 'obsidian-champagne',
    name: 'Obsidian & Champagne Gold',
    type: 'grain',
    color1: '#D4AF37', // Gold
    color2: '#78591A', // Deep Gold
    color3: '#0E1015', // Onyx
    color4: '#F7E7CE', // Champagne
    speed: 0.35,
    noiseScale: 0.8,
    distortion: 0.25,
    grain: 0.35,
    reactiveMouse: false,
    opacity: 0.75,
    bloom: 0,
  },
  {
    id: 'slate-mineral',
    name: 'Ardósia & Azul Petróleo',
    type: 'grain',
    color1: '#2B4C65', // Deep Petrol
    color2: '#1C2D3D', // Slate Blue
    color3: '#0D1117', // Charcoal Slate
    color4: '#7FA3B8', // Steel Mist
    speed: 0.35,
    noiseScale: 1.0,
    distortion: 0.2,
    grain: 0.28,
    reactiveMouse: false,
    opacity: 0.85,
    bloom: 0,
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
