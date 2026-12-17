import * as Yup from "yup";

import { language } from "@/configs/language";

export type LoginFormValues = {
  email: string;
  password: string;
  remember: boolean;
};

const { required, invalid } = language.dynamic;
const { fields } = language;

export const loginValidation = Yup.object({
  email: Yup.string()
    .trim()
    .email(invalid(fields.email))
    .required(required(fields.email)),
  password: Yup.string().required(required(fields.password)),
  remember: Yup.boolean(),
});
