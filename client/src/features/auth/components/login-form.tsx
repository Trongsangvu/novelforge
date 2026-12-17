"use client";

import Link from "next/link";
import { Form, Formik, type FormikHelpers } from "formik";
import { useState } from "react";

import { FormCheckboxField, FormPasswordField, FormTextField } from "@/components/form/form-field";
import { language } from "@/configs/language";
import { routes } from "@/configs/routes";
import { isApiError } from "@/lib/api/error";
import { NEXT_PARAM, safeNextPath } from "@/lib/auth/redirect";

import { authService } from "../services/auth-service";
import { loginValidation, type LoginFormValues } from "../schema";
import { GoogleButton } from "./google-button";

const { login: t, errors: e } = language.auth;

function describeError(error: unknown) {
  if (!isApiError(error)) return e.generic;

  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return e.invalidCredentials;
    case "ACCOUNT_LOCKED":
      return e.accountLocked;
    case "RATE_LIMITED":
      return e.rateLimited(error.retryAfter);
    case "GOOGLE_TOKEN_INVALID":
      return e.googleTokenInvalid;
    case "GOOGLE_LOGIN_DISABLED":
      return e.googleLoginDisabled;
    case "NETWORK_ERROR":
      return e.network;
    default:
      return error.message;
  }
}

const initialValues: LoginFormValues = {
  email: "",
  password: "",
  remember: true,
};

export function LoginForm() {
  const [redirecting, setRedirecting] = useState(false);

  // Runs a sign-in request; a failure is shown through formik's `status`.
  const signIn = async (
    request: () => Promise<unknown>,
    { setStatus }: Pick<FormikHelpers<LoginFormValues>, "setStatus">,
  ) => {
    setStatus(null);

    try {
      await request();
    } catch (error) {
      setStatus(describeError(error));
      return;
    }

    setRedirecting(true);

    // `?next=` is set by proxy.ts; read it here (client only) so the page itself stays static.
    const next = safeNextPath(new URLSearchParams(window.location.search).get(NEXT_PARAM));

    window.location.assign(next);
  };

  const handleSubmit = (
    { email, password, remember }: LoginFormValues,
    helpers: FormikHelpers<LoginFormValues>,
  ) => signIn(() => authService.signIn({ email: email.trim(), password, remember }), helpers);

  return (
    <div className="w-full max-w-100">
      <h1 className="mb-6 font-serif text-2xl font-bold text-white">{t.title}</h1>

      <Formik
        initialValues={initialValues}
        validationSchema={loginValidation}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, status, values, setStatus }) => {
          const submitting = isSubmitting || redirecting;

          return (
            <>
              <GoogleButton
                disabled={submitting}
                onCredential={(idToken) =>
                  void signIn(() => authService.signInWithGoogle({ idToken, remember: values.remember }), { setStatus })
                }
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

                {status && (
                  <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {status}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting}
                  className="h-11 rounded-full bg-[#F5B82E] text-sm font-semibold text-[#0B0A0D] transition-colors hover:bg-[#e0a720] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B82E] disabled:opacity-60"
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
