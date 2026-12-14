const passwordReset = ({ displayName, link }) => {
  const subject = "Đặt lại mật khẩu novelforge";

  const text = `Xin chào ${displayName},

Đặt lại mật khẩu (link hết hạn sau 30 phút):
${link}

Nếu bạn không yêu cầu, hãy bỏ qua email này.`;

  return {
    subject,
    text,
  };
};

export const mails = Object.freeze({
  passwordReset,
});
