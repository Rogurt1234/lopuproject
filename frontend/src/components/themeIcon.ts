import { Monitor, Moon, Sun } from 'lucide-react';
import type { Theme } from '../lib/theme';

export const THEME_ICON: Record<Theme, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };
