import { ChoiceControl, type ChoiceControlProps } from "./ChoiceControl";

export interface CheckboxProps extends Omit<ChoiceControlProps, "kind" | "onPress"> {
  onValueChange: (checked: boolean) => void;
}

export function Checkbox({ checked, onValueChange, ...props }: CheckboxProps) {
  return <ChoiceControl {...props} kind="checkbox" checked={checked} onPress={() => onValueChange(!checked)} />;
}
