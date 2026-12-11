import { ContactsPage, contactsMetadata } from '@/components/pages/InfoPages';

export const metadata = contactsMetadata('uk');

export default function Page() {
  return <ContactsPage locale="uk" />;
}
