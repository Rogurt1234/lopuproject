import { LANGUAGES } from '../../api/types';
import { useId } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { Group, Radios } from '../fields';
import { usePreferencesEditor } from '../PreferencesEditor';

/** Language, theme and motion apply to the whole app at once; density shows in the preview. */
export function DisplayStep() {
  const { t } = useI18n();
  const id = useId();
  const { sections, change } = usePreferencesEditor();
  if (!sections) return null;
  const display = sections.display;
  const labels = t.onboarding.display;

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <Group title={labels.language}>
        <Radios
          name={`${id}-language`}
          value={display.language}
          options={LANGUAGES.map((value) => ({ value, label: t.settings.languageNames[value] }))}
          onChange={(language) => change('display', { language })}
        />
      </Group>
      <Group title={labels.theme}>
        <Radios
          name={`${id}-theme`}
          value={display.theme}
          options={(['system', 'light', 'dark'] as const).map((value) => ({ value, label: labels.themes[value] }))}
          onChange={(theme) => change('display', { theme })}
        />
      </Group>
      <Group title={labels.density}>
        <Radios
          name={`${id}-density`}
          value={display.density}
          options={(['comfortable', 'compact'] as const).map((value) => ({ value, label: labels.densities[value] }))}
          onChange={(density) => change('display', { density })}
        />
      </Group>
      <Group title={labels.motion}>
        <Radios
          name={`${id}-motion`}
          value={display.reducedMotion}
          options={(['system', 'on', 'off'] as const).map((value) => ({ value, label: labels.motions[value] }))}
          onChange={(reducedMotion) => change('display', { reducedMotion })}
        />
      </Group>
    </div>
  );
}
