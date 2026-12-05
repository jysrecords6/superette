import { useState } from 'react';
import { saveCategory } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import type { Category } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { useToast } from '../../ui/Toast';

function CategoryRow({ category }: { category: Category }) {
  const store = useStore();
  const [name, setName] = useState(category.name);
  return (
    <div className="list-row" style={{ cursor: 'default' }}>
      <input
        type="color"
        aria-label={`Couleur de ${category.name}`}
        value={category.color}
        onChange={(e) => saveCategory(store, { name: category.name, color: e.target.value }, category.id)}
      />
      <input
        className="input"
        aria-label={`Nom de ${category.name}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (name.trim() && name !== category.name) saveCategory(store, { name, color: category.color }, category.id);
          else setName(category.name);
        }}
      />
    </div>
  );
}

export function CategoriesDialog({ onClose }: { onClose(): void }) {
  const db = useDb();
  const store = useStore();
  const toast = useToast();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#475569');
  return (
    <Modal title="Catégories" onClose={onClose}>
      <div className="list">
        {[...db.categories]
          .sort((a, b) => a.position - b.position)
          .map((c) => (
            <CategoryRow key={c.id} category={c} />
          ))}
      </div>
      <div className="toolbar">
        <input type="color" aria-label="Couleur de la nouvelle catégorie" value={color} onChange={(e) => setColor(e.target.value)} />
        <input className="input" style={{ flex: 1 }} aria-label="Nouvelle catégorie" placeholder="Nouvelle catégorie" value={name} onChange={(e) => setName(e.target.value)} />
        <Button
          variant="primary"
          onClick={() => {
            try {
              saveCategory(store, { name, color }, null);
              setName('');
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        >
          Ajouter
        </Button>
      </div>
    </Modal>
  );
}
