import { LoginInput } from "@/lib/schemas/auth";

export async function login(input: LoginInput) {
  console.log("login input", input);
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  const body = await res.json();

  if (!res.ok) {
    throw new Error(body.error.message ?? "Failed to login");
  }
  return body;
}
