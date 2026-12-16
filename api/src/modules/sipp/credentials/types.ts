/** A SIP digest login. The password is stored for SIPp and never returned: only its hint is. */
export type Credential = {
  id: string;
  name: string;
  username: string;
  password_hint: string;
  created: string;
  updated: string;
};

/** What the run engine needs: the stored row including the password. */
export type StoredCredential = Omit<Credential, 'password_hint'> & { password: string };

export type CredentialInput = { name: string; username: string; password: string };
