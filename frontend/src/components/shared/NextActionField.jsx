import { ArrowRight } from "lucide-react";

/**
 * Small "next action" input — one line that reminds you what to do next
 * on a skill/hobby/knowledge item. Prevents things from stagnating.
 *
 * Props:
 * - value: string
 * - onChange: setter
 * - placeholder: custom placeholder
 * - hint: helper text
 */
export default function NextActionField({
  value = "",
  onChange,
  placeholder = "e.g. Practice barre chords for 15 min",
  hint = "One small next step keeps you moving.",
}) {
  return (
    <label className="field full next-action-field">
      <span>
        <ArrowRight size={11} /> Next action
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={200}
      />
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}