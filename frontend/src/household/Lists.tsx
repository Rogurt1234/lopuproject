import { useId, useState, type FormEvent } from 'react';
import { household, type HouseholdSpace, type ListKind, type SharedItem, type SharedList } from '../api/household';
import { useI18n } from '../i18n/I18nProvider';
import { homeKeys, useHomeWrite, withItem } from './common';
import { useListMotion } from '../motion/useListMotion';

/** Shared to-do and shopping lists: tick, add with an optional quantity, remove. */
export function Lists({ space, householdId }: { space: HouseholdSpace; householdId: string }) {
  const { t } = useI18n();
  const id = useId();
  const keys = [homeKeys.space(householdId)];
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ListKind>('shopping');
  const create = useHomeWrite(
    (args: { name: string; kind: ListKind }) => household.createList(householdId, args.name, args.kind),
    keys,
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && (await create.run({ name: name.trim(), kind }))) setName('');
  };

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.home.lists}
      </h2>
      {space.lists.length === 0 && <p className="py-3 text-sm text-muted">{t.home.noLists}</p>}
      <div className="grid gap-x-8 sm:grid-cols-2">
        {space.lists.map((list) => (
          <ListCard key={list.id} list={list} householdId={householdId} />
        ))}
      </div>
      <form onSubmit={(event) => void submit(event)} className="mt-4 flex flex-wrap items-end gap-2 border-t border-rule pt-4">
        <label className="min-w-0 flex-1 text-sm">
          <span className="mb-1 block font-medium">{t.home.newList}</span>
          <input className="field" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="text-sm">
          <span className="sr-only">{t.home.listKind}</span>
          <select className="field" value={kind} onChange={(event) => setKind(event.target.value as ListKind)}>
            <option value="shopping">{t.home.kind.shopping}</option>
            <option value="todo">{t.home.kind.todo}</option>
          </select>
        </label>
        <button type="submit" className="button" disabled={create.busy || !name.trim()}>
          {t.home.add}
        </button>
      </form>
      {create.error && (
        <p role="alert" className="mt-2 text-sm text-dear">
          {create.error}
        </p>
      )}
    </section>
  );
}

function ListCard({ list, householdId }: { list: SharedList; householdId: string }) {
  const { t } = useI18n();
  const id = useId();
  const keys = [homeKeys.space(householdId)];
  const [text, setText] = useState('');
  const [quantity, setQuantity] = useState('');
  const openRef = useListMotion<HTMLUListElement>();
  const doneRef = useListMotion<HTMLUListElement>();
  const add = useHomeWrite(
    (args: { text: string; quantity?: string }) => household.addItem(householdId, list.id, args.text, args.quantity),
    keys,
  );
  const toggle = useHomeWrite((item: SharedItem) => household.updateItem(householdId, item, { done: !item.done }), keys, {
    householdId,
    apply: (space, item) => withItem(space, item, { done: !item.done }),
  });
  const remove = useHomeWrite((item: SharedItem) => household.deleteItem(householdId, item), keys, {
    householdId,
    apply: (space, item) => ({
      ...space,
      lists: space.lists.map((entry) =>
        entry.id === item.listId ? { ...entry, items: entry.items.filter((other) => other.id !== item.id) } : entry,
      ),
    }),
  });
  const removeList = useHomeWrite(() => household.deleteList(householdId, list.id), keys);
  const [confirming, setConfirming] = useState(false);
  const open = list.items.filter((item) => !item.done);
  const done = list.items.filter((item) => item.done);
  const error = add.error ?? toggle.error ?? remove.error ?? removeList.error;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    if (await add.run({ text: value, quantity: list.kind === 'shopping' && quantity.trim() ? quantity.trim() : undefined })) {
      setText('');
      setQuantity('');
    }
  };

  const row = (item: SharedItem) => (
    <li key={item.id} className="group flex items-center gap-3 py-1.5">
      <input
        id={`${id}-${item.id}`}
        type="checkbox"
        className="size-4 accent-[rgb(var(--accent))]"
        checked={item.done}
        onChange={() => void toggle.run(item)}
      />
      <label htmlFor={`${id}-${item.id}`} className={`min-w-0 flex-1 break-words ${item.done ? 'text-muted line-through' : ''}`}>
        {item.text}
        {item.quantity && <span className="ml-2 text-sm text-muted tabular-nums">{item.quantity}</span>}
      </label>
      <button
        type="button"
        className="text-sm text-muted hover:text-ink focus-visible:text-ink"
        aria-label={t.home.removeItem(item.text)}
        onClick={() => void remove.run(item)}
      >
        ×
      </button>
    </li>
  );

  return (
    <article aria-labelledby={`${id}-name`} className="border-b border-rule py-4">
      <header className="flex items-baseline justify-between gap-3">
        <h3 id={`${id}-name`} className="font-serif text-lg font-semibold">
          {list.name}
          <span className="ml-2 font-sans text-xs font-normal text-muted">{t.home.kind[list.kind]}</span>
        </h3>
        {confirming ? (
          <span className="flex gap-2 text-sm">
            <button type="button" className="text-dear underline" onClick={() => void removeList.run(undefined)}>
              {t.home.confirmDelete}
            </button>
            <button type="button" className="text-muted underline" onClick={() => setConfirming(false)}>
              {t.devices.cancel}
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="text-sm text-muted underline-offset-2 hover:underline"
            onClick={() => setConfirming(true)}
          >
            {t.home.deleteList}
          </button>
        )}
      </header>
      {list.items.length === 0 && <p className="py-2 text-sm text-muted">{t.home.emptyList}</p>}
      <ul ref={openRef}>{open.map(row)}</ul>
      {done.length > 0 && (
        <ul ref={doneRef} className="mt-1 border-t border-dashed border-rule pt-1">
          {done.map(row)}
        </ul>
      )}
      <form onSubmit={(event) => void submit(event)} className="mt-2 flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">{t.home.addTo(list.name)}</span>
          <input
            className="field"
            value={text}
            maxLength={240}
            placeholder={t.home.itemPlaceholder}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        {list.kind === 'shopping' && (
          <label className="w-20">
            <span className="sr-only">{t.home.quantity}</span>
            <input
              className="field"
              value={quantity}
              maxLength={40}
              placeholder={t.home.quantityPlaceholder}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
        )}
        <button type="submit" className="button-quiet" disabled={add.busy || !text.trim()}>
          {t.home.add}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-dear">
          {error}
        </p>
      )}
    </article>
  );
}
