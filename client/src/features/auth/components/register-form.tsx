"use client";

import { Form, Formik, type FormikHelpers } from "formik";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { FormCheckboxField, FormPasswordField, FormTextField } from "@/components/form/form-field";
import { language } from "@/configs/language";
import { routes } from "@/configs/routes";
import { isApiError } from "@/lib/api/error";

import { registerValidation, type RegisterFormValues } from "../schema";
import { authService } from "../services/auth-service";
import { describeAuthError } from "../utils/auth-error";
import { redirectAfterAuth } from "../utils/redirect-after-auth";
import { PasswordStrength } from "./password-strength";

const { register: t, login } = language.auth;
const linkClass = "font-semibold text-[#F5B82E] hover:underline";

const initialValues: RegisterFormValues = {
  displayName: "",
  email: "",
  password: "",
  acceptTerms: false,
};

export function RegisterForm() {
  const [redirecting, setRedirecting] = useState(false);

  const handleSubmit = async (
    { displayName, email, password }: RegisterFormValues,
    { setFieldError }: FormikHelpers<RegisterFormValues>,
  ) => {
    try {
      await authService.register({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });
    } catch (error) {
      // The only conflict on sign-up is a taken email.
      if (isApiError(error) && error.code === "CONFLICT") {
        setFieldError("email", t.emailTaken);
        toast.error(t.emailTaken);
      } else {
        toast.error(describeAuthError(error));
      }
      return;
    }

    setRedirecting(true);
    redirectAfterAuth(t.success);
  };

  return (
    <div className="w-full max-w-100">
      <h1 className="mb-6 font-serif text-2xl font-bold text-white">{t.title}</h1>

      <Formik initialValues={initialValues} validationSchema={registerValidation} onSubmit={handleSubmit}>
        {({ isSubmitting, values }) => {
          const submitting = isSubmitting || redirecting;

          return (
            <Form noValidate className="flex flex-col gap-4">
              <FormTextField
                name="displayName"
                label={language.fields.displayName}
                autoComplete="nickname"
                maxLength={60}
                placeholder={t.displayNamePlaceholder}
              />

              <FormTextField
                name="email"
                label={language.fields.email}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={login.emailPlaceholder}
              />

              <div>
                <FormPasswordField
                  name="password"
                  label={language.fields.password}
                  autoComplete="new-password"
                  showLabel={login.showPassword}
                  hideLabel={login.hidePassword}
                />
                <PasswordStrength password={values.password} />
              </div>

              <FormCheckboxField
                name="acceptTerms"
                label={
                  <span>
                    {t.agreePrefix}{" "}
                    <Link href={routes.terms} className={linkClass}>
                      {t.terms}
                    </Link>{" "}
                    {t.and}{" "}
                    <Link href={routes.privacy} className={linkClass}>
                      {t.privacy}
                    </Link>
                  </span>
                }
              />

              <button
                type="submit"
                disabled={submitting || !values.acceptTerms}
                aria-busy={submitting}
                className="h-11 cursor-pointer rounded-full bg-[#F5B82E] text-sm font-semibold text-[#0B0A0D] transition-colors hover:bg-[#e0a720] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B82E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? t.submitting : t.submit}
              </button>
            </Form>
          );
        }}
      </Formik>

      <p className="mt-5 text-center text-xs text-zinc-300">
        {t.hasAccount}{" "}
        <Link href={routes.auth.login} className={linkClass}>
          {t.login}
        </Link>
      </p>
      <p className="mt-3 text-center text-[11px] leading-4 text-zinc-500">
        {t.googlePrefix}{" "}
        <Link href={routes.auth.login} className={linkClass}>
          {t.googleLink}
        </Link>
        , {t.googleSuffix}
      </p>
    </div>
  );
}
