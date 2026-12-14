import { useI18n } from '../../i18n/I18nProvider';

/** Signed percentage with ▲/▼ so the direction never depends on colour alone. */
export function ChangeCell({ value }: { value: number }) {
  const { t, fmt } = useI18n();
  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  const tone = direction === 'up' ? 'text-cheap' : direction === 'down' ? 'text-dear' : 'text-muted';
  return (
    <span className={`whitespace-nowrap ${tone}`}>
      {direction !== 'flat' && (
        <>
          <span aria-hidden="true">{direction === 'up' ? '▲' : '▼'} </span>
          <span className="sr-only">{direction === 'up' ? t.markets.up : t.markets.down} </span>
        </>
      )}
      {fmt.signed(value, 2)}%
    </span>
  );
}
