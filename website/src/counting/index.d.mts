import type { AstroIntegration } from 'astro';
import type { Site } from './names.mjs';

export function settings(env: Record<string, string | undefined>): Site | undefined;
export default function counting(): AstroIntegration;
