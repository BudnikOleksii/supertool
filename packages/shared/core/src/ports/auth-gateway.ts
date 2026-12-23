export interface SignInInput {
  email: string;
  password: string;
}

export interface SignUpInput {
  firstName: string;
  lastName?: string;
  name: string;
  email: string;
  password: string;
  locale?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export type AuthResult = { ok: true } | { ok: false; code: string };

export interface AuthGateway {
  signIn: (input: SignInInput) => Promise<AuthResult>;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  changePassword: (input: ChangePasswordInput) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}
