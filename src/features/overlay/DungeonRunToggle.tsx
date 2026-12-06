import { useDungeonRunToggle } from './useDungeonRunToggle';

/** Icon button for headers that use plain `<button>` styling classes. */
export function DungeonRunToggle({ className }: { className: string }) {
  const { available, label, Icon, toggle } = useDungeonRunToggle();
  if (!available) return null;

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      <Icon aria-hidden="true" />
    </button>
  );
}
