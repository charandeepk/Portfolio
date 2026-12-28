import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type Announcements, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ReactNode } from 'react';

interface Item { id: string; name: string }

/** Lets the owner drag cards into a new order with a mouse, a finger, or Space and the arrow keys. */
export function SortableList<T extends Item>({ items, onChange, children }: { items: T[]; onChange: (items: T[]) => void; children: ReactNode }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const at = (id: unknown) => items.findIndex((p) => p.id === id);
  const say = (id: unknown, what: string) => `${items[at(id)]?.name ?? 'The project'} ${what}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => say(active.id, 'was picked up.'),
    onDragOver: ({ active, over }) => (over ? say(active.id, `is over place ${at(over.id) + 1} of ${items.length}.`) : undefined),
    onDragEnd: ({ active, over }) => say(active.id, over ? `was dropped in place ${at(over.id) + 1}.` : 'was put back.'),
    onDragCancel: ({ active }) => say(active.id, 'was put back.'),
  };
  const drop = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onChange(arrayMove(items, at(active.id), at(over.id)));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}
      accessibility={{ announcements, screenReaderInstructions: { draggable: 'Press Space to pick up the project, the arrow keys to move it, Space to drop it, or Escape to put it back.' } }}>
      <SortableContext items={items} strategy={rectSortingStrategy}>{children}</SortableContext>
    </DndContext>
  );
}

export function SortableCard({ item, movable, children }: { item: Item; movable: boolean; children: ReactNode }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: item.id, disabled: !movable });
  return (
    <li ref={setNodeRef} className={isDragging ? 'dragging' : undefined} style={{ transform: CSS.Translate.toString(transform), transition }}>
      {children}
      {movable && (
        <button ref={setActivatorNodeRef} className="handle" {...attributes} {...listeners} aria-label={`Move ${item.name}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" /></svg>Drag
        </button>
      )}
    </li>
  );
}
