import { ChoiceControl, type ChoiceControlProps } from "./ChoiceControl";

export interface RadioButtonProps extends Omit<ChoiceControlProps, "kind" | "checked"> {
  selected: boolean;
  onPress: () => void;
}

export function RadioButton({ selected, ...props }: RadioButtonProps) {
  return <ChoiceControl {...props} kind="radio" checked={selected} />;
}
