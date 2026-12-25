"use client";

import { Form, Formik } from "formik";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { FormCheckboxField, FormPasswordField, FormTextField } from "@/components/form/form-field";
import { flashSuccess } from "@/components/ui/toaster";
import { language } from "@/configs/language";
import { routes } from "@/configs/routes";
import { NEXT_PARAM, safeNextPath } from "@/lib/auth/redirect";

import { loginValidation, type LoginFormValues } from "../schema";
import { authService } from "../services/auth-service";
import { describeAuthError } from "../utils/auth-error";
import { GoogleButton } from "./google-button";

const { login: t } = language.auth;

const initialValues: LoginFormValues = {
  email: "",
  password: "",
  remember: true,
};

export function LoginForm() {
  const [redirecting, setRedirecting] = useState(false);

  const submitLogin = async (request: () => Promise<unknown>) => {
    try {
      await request();
    } catch (error) {
      toast.error(describeAuthError(error));
      return;
    }

    setRedirecting(true);
    flashSuccess(t.success);

    // `?next=` is set by proxy.ts; read it here (client only) so the page itself stays static.
    const next = safeNextPath(new URLSearchParams(window.location.search).get(NEXT_PARAM));

    window.location.assign(next);
  };

  const handleSubmit = (
    { email, password, remember }: LoginFormValues,
  ) => {
    return submitLogin(() => {
      return authService.login({
        email: email.trim(),
        password,
        remember,
      });
    });
  };

  const handleGoogleCredential = (idToken: string, remember: boolean) => {
    void submitLogin(() => {
      return authService.loginWithGoogle({
        idToken,
        remember,
      });
    });
  };

  return (
    <div className="w-full max-w-100">
      <h1 className="mb-6 font-serif text-2xl font-bold text-white">{t.title}</h1>

      <Formik
        initialValues={initialValues}
        validationSchema={loginValidation}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, values }) => {
          const submitting = isSubmitting || redirecting;

          return (
            <>
              <GoogleButton
                disabled={submitting}
                onCredential={(idToken) => handleGoogleCredential(idToken, values.remember)}
              />
              <p className="mt-3 text-center text-[11px] leading-4 text-zinc-500">{t.googleHint}</p>

              <div className="my-5 flex items-center gap-3 text-[11px] text-zinc-500">
                <span className="h-px flex-1 bg-white/10" />
                {t.divider}
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <Form noValidate className="flex flex-col gap-4">
                <FormTextField
                  name="email"
                  label={language.fields.email}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder={t.emailPlaceholder}
                />

                <FormPasswordField
                  name="password"
                  label={language.fields.password}
                  autoComplete="current-password"
                  showLabel={t.showPassword}
                  hideLabel={t.hidePassword}
                  labelAction={
                    <Link href={routes.auth.forgotPassword} className="text-xs font-semibold text-[#F5B82E] hover:underline">
                      {t.forgotPassword}
                    </Link>
                  }
                />

                <FormCheckboxField name="remember" label={t.remember} />

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting}
                  className="h-11 cursor-pointer rounded-full bg-[#F5B82E] text-sm font-semibold text-[#0B0A0D] transition-colors hover:bg-[#e0a720] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B82E] disabled:opacity-60"
                >
                  {submitting ? t.submitting : t.submit}
                </button>
              </Form>
            </>
          );
        }}
      </Formik>

      <p className="mt-5 text-center text-xs text-zinc-300">
        {t.noAccount}{" "}
        <Link href={routes.auth.register} className="font-semibold text-[#F5B82E] hover:underline">
          {t.register}
        </Link>
      </p>
    </div>
  );
}
