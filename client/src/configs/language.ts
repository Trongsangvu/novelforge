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
    displayName: string;
    email: string;
    password: string;
  };
  auth: {
    register: {
      title: string;
      displayNamePlaceholder: string;
      agreePrefix: string;
      terms: string;
      and: string;
      privacy: string;
      submit: string;
      submitting: string;
      success: string;
      emailTaken: string;
      hasAccount: string;
      login: string;
      googlePrefix: string;
      googleLink: string;
      googleSuffix: string;
      strength: {
        label: string;
        levels: string[];
        tooShort: string;
        improve: string;
      };
    };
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
    displayName: "Tên hiển thị",
    email: "Email",
    password: "Mật khẩu",
  },
  auth: {
    register: {
      title: "Tạo tài khoản",
      displayNamePlaceholder: "Tên hiện ở tủ truyện và bình luận",
      agreePrefix: "Tôi đồng ý với",
      terms: "Điều khoản sử dụng",
      and: "và",
      privacy: "Chính sách bảo mật",
      submit: "Tạo tài khoản",
      submitting: "Đang tạo tài khoản…",
      success: "Tạo tài khoản thành công.",
      emailTaken: "Email đã được đăng ký.",
      hasAccount: "Đã có tài khoản?",
      login: "Đăng nhập",
      googlePrefix: "Dùng Google?",
      googleLink: "Đăng nhập bằng Google",
      googleSuffix: "tài khoản sẽ được tạo tự động.",
      strength: {
        label: "Độ mạnh",
        levels: ["Yếu", "Tạm được", "Khá", "Mạnh"],
        tooShort: "cần ít nhất 8 ký tự",
        improve: "thêm chữ hoa, số hoặc ký tự đặc biệt",
      },
    },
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
