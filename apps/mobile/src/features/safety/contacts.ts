import * as Contacts from 'expo-contacts/legacy';

/** SAF-47: ask for the OS contacts permission; `blocked` means the member must open Settings. */
export async function requestContactsAccess(): Promise<'granted' | 'denied' | 'blocked'> {
  const current = await Contacts.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'blocked';
  const asked = await Contacts.requestPermissionsAsync();
  return asked.granted ? 'granted' : asked.canAskAgain ? 'denied' : 'blocked';
}

/** Name plus the fields hashing needs; the list is only ever shown on this device. */
export async function loadContacts(): Promise<Contacts.ExistingContact[]> {
  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers, Contacts.Fields.Emails],
    sort: Contacts.SortTypes.FirstName,
  });
  return data;
}
