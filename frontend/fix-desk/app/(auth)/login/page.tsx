"use client";

import { useLogin } from "@/hooks/use-auth";

export default function Login() {
  const { mutate, isPending, error } = useLogin();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    mutate({
      email: formData.get("email") as string,
      password: formData.get("password") as string,
    });
  }

  return (
    <div className="flex flex-row h-dvh">
      <div className="flex-1 bg-red-50">
        <h1>Fix Desk</h1>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-6">
            <h2 className="mb-1 text-2xl">Sign in to FixDesk</h2>
            <span>Use your work account.</span>
          </div>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col w-full text-sm"
          >
            {error && <p>{error.message}</p>}
            <div className="flex flex-col">
              <label htmlFor="email">Email</label>
              <input
                name="email"
                type="email"
                required
                className="px-3 border-2 rounded-md leading-8"
              />
            </div>
            <div className="flex flex-col">
              <label htmlFor="password">Password</label>
              <input
                name="password"
                type="password"
                required
                className="px-3 border-2 rounded-md leading-5"
              />
            </div>
            <button
              disabled={isPending}
              className="p-4 bg-primary text-white rounded-md"
            >
              {isPending ? "Processing..." : "Sign in "}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
