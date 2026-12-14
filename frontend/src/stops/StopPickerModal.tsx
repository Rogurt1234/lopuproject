import { Dialog as DialogPrimitive } from 'radix-ui';
import { useI18n } from '../i18n/I18nProvider';
import StopPicker, { type StopPickerProps } from './StopPicker';

/**
 * The stop picker as a full-screen Radix dialog: rendered at the end of the page, focus kept inside, Escape or
 * "Valmis" closes it and focus returns to the button that opened it. Loaded with the picker (and MapLibre).
 */
export default function StopPickerModal(props: StopPickerProps) {
  const { t } = useI18n();
  return (
    <DialogPrimitive.Root open onOpenChange={(next) => !next && props.onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content aria-describedby={undefined} className="overlay-panel fixed inset-0 z-50 overflow-y-auto bg-paper text-ink outline-none">
          <DialogPrimitive.Title className="sr-only">{t.stops.title}</DialogPrimitive.Title>
          <StopPicker {...props} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
