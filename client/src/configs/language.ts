type LanguagePack = {
  dynamic: {
    required: (field: string) => string;
    select: (field: string) => string;
    agree: (field: string) => string;
    invalid: (field: string) => string;
    minLength: (field: string, min: number) => string;
    maxLength: (field: string, max: number) => string;
    mismatch: (field: string) => string;
  };
  fields: {
    email: string;
    password: string;
  };
  auth: {
    login: {
      title: string;
      googleHint: string;
      divider: string;
      emailPlaceholder: string;
      forgotPassword: string;
      showPassword: string;
      hidePassword: string;
      remember: string;
      submit: string;
      submitting: string;
      success: string;
      noAccount: string;
      register: string;
    };
    showcase: {
      headline: string;
      tagline: string;
    };
    errors: {
      generic: string;
      invalidCredentials: string;
      accountLocked: string;
      rateLimited: (seconds?: number) => string;
      googleTokenInvalid: string;
      googleLoginDisabled: string;
      network: string;
    };
  };
};

export const language: LanguagePack = {
  dynamic: {
    required: (field) => `Vui lòng nhập ${field.toLowerCase()}.`,
    select: (field) => `Vui lòng chọn ${field.toLowerCase()}.`,
    agree: (field) => `Vui lòng đồng ý với ${field.toLowerCase()}.`,
    invalid: (field) => `${field} không hợp lệ.`,
    minLength: (field, min) => `${field} phải có ít nhất ${min} ký tự.`,
    maxLength: (field, max) => `${field} không được vượt quá ${max} ký tự.`,
    mismatch: (field) => `${field} không khớp.`,
  },
  fields: {
    email: "Email",
    password: "Mật khẩu",
  },
  auth: {
    login: {
      title: "Chào mừng trở lại",
      googleHint: "Chưa có tài khoản? Đăng nhập bằng Google sẽ tự tạo tài khoản.",
      divider: "hoặc dùng email",
      emailPlaceholder: "ban@example.com",
      forgotPassword: "Quên mật khẩu?",
      showPassword: "Hiện",
      hidePassword: "Ẩn",
      remember: "Ghi nhớ đăng nhập trong 30 ngày",
      submit: "Đăng nhập",
      submitting: "Đang đăng nhập…",
      success: "Đăng nhập thành công.",
      noAccount: "Chưa có tài khoản?",
      register: "Đăng ký",
    },
    showcase: {
      headline: "Khám phá thế giới truyện chữ, chương mới cập nhật mỗi ngày.",
      tagline: "Lưu tủ truyện, đọc tiếp đúng chỗ trên mọi thiết bị.",
    },
    errors: {
      generic: "Đã có lỗi xảy ra. Vui lòng thử lại.",
      invalidCredentials: "Email hoặc mật khẩu không đúng.",
      accountLocked: "Tài khoản đã bị khóa.",
      rateLimited: (seconds) =>
        `Thử quá nhiều lần. Vui lòng thử lại sau${seconds ? ` ${seconds} giây` : ""}.`,
      googleTokenInvalid: "Không xác thực được tài khoản Google.",
      googleLoginDisabled: "Đăng nhập bằng Google hiện chưa khả dụng.",
      network: "Không kết nối được máy chủ.",
    },
  },
};
