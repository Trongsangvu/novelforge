import * as Yup from "yup";

import { language } from "@/configs/language";

export type LoginFormValues = {
  email: string;
  password: string;
  remember: boolean;
};

const { required, invalid, agree, minLength, maxLength } = language.dynamic;
const { fields } = language;

export const loginValidation = Yup.object({
  email: Yup.string()
    .trim()
    .email(invalid(fields.email))
    .required(required(fields.email)),
  password: Yup.string().required(required(fields.password)),
  remember: Yup.boolean(),
});

export type RegisterFormValues = {
  displayName: string;
  email: string;
  password: string;
  acceptTerms: boolean;
};

// Limits mirror server/requests/auth.request.js.
export const registerValidation = Yup.object({
  displayName: Yup.string()
    .trim()
    .max(60, maxLength(fields.displayName, 60))
    .required(required(fields.displayName)),
  email: Yup.string()
    .trim()
    .email(invalid(fields.email))
    .max(254, maxLength(fields.email, 254))
    .required(required(fields.email)),
  password: Yup.string()
    .min(8, minLength(fields.password, 8))
    .max(128, maxLength(fields.password, 128))
    .required(required(fields.password)),
  acceptTerms: Yup.boolean().oneOf([true], agree(language.auth.register.terms)),
});
