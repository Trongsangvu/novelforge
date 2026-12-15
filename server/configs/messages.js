export const errors = Object.freeze({
  VALIDATION_ERROR: { status: 400, message: "Dữ liệu không hợp lệ" },
  TOKEN_INVALID: {
    status: 400,
    message: "Liên kết không hợp lệ hoặc đã hết hạn",
  },
  UNAUTHENTICATED: { status: 401, message: "Cần đăng nhập" },
  INVALID_CREDENTIALS: {
    status: 401,
    message: "Email hoặc mật khẩu không đúng",
  },
  GOOGLE_TOKEN_INVALID: {
    status: 401,
    message: "Tài khoản Google không hợp lệ hoặc chưa xác minh email",
  },
  ACCOUNT_LOCKED: { status: 403, message: "Tài khoản đã bị khóa" },
  FORBIDDEN: {
    status: 403,
    message: "Bạn không có quyền thực hiện thao tác này",
  },
  ORIGIN_NOT_ALLOWED: {
    status: 403,
    message: "Origin của request không được phép",
  },
  NOT_FOUND: { status: 404, message: "Không tìm thấy tài nguyên" },
  CONFLICT: {
    status: 409,
    message: "Dữ liệu xung đột với trạng thái hiện tại",
  },
  PAYLOAD_TOO_LARGE: { status: 413, message: "Dữ liệu gửi lên quá lớn" },
  UNSUPPORTED_SOURCE: { status: 422, message: "Chưa hỗ trợ nguồn này" },
  RATE_LIMITED: {
    status: 429,
    message: "Quá nhiều yêu cầu, vui lòng thử lại sau",
  },
  GOOGLE_LOGIN_DISABLED: {
    status: 503,
    message: "Đăng nhập bằng Google chưa được cấu hình",
  },
  STORAGE_NOT_CONFIGURED: {
    status: 503,
    message: "Chưa cấu hình kho lưu trữ ảnh (Cloudflare R2)",
  },
  INTERNAL_ERROR: { status: 500, message: "Lỗi hệ thống" },
});
