import { JSX } from "react";

export function FormFieldWithLabel({
  label,
  forId,
  children,
  inline,
}: {
  label: string;
  forId: string;
  children: JSX.Element | JSX.Element[];
  inline?: boolean;
}) {
  const baseClass = inline
    ? `flex flex-row items-center gap-2`
    : `flex flex-col gap-[0.3rem]`;

  return (
    <label htmlFor={forId} className={baseClass}>
      <span className={inline ? "mr-2" : "pl-[0.5ch]"}>{label}</span>
      {children}
    </label>
  );
}
