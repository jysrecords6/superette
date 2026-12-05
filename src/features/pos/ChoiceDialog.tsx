import { Modal } from '../../ui/Modal';

export interface Choice { key: string; title: string; detail: string; price: string; warn?: boolean; onSelect(): void }

export function ChoiceDialog({ title, choices, onClose }: { title: string; choices: Choice[]; onClose(): void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="choice-list">
        {choices.map((c) => (
          <button key={c.key} type="button" className="choice" onMouseDown={(e) => e.preventDefault()} onClick={c.onSelect}>
            <span className="list-row-main">
              <span className="list-row-title">{c.title}</span>
              <span className={c.warn ? 'list-row-sub field-error' : 'list-row-sub'}>{c.detail}</span>
            </span>
            <span className="money">{c.price}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
