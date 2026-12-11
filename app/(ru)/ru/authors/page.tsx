import { permanentRedirect } from 'next/navigation';

/** The author sign-up form is Ukrainian only. */
export default function Page() {
  permanentRedirect('/authors');
}
