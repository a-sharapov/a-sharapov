import type { SHOTS } from './constants';

export type Shot = (typeof SHOTS)[number];

export type Theme = 'light' | 'dark';

export type SceneMode = '3d' | 'video';

export type XYZ = [x: number, y: number, z: number];

export type ContactKind =
  | 'phone'
  | 'telegram'
  | 'email'
  | 'linkedin'
  | 'github';

export interface ContactRecord {
  id: string;
  kind: ContactKind;
  label: string;
  href: string;
  group: number;
  sort: number;
}

export interface NavItem {
  slug: string;
  title: string;
  href: string;
  shot: Shot;
}

export type Translate = (key: string) => string;
