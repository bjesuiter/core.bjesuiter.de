import { createElement } from "react";
export default function WebAwesomePage() {
  return (
    <div>
      <h1>WebAwesomePage</h1>

      {createElement("wa-input", { placeholder: "Enter your email" })}
    </div>
  );
}
