import { ContactsPage, contactsMetadata } from '@/components/pages/InfoPages';

export const metadata = contactsMetadata('ru');

export default function Page() {
  return <ContactsPage locale="ru" />;
}
