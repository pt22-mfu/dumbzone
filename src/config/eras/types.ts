export type EraId = "2000" | "2010";

export interface CrayonColor {
  id: string;
  name: string;
  hex: string;
  isBonus?: boolean;
}

export interface SketchItem {
  id: string;
  title: string;
  svgPath: string;
  description: string;
}

export interface EraConfig {
  id: EraId;
  label: string;
  yearBadge: string;
  windowTitle: string;
  bgmUrl: string;
  defaultCrayonColors: CrayonColor[];
  sketches: SketchItem[];
}
