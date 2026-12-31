interface ShuffleQuestionsToggleProps {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

const ShuffleQuestionsToggle = ({
  checked,
  disabled,
  onChange,
}: ShuffleQuestionsToggleProps) => (
  <label
    className={`flex justify-between items-center gap-3 w-full font-coiny ${
      disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
    }`}
  >
    <span className="flex flex-col items-start text-left">
      {/* Trộn câu hỏi */}
      <span>Shuffle Questions</span>
      <span className="text-xs">
        {checked
          ? "Questions appear in random order"
          : "Questions appear in the order you arranged"}
      </span>
    </span>
    <input
      type="checkbox"
      role="switch"
      className="sr-only peer"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
    />
    <span className="relative shrink-0 w-11 h-6 rounded-full bg-gray-500 transition-colors peer-checked:bg-[#38a34f] peer-focus-visible:ring-2 peer-focus-visible:ring-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
  </label>
);
export default ShuffleQuestionsToggle;
