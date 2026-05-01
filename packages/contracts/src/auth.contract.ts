import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  AuthTokenSchema,
  LoginSchema,
  RegisterSchema,
  RefreshTokenSchema,
  UserSchema,
} from "@planr/schemas";

const c = initContract();

export const authContract = c.router({
  login: {
    method: "POST",
    path: "/auth/login",
    body: LoginSchema,
    responses: {
      200: AuthTokenSchema,
      401: z.object({ message: z.string() }),
    },
  },
  register: {
    method: "POST",
    path: "/auth/register",
    body: RegisterSchema,
    responses: {
      201: AuthTokenSchema,
      409: z.object({ message: z.string() }),
    },
  },
  logout: {
    method: "POST",
    path: "/auth/logout",
    body: z.object({}),
    responses: {
      204: z.undefined(),
    },
  },
  refresh: {
    method: "POST",
    path: "/auth/refresh",
    body: RefreshTokenSchema,
    responses: {
      200: AuthTokenSchema,
      401: z.object({ message: z.string() }),
    },
  },
  me: {
    method: "GET",
    path: "/auth/me",
    responses: {
      200: UserSchema,
      401: z.object({ message: z.string() }),
    },
  },
});
