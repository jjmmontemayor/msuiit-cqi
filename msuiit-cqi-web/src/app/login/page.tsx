import { signIn } from './actions';
import { GoogleButton } from './google-button';

const ERRORS: Record<string, string> = {
  wrong: 'Wrong email or password.',
  locked: 'Too many failed sign-ins. Try again in 15 minutes.',
  down: 'The server could not be reached. Try again shortly.',
  google:
    'That Google account cannot sign in. Use your @g.msuiit.edu.ph account.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const input =
    'mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';

  const googleClientId = process.env.GOOGLE_CLIENT_ID;

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      {error && ERRORS[error] && (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
          {ERRORS[error]}
        </p>
      )}
      {googleClientId && (
        <>
          <GoogleButton clientId={googleClientId} />
          <p className="text-center text-xs text-neutral-500">
            or use an email and password
          </p>
        </>
      )}
      <form action={signIn} className="space-y-3">
        <label className="block text-sm">
          Email
          <input name="email" type="email" required autoComplete="username" className={input} />
        </label>
        <label className="block text-sm">
          Password
          <input name="password" type="password" required autoComplete="current-password" className={input} />
        </label>
        <button className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900">
          Sign in
        </button>
      </form>
      <p className="text-sm text-neutral-500">Ask an admin for an account or a new password.</p>
    </div>
  );
}
