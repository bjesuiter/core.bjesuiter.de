import { Card } from "@/components/Card.tsx";
import { PasswordInput } from "@/components/PasswordInput.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { login } from "@/src/server/login.server";
function LoginPage() {
  return (
    <div className="flex flex-col items-center-safe justify-center-safe h-screen bg-primary-light">
      {/* Card Container */}
      <Card className="flex flex-col gap-4 min-w-[200px] md:min-w-[280px]">
        <header className="self-center text-center">
          <h1 className="text-primary tracking-wide">core.bjesuiter</h1>
          <p className="italic">Login to continue</p>
        </header>
        <form className="flex flex-col gap-4 mt-4" method="post">
          <label>
            <p>Email</p>
            <input
              className="w-full"
              autoComplete="email"
              type="email"
              name="email"
              placeholder="me@example.com"
              required
            />
          </label>
          <label>
            <p>Password</p>
            <PasswordInput />
          </label>
          <button type="submit" className="primary-btn mt-4 cursor-pointer">
            Login
          </button>
        </form>
      </Card>
    </div>
  );
}

export const Route = createFileRoute("/login")({
  component: LoginPage,
  server: {
    handlers: {
      POST: ({ request }) => login(request),
    },
  },
});
