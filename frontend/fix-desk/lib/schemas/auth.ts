import { z } from "zod";

export const loginSchema = z.object({
    email: z.email("Not a valid email"),
    password: z.string().min(8, "Minimum 8 characters"),
});

// export const registerSchema = z.object({
//     name: z.string().min(4, "Minimum 4 characters"),
//     email: z.email("Not a valid email"),
//     password: z.string().min(8, "Minimum 8 characters"),
//     department: z.string().min(4, "Minimum 4 characters"),

// });

export type LoginInput = z.infer<typeof loginSchema>;