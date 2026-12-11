import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Vui lòng nhập tên đăng nhập").max(64),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(256),
});

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Tên đăng nhập phải từ 3 ký tự trở lên")
      .max(32, "Tên đăng nhập tối đa 32 ký tự")
      .regex(
        /^[a-zA-Z0-9_-]+$/,
        "Tên đăng nhập chỉ được chứa chữ cái, chữ số, dấu gạch dưới (_) và gạch ngang (-)",
      ),
    password: z
      .string()
      .min(8, "Mật khẩu phải từ 8 ký tự trở lên")
      .max(256, "Mật khẩu tối đa 256 ký tự"),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu xác nhận không khớp",
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
