import { useState } from "react";
import { Icon } from "@/components/Icon.tsx";

export function PasswordInput(props: {
  id?: string;
  placeholder?: string;
  inputName?: string;
  autocomplete?: string;
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative">
      <button
        className="cursor-pointer absolute right-2 top-1/2 -translate-y-1/2 z-10 p-1"
        type="button"
        onClick={() => setShowPassword(!showPassword)}
      >
        {showPassword ? (
          <Icon className="text-2xl icon-[mdi-light--eye-off] align-middle active:text-xl" />
        ) : (
          <Icon className="text-2xl icon-[mdi-light--eye] align-middle active:text-xl" />
        )}
      </button>
      <input
        id={props.id}
        type={showPassword ? "text" : "password"}
        autoComplete={props.autocomplete ?? "current-password"}
        name={props.inputName ?? "password"}
        placeholder={showPassword ? (props.placeholder ?? "myPassword") : "********"}
        className="w-full pr-10"
        required
      />
    </div>
  );
}
