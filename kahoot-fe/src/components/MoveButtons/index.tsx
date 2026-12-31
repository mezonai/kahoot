interface MoveButtonsProps {
  /** Zero-based position of the item in its list */
  index: number;
  total: number;
  disabled?: boolean;
  onMove: (from: number, to: number) => void;
}

const MoveButtons = ({ index, total, disabled, onMove }: MoveButtonsProps) => {
  const renderButton = (to: number, label: string, iconClass: string) => (
    <button
      type="button"
      aria-label={`${label} question ${index + 1}`}
      title={label}
      disabled={disabled || to < 0 || to >= total}
      onClick={() => onMove(index, to)}
      className="w-9 h-9 p-0 flex items-center justify-center rounded-md bg-[#6B00E7] border-none outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white hover:brightness-125 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
    >
      <svg
        className={`w-4 h-4 ${iconClass}`}
        aria-hidden="true"
        fill="none"
        viewBox="0 0 10 6"
      >
        <path
          stroke="#fff"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M9 5 5 1 1 5"
        />
      </svg>
    </button>
  );

  return (
    <div className="flex flex-col gap-1 shrink-0">
      {renderButton(index - 1, "Move up", "")}
      {renderButton(index + 1, "Move down", "rotate-180")}
    </div>
  );
};
export default MoveButtons;
