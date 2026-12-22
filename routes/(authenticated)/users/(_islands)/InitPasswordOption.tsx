import { useState } from "react";

export function InitPasswordOption() {
  const [initPasswordOptions, setInitPasswordOptions] = useState<
    "generate_password" | "custom_password"
  >("generate_password");

  return (
    <>
      <div className="flex flex-row gap-4">
        <input
          type="radio"
          name="init_password_option"
          id="generate_password"
          value="generate_password"
          checked={initPasswordOptions === "generate_password"}
          onChange={() => {
            setInitPasswordOptions("generate_password");
          }}
        />
        <label htmlFor="generate_password">auto-generate</label>

        <input
          type="radio"
          name="init_password_option"
          id="custom_password"
          value="custom_password"
          checked={initPasswordOptions === "custom_password"}
          onChange={() => {
            setInitPasswordOptions("custom_password");
          }}
        />
        <label htmlFor="custom_password">custom</label>
      </div>

      {initPasswordOptions === "custom_password" && (
        <input
          type="password"
          name="password"
          id="password"
          placeholder="Password"
          required
        />
      )}

      {initPasswordOptions === "generate_password" && (
        <p>Password will be auto-generated after hitting "Add User"</p>
      )}
    </>
  );
}
