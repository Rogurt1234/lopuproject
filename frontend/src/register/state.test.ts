import { describe, expect, it } from 'vitest';
import { cityById, nearestCity } from './catalog';
import { panelsFor, previewModules, stepsFor } from './state';

describe('registration steps', () => {
  it('asks only about the chosen modules, in a fixed order', () => {
    expect(stepsFor(['clock', 'weather'])).toEqual(['location', 'modules', 'look', 'account']);
    expect(stepsFor(['news', 'buses', 'electricity', 'calendar'])).toEqual(['location', 'modules', 'buses', 'calendar', 'energy', 'news', 'look', 'account']);
  });

  it('maps modules to the dashboard panels the draft saves', () => {
    expect(panelsFor(['clock', 'weather', 'buses', 'calendar', 'markets'])).toEqual(['weather', 'transport', 'calendar', 'markets']);
  });

  it('lets the preview grow with the answers', () => {
    const modules = ['clock', 'weather', 'news'] as const;
    expect(previewModules({ answers: {}, modules: [...modules] })).toEqual(['clock']);
    expect(previewModules({ answers: { location: 'skipped' }, modules: [...modules] })).toEqual(['clock', 'weather']);
    expect(previewModules({ answers: { location: 'done', modules: 'done' }, modules: [...modules] })).toEqual(modules);
  });
});

describe('cities', () => {
  it('finds the nearest supported city', () => {
    // Saue is just west of Tallinn; Elva is south-west of Tartu.
    expect(nearestCity({ lat: 59.3203, lon: 24.5506 }).city.id).toBe('tallinn');
    expect(nearestCity({ lat: 58.2225, lon: 26.4211 }).city.id).toBe('tartu');
    expect(Math.round(nearestCity({ lat: 58.378, lon: 26.729 }).km)).toBe(0);
  });

  it('looks cities up by id', () => {
    expect(cityById('voru')?.name).toBe('Võru');
    expect(cityById('saku')).toBeNull();
  });
});
